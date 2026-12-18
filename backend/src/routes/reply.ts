import { Router } from "express";
import { replyDraftSchema, replyRequestSchema, type ReplyDraft, type ReplyNodeInput } from "../schemas/index.js";
import { HttpError } from "../middleware/errors.js";
import { aiMode } from "../config.js";
import { generateJson, LlmUnavailableError } from "../llm/client.js";
import { replyJsonSchema } from "../llm/jsonSchema.js";
import { replySystemPrompt, replyUserPrompt } from "../llm/prompts.js";
import { locateQuote } from "../domain/text.js";
import { classifyReplyPatch } from "../domain/replyClassify.js";
import { replyDraftsRules } from "../domain/rulesFallback.js";
import { dedupePatchesByTarget } from "../domain/replyMatch.js";
import type { ClaimScope, ClaimStatus, Engine, ReplyPatch } from "../types.js"; import type { ReplyPatchDraft } from "../schemas/index.js";

export const replyRouter = Router();

function safeTitle(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed || /[a-z][A-Z]/.test(trimmed) || /^[a-z0-9]+(?:[-_][a-z0-9]+)+$/.test(trimmed)) {
    const words = fallback.replace(/[-_]+/g, " ").trim();
    return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Scope item";
  }
  return trimmed.slice(0, 160);
}

function statusForNode(node: ReplyNodeInput): string {
  if (node.status === "approved") return "approved";
  return node.status;
}

function patchId(target: string | null, index: number, quote: string): string {
  const base = `${target ?? "new"}:${index}:${quote.slice(0, 40)}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `patch_${base.slice(0, 48)}`;
}

function buildPatches(
  drafts: ReplyPatchDraft[],
  reply: string,
  nodes: ReplyNodeInput[],
  source: Engine,
  at: string,
  rejectedPrior: boolean,
): ReplyPatch[] {
  const requestLike = {
    request: "",
    reply,
    nodes,
    messages: [],
  };
  const deduped = dedupePatchesByTarget(drafts, requestLike);
  const patches: ReplyPatch[] = [];
  deduped.forEach(({ draft, targetId }, index) => {
    const located = draft.quote.trim() ? locateQuote(reply, draft.quote) : null;
    if (!located) return;
    const target = targetId ? nodes.find((node) => node.id === targetId) ?? null : null;
    const category = (draft.category ?? target?.category ?? "other").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "other";
    const title = target ? target.title : safeTitle(draft.title ?? category, category);
    const value = (draft.value?.trim() || located.text).slice(0, 400);
    const status = (draft.status ?? "stated") as ClaimStatus;
    const outcome = classifyReplyPatch({
      target: target
        ? {
            id: target.id,
            type: target.type,
            title: target.title,
            detail: target.detail,
            status: statusForNode(target),
            category: target.category,
            quote: target.quote,
          }
        : null,
      category,
      title,
      quote: located.text,
      value,
      afterStatus: status,
      scope: (draft.scope ?? "unspecified") as ClaimScope,
      reason: draft.reason ?? "",
      kindHint: draft.kindHint,
      rejectedPrior,
    });
    patches.push({
      id: patchId(targetId, index, located.text),
      targetNodeId: targetId,
      kind: outcome.kind,
      category,
      title,
      before: target
        ? { status: target.status, value: target.detail, title: target.title }
        : null,
      after: {
        status: status === "stated" && (target?.status === "approved" || target?.status === "stated") ? "stated" : status === "stated" ? "stated" : status,
        value,
        title,
        scope: draft.scope ?? "unspecified",
      },
      quote: located.text,
      start: located.start,
      end: located.end,
      reason: draft.reason ?? "",
      warnings: outcome.warnings,
      conflict: outcome.conflict,
      refinement: outcome.refinement,
      previousQuote: target?.quote ?? "",
      rejectedPrior,
      source,
      createdAt: at,
    });
  });
  return patches;
}

function noticeFor(patches: ReplyPatch[]): string {
  const actionable = patches.filter((patch) => patch.kind !== "reconfirmation" && patch.kind !== "no-change");
  if (actionable.length > 0) return "";
  if (patches.some((patch) => patch.kind === "reconfirmation")) {
    return "No scope change. This reconfirms existing wording, so no proposal was created.";
  }
  return "No usable change was found. A bare yes, thanks or repeated message changes nothing.";
}

function repeatedReply(reply: string, messages: Array<{ role?: string; text: string }>): boolean {
  const norm = reply.replace(/\s+/g, " ").trim().toLowerCase();
  return messages.some((message) => message.role === "reply" && message.text.replace(/\s+/g, " ").trim().toLowerCase() === norm);
}

function rejectedPrior(reply: string, messages: Array<{ role?: string; text: string }>): boolean {
  const norm = reply.replace(/\s+/g, " ").trim().toLowerCase();
  return messages.some((message) =>
    (message.role === "rejected" || message.role === "rejected-reply") &&
    (message.text.replace(/\s+/g, " ").trim().toLowerCase() === norm || message.text.toLowerCase().includes(norm)),
  );
}

replyRouter.post("/", async (request, response) => {
  const parsed = replyRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Check the client reply and try again.", {
      keepText: true,
      issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    });
  }
  const body = parsed.data;
  const readAt = new Date().toISOString();
  const nodes = body.nodes.map((node) => ({ ...node, category: node.category ?? null }));

  if (repeatedReply(body.reply, body.messages)) {
    response.json({
      engine: aiMode,
      provider: aiMode,
      attempts: 0,
      saved: false,
      patches: [],
      notice: "This reply was already read. No duplicate proposal was created.",
      readAt,
    });
    return;
  }

  const rejected = rejectedPrior(body.reply, body.messages);
  let drafts: ReplyPatchDraft[] = [];
  let source: Engine = "rules";
  let engine: Engine = "rules";
  let provider: Engine = "rules";
  let model: string | undefined;
  let attempts = 0;
  let notice = "";

  if (aiMode === "rules") {
    drafts = replyDraftsRules(body.reply, nodes);
  } else {
    try {
      const generated = await generateJson<ReplyDraft>({
        system: replySystemPrompt,
        user: replyUserPrompt(body),
        schema: replyDraftSchema,
        jsonSchema: replyJsonSchema,
      });
      drafts = generated.data.patches;
      source = generated.provider;
      engine = generated.engine;
      provider = generated.provider;
      model = generated.model;
      attempts = generated.attempts;
      notice = generated.data.notice ?? "";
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
        "Gemini and Groq did not return a usable reply read. The client reply is kept. Retry, or add the claim by hand.",
        { keepText: true },
      );
    }
  }

  const patches = buildPatches(drafts, body.reply, nodes, source, readAt, rejected);
  response.json({
    engine,
    provider,
    ...(model ? { model } : {}),
    attempts,
    saved: false,
    patches,
    notice: notice || noticeFor(patches),
    readAt,
  });
});
