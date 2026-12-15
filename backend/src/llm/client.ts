import { randomUUID } from "node:crypto";
import type { ZodType } from "zod";
import {
  activeFallbackModel,
  activePrimaryModel,
  config,
  fallbackModelFor,
  modelFor,
  providerConfigured,
} from "../config.js";
import type { AiProvider } from "../types.js";
import {
  ProviderError,
  providers,
  redactSecrets,
  type ProviderAdapter,
} from "./providers.js";

export interface GenerateOptions<T> {
  system: string;
  user: string;
  schema: ZodType<T>;
  jsonSchema: unknown;
}

export interface AttemptStep {
  provider: AiProvider;
  model: string;
}

export interface AttemptDiagnostic {
  requestId: string;
  provider: AiProvider;
  model: string;
  attempt: number;
  status: number | null;
  category: string;
  durationMs: number;
  hasContent: boolean;
  jsonParsed: boolean;
  schemaValid: boolean;
  final: boolean;
}

export interface GenerateResult<T> {
  data: T;
  engine: AiProvider;
  provider: AiProvider;
  model: string;
  attempts: number;
  diagnostics: AttemptDiagnostic[];
}

export interface GenerateDependencies {
  providers?: Partial<Record<AiProvider, ProviderAdapter>>;
  plan?: AttemptStep[];
}

export class LlmUnavailableError extends Error {
  readonly attempts: number;
  readonly diagnostics: AttemptDiagnostic[];

  constructor(message: string, attempts: number, diagnostics: AttemptDiagnostic[] = []) {
    super(message);
    this.name = "LlmUnavailableError";
    this.attempts = attempts;
    this.diagnostics = diagnostics;
  }
}

type AttemptOutcome<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number | null;
      code: string;
      message: string;
      retryable: boolean;
      retryAfterMs: number | null;
      hasContent: boolean;
      jsonParsed: boolean;
    };

const maxBackoffMs = 8000;
const maxRetryAfterMs = 15000;

