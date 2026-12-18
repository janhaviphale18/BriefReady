import type { Status, SupportLevel, SupportSource } from "../types.js";
import { matchDatePhrase } from "./factText.js";
import { deterministicSupport } from "./support.js";

export const refinementKeys = new Set(["launch", "reviewDate", "promotionDate", "style"]);

const dateKeys = new Set(["launch", "reviewDate", "promotionDate"]);

export function dateNormalised(
  key: string,
  normalised: string | undefined,
  value: string,
  quote: string,
): string | null {
  if (!dateKeys.has(key)) return null;
  const direct = normalised?.trim();
  if (direct) return direct.toLowerCase();
  const matched = matchDatePhrase(quote)?.normalised ?? matchDatePhrase(value)?.normalised;
  return matched?.toLowerCase() ?? null;
}

export function sameConfirmedValue(
  key: string,
  prior: { normalised?: string; value: string; quote: string },
  fact: { normalised?: string; value: string; quote: string },
): boolean {
  const priorDate = dateNormalised(key, prior.normalised, prior.value, prior.quote);
  const nextDate = dateNormalised(key, fact.normalised, fact.value, fact.quote);
  if (priorDate && nextDate) return priorDate === nextDate;
  return prior.value.trim().toLowerCase() === fact.value.trim().toLowerCase();
}

export function supportFor(
  key: string,
  status: Status,
  value: string,
  quote: string,
): { support: SupportLevel; supportSource: SupportSource } {
  return deterministicSupport(key, status, value, quote);
}
