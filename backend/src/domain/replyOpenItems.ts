import type { OpenItem, ScopeFact } from "../types.js";
import type { ReplyRequest } from "../schemas/index.js";
import {
  blockedBy,
  excludedKeySet,
  exclusionConflictReason,
  isClarification,
  titleFor,
} from "./reconcileHelpers.js";

export interface BeforeScope {
  facts: ScopeFact[];
  requirements: ReplyRequest["requirements"];
  exclusions: string[];
  deferred: string[];
}

type BlockedKind = "exclusion_conflict" | "deferred" | "clarification";

const deferredReason = "You deferred this decision. The reply is kept without changing the graph.";
const clarificationReason =
  "The reply says this is decided but does not state which outcome. Ask which one applies.";
const carriedDeferredReason =
  "This decision is deferred. Keep it open until the client gives a date or outcome.";

export function blockedKindFor(
  fact: ScopeFact,
  excluded: Set<string>,
  deferred: Set<string>,
): { kind: BlockedKind; reason: string } | null {
  const title = titleFor(fact.key);
  if (blockedBy(excluded, fact.key, title)) {
    return { kind: "exclusion_conflict", reason: exclusionConflictReason(title) };
  }
  if (blockedBy(deferred, fact.key, title)) {
    return { kind: "deferred", reason: deferredReason };
  }
  if (isClarification(fact)) {
    return { kind: "clarification", reason: clarificationReason };
  }
  return null;
}

export function blockedOpenItem(
  fact: ScopeFact,
  kind: BlockedKind,
  reason: string,
): OpenItem {
  return {
    key: fact.key,
    decisionKey: fact.decisionKey,
    title: titleFor(fact.key),
    kind,
    status: kind === "exclusion_conflict" ? fact.status : "Unclear",
    quote: fact.quote,
    reason,
  };
}

export function deferredOpenItem(
  fact: ScopeFact,
  key = fact.key,
  title = titleFor(fact.key),
): OpenItem {
  return {
    key,
    decisionKey: fact.decisionKey,
    title,
    kind: "deferred",
    status: "Deferred",
    quote: fact.quote,
    reason: carriedDeferredReason,
  };
}

export function openItemsForFacts(replyFacts: ScopeFact[], before: BeforeScope): OpenItem[] {
  const excluded = excludedKeySet(before.exclusions);
  const deferred = excludedKeySet(before.deferred);
  const openItems: OpenItem[] = [];
  for (const fact of replyFacts) {
    const blocked = blockedKindFor(fact, excluded, deferred);
    if (blocked) {
      openItems.push(blockedOpenItem(fact, blocked.kind, blocked.reason));
      continue;
    }
    if (fact.status === "Deferred") openItems.push(deferredOpenItem(fact));
  }
  return openItems;
}

export function carriedOpenItems(
  before: BeforeScope,
  changed: Set<string>,
  existingCount: number,
): OpenItem[] {
  const excluded = excludedKeySet(before.exclusions);
  const deferred = excludedKeySet(before.deferred);
  const items: OpenItem[] = [];
  for (const fact of before.facts) {
    if (existingCount + items.length >= 12) break;
    const title = titleFor(fact.key);
    if (changed.has(fact.key) || blockedBy(excluded, fact.key, title) || blockedBy(deferred, fact.key, title)) {
      continue;
    }
    if (fact.status !== "Unclear" && fact.status !== "Missing") continue;
    items.push({
      key: fact.key,
      decisionKey: fact.decisionKey,
      title: fact.title,
      kind: fact.status === "Missing" ? "missing" : "open",
      status: fact.status,
      quote: fact.quote,
      reason: fact.reason,
    });
  }
  return items;
}
