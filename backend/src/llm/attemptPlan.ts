import { config, fallbackModelFor, modelFor, providerConfigured } from "../config.js";
import type { AiProvider } from "../types.js";
import type { AttemptStep } from "./attemptTypes.js";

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

export function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function backoffDelay(attempt: number, retryAfterMs: number | null): number {
  const exponential = Math.min(maxBackoffMs, 500 * 2 ** Math.min(4, Math.max(0, attempt - 1)));
  const jittered = exponential * (0.7 + Math.random() * 0.6);
  return Math.round(Math.min(maxRetryAfterMs, retryAfterMs ?? jittered));
}

export function nextEligibleStep(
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
