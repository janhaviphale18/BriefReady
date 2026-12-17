import type {
  ChangeKind,
  Engine,
  OpenItem,
  Proposal,
  ScopeChange,
  ScopeFact,
} from "../types.js";
import type { ReplyRequest } from "../schemas/index.js";
import { extractFacts } from "./extractFacts.js";
import { locateQuote } from "./text.js";
import { refinementKeys, supportFor } from "./reconcileSupport.js";
import {
  beforeFor,
  blockedBy,
  canonical,
  changeKindFor,
  conflictFor,
  excludedKeySet,
  excludedValue,
  exclusionConflictReason,
  isClarification,
  titleFor,
  warningsFor,
} from "./reconcileHelpers.js";

export { changeKindFor } from "./reconcileHelpers.js";

export interface BeforeScope {
  facts: ScopeFact[];
  requirements: ReplyRequest["requirements"];
  exclusions: string[];
  deferred: string[];
}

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
    const title = titleFor(fact.key);
    if (blockedBy(excluded, fact.key, title)) {
      openItems.push({
        key: fact.key,
        decisionKey: fact.decisionKey,
        title,
        kind: "exclusion_conflict",
        status: fact.status,
        quote: fact.quote,
        reason: exclusionConflictReason(title),
      });
      continue;
    }
    if (blockedBy(deferred, fact.key, title)) {
      openItems.push({
        key: fact.key,
        decisionKey: fact.decisionKey,
        title,
        kind: "deferred",
        status: "Unclear",
        quote: fact.quote,
        reason: "You deferred this decision. The reply is kept without changing the graph.",
      });
      continue;
    }
    if (isClarification(fact)) {
      openItems.push({
        key: fact.key,
        decisionKey: fact.decisionKey,
        title,
        kind: "clarification",
        status: "Unclear",
        quote: fact.quote,
        reason: "The reply says this is decided but does not state which outcome. Ask which one applies.",
      });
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
      if (fact.status !== "Confirmed" || canonical(prior.value) === canonical(fact.value)) continue;
    }
    if (prior.status === "Missing" && fact.status === "Missing") continue;

    const targetTitle = targetKey === fact.key ? title : titleFor(targetKey);
    const refinement =
      refinementKeys.has(targetKey) &&
      prior.status === "Confirmed" &&
      fact.status === "Confirmed" &&
      canonical(prior.value) !== canonical(fact.value);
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
    if (fact.status === "Deferred") {
      openItems.push({
        key: targetKey,
        decisionKey: targetKey === fact.key ? fact.decisionKey : targetKey,
        title: targetTitle,
        kind: "deferred",
        status: "Deferred",
        quote: fact.quote,
        reason: "This decision is deferred. Keep it open until the client gives a date or outcome.",
      });
    }
  }

  const changed = new Set(scopeChanges.map((change) => change.key));
  for (const fact of before.facts) {
    if (openItems.length >= 12) break;
    const title = titleFor(fact.key);
    if (changed.has(fact.key) || blockedBy(excluded, fact.key, title) || blockedBy(deferred, fact.key, title)) {
      continue;
    }
    if (fact.status !== "Unclear" && fact.status !== "Missing") continue;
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
