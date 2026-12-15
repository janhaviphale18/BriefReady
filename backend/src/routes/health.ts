import { Router } from "express";
import {
  activeFallbackModel,
  activePrimaryModel,
  aiConfigured,
  aiMode,
  config,
  modelFor,
  providerConfigured,
} from "../config.js";
import { samples } from "../domain/samples.js";
import { buildAttemptPlan } from "../llm/client.js";

export const healthRouter = Router();

healthRouter.get("/", (_request, response) => {
  const activeModel =
    aiMode === "gemini" || aiMode === "groq" ? modelFor(aiMode) : activePrimaryModel;
  response.json({
    ok: true,
    aiConfigured,
    mode: aiMode,
    provider: config.AI_PRIMARY_PROVIDER,
    fallbackProvider: config.AI_FALLBACK_PROVIDER === "none" ? null : config.AI_FALLBACK_PROVIDER,
    model: activeModel,
    fallbackModel: activeFallbackModel,
    attemptOrder: aiMode === "rules" ? [] : buildAttemptPlan(),
    extraction: aiMode === "rules" ? "rules" : "ai",
    capabilities: {
      analysis: true,
      reply: true,
      scopeGraph: false,
      simulation: false,
      drift: false,
    },
    providers: {
      gemini: {
        configured: providerConfigured.gemini,
        model: config.GEMINI_MODEL,
        fallbackModel: config.GEMINI_FALLBACK_MODEL,
      },
      groq: {
        configured: providerConfigured.groq,
        model: config.GROQ_MODEL,
      },
    },
    savedSamples: samples.length,
    now: new Date().toISOString(),
  });
});
