import type { ChangeKind, Engine, OpenItem, Proposal, ScopeChange } from "../types.js";
import { extractFacts } from "./extractFacts.js";
import { locateQuote } from "./text.js";
import { refinementKeys, sameConfirmedValue, supportFor } from "./reconcileSupport.js";
import {
  beforeFor,
  canonical,
  changeKindFor,
  conflictFor,
  excludedKeySet,
  excludedValue,
  titleFor,
  warningsFor,
} from "./reconcileHelpers.js";
import {
  blockedKindFor,
  blockedOpenItem,
  carriedOpenItems,
  deferredOpenItem,
  type BeforeScope,
} from "./replyOpenItems.js";

export { changeKindFor } from "./reconcileHelpers.js";
export { openItemsForFacts } from "./replyOpenItems.js";
export type { BeforeScope } from "./replyOpenItems.js";

export function scopeChangeFromProposal(proposal: Proposal, reply: string, source: Engine): ScopeChange {
  const located = locateQuote(reply, proposal.quote);
  const key = proposal.decisionKey;
  const refinement =
    refinementKeys.has(key) &&
    proposal.before.status === "Confirmed" &&
    proposal.after.status === "Confirmed" &&
    canonical(proposal.before.value) !== canonical(proposal.after.value);
  const contradiction = proposal.before.status === "Excluded" && proposal.after.status === "Confirmed";
  const kind: ChangeKind =
    proposal.after.status === "Deferred"
      ? "deferral"
      : refinement
        ? "modification"
        : changeKindFor(proposal.before.status, proposal.after.status, contradiction, proposal.quote);
  const support = supportFor(key, proposal.after.status, proposal.after.value, proposal.quote);
  return {
    id: crypto.randomUUID(),
    key,
    decisionKey: key,
    title: proposal.title,
    kind,
    before: { status: proposal.before.status, value: proposal.before.value, quote: "" },
    after: { status: proposal.after.status, value: proposal.after.value },
    quote: proposal.quote,
    start: located?.start ?? 0,
    end: located?.end ?? 0,
    reason: proposal.reason,
    warnings: refinement ? [] : proposal.warnings,
    conflict: refinement ? false : proposal.conflict,
    previousQuote: "",
    rejectedPrior: proposal.rejectedPrior,
    source,
    createdAt: proposal.createdAt,
    ...support,
    ...(refinement ? { refinement: true } : {}),
  };
}

export function reconcileReply(
  reply: string,
  before: BeforeScope,
  source: Engine,
): { scopeChanges: ScopeChange[]; openItems: OpenItem[] } {
  const factMap = new Map(before.facts.map((fact) => [fact.key, fact]));
  const requirementMap = new Map(before.requirements.map((item) => [item.decisionKey, item]));
  const excluded = excludedKeySet(before.exclusions);
  const deferred = excludedKeySet(before.deferred);
  const replyFacts = extractFacts(reply, { defaults: false });
  const rejectedPrior = /^\s*no\b/i.test(reply);
  const scopeChanges: ScopeChange[] = [];
  const openItems: OpenItem[] = [];
  const seen = new Set<string>();

  for (const fact of replyFacts) {
    const blocked = blockedKindFor(fact, excluded, deferred);
    if (blocked) {
      openItems.push(blockedOpenItem(fact, blocked.kind, blocked.reason));
      continue;
    }

    let targetKey = fact.key;
    let semanticExclusion = false;
    let prior = beforeFor(fact.key, factMap, requirementMap);
    if (fact.status === "Confirmed" && fact.key === "onlineDeposit" && !factMap.has("onlineDeposit")) {
      const excludedOnline = beforeFor("onlinePayment", factMap, requirementMap);
      if (excludedOnline.status === "Excluded") {
        targetKey = "onlinePayment";
        prior = excludedOnline;
        semanticExclusion = true;
      }
    }
    if (fact.status === "Confirmed" && fact.key === "onlinePayment" && !factMap.has("onlinePayment")) {
      const excludedDeposit = beforeFor("onlineDeposit", factMap, requirementMap);
      if (excludedDeposit.status === "Excluded") {
        targetKey = "onlineDeposit";
        prior = excludedDeposit;
        semanticExclusion = true;
      }
    }
    if (seen.has(targetKey)) continue;
    if (prior.status === fact.status) {
      if (fact.status !== "Confirmed") continue;
      if (sameConfirmedValue(targetKey, prior, fact)) continue;
    }
    if (prior.status === "Missing" && fact.status === "Missing") continue;

    const targetTitle = targetKey === fact.key ? titleFor(fact.key) : titleFor(targetKey);
    const refinement =
      refinementKeys.has(targetKey) &&
      prior.status === "Confirmed" &&
      fact.status === "Confirmed" &&
      !sameConfirmedValue(targetKey, prior, fact);
    const exclusionReversal = prior.status === "Excluded" && fact.status === "Confirmed";
    const conflict = conflictFor(
      prior.status,
      fact.status,
      prior.value,
      fact.value,
      refinement,
      semanticExclusion || exclusionReversal,
    );
    const kind: ChangeKind = refinement
      ? "modification"
      : changeKindFor(prior.status, fact.status, semanticExclusion || exclusionReversal, fact.quote);
    const afterValue =
      fact.status === "Excluded"
        ? excludedValue(targetKey)
        : fact.status === "Deferred"
          ? `${targetTitle} deferred`
          : fact.value;
    const support = supportFor(targetKey, fact.status, afterValue, fact.quote);
    seen.add(targetKey);
    scopeChanges.push({
      id: crypto.randomUUID(),
      key: targetKey,
      decisionKey: targetKey === fact.key ? fact.decisionKey : targetKey,
      title: targetTitle,
      kind,
      before: { status: prior.status, value: prior.value, quote: prior.quote },
      after: { status: fact.status, value: afterValue },
      quote: fact.quote,
      start: fact.start,
      end: fact.end,
      reason: fact.reason,
      warnings: warningsFor(conflict, prior.value, fact.status, fact.quote, rejectedPrior),
      conflict,
      previousQuote: prior.quote,
      rejectedPrior,
      source,
      createdAt: new Date().toISOString(),
      ...support,
      ...(fact.normalised ? { normalised: fact.normalised } : {}),
      ...(refinement ? { refinement: true } : {}),
    });
    if (fact.status === "Deferred") openItems.push(deferredOpenItem(fact));
  }

  const changed = new Set(scopeChanges.map((change) => change.key));
  openItems.push(...carriedOpenItems(before, changed, openItems.length));
  return { scopeChanges, openItems };
}
