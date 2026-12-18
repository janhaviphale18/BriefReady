import { config } from "../config.js";
import type { AiProvider } from "../types.js";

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
export const retryableGroqErrorCodes = new Set(["json_validate_failed", "json_schema_validation_failed"]);

export function redactSecrets(value: string): string {
  return [config.GEMINI_API_KEY, config.GROQ_API_KEY]
    .filter((secret): secret is string => Boolean(secret))
    .reduce((text, secret) => text.split(secret).join("[redacted]"), value);
}

export function safeMessage(value: unknown): string {
  const message =
    typeof value === "string"
      ? value
      : value instanceof Error
        ? value.message
        : "Request failed";
  return redactSecrets(message).replace(/\s+/g, " ").slice(0, 400);
}

export function retryAfterFromHeaders(headers: unknown): number | null {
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

export function networkFailure(provider: AiProvider, error: unknown, timedOut: boolean): ProviderError {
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

export function geminiFailure(error: unknown, timedOut: boolean): ProviderError {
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

export function parseGroqError(raw: string): { code: string | null; message: string | null } {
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
