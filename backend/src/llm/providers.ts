import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";
import type { AiProvider } from "../types.js";

export interface ProviderCall {
  model: string;
  system: string;
  user: string;
  jsonSchema: unknown;
  signal: AbortSignal;
}

export interface ProviderAdapter {
  name: AiProvider;
  configured: boolean;
  call(call: ProviderCall): Promise<string>;
}

export class ProviderError extends Error {
  readonly provider: AiProvider;
  readonly status: number | null;
  readonly code: string;
  readonly retryable: boolean;
  readonly retryAfterMs: number | null;

  constructor(
    provider: AiProvider,
    options: {
      status: number | null;
      code: string;
      message: string;
      retryable: boolean;
      retryAfterMs?: number | null;
    },
  ) {
    super(options.message);
    this.name = "ProviderError";
    this.provider = provider;
    this.status = options.status;
    this.code = options.code;
    this.retryable = options.retryable;
    this.retryAfterMs = options.retryAfterMs ?? null;
  }
}

export const retryableStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);

/**
 * Groq rejects structured-output generations that fail its own JSON Schema check with
 * HTTP 400 and `json_validate_failed`. The request itself is valid; the generated JSON was
 * not, so a fresh attempt can succeed. Other 400s remain permanent request failures.
 */
const retryableGroqErrorCodes = new Set(["json_validate_failed", "json_schema_validation_failed"]);

export function redactSecrets(value: string): string {
  return [config.GEMINI_API_KEY, config.GROQ_API_KEY]
    .filter((secret): secret is string => Boolean(secret))
    .reduce((text, secret) => text.split(secret).join("[redacted]"), value);
}

function safeMessage(value: unknown): string {
  const message =
    typeof value === "string"
      ? value
      : value instanceof Error
        ? value.message
        : "Request failed";
  return redactSecrets(message).replace(/\s+/g, " ").slice(0, 400);
}

function retryAfterFromHeaders(headers: unknown): number | null {
  try {
    let value: string | null = null;
    if (headers && typeof (headers as Headers).get === "function") {
      value = (headers as Headers).get("retry-after");
    } else if (headers && typeof headers === "object") {
      const record = headers as Record<string, unknown>;
      const raw = record["retry-after"] ?? record["Retry-After"];
      if (typeof raw === "string") value = raw;
    }
    if (!value) return null;
    const seconds = Number(value);
    if (Number.isFinite(seconds)) return Math.max(0, Math.round(seconds * 1000));
    const date = Date.parse(value);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  } catch {
    return null;
  }
  return null;
}

function retryAfterFromError(error: unknown): number | null {
  const record = error as { response?: { headers?: unknown }; headers?: unknown };
  return retryAfterFromHeaders(record?.response?.headers) ?? retryAfterFromHeaders(record?.headers);
}

function networkFailure(provider: AiProvider, error: unknown, timedOut: boolean): ProviderError {
  if (timedOut) {
    return new ProviderError(provider, {
      status: null,
      code: "TIMEOUT",
      message: `No response within ${config.AI_TIMEOUT_MS} ms`,
      retryable: true,
    });
  }
  return new ProviderError(provider, {
    status: null,
    code: "NETWORK",
    message: safeMessage(error),
    retryable: true,
  });
}

function parseGeminiError(message: string): { code: number | null; status: string | null; message: string | null } {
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

function geminiFailure(error: unknown, timedOut: boolean): ProviderError {
  if (error instanceof ProviderError) return error;
  if (timedOut) return networkFailure("gemini", error, true);

  const record = error as {
    name?: unknown;
    message?: unknown;
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
  };
  const rawMessage = typeof record?.message === "string" ? record.message : "Request failed";
  const parsed = parseGeminiError(rawMessage);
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

  return new ProviderError("gemini", {
    status,
    code,
    message: safeMessage(parsed.message ?? rawMessage),
    retryable: status === null || retryableStatuses.has(status),
    retryAfterMs: retryAfterFromError(error),
  });
}

const geminiClient = config.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: config.GEMINI_API_KEY }) : null;

async function callGemini(call: ProviderCall): Promise<string> {
  if (!geminiClient) {
    throw new ProviderError("gemini", {
      status: null,
      code: "NOT_CONFIGURED",
      message: "Gemini is not configured.",
      retryable: false,
    });
  }
  try {
    const response = await geminiClient.models.generateContent({
      model: call.model,
      contents: call.user,
      config: {
        systemInstruction: call.system,
        temperature: 0.2,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
        responseJsonSchema: call.jsonSchema,
        abortSignal: call.signal,
      },
    });
    return response.text ?? "";
  } catch (error) {
    throw geminiFailure(error, call.signal.aborted);
  }
}

const groqEndpoint = "https://api.groq.com/openai/v1/chat/completions";

function parseGroqError(raw: string): { code: string | null; message: string | null } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { code: null, message: null };
    const error = (parsed as { error?: unknown }).error;
    if (!error || typeof error !== "object") return { code: null, message: null };
    const record = error as { code?: unknown; message?: unknown; type?: unknown };
    const code =
      typeof record.code === "string"
        ? record.code
        : typeof record.code === "number"
          ? String(record.code)
          : typeof record.type === "string"
            ? record.type
            : null;
    return { code, message: typeof record.message === "string" ? record.message : null };
  } catch {
    return { code: null, message: null };
  }
}

async function callGroq(call: ProviderCall): Promise<string> {
  if (!config.GROQ_API_KEY) {
    throw new ProviderError("groq", {
      status: null,
      code: "NOT_CONFIGURED",
      message: "Groq is not configured.",
      retryable: false,
    });
  }

  let response: Response;
  try {
    response = await fetch(groqEndpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: call.model,
        temperature: 0.2,
        max_completion_tokens: 4096,
        messages: [
          { role: "system", content: call.system },
          { role: "user", content: call.user },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "briefready_response",
            strict: false,
            schema: call.jsonSchema,
          },
        },
      }),
      signal: call.signal,
    });
  } catch (error) {
    throw networkFailure("groq", error, call.signal.aborted);
  }

  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    const parsed = parseGroqError(raw);
    const code = parsed.code ?? `HTTP_${response.status}`;
    throw new ProviderError("groq", {
      status: response.status,
      code,
      message: safeMessage(parsed.message ?? raw),
      retryable: retryableStatuses.has(response.status) || retryableGroqErrorCodes.has(code),
      retryAfterMs: retryAfterFromHeaders(response.headers),
    });
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return "";
  }
  const choices = (payload as { choices?: unknown })?.choices;
  if (!Array.isArray(choices) || choices.length === 0) return "";
  const message = (choices[0] as { message?: unknown })?.message;
  const content = (message as { content?: unknown })?.content;
  return typeof content === "string" ? content : "";
}

export const providers: Record<AiProvider, ProviderAdapter> = {
  gemini: {
    name: "gemini",
    configured: Boolean(config.GEMINI_API_KEY),
    call: callGemini,
  },
  groq: {
    name: "groq",
    configured: Boolean(config.GROQ_API_KEY),
    call: callGroq,
  },
};
