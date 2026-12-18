import { Router } from "express";
import { verifyRequestSchema, verifyDraftSchema, type VerifyDraft } from "../schemas/index.js";
import { HttpError } from "../middleware/errors.js";
import { aiMode } from "../config.js";
import { generateJson, LlmUnavailableError } from "../llm/client.js";
import { verifyJsonSchema } from "../llm/jsonSchema.js";
import { verifySystemPrompt, verifyUserPrompt } from "../llm/prompts.js";


export const verifyRouter = Router();

verifyRouter.post("/", async (request, response) => {
  const parsed = verifyRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Check the claims before verifying.", {
      keepText: true,
      issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    });
  }
  if (aiMode === "rules") {
    response.json({
      results: parsed.data.claims.map((claim) => ({
        id: claim.id,
        support: "no",
        uncovered: "Not checked.",
        reason: "Not checked: rules mode has no AI verifier.",
      })),
      checked: false,
      notice: "AI verifier not configured. Evidence shows Not checked.",
    });
    return;
  }
  try {
    const generated = await generateJson<VerifyDraft>({
      system: verifySystemPrompt,
      user: verifyUserPrompt(parsed.data.request, parsed.data.claims),
      schema: verifyDraftSchema,
      jsonSchema: verifyJsonSchema,
    });
    const byId = new Map(generated.data.results.map((item) => [item.id, item]));
    const results = parsed.data.claims.map((claim) => {
      const hit = byId.get(claim.id);
      return hit
        ? { id: claim.id, support: hit.support, uncovered: hit.uncovered, reason: hit.reason }
        : { id: claim.id, support: "partly", uncovered: "No verifier result returned.", reason: "The verifier did not cover this claim." };
    });
    response.json({
      results,
      checked: true,
      engine: generated.engine,
      provider: generated.provider,
      model: generated.model,
      attempts: generated.attempts,
      notice: "",
    });
  } catch (error) {
    console.warn("Verifier unavailable", {
      name: error instanceof Error ? error.name : "unknown",
      attempts: error instanceof LlmUnavailableError ? error.attempts : 0,
    });
    throw new HttpError(
      503,
      "AI_UNAVAILABLE",
      "The evidence verifier is unavailable. Claims stay open and show Not checked.",
      { keepText: true },
    );
  }
});
