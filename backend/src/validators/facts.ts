import type { Requirement, ScopeFact } from "../types.js";
import type { AnalysisDraft } from "../schemas/index.js";
import { factByKey } from "../domain/factCatalog.js";
import { deterministicSupport } from "../domain/support.js";
import { humanizeKey, titleCaseWords } from "../domain/factText.js";
import { hasHedge, hasNegation, locateQuote, slug } from "../domain/text.js";

function isDeferralQuote(quote: string): boolean {
  return /\b(defer|deferred|deferring|postpone|postponed|hold off|next phase|later|not now|not yet|revisit|wait until|after (?:the )?launch|phase (?:two|2)|come back to|park it|shelve)\b/i.test(
    quote,
  );
}

export function statusAfterQuoteCheck(
  status: Requirement["status"],
  quote: string,
): { status: Requirement["status"]; note: string } {
  if (status === "Confirmed" && hasHedge(quote)) {
    return { status: "Unclear", note: "Hedged wording cannot be confirmed." };
  }
  if (status === "Confirmed" && hasNegation(quote)) {
    return { status: "Unclear", note: "A negated statement cannot confirm a requirement." };
  }
  if (status === "Excluded" && !hasNegation(quote) && !/\b(exclude|remove|out of scope|not included)\b/i.test(quote)) {
    return { status: "Unclear", note: "An exclusion needs explicit negative wording." };
  }
  if (status === "Deferred" && !isDeferralQuote(quote)) {
    return { status: "Unclear", note: "A deferral needs explicit later or deferred wording." };
  }
  return { status, note: "" };
}

export function validateFacts(
  request: string,
  facts: AnalysisDraft["facts"],
  source: Requirement["source"] = "request",
): ScopeFact[] {
  const result: ScopeFact[] = [];
  for (const fact of facts ?? []) {
    const located = fact.quote ? locateQuote(request, fact.quote) : null;
    if (fact.status !== "Missing" && !located) continue;
    const quote = located?.text ?? "";
    const checked = statusAfterQuoteCheck(fact.status, quote);
    const definition = factByKey.get(fact.key);
    const title = fact.title?.trim() || definition?.title || humanizeKey(fact.key);
    const baseValue =
      checked.status === "Missing"
        ? "Not decided"
        : checked.status === "Excluded"
          ? fact.value.trim() || definition?.value(quote) || `No ${title.toLowerCase()}`
          : checked.status === "Deferred"
            ? fact.value.trim() || `${title} deferred`
            : checked.status === "Unclear"
              ? fact.value.trim() || definition?.value(quote) || `${title} not decided`
              : definition?.value(quote) || fact.value.trim() || titleCaseWords(title);
    const value = baseValue.slice(0, 180);
    const support = deterministicSupport(fact.key, checked.status, value, quote);
    result.push({
      id: `fact-${slug(fact.key)}-${result.length}`,
      key: fact.key,
      decisionKey: fact.decisionKey ?? definition?.decisionKey ?? fact.key,
      title,
      value,
      status: checked.status,
      quote,
      start: located?.start ?? 0,
      end: located?.end ?? 0,
      reason:
        checked.note ||
        fact.reason ||
        (checked.status === "Confirmed"
          ? "A clear statement supports this."
          : "The request does not state a definite outcome."),
      source,
      ...(fact.normalised !== undefined ? { normalised: fact.normalised } : {}),
      ...(fact.refinement ? { refinement: true } : {}),
      support: support.support,
      supportSource: support.supportSource,
    });
    if (result.length >= 50) break;
  }
  return result;
}

export function mergeFacts(base: ScopeFact[], extra: ScopeFact[]): ScopeFact[] {
  const merged = [...base];
  const keys = new Set(base.map((fact) => fact.key));
  for (const fact of extra) {
    if (keys.has(fact.key)) continue;
    merged.push(fact);
    keys.add(fact.key);
    if (merged.length >= 50) break;
  }
  return merged;
}
