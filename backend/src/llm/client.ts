import { randomUUID } from "node:crypto";
import { activeFallbackModel, activePrimaryModel, config } from "../config.js";
import type { AiProvider } from "../types.js";
import { attemptOnce, timeoutFailure } from "./attempt.js";
import { backoffDelay, buildAttemptPlan, nextEligibleStep, wait } from "./attemptPlan.js";
import type { AttemptOutcome, AttemptStep, GenerateOptions } from "./attemptTypes.js";
import { providers, type ProviderAdapter } from "./providers.js";

export type { AttemptStep, GenerateOptions } from "./attemptTypes.js";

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

export { buildAttemptPlan };
