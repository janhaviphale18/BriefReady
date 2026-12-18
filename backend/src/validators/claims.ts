import type { Claim, ClaimDraft, ClaimScope, ClaimStatus, Engine } from "../types.js";
import { locateQuote } from "../domain/text.js";

const hedgePattern =
  /\b(maybe|might|possibly|perhaps|probably|ideally|soon|asap|later|eventually|sometime|some|a few|roughly|around|not sure|unsure|flexible|nice|modern|simple|clean|professional|creative|friendly|better|yet)\b|\babout\s+(?:\d|a\s+(?:week|month|year|day)|an?\s+(?:hour|week|month|year)|one|two|three|four|five|six|seven|eight|nine|ten)\b|\?/i;
const negationPattern =
  /\b(no|not|never|without|don't|do not|doesn't|does not|won't|will not|can't|cannot|isn't|is not|aren't|are not|exclude|excluded|remove|removed|don't need|do not need|no longer)\b/i;
const deferPattern = /\b(later|later phase|phase two|phase 2|next year|postpone|postponed|defer|deferred|after launch|eventually)\b/i;
const camelPattern = /[a-z][A-Z]/;
const rawKeyPattern = /^[a-z0-9]+(?:[-_][a-z0-9]+)+$/;

function humanise(value: string): string {
  const words = value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!words) return "Scope item";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function safeTitle(title: string, category: string): string {
  const trimmed = title.trim();
  if (!trimmed || camelPattern.test(trimmed) || rawKeyPattern.test(trimmed)) return humanise(category);
  return trimmed.slice(0, 120);
}

function safeCategory(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "other";
}

function claimId(category: string, start: number, end: number, quote: string): string {
  let hash = 2166136261;
  const input = `${category}:${start}:${end}:${quote}`;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `claim_${(hash >>> 0).toString(36)}`;
}

export function guardedStatus(draft: ClaimDraft, quote: string): {
  status: ClaimStatus;
  scope: ClaimScope;
  warning: string | null;
} {
  const scope = draft.scope ?? "unspecified";
  const hedged = hedgePattern.test(quote);
  const negated = negationPattern.test(quote);
  const partialListPattern = /\b(at least|such as|for example|including|etc\.?|and so on|or similar|a few)\b/i;
  const notDecidedPattern = /\b(not decided|undecided|to be decided|tbd|haven't decided|have not decided|still deciding|whether)\b/i;
  const beforeDatePattern = /\bbefore\s+(?:the\s+)?(?:season|summer|winter|spring|autumn|fall|christmas|easter|next|end of)\b/i;
  if (draft.status === "excluded") {
    if (!negated) return { status: "open", scope, warning: "Exclusion needs explicit negative wording." };
    return { status: "excluded", scope: "unspecified", warning: null };
  }
  if (draft.status === "deferred") {
    if (!deferPattern.test(quote)) {
      return { status: "open", scope, warning: "Deferral needs explicit later wording." };
    }
    return { status: "deferred", scope: "later", warning: null };
  }
  if (draft.status === "stated") {
    if (negated) return { status: "open", scope, warning: "Negated wording is not a confirmed statement." };
    if (hedged) return { status: "open", scope, warning: "Hedged wording stays open." };
    if (notDecidedPattern.test(quote)) return { status: "open", scope, warning: "Undecided wording stays open." };
    if (partialListPattern.test(quote)) return { status: "open", scope, warning: "Partial list wording stays open." };
    if (beforeDatePattern.test(quote)) return { status: "open", scope, warning: "Relative deadline wording stays open." };
    if (scope === "later") return { status: "deferred", scope, warning: null };
    return { status: "stated", scope, warning: null };
  }
  if (notDecidedPattern.test(quote)) return { status: "open", scope, warning: null };
  return { status: "open", scope: hedged ? "unspecified" : scope, warning: null };
}

export function validateClaims(
  source: string,
  drafts: ClaimDraft[],
  engine: Engine,
  sourceKind: Claim["source"],
  _at: string,
): { claims: Claim[]; warnings: string[] } {
  const claims: Claim[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  for (const draft of drafts) {
    const category = safeCategory(draft.category);
    const located = draft.quote.trim() ? locateQuote(source, draft.quote) : null;
    if (!located) {
      warnings.push(`Dropped "${safeTitle(draft.title, category)}": quote was not found in the source.`);
      continue;
    }
    const value = (draft.value.trim() || located.text).slice(0, 300);
    const guard = guardedStatus({ ...draft, category }, located.text);
    const id = claimId(category, located.start, located.end, located.text);
    if (seen.has(id)) continue;
    seen.add(id);
    if (guard.warning) warnings.push(`${safeTitle(draft.title, category)}: ${guard.warning}`);
    claims.push({
      id,
      category,
      title: safeTitle(draft.title, category),
      quote: located.text,
      start: located.start,
      end: located.end,
      status: guard.status,
      scope: guard.scope,
      value,
      ...(draft.normalised ? { normalised: draft.normalised.slice(0, 80) } : {}),
      ...(draft.relatesToDecision ? { relatesToDecision: safeCategory(draft.relatesToDecision) } : {}),
      reason: (draft.reason || `${engine} extraction.`).slice(0, 280),
      source: sourceKind,
    });
  }
  return { claims, warnings };
}

export function analysisNotice(sample: boolean, aiConfigured: boolean): string {
  if (sample) {
    return "Sample request. Rule-based result only, not an AI call on your text. Configure an AI provider to analyse any request.";
  }
  if (!aiConfigured) {
    return "Offline rules mode. No AI provider is configured, so this is rule-based, not AI.";
  }
  return "";
}
