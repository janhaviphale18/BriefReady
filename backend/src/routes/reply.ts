import { Router } from "express";
import { replyRequestSchema } from "../schemas/index.js";
import { HttpError } from "../middleware/errors.js";
import { aiMode } from "../config.js";
import { readReplyDetails, replyNotice } from "../domain/rules.js";
import { scopeChangeFromProposal } from "../domain/replyReconcile.js";
import type { ScopeChange } from "../types.js";
import { generateJson, LlmUnavailableError } from "../llm/client.js";
import { replyJsonSchema } from "../llm/jsonSchema.js";
import { replySystemPrompt, replyUserPrompt } from "../llm/prompts.js";
import { replyDraftSchema } from "../schemas/index.js";
import { validateReply } from "../validators/reply.js";
import { validateFacts } from "../validators/analyze.js";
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
      notice: replyNotice(details.proposals),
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
    const llmChanges = [
      ...result.proposals.map((proposal) => scopeChangeFromProposal(proposal, reply, generated.provider)),
      ...llmFacts.map((fact) =>
        scopeChangeFromProposal(
          {
            id: fact.id,
            decisionKey: fact.decisionKey as never,
            title: fact.title,
            before: { status: "Missing", value: "Not decided" },
            after: { status: fact.status, value: fact.value },
            quote: fact.quote,
            reason: fact.reason,
            warnings: [],
            conflict: false,
            followUp: null,
            rejectedPrior: false,
            source: generated.provider,
            createdAt: new Date().toISOString(),
          },
          reply,
          generated.provider,
        ),
      ),
    ];
    const scopeChanges = mergeChanges(deterministic.scopeChanges, llmChanges, generated.provider);
    const proposals = result.proposals.length > 0 ? result.proposals : deterministic.proposals;
    response.json({
      engine: generated.engine,
      provider: generated.provider,
      model: generated.model,
      attempts: generated.attempts,
      saved: false,
      proposals,
      facts: [...deterministic.facts, ...llmFacts],
      scopeChanges,
      openItems: deterministic.openItems,
      notice: result.notice,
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
