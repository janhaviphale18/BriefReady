import { GoogleGenAI } from "@google/genai";
import type { ZodType } from "zod";
import { config } from "../config.js";

export class LlmUnavailableError extends Error {
  readonly attempts: number;

  constructor(message: string, attempts: number) {
    super(message);
    this.name = "LlmUnavailableError";
    this.attempts = attempts;
  }
}

interface GenerateOptions<T> {
  system: string;
  user: string;
  schema: ZodType<T>;
  jsonSchema: unknown;
}

interface GenerateResult<T> {
  data: T;
  model: string;
  attempts: number;
}

const client = config.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: config.GEMINI_API_KEY }) : null;

const attemptsPlan =
  config.GEMINI_FALLBACK_MODEL === config.GEMINI_MODEL
    ? [config.GEMINI_MODEL, config.GEMINI_MODEL]
    : [config.GEMINI_MODEL, config.GEMINI_MODEL, config.GEMINI_FALLBACK_MODEL];

export async function generateJson<T>(options: GenerateOptions<T>): Promise<GenerateResult<T>> {
  if (!client) throw new LlmUnavailableError("Gemini is not configured", 0);

  let lastError = "unknown error";
  let attemptCount = 0;

  for (const model of attemptsPlan) {
    attemptCount += 1;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.AI_TIMEOUT_MS);
    try {
      const response = await client.models.generateContent({
        model,
        contents: options.user,
        config: {
          systemInstruction: options.system,
          temperature: 0.2,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
          responseJsonSchema: options.jsonSchema,
          abortSignal: controller.signal,
        },
      });
      const text = response.text;
      if (!text) {
        lastError = "empty response";
        continue;
      }
      const parsedJson: unknown = JSON.parse(text);
      const parsed = options.schema.safeParse(parsedJson);
      if (!parsed.success) {
        lastError = "schema mismatch";
        continue;
      }
      return { data: parsed.data, model, attempts: attemptCount };
    } catch (error) {
      lastError = error instanceof Error ? error.name : "request failed";
      console.warn("Gemini attempt failed", { model, attempt: attemptCount, error: lastError });
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new LlmUnavailableError(`Gemini did not return usable JSON (${lastError})`, attemptCount);
}

export const geminiModels = {
  primary: config.GEMINI_MODEL,
  fallback: config.GEMINI_FALLBACK_MODEL,
};
