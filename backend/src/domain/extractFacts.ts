import type { ScopeFact, Status } from "../types.js";
import { factByKey, factDefinitions } from "./factCatalog.js";
import type { DraftFact } from "./factDraft.js";
import { decisionKeyFor } from "./factDraft.js";
import { humanizeKey, splitClauses, type TextSegment } from "./factText.js";
import { commerceFacts } from "./rulesCommerce.js";
import { contentRules } from "./rulesContent.js";
import { dateRules } from "./rulesDates.js";
import { intentFacts } from "./rulesIntent.js";
import { fallbackFacts, siteRules } from "./rulesSite.js";
import { deterministicSupport } from "./support.js";
import { normalizeQuote, slug } from "./text.js";

export type FactSegment = TextSegment;

export function factSegments(source: string): FactSegment[] {
  return splitClauses(source);
}

const statusRank: Record<Status, number> = {
  Missing: 0,
  Excluded: 1,
  Deferred: 1,
  Unclear: 2,
  Confirmed: 3,
};

function collectDrafts(text: string): DraftFact[] {
  const drafts: DraftFact[] = [];
  for (const clause of splitClauses(text)) {
    const intent = intentFacts(clause);
    if (intent.consumed) {
      drafts.push(...intent.facts);
      continue;
    }
    const facts = [
      ...commerceFacts(clause),
      ...contentRules(clause),
      ...dateRules(clause),
      ...siteRules(clause),
    ];
    if (facts.length > 0) drafts.push(...facts);
    else drafts.push(...fallbackFacts(clause));
  }
  return drafts;
}

function finalizeDrafts(drafts: DraftFact[]): DraftFact[] {
  const out: DraftFact[] = [];
  const indexByKey = new Map<string, number>();
  for (const draft of drafts) {
    if (draft.key === "launch" && draft.status === "Confirmed") {
      const existingIndex = indexByKey.get("launch");
      if (existingIndex !== undefined) {
        const existing = out[existingIndex];
        if (existing) {
          const existingDate = existing.normalised ?? existing.value;
          const nextDate = draft.normalised ?? draft.value;
          if (existing.status === "Confirmed" && existingDate !== nextDate) {
            if (!indexByKey.has("launchAlternative")) {
              indexByKey.set("launchAlternative", out.length);
              out.push({
                ...draft,
                key: "launchAlternative",
                status: "Unclear",
                reason: "A second launch date appears in the request. Confirm which one applies.",
              });
            }
            continue;
          }
          if (existing.status === "Confirmed") continue;
        }
      }
    }
    const index = indexByKey.get(draft.key);
    if (index === undefined) {
      indexByKey.set(draft.key, out.length);
      out.push(draft);
      continue;
    }
    const existing = out[index];
    if (existing && statusRank[draft.status] > statusRank[existing.status]) {
      out[index] = draft;
    }
  }

  const paymentMethod = out.find((draft) => draft.key === "paymentMethod" && draft.status === "Confirmed");
  const explicitOnline = out.some(
    (draft) => draft.key === "onlinePayment" || draft.key === "onlineDeposit",
  );
  if (paymentMethod && !explicitOnline) {
    out.push({
      key: "onlinePayment",
      status: "Excluded",
      value: "No online payment",
      quote: paymentMethod.quote,
      reason: "Payment is taken offline, so nothing is charged online.",
    });
  }
  return out;
}

function toFact(draft: DraftFact, index: number, source: ScopeFact["source"]): ScopeFact {
  const definition = factByKey.get(draft.key);
  const value = draft.value.trim() || "Not decided";
  const support = deterministicSupport(draft.key, draft.status, value, draft.quote.text);
  return {
    id: `fact-${slug(draft.key)}-${index}`,
    key: draft.key,
    decisionKey: draft.decisionKey ?? definition?.decisionKey ?? decisionKeyFor(draft.key),
    title: draft.title ?? definition?.title ?? humanizeKey(draft.key),
    value,
    status: draft.status,
    quote: draft.quote.text,
    start: draft.quote.start,
    end: draft.quote.end,
    reason: draft.reason,
    source,
    ...(draft.normalised !== undefined ? { normalised: draft.normalised } : {}),
    ...(draft.refinement ? { refinement: true } : {}),
    support: support.support,
    supportSource: support.supportSource,
  };
}

function defaultFact(key: string, index: number, source: ScopeFact["source"]): ScopeFact {
  const definition = factByKey.get(key);
  return {
    id: `fact-${slug(key)}-${index}`,
    key,
    decisionKey: definition?.decisionKey ?? key,
    title: definition?.title ?? humanizeKey(key),
    value: "Not decided",
    status: "Missing",
    quote: "",
    start: 0,
    end: 0,
    reason: "Not mentioned in the request.",
    source,
    support: "unchecked",
    supportSource: "none",
  };
}

export function extractFacts(text: string, options: { defaults?: boolean } = {}): ScopeFact[] {
  const defaults = options.defaults ?? true;
  const drafts = finalizeDrafts(collectDrafts(text));
  const facts = drafts.map((draft, index) => toFact(draft, index, "request"));
  if (!defaults) return facts;
  const seen = new Set(facts.map((fact) => fact.key));
  for (const definition of factDefinitions) {
    if (!definition.core || seen.has(definition.key)) continue;
    facts.push(defaultFact(definition.key, facts.length, "request"));
    seen.add(definition.key);
  }
  return facts;
}

export function refreshSupport(fact: ScopeFact): ScopeFact {
  const support = deterministicSupport(fact.key, fact.status, fact.value, normalizeQuote(fact.quote));
  return { ...fact, support: support.support, supportSource: support.supportSource };
}
