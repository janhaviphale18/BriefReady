import type { Status, SupportLevel, SupportSource } from "../types.js";

export type { SupportLevel, SupportSource } from "../types.js";

export interface SupportResult {
  support: SupportLevel;
  supportSource: SupportSource;
}

const stopWords = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "for",
  "of",
  "to",
  "in",
  "on",
  "at",
  "is",
  "are",
  "be",
  "will",
  "should",
  "must",
  "can",
  "with",
  "by",
  "from",
  "as",
  "this",
  "that",
  "it",
  "we",
  "our",
  "you",
  "your",
  "they",
  "their",
  "customer",
  "customers",
  "client",
  "website",
  "site",
  "no",
  "not",
  "deferred",
  "still",
  "open",
]);

const hedgePattern =
  /\b(maybe|might|possibly|perhaps|probably|ideally|not sure|unsure|uncertain|tbd|to be decided|undecided|still to decide|whether|soon|asap|flexible)\b|\?/i;

const deferralPattern = /\b(later|not now|next phase|defer|deferred|postpone|postponed|revisit|come back|future|eventually|after launch)\b/i;

const negationPattern =
  /\b(no|not|never|don't|don’t|do not|doesn't|does not|won't|will not|can't|cannot|isn't|is not|aren't|are not|exclude|excluded|remove|removed|out of scope)\b/i;

const openStatementPattern =
  /\b(not decided|haven't decided|have not decided|not sure|not finalised|not finalized|still undecided|undecided|open question|to be confirmed)\b/i;

const qualitativeStyleKeys = new Set(["style"]);

const words = (value: string): string[] =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((word) => word.length > 1 && !stopWords.has(word))
    .map((word) => {
      const singular = word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
      return singular.length > 5 && singular.endsWith("ing") ? singular.slice(0, -3) : singular;
    });

function overlap(left: string, right: string): number {
  const target = new Set(words(right));
  return words(left).filter((word) => target.has(word)).length;
}

function hasRelevantOverlap(value: string, quote: string): boolean {
  const valueWords = words(value);
  if (valueWords.length === 0) return true;
  return overlap(value, quote) > 0;
}

export function deterministicSupport(
  key: string,
  status: Status,
  value: string,
  quote: string,
): SupportResult {
  if (status === "Missing" || !quote.trim()) {
    return {
      support: status === "Missing" ? "unchecked" : "contradicted",
      supportSource: status === "Missing" ? "none" : "rules",
    };
  }
  if (status === "Excluded") {
    const supported = negationPattern.test(quote) && hasRelevantOverlap(value.replace(/^no\s+/i, ""), quote);
    return { support: supported ? "supported" : "contradicted", supportSource: "rules" };
  }
  if (status === "Deferred") {
    const supported = deferralPattern.test(quote) && hasRelevantOverlap(value, quote);
    return { support: supported ? "supported" : "contradicted", supportSource: "rules" };
  }
  if (status === "Unclear") {
    const supported =
      (hedgePattern.test(quote) || openStatementPattern.test(quote) || deferralPattern.test(quote)) &&
      hasRelevantOverlap(value, quote);
    return { support: supported ? "supported" : "unclear", supportSource: "rules" };
  }
  if (openStatementPattern.test(quote)) return { support: "contradicted", supportSource: "rules" };
  if (negationPattern.test(quote) && !qualitativeStyleKeys.has(key)) {
    return { support: "contradicted", supportSource: "rules" };
  }
  if (!qualitativeStyleKeys.has(key) && hedgePattern.test(quote)) {
    return { support: "unclear", supportSource: "rules" };
  }
  if (/\bby\b/i.test(value) && /\bbefore\b/i.test(quote) && !/\bby\b/i.test(quote)) {
    return { support: "contradicted", supportSource: "rules" };
  }
  if (!hasRelevantOverlap(value, quote)) {
    return { support: "contradicted", supportSource: "rules" };
  }
  return { support: "supported", supportSource: "rules" };
}
