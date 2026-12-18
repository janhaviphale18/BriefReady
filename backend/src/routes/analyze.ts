import { Router } from "express";
import { analyzeRequestSchema, analysisDraftSchema, type AnalysisDraft } from "../schemas/index.js";
import { HttpError } from "../middleware/errors.js";
import { aiConfigured, aiMode } from "../config.js";
import { analysisNotice, validateClaims } from "../validators/claims.js";
import { analyseRules } from "../domain/rulesFallback.js";
import { findSample } from "../domain/samples.js";
import { generateJson, LlmUnavailableError } from "../llm/client.js";
import { analysisJsonSchema } from "../llm/jsonSchema.js";
import { analyzeSystemPrompt, analyzeUserPrompt } from "../llm/prompts.js";

export const analyzeRouter = Router();

function unavailable(error: unknown) {
  console.warn("Analysis unavailable", {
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
  return new HttpError(
    503,
    "AI_UNAVAILABLE",
    "Gemini and Groq did not return a usable analysis. Your text is kept. Retry, or add claims by hand.",
    { keepText: true },
  );
}

analyzeRouter.post("/", async (request, response) => {
  const parsed = analyzeRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Paste a request between 20 and 20000 characters.", {
      keepText: true,
      issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    });
  }

  const text = parsed.data.request;
  const sample = findSample(text);
  const analysedAt = new Date().toISOString();

  if (aiMode === "rules") {
    const result = analyseRules(text);
    response.json({
      engine: "rules",
      provider: "rules",
      attempts: 0,
      saved: false,
      sample: Boolean(sample),
      claims: result.claims,
      warnings: [],
      notice: analysisNotice(Boolean(sample), false),
      analysedAt,
    });
    return;
  }

  try {
    const generated = await generateJson<AnalysisDraft>({
      system: analyzeSystemPrompt,
      user: analyzeUserPrompt(text),
      schema: analysisDraftSchema,
      jsonSchema: analysisJsonSchema,
    });
    const checked = validateClaims(text, generated.data.claims, generated.provider, "request", analysedAt);
    response.json({
      engine: generated.engine,
      provider: generated.provider,
      model: generated.model,
      attempts: generated.attempts,
      saved: false,
      sample: false,
      claims: checked.claims,
      warnings: checked.warnings,
      notice: checked.warnings.length > 0 ? `${checked.warnings.length} claim guard${checked.warnings.length === 1 ? "" : "s"} applied.` : "",
      analysedAt,
    });
  } catch (error) {
    throw unavailable(error);
  }
});

export function analysisRulesForTests(text: string) {
  return { ...analyseRules(text), aiConfigured };
}
