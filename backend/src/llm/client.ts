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

interface GeminiFailure {
  status: number | null;
  code: string;
  message: string;
  retryable: boolean;
}

const retryableStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);
const retryDelayMs = 1000;

const client = config.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: config.GEMINI_API_KEY }) : null;

const attemptsPlan =
  config.GEMINI_FALLBACK_MODEL === config.GEMINI_MODEL
    ? [config.GEMINI_MODEL, config.GEMINI_MODEL, config.GEMINI_MODEL]
    : [config.GEMINI_MODEL, config.GEMINI_FALLBACK_MODEL, config.GEMINI_FALLBACK_MODEL];

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function redactSecret(value: string): string {
  const secret = config.GEMINI_API_KEY;
  return secret ? value.split(secret).join("[redacted]") : value;
}

function parseApiError(message: string): { code: number | null; status: string | null; message: string | null } {
  try {
    const parsed: unknown = JSON.parse(message);
    if (!parsed || typeof parsed !== "object") return { code: null, status: null, message: null };
    const error = (parsed as { error?: unknown }).error;
    if (!error || typeof error !== "object") return { code: null, status: null, message: null };
    const record = error as { code?: unknown; message?: unknown; status?: unknown };
    return {
      code: typeof record.code === "number" ? record.code : null,
      status: typeof record.status === "string" ? record.status : null,
      message: typeof record.message === "string" ? record.message : null,
    };
  } catch {
    return { code: null, status: null, message: null };
  }
}

function describeFailure(error: unknown, timedOut: boolean): GeminiFailure {
  if (timedOut) {
    return {
      status: null,
      code: "TIMEOUT",
      message: `No response within ${config.AI_TIMEOUT_MS} ms`,
      retryable: true,
    };
  }

  const record = error as {
    name?: unknown;
    message?: unknown;
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
  };
  const rawMessage = typeof record?.message === "string" ? record.message : "Request failed";
  const parsed = parseApiError(rawMessage);
  const directStatus =
    typeof record?.status === "number"
      ? record.status
      : typeof record?.statusCode === "number"
        ? record.statusCode
        : null;
  const status = directStatus ?? parsed.code;
  const rawCode = record?.code;
  const code =
    parsed.status ??
    (typeof rawCode === "string"
      ? rawCode
      : typeof rawCode === "number"
        ? String(rawCode)
        : typeof record?.name === "string"
          ? record.name
          : "UNKNOWN");
  const message = redactSecret(
    (parsed.message ?? rawMessage).replace(/\s+/g, " ").slice(0, 400),
  );

  return {
    status,
    code,
    message,
    retryable: status === null || retryableStatuses.has(status),
  };
}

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
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(text);
      } catch {
        lastError = "invalid JSON";
        continue;
      }
      const parsed = options.schema.safeParse(parsedJson);
      if (!parsed.success) {
        lastError = "schema mismatch";
        continue;
      }
      return { data: parsed.data, model, attempts: attemptCount };
    } catch (error) {
      const failure = describeFailure(error, controller.signal.aborted);
      lastError = failure.status === null ? failure.code : `${failure.code} (${failure.status})`;
      console.warn("Gemini attempt failed", {
        model,
        attempt: attemptCount,
        status: failure.status,
        code: failure.code,
        message: failure.message,
      });
      if (failure.retryable && attemptCount < attemptsPlan.length) {
        await wait(retryDelayMs * attemptCount);
      }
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
