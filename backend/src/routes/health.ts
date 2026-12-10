import { Router } from "express";
import { aiConfigured, aiMode, config } from "../config.js";
import { samples } from "../domain/samples.js";

export const healthRouter = Router();

healthRouter.get("/", (_request, response) => {
  response.json({
    ok: true,
    aiConfigured,
    mode: aiMode,
    model: config.GEMINI_MODEL,
    fallbackModel: config.GEMINI_FALLBACK_MODEL,
    savedSamples: samples.length,
    now: new Date().toISOString(),
  });
});
