import { Router } from "express";
import { replyRequestSchema } from "../schemas/index.js";
import { HttpError } from "../middleware/errors.js";
import { aiMode } from "../config.js";
import { readReplyDetails, replyBefore, replyNotice, valueForDecision } from "../domain/rules.js";
import { openItemsForFacts, scopeChangeFromProposal } from "../domain/replyReconcile.js";
import type { OpenItem, Proposal, ScopeChange } from "../types.js";
import { generateJson, LlmUnavailableError } from "../llm/client.js";
import { replyJsonSchema } from "../llm/jsonSchema.js";
import { replySystemPrompt, replyUserPrompt } from "../llm/prompts.js";
import { replyDraftSchema } from "../schemas/index.js";
import { validateReply } from "../validators/reply.js";
import { validateFacts } from "../validators/facts.js";
import { extractFacts } from "../domain/extractFacts.js";
import { legacyKeyForAtomic } from "../domain/rules.js";
import { isBareAffirmation } from "../validators/proposal.js";

function mergeChanges(base: ScopeChange[], extra: ScopeChange[], source: ScopeChange["source"]): ScopeChange[] {
  const merged = base.map((change) => ({ ...change, source }));
  const keys = new Set(merged.map((change) => change.key));
  for (const change of extra) {
    if (keys.has(change.key)) continue;
    merged.push({ ...change, source });
    keys.add(change.key);
  }
  return merged;
}

function replyOutcomeNotice(details: {
  proposals: unknown[];
  scopeChanges: unknown[];
  facts: unknown[];
  openItems: unknown[];
}): string {
  if (details.proposals.length > 0) return "";
  if (details.openItems.length > 0) {
    return `${details.openItems.length} item${details.openItems.length === 1 ? "" : "s"} kept open. Nothing was applied automatically.`;
  }
  if (details.facts.length > 0) {
    return "No scope change. The reply repeats what is already agreed or adds nothing new.";
  }
  return replyNotice(details.proposals);
}

function mergeOpenItems(base: OpenItem[], extra: OpenItem[]): OpenItem[] {
  const merged = [...base];
  const seen = new Set(base.map((item) => `${item.key}:${item.kind}`));
  for (const item of extra) {
    const id = `${item.key}:${item.kind}`;
    if (seen.has(id)) continue;
    merged.push(item);
    seen.add(id);
  }
  return merged.slice(0, 20);
}

export const replyRouter = Router();

replyRouter.post("/", async (request, response) => {
  const parsed = replyRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Check the client reply and try again.", {
      keepText: true,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const { request: originalRequest, reply, requirements, context } = parsed.data;

  if (isBareAffirmation(reply)) {
    response.json({
      engine: aiMode,
      provider: aiMode,
      attempts: 0,
      saved: false,
      proposals: [],
      facts: [],
      scopeChanges: [],
      openItems: [],
      notice: "A bare yes changes nothing. Ask the client to state which outcome they agree to.",
      readAt: new Date().toISOString(),
    });
    return;
  }

  if (aiMode === "rules") {
    const details = readReplyDetails(reply, requirements, context);
    response.json({
      engine: "rules",
      provider: "rules",
      attempts: 0,
      saved: false,
      proposals: details.proposals,
      facts: details.facts,
      scopeChanges: details.scopeChanges,
      openItems: details.openItems,
      notice: replyOutcomeNotice(details),
      readAt: new Date().toISOString(),
    });
    return;
  }

  try {
    const generated = await generateJson({
      system: replySystemPrompt,
      user: replyUserPrompt(originalRequest, reply, requirements, context),
      schema: replyDraftSchema,
      jsonSchema: replyJsonSchema,
    });
    const result = validateReply(reply, requirements, generated.data, generated.provider);
    const deterministic = readReplyDetails(reply, requirements, context);
    const llmFacts = validateFacts(reply, generated.data.facts, "reply");
    const rejectedPrior = /^\s*no\b/i.test(reply);
    const llmChanges = [
      ...result.proposals.map((proposal) => scopeChangeFromProposal(proposal, reply, generated.provider)),
      ...llmFacts.map((fact) => {
        const proposal: Proposal = {
          id: fact.id,
          decisionKey: (legacyKeyForAtomic(fact.key) ?? "pages") as Proposal["decisionKey"],
          title: fact.title,
          before: { status: "Missing", value: "Not decided" },
          after: { status: fact.status, value: fact.value },
          quote: fact.quote,
          reason: fact.reason,
          warnings: [],
          conflict: false,
          followUp: null,
          rejectedPrior,
          source: generated.provider,
          createdAt: new Date().toISOString(),
          ...(fact.refinement ? { refinement: true } : {}),
        };
        return scopeChangeFromProposal(proposal, reply, generated.provider);
      }),
    ];
    const deterministicFacts = extractFacts(reply, { defaults: false });
    const scopeChanges = mergeChanges(deterministic.scopeChanges, llmChanges, generated.provider);
    const matchedProposals = result.proposals.map((proposal) => {
      const change = scopeChanges.find(
        (item) =>
          item.kind !== "deferral" &&
          (item.key === proposal.decisionKey || legacyKeyForAtomic(item.key) === proposal.decisionKey),
      );
      if (!change) return proposal;
      return {
        ...proposal,
        after: {
          status: change.after.status,
          value:
            change.after.value.trim() ||
            valueForDecision(proposal.decisionKey, change.quote, change.after.status),
        },
        warnings: change.warnings,
        conflict: change.conflict,
        ...(change.refinement ? { refinement: true } : {}),
      };
    });
    const proposals = matchedProposals.length > 0 ? matchedProposals : deterministic.proposals;
    const facts = [...deterministic.facts, ...deterministicFacts, ...llmFacts];
    const openItems = mergeOpenItems(
      deterministic.openItems,
      openItemsForFacts(llmFacts, replyBefore(requirements, context)),
    );
    response.json({
      engine: generated.engine,
      provider: generated.provider,
      model: generated.model,
      attempts: generated.attempts,
      saved: false,
      proposals,
      facts,
      scopeChanges,
      openItems,
      notice:
        result.notice ||
        replyOutcomeNotice({ proposals, scopeChanges, facts, openItems }),
      readAt: new Date().toISOString(),
    });
  } catch (error) {
    console.warn("Reply read unavailable", {
      name: error instanceof Error ? error.name : "unknown",
      attempts: error instanceof LlmUnavailableError ? error.attempts : 0,
      diagnostics:
        error instanceof LlmUnavailableError
          ? error.diagnostics.map((item) => ({
              provider: item.provider,
              model: item.model,
              attempt: item.attempt,
              status: item.status,
              category: item.category,
              durationMs: item.durationMs,
              hasContent: item.hasContent,
              jsonParsed: item.jsonParsed,
              schemaValid: item.schemaValid,
            }))
          : [],
    });
    throw new HttpError(
      503,
      "AI_UNAVAILABLE",
      "Gemini and Groq did not return a usable reply read. The client reply is kept. Retry, or add the decision by hand.",
      { keepText: true },
    );
  }
});
