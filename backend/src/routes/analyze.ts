import { Router } from "express";
import { analyzeRequestSchema } from "../schemas/index.js";
import { HttpError } from "../middleware/errors.js";
import { config, aiMode } from "../config.js";
import { analyseRules, analysisNotice } from "../domain/rules.js";
import { findSample } from "../domain/samples.js";
import { generateJson } from "../llm/client.js";
import { analysisJsonSchema } from "../llm/jsonSchema.js";
import { analyzeSystemPrompt, analyzeUserPrompt } from "../llm/prompts.js";
import { analysisDraftSchema } from "../schemas/index.js";
import { validateAnalysis } from "../validators/analyze.js";

export const analyzeRouter = Router();

analyzeRouter.post("/", async (request, response) => {
  const parsed = analyzeRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Paste a request between 20 and 4000 characters.", {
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
      saved: Boolean(sample),
      requirements: result.requirements,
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
    const result = validateAnalysis(text, generated.data, "gemini");
    response.json({
      engine: "gemini",
      model: generated.model,
      saved: false,
      requirements: result.requirements,
      vagueTerms: result.vagueTerms,
      forks: result.forks,
      notice: result.notice,
      analysedAt,
    });
  } catch (error) {
    if (sample) {
      const result = analyseRules(text);
      response.json({
        engine: "rules",
        saved: true,
        requirements: result.requirements,
        vagueTerms: result.vagueTerms,
        forks: result.forks,
        notice: "Gemini was unavailable. This is the saved sample result, not a fresh AI call.",
        analysedAt,
      });
      return;
    }
    console.warn("Analysis unavailable", {
      name: error instanceof Error ? error.name : "unknown",
      model: config.GEMINI_MODEL,
    });
    throw new HttpError(
      503,
      "AI_UNAVAILABLE",
      "Gemini did not reply in time. Your text is kept. Retry, or add and edit decisions by hand.",
      { keepText: true },
    );
  }
});
