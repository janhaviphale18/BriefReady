import type { ChangeKind, ScopeFact, Status } from "../types.js";
import type { ReplyRequest } from "../schemas/index.js";
import { decisionByKey } from "./decisions.js";
import { factByKey, legacyGroupKey } from "./factCatalog.js";

export function titleFor(key: string): string {
  return factByKey.get(key)?.title ?? decisionByKey.get(key as never)?.title ?? titleFromKey(key);
}

function titleFromKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function excludedValue(key: string): string {
  switch (key) {
    case "onlinePayment":
      return "No online payment";
    case "onlineDeposit":
      return "No online deposit";
    case "booking":
      return "No online booking";
    case "ordering":
      return "No online ordering";
    case "shop":
      return "No online shop";
    case "accounts":
      return "No customer accounts";
    case "notifications":
      return "No automatic notifications";
    case "cancellation":
      return "No customer cancellation";
    case "updates":
      return "No update service";
    case "maintenance":
      return "No maintenance";
    case "hosting":
      return "Hosting not required";
    case "domain":
      return "No domain work";
    case "domainPurchase":
      return "No new domain purchase";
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

export function beforeFor(
  key: string,
  facts: Map<string, ScopeFact>,
  requirements: Map<string, ReplyRequest["requirements"][number]>,
): { status: Status; value: string; quote: string; normalised?: string } {
  const direct = facts.get(key);
  if (direct) {
    return {
      status: direct.status,
      value: direct.value,
      quote: direct.quote,
      ...(direct.normalised ? { normalised: direct.normalised } : {}),
    };
  }
  const legacy = legacyGroupKey(key);
  const fromFacts = legacy ? [...facts.values()].find((fact) => fact.decisionKey === legacy) : undefined;
  if (fromFacts) {
    return {
      status: fromFacts.status,
      value: fromFacts.value,
      quote: fromFacts.quote,
      ...(fromFacts.normalised ? { normalised: fromFacts.normalised } : {}),
    };
  }
  const requirement = legacy ? requirements.get(legacy) : undefined;
  if (requirement) return { status: requirement.status, value: requirement.value, quote: "" };
  return { status: "Missing", value: "Not decided", quote: "" };
}

export function excludedKeySet(values: string[]): Set<string> {
  return new Set(values.map((value) => value.replace(/\s+/g, " ").trim().toLowerCase()));
}

export function blockedBy(set: Set<string>, key: string, title: string): boolean {
  return set.has(key.toLowerCase()) || set.has(title.toLowerCase());
}

export function exclusionConflictReason(title: string): string {
  return `The reply mentions ${title.toLowerCase()}, but you marked it excluded. Confirm before reopening it.`;
}

export function canonical(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.!?,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function conflictFor(
  priorStatus: Status,
  factStatus: Status,
  priorValue: string,
  factValue: string,
  refinement: boolean,
  semantic: boolean,
): boolean {
  if (semantic) return true;
  if (refinement) return false;
  if (priorStatus !== "Confirmed") return false;
  if (factStatus === "Excluded") return true;
  return factStatus === "Confirmed" && canonical(priorValue) !== canonical(factValue);
}

export function warningsFor(
  conflict: boolean,
  priorValue: string,
  factStatus: Status,
  quote: string,
  rejectedPrior: boolean,
): string[] {
  const warnings: string[] = [];
  if (conflict) {
    warnings.push(`This conflicts with the confirmed value “${priorValue}”. Nothing is overwritten until you approve.`);
  }
  if (factStatus === "Unclear") {
    warnings.push("Hedged or incomplete wording keeps this open. Ask a follow-up question.");
  }
  if (factStatus === "Deferred") {
    warnings.push("This is deferred. It stays open instead of being settled.");
  }
  if (
    factStatus === "Excluded" &&
    !/\b(no|not|never|don't|don’t|do not|won't|will not|isn't|is not|without|exclude)\b/i.test(quote)
  ) {
    warnings.push("An exclusion needs explicit negative wording. This has been kept open.");
  }
  if (rejectedPrior) {
    warnings.push("The reply opens by rejecting something. Confirm exactly what was rejected before counting it as settled.");
  }
  return warnings;
}

export function isClarification(fact: ScopeFact): boolean {
  return fact.status === "Unclear" && /outcome not stated|outcome is not stated/i.test(`${fact.value} ${fact.reason}`);
}

const deferralPattern =
  /\b(defer|deferring|deferred|postpone|postponed|hold off|push (?:it |this )?back|not now|not yet|next phase|phase (?:two|2)|revisit|come back to|park it|shelve|wait until|later|after (?:the )?launch)\b/i;
const laterPattern =
  /\b(decide|discuss|confirm|settle|agree|work (?:it |this )?out|revisit|come back)\b[^.!?\n]{0,40}\b(later|next (?:phase|round|stage|time))\b/i;

export function changeKindFor(
  beforeStatus: Status,
  afterStatus: Status,
  contradiction: boolean,
  quote: string,
): ChangeKind {
  if (afterStatus === "Deferred") return "deferral";
  if (beforeStatus === "Excluded" && afterStatus === "Confirmed") return "contradiction";
  if (contradiction) return "contradiction";
  if (beforeStatus === "Missing") return "addition";
  if (afterStatus === "Excluded") return "removal";
  if (deferralPattern.test(quote) || laterPattern.test(quote)) return "deferral";
  return "modification";
}
