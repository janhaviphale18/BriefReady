import type {
  ChangeKind,
  DecisionKey,
  Engine,
  OpenItem,
  Proposal,
  ScopeChange,
  ScopeFact,
  Status,
} from "../types.js";
import type { ReplyRequest } from "../schemas/index.js";
import { decisionByKey } from "./decisions.js";
import { extractFacts } from "./extractFacts.js";
import { factByKey, legacyGroupKey } from "./factCatalog.js";
import { locateQuote } from "./text.js";

export interface BeforeScope {
  facts: ScopeFact[];
  requirements: ReplyRequest["requirements"];
  exclusions: string[];
  deferred: string[];
}

function normalizeKeys(values: string[]): Set<string> {
  return new Set(values.map((value) => value.replace(/\s+/g, " ").trim().toLowerCase()));
}

const deferralPattern =
  /\b(defer|deferring|deferred|postpone|postponed|hold off|push (?:it |this )?back|not now|next phase|phase (?:two|2)|revisit|come back to|park it|shelve|wait until|once we know|after (?:the )?launch)\b/i;
const laterPattern =
  /\b(decide|discuss|confirm|settle|agree|work (?:it |this )?out|revisit|come back)\b[^.!?\n]{0,40}\b(later|next (?:phase|round|stage|time))\b/i;

export function changeKindFor(
  beforeStatus: Status,
  afterStatus: Status,
  conflict: boolean,
  quote: string,
): ChangeKind {
  if (deferralPattern.test(quote) || laterPattern.test(quote)) return "deferral";
  if (beforeStatus === "Missing") return "addition";
  if (afterStatus === "Excluded") return "removal";
  if (conflict) return "contradiction";
  return "modification";
}

function titleFor(key: string): string {
  return factByKey.get(key)?.title ?? decisionByKey.get(key as DecisionKey)?.title ?? key;
}

function excludedValue(key: string): string {
  switch (key) {
    case "onlinePayment":
      return "No online payment";
    case "booking":
      return "No online booking";
    case "ordering":
      return "No online ordering";
    case "accounts":
      return "No customer accounts";
    case "notifications":
      return "No automatic notifications";
    case "cancellation":
      return "No customer cancellation";
    case "updates":
      return "No update service";
    case "hosting":
      return "Hosting not required";
    case "domain":
      return "No domain work";
    case "contact":
      return "No contact form";
    case "privacy":
      return "No privacy or legal pages";
    case "placeholders":
      return "No placeholder content";
    default:
      return `No ${titleFor(key).toLowerCase()}`;
  }
}

function beforeFor(
  key: string,
  facts: Map<string, ScopeFact>,
  requirements: Map<string, ReplyRequest["requirements"][number]>,
): { status: Status; value: string; quote: string } {
  const direct = facts.get(key);
  if (direct) return { status: direct.status, value: direct.value, quote: direct.quote };
  const legacy = legacyGroupKey(key);
  const fromFacts = legacy ? [...facts.values()].find((fact) => fact.decisionKey === legacy) : undefined;
  if (fromFacts) return { status: fromFacts.status, value: fromFacts.value, quote: fromFacts.quote };
  const requirement = legacy ? requirements.get(legacy) : undefined;
  if (requirement) return { status: requirement.status, value: requirement.value, quote: "" };
  return { status: "Missing", value: "Not decided", quote: "" };
}

export function scopeChangeFromProposal(
  proposal: Proposal,
  reply: string,
  source: Engine,
): ScopeChange {
  const located = locateQuote(reply, proposal.quote);
  const key = proposal.decisionKey;
  return {
    id: crypto.randomUUID(),
    key,
    decisionKey: key,
    title: proposal.title,
    kind: changeKindFor(proposal.before.status, proposal.after.status, proposal.conflict, proposal.quote),
    before: { status: proposal.before.status, value: proposal.before.value, quote: "" },
    after: { status: proposal.after.status, value: proposal.after.value },
    quote: proposal.quote,
    start: located?.start ?? 0,
    end: located?.end ?? 0,
    reason: proposal.reason,
    warnings: proposal.warnings,
    conflict: proposal.conflict,
    previousQuote: "",
    rejectedPrior: proposal.rejectedPrior,
    source,
    createdAt: proposal.createdAt,
  };
}

