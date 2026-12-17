import { Router } from "express";
import { analyzeRequestSchema } from "../schemas/index.js";
import { HttpError } from "../middleware/errors.js";
import { aiMode } from "../config.js";
import { analyseRules, analysisNotice } from "../domain/rules.js";
import { extractFacts } from "../domain/extractFacts.js";
import { findSample } from "../domain/samples.js";
import { generateJson, LlmUnavailableError } from "../llm/client.js";
import { analysisJsonSchema } from "../llm/jsonSchema.js";
import { analyzeSystemPrompt, analyzeUserPrompt } from "../llm/prompts.js";
import { analysisDraftSchema } from "../schemas/index.js";
import { validateFacts, mergeFacts } from "../validators/facts.js";
import { validateAnalysis } from "../validators/analyze.js";

export const analyzeRouter = Router();

analyzeRouter.post("/", async (request, response) => {
  const parsed = analyzeRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Paste a request between 20 and 20000 characters.", {
      keepText: true,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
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
      requirements: result.requirements,
      facts: result.facts,
      vagueTerms: result.vagueTerms,
      forks: result.forks,
      notice: analysisNotice(Boolean(sample), false),
      analysedAt,
    });
    return;
  }

  try {
    const generated = await generateJson({
      system: analyzeSystemPrompt,
      user: analyzeUserPrompt(text),
      schema: analysisDraftSchema,
      jsonSchema: analysisJsonSchema,
    });
    const result = validateAnalysis(text, generated.data, generated.provider);
    const facts = mergeFacts(
      extractFacts(text),
      validateFacts(text, generated.data.facts, "request"),
    );
    response.json({
      engine: generated.engine,
      provider: generated.provider,
      model: generated.model,
      attempts: generated.attempts,
      saved: false,
      sample: false,
      requirements: result.requirements,
      facts,
      vagueTerms: result.vagueTerms,
      forks: result.forks,
      notice: result.notice,
      analysedAt,
    });
  } catch (error) {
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
    throw new HttpError(
      503,
      "AI_UNAVAILABLE",
      "Gemini and Groq did not return a usable analysis. Your text is kept. Retry, or add and edit decisions by hand.",
      { keepText: true },
    );
  }
});
