import { Router } from "express";
import { replyRequestSchema } from "../schemas/index.js";
import { HttpError } from "../middleware/errors.js";
import { aiMode } from "../config.js";
import { readReplyRules, replyNotice } from "../domain/rules.js";
import { generateJson, LlmUnavailableError } from "../llm/client.js";
import { replyJsonSchema } from "../llm/jsonSchema.js";
import { replySystemPrompt, replyUserPrompt } from "../llm/prompts.js";
import { replyDraftSchema } from "../schemas/index.js";
import { validateReply } from "../validators/reply.js";
import { isBareAffirmation } from "../validators/proposal.js";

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

  const { request: originalRequest, reply, requirements } = parsed.data;

  if (isBareAffirmation(reply)) {
    response.json({
      engine: aiMode,
      provider: aiMode,
      attempts: 0,
      saved: false,
      proposals: [],
      notice: "A bare yes changes nothing. Ask the client to state which outcome they agree to.",
      readAt: new Date().toISOString(),
    });
    return;
  }

  if (aiMode === "rules") {
    const proposals = readReplyRules(reply, requirements);
    response.json({
      engine: "rules",
      provider: "rules",
      attempts: 0,
      saved: false,
      proposals,
      notice: replyNotice(proposals),
      readAt: new Date().toISOString(),
    });
    return;
  }

  try {
    const generated = await generateJson({
      system: replySystemPrompt,
      user: replyUserPrompt(originalRequest, reply, requirements),
      schema: replyDraftSchema,
      jsonSchema: replyJsonSchema,
    });
    const result = validateReply(reply, requirements, generated.data, generated.provider);
    response.json({
      engine: generated.engine,
      provider: generated.provider,
      model: generated.model,
      attempts: generated.attempts,
      saved: false,
      proposals: result.proposals,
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