export function reconcileReply(
  reply: string,
  before: BeforeScope,
  source: Engine,
): { scopeChanges: ScopeChange[]; openItems: OpenItem[] } {
  const factMap = new Map(before.facts.map((fact) => [fact.key, fact]));
  const requirementMap = new Map(before.requirements.map((item) => [item.decisionKey, item]));
  const excluded = normalizeKeys(before.exclusions);
  const deferred = normalizeKeys(before.deferred);
  const replyFacts = extractFacts(reply, { defaults: false });
  const rejectedPrior = /^\s*no\b/i.test(reply);
  const scopeChanges: ScopeChange[] = [];
  const openItems: OpenItem[] = [];
  const seen = new Set<string>();

  for (const fact of replyFacts) {
    const legacy = legacyGroupKey(fact.key);
    const blocked =
      excluded.has(fact.key.toLowerCase()) ||
      (legacy ? excluded.has(legacy.toLowerCase()) : false) ||
      excluded.has(fact.title.toLowerCase());
    if (blocked) {
      openItems.push({
        key: fact.key,
        decisionKey: fact.decisionKey,
        title: fact.title,
        kind: "exclusion_conflict",
        status: fact.status,
        quote: fact.quote,
        reason: `The reply mentions ${fact.title.toLowerCase()}, but you marked it excluded. Confirm before reopening it.`,
      });
      continue;
    }
    if (
      deferred.has(fact.key.toLowerCase()) ||
      (legacy ? deferred.has(legacy.toLowerCase()) : false) ||
      deferred.has(fact.title.toLowerCase())
    ) {
      openItems.push({
        key: fact.key,
        decisionKey: fact.decisionKey,
        title: fact.title,
        kind: "deferred",
        status: "Unclear",
        quote: fact.quote,
        reason: "You deferred this decision. The reply is kept without changing the graph.",
      });
      continue;
    }
    if (seen.has(fact.key)) continue;
    seen.add(fact.key);
    const prior = beforeFor(fact.key, factMap, requirementMap);
    const afterStatus = fact.status;
    const afterValue = afterStatus === "Excluded" ? excludedValue(fact.key) : fact.value;
    const conflict =
      (prior.status === "Confirmed" &&
        (afterStatus === "Excluded" ||
          (afterStatus === "Confirmed" && prior.value.trim().toLowerCase() !== afterValue.trim().toLowerCase()))) ||
      (prior.status === "Excluded" && afterStatus === "Confirmed");
    const warnings: string[] = [];
    if (conflict) {
      warnings.push(
        `This conflicts with the confirmed value "${prior.value}". Nothing is overwritten until you approve.`,
      );
    }
    if (afterStatus === "Unclear") {
      warnings.push("Hedged or incomplete wording keeps this open. Ask a follow-up question.");
    }
    if (afterStatus !== "Excluded" && /\b(out of scope|not included|drop)\b/i.test(fact.quote)) {
      warnings.push("An exclusion needs explicit negative wording. This has been kept open.");
    }
    if (rejectedPrior) {
      warnings.push("The reply opens by rejecting something. Confirm exactly what was rejected before counting it as settled.");
    }
    scopeChanges.push({
      id: crypto.randomUUID(),
      key: fact.key,
      decisionKey: fact.decisionKey,
      title: fact.title,
      kind: changeKindFor(prior.status, afterStatus, conflict, fact.quote),
      before: { status: prior.status, value: prior.value, quote: prior.quote },
      after: { status: afterStatus, value: afterValue },
      quote: fact.quote,
      start: fact.start,
      end: fact.end,
      reason: fact.reason,
      warnings,
      conflict,
      previousQuote: prior.quote,
      rejectedPrior,
      source,
      createdAt: new Date().toISOString(),
    });
  }

  const changed = new Set(scopeChanges.map((change) => change.key));
  const excludedKeys = new Set(before.exclusions.map((value) => value.toLowerCase()));
  for (const fact of before.facts) {
    if (openItems.length >= 12) break;
    if (changed.has(fact.key) || excludedKeys.has(fact.key.toLowerCase())) continue;
    if (fact.status !== "Unclear" && fact.status !== "Missing") continue;
    if (before.deferred.some((value) => value.toLowerCase() === fact.key.toLowerCase())) continue;
    openItems.push({
      key: fact.key,
      decisionKey: fact.decisionKey,
      title: fact.title,
      kind: fact.status === "Missing" ? "missing" : "open",
      status: fact.status,
      quote: fact.quote,
      reason: fact.reason,
    });
  }

  return { scopeChanges, openItems };
}
