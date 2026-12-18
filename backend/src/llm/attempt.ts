import { config } from "../config.js";
import { ProviderError, redactSecrets, type ProviderAdapter } from "./providers.js";
import type { AttemptOutcome, AttemptStep, GenerateOptions } from "./attemptTypes.js";

export type AttemptFailure = Extract<AttemptOutcome<never>, { ok: false }>;

export function timeoutFailure(): AttemptFailure {
  return {
    ok: false,
    status: null,
    code: "TIMEOUT",
    message: `No response within ${config.AI_TIMEOUT_MS} ms`,
    retryable: true,
    retryAfterMs: null,
    hasContent: false,
    jsonParsed: false,
  };
}

function failureFromError(error: unknown, timedOut: boolean): AttemptFailure {
  if (error instanceof ProviderError) {
    return {
      ok: false,
      status: error.status,
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      retryAfterMs: error.retryAfterMs,
      hasContent: false,
      jsonParsed: false,
    };
  }
  if (timedOut) {
    return timeoutFailure();
  }
  return {
    ok: false,
    status: null,
    code: "NETWORK",
    message:
      typeof error === "string"
        ? redactSecrets(error).replace(/\s+/g, " ").slice(0, 400)
        : error instanceof Error
          ? redactSecrets(error.message).replace(/\s+/g, " ").slice(0, 400)
          : "Request failed",
    retryable: true,
    retryAfterMs: null,
    hasContent: false,
    jsonParsed: false,
  };
}

export async function attemptOnce<T>(
  adapter: ProviderAdapter,
  step: AttemptStep,
  options: GenerateOptions<T>,
  signal: AbortSignal,
): Promise<AttemptOutcome<T>> {
  let text: string;
  try {
    text = await adapter.call({
      model: step.model,
      system: options.system,
      user: options.user,
      jsonSchema: options.jsonSchema,
      signal,
    });
  } catch (error) {
    return failureFromError(error, signal.aborted);
  }

  if (!text.trim()) {
    return {
      ok: false,
      status: null,
      code: "EMPTY_RESPONSE",
      message: "The provider returned no content.",
      retryable: true,
      retryAfterMs: null,
      hasContent: false,
      jsonParsed: false,
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    return {
      ok: false,
      status: null,
      code: "INVALID_JSON",
      message: "The provider did not return valid JSON.",
      retryable: true,
      retryAfterMs: null,
      hasContent: true,
      jsonParsed: false,
    };
  }

  const parsed = options.schema.safeParse(parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      status: null,
      code: "SCHEMA_MISMATCH",
      message: "The provider output failed Zod validation.",
      retryable: true,
      retryAfterMs: null,
      hasContent: true,
      jsonParsed: true,
    };
  }

  return { ok: true, data: parsed.data };
}
