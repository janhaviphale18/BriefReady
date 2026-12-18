import type { DecisionKey, OpenItem, Proposal, ScopeChange, ScopeFact } from "../types.js";
import type { ReplyRequest } from "../schemas/index.js";
import { decisionByKey } from "./decisions.js";
import { extractFacts } from "./extractFacts.js";
import { valueForDecision } from "./decisionValues.js";
import { reconcileReply, type BeforeScope } from "./replyReconcile.js";
import { buildProposal } from "../validators/proposal.js";

export function legacyKeyForAtomic(key: string): DecisionKey | null {
  if (decisionByKey.has(key as DecisionKey)) return key as DecisionKey;
  switch (key) {
    case "onlinePayment":
    case "paymentMethod":
    case "onlineDeposit":
      return "payment";
    case "writtenContent":
    case "classDescriptions":
    case "classOfferings":
      return "content";
    case "admin":
    case "maintenance":
    case "adminPlatform":
      return "updates";
    case "delivery":
    case "shop":
      return "ordering";
    case "domain":
    case "domainPurchase":
      return "hosting";
    case "bookingMethod":
    case "classSchedule":
      return "booking";
    case "designDetails":
      return "style";
    default:
      return null;
  }
}

export interface ReplyDetails {
  facts: ScopeFact[];
  scopeChanges: ScopeChange[];
  openItems: OpenItem[];
  proposals: Proposal[];
}

function contextFactKeys(values: Array<string | { key: string; title?: string }> | undefined): string[] {
  const keys: string[] = [];
  for (const value of values ?? []) {
    if (typeof value === "string") {
      keys.push(value);
    } else {
      keys.push(value.key);
      if (value.title) keys.push(value.title);
    }
  }
  return keys;
}

export function replyBefore(current: ReplyRequest["requirements"], context?: ReplyRequest["context"]): BeforeScope {
  const contextFacts: ScopeFact[] = (context?.facts ?? []).map((fact) => ({
    id: fact.key,
    key: fact.key,
    decisionKey: fact.decisionKey ?? fact.key,
    title: fact.title ?? fact.key,
    value: fact.value,
    status: fact.status,
    quote: fact.quote ?? "",
    start: fact.start ?? 0,
    end: fact.end ?? 0,
    reason: fact.reason ?? "",
    source: "request" as const,
    ...(fact.normalised ? { normalised: fact.normalised } : {}),
  }));
  return {
    facts: contextFacts,
    requirements: current,
    exclusions: contextFactKeys(context?.exclusions),
    deferred: contextFactKeys(context?.deferred),
  };
}

export function readReplyDetails(
  reply: string,
  current: ReplyRequest["requirements"],
  context?: ReplyRequest["context"],
): ReplyDetails {
  const before = replyBefore(current, context);
  const reconciled = reconcileReply(reply, before, "rules");
  const currentByKey = new Map(current.map((item) => [item.decisionKey, item]));
  const proposals: Proposal[] = [];
  const usedLegacy = new Set<DecisionKey>();
  for (const change of reconciled.scopeChanges) {
    const legacyKey = legacyKeyForAtomic(change.key);
    if (!legacyKey || usedLegacy.has(legacyKey)) continue;
    const decision = decisionByKey.get(legacyKey);
    if (!decision) continue;
    const prior = currentByKey.get(legacyKey);
    const beforeStatus = change.before.status === "Missing" ? (prior?.status ?? "Missing") : change.before.status;
    const beforeValue = change.before.status === "Missing" ? (prior?.value ?? "Not decided") : change.before.value;
    const proposalStatus: Proposal["after"]["status"] =
      change.after.status === "Deferred" ? "Unclear" : change.after.status;
    const afterValue =
      change.after.value.trim() || valueForDecision(legacyKey, change.quote, proposalStatus);
    const proposal = buildProposal({
      decisionKey: legacyKey,
      title: decision.title,
      before: { status: beforeStatus, value: beforeValue },
      afterStatus: proposalStatus,
      afterValue,
      quote: change.quote,
      reason:
        change.after.status === "Confirmed"
          ? "The client's reply states this directly."
          : change.after.status === "Excluded"
            ? "The reply explicitly rules this out."
            : change.after.status === "Deferred"
              ? "The reply defers this decision."
              : "The reply is hedged or incomplete.",
      rejectedPrior: change.rejectedPrior,
      source: "rules",
    });
    proposals.push(
      change.refinement
        ? { ...proposal, warnings: change.warnings, conflict: change.conflict, refinement: true }
        : proposal,
    );
    usedLegacy.add(legacyKey);
    if (proposals.length >= 8) break;
  }
  const facts = extractFacts(reply, { defaults: false });
  return { facts, scopeChanges: reconciled.scopeChanges, openItems: reconciled.openItems, proposals };
}

export function readReplyRules(reply: string, current: ReplyRequest["requirements"]): Proposal[] {
  return readReplyDetails(reply, current).proposals;
}