function dedupePlan(steps: AttemptStep[]): AttemptStep[] {
  const seen = new Set<string>();
  return steps.filter((step) => {
    const key = `${step.provider}:${step.model}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function buildAttemptPlan(): AttemptStep[] {
  const primary = config.AI_PRIMARY_PROVIDER;
  const fallback = config.AI_FALLBACK_PROVIDER;
  const hasPrimary = providerConfigured[primary];
  const hasFallback = fallback !== "none" && fallback !== primary && providerConfigured[fallback];

  if (hasPrimary && hasFallback) {
    return dedupePlan([
      { provider: primary, model: modelFor(primary) },
      { provider: fallback, model: modelFor(fallback) },
    ]);
  }

  const provider = hasPrimary ? primary : hasFallback ? fallback : null;
  if (!provider) return [];

  return dedupePlan([
    { provider, model: modelFor(provider) },
    { provider, model: fallbackModelFor(provider) },
  ]);
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function backoffDelay(attempt: number, retryAfterMs: number | null): number {
  const exponential = Math.min(maxBackoffMs, 500 * 2 ** Math.min(4, Math.max(0, attempt - 1)));
  const jittered = exponential * (0.7 + Math.random() * 0.6);
  return Math.round(Math.min(maxRetryAfterMs, retryAfterMs ?? jittered));
}

function timeoutFailure(): Extract<AttemptOutcome<never>, { ok: false }> {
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

function failureFromError(error: unknown, timedOut: boolean): Extract<AttemptOutcome<never>, { ok: false }> {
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

async function attemptOnce<T>(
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

function nextEligibleStep(
  plan: AttemptStep[],
  fromIndex: number,
  abandoned: Set<AiProvider>,
): AttemptStep | null {
  for (let index = fromIndex + 1; index < plan.length; index += 1) {
    const candidate = plan[index];
    if (candidate && !abandoned.has(candidate.provider)) return candidate;
  }
  return null;
}

export async function generateJson<T>(
  options: GenerateOptions<T>,
  dependencies: GenerateDependencies = {},
): Promise<GenerateResult<T>> {
  const plan = [...(dependencies.plan ?? buildAttemptPlan())];
  if (plan.length === 0) {
    throw new LlmUnavailableError("No AI provider is configured.", 0, []);
  }

  const activeProviders = { ...providers, ...dependencies.providers };
  const requestId = randomUUID();
  const diagnostics: AttemptDiagnostic[] = [];
  const abandoned = new Set<AiProvider>();
  const structuredRetried = new Set<AiProvider>();
  let attemptCount = 0;
  let lastError = "unknown error";

  for (let index = 0; index < plan.length; index += 1) {
    const step = plan[index];
    if (!step || abandoned.has(step.provider)) continue;

    attemptCount += 1;
    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.AI_TIMEOUT_MS);
    const diagnostic: AttemptDiagnostic = {
      requestId,
      provider: step.provider,
      model: step.model,
      attempt: attemptCount,
      status: null,
      category: "UNKNOWN",
      durationMs: 0,
      hasContent: false,
      jsonParsed: false,
      schemaValid: false,
      final: false,
    };

    let outcome: AttemptOutcome<T>;
    try {
      const timedOut = new Promise<AttemptOutcome<T>>((resolve) => {
        if (controller.signal.aborted) {
          resolve(timeoutFailure());
          return;
        }
        controller.signal.addEventListener("abort", () => resolve(timeoutFailure()), { once: true });
      });
      outcome = await Promise.race([
        attemptOnce(activeProviders[step.provider], step, options, controller.signal),
        timedOut,
      ]);
    } finally {
      clearTimeout(timeout);
      diagnostic.durationMs = Date.now() - startedAt;
    }

    if (outcome.ok) {
      diagnostic.final = true;
      diagnostic.schemaValid = true;
      diagnostic.jsonParsed = true;
      diagnostic.hasContent = true;
      diagnostics.push(diagnostic);
      return {
        data: outcome.data,
        engine: step.provider,
        provider: step.provider,
        model: step.model,
        attempts: attemptCount,
        diagnostics,
      };
    }

    diagnostic.status = outcome.status;
    diagnostic.category = outcome.code;
    diagnostic.hasContent = outcome.hasContent;
    diagnostic.jsonParsed = outcome.jsonParsed;
    diagnostics.push(diagnostic);
    lastError = outcome.status === null ? outcome.code : `${outcome.code} (${outcome.status})`;

    console.warn("AI attempt failed", {
      requestId,
      provider: step.provider,
      model: step.model,
      attempt: attemptCount,
      status: outcome.status,
      category: outcome.code,
      durationMs: diagnostic.durationMs,
      hasContent: outcome.hasContent,
      jsonParsed: outcome.jsonParsed,
      retryable: outcome.retryable,
      message: outcome.message.slice(0, 200),
    });

    if (!outcome.retryable) {
      abandoned.add(step.provider);
    }

    const structuredRetry =
      outcome.retryable &&
      (outcome.code === "json_validate_failed" || outcome.code === "json_schema_validation_failed") &&
      index === plan.length - 1 &&
      !structuredRetried.has(step.provider);
    if (structuredRetry) {
      structuredRetried.add(step.provider);
      plan.push({ provider: step.provider, model: step.model });
    }

    const next = nextEligibleStep(plan, index, abandoned);
    if (next && outcome.retryable && next.provider === step.provider) {
      await wait(backoffDelay(attemptCount, outcome.retryAfterMs));
    }
  }

  throw new LlmUnavailableError(
    `No AI provider returned usable JSON (${lastError}).`,
    attemptCount,
    diagnostics,
  );
}

export const geminiModels = {
  primary: config.GEMINI_MODEL,
  fallback: config.GEMINI_FALLBACK_MODEL,
};

export const providerModels = {
  primaryProvider: config.AI_PRIMARY_PROVIDER,
  fallbackProvider: config.AI_FALLBACK_PROVIDER,
  primary: activePrimaryModel,
  fallback: activeFallbackModel,
};
