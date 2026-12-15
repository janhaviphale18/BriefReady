import type { Engine, ForkCard, ForkOption, Requirement, ScopeFact, VagueTerm } from "../types.js";
import type { AnalysisDraft } from "../schemas/index.js";
import { decisions, optionalRelevance } from "../domain/decisions.js";
import { factByKey } from "../domain/factCatalog.js";
import { detectVagueTerms, analysisNotice } from "../domain/rules.js";
import { templateForks } from "../domain/forks.js";
import { hasHedge, hasNegation, locateQuote, normalizeQuote, slug } from "../domain/text.js";

function fallbackValue(key: string): string {
  return decisions.find((decision) => decision.key === key)?.unclearValue ?? "Not decided";
}

function statusAfterQuoteCheck(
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
  return { status, note: "" };
}

export function validateAnalysis(
  request: string,
  draft: AnalysisDraft,
  engine: Engine,
  saved = false,
): {
  requirements: Requirement[];
  vagueTerms: VagueTerm[];
  forks: ForkCard[];
  notice: string;
} {
  const draftsByKey = new Map(draft.requirements.map((requirement) => [requirement.decisionKey, requirement]));
  const requirements: Requirement[] = [];

  for (const decision of decisions) {
    const requirementDraft = draftsByKey.get(decision.key);
    const located = requirementDraft?.quote ? locateQuote(request, requirementDraft.quote) : null;
    const relevant =
      !decision.optional ||
      optionalRelevance(request, decision.key) ||
      (located !== null &&
        requirementDraft !== undefined &&
        requirementDraft.status !== "Missing" &&
        decision.trigger.test(request));

    if (!relevant) continue;

    if (!requirementDraft) {
      requirements.push({
        id: decision.key,
        decisionKey: decision.key,
        title: decision.title,
        value: "Not decided",
        status: "Missing",
        quote: "",
        source: "request",
        reason: "Not mentioned in the request.",
      });
      continue;
    }

    if (requirementDraft.status === "Missing" || !located) {
      const downgraded = requirementDraft.status === "Missing" ? requirementDraft.status : "Unclear";
      requirements.push({
        id: decision.key,
        decisionKey: decision.key,
        title: decision.title,
        value: downgraded === "Missing" ? "Not decided" : decision.unclearValue,
        status: downgraded,
        quote: "",
        source: "request",
        reason:
          downgraded === "Missing"
            ? "Not mentioned in the request."
            : "The proposed quote could not be matched exactly, so this stays open.",
      });
      continue;
    }

    const quote = normalizeQuote(located.text);
    const checked = statusAfterQuoteCheck(requirementDraft.status, quote);
    const value =
      checked.status === "Unclear"
        ? decision.unclearValue
        : requirementDraft.value.trim() || fallbackValue(decision.key);
    requirements.push({
      id: decision.key,
      decisionKey: decision.key,
      title: decision.title,
      value,
      status: checked.status,
      quote,
      source: "request",
      reason:
        checked.note ||
        (checked.status === "Confirmed"
          ? "A clear statement supports this."
          : checked.status === "Excluded"
            ? "The client explicitly rules this out."
            : "The request does not state a definite outcome."),
    });
  }

  const deterministicTerms = detectVagueTerms(request);
  const aiTerms: VagueTerm[] = [];
  for (const term of draft.vagueTerms) {
    const located = locateQuote(request, term.phrase);
    if (!located) continue;
    if (
      deterministicTerms.some((existing) => existing.phrase.toLowerCase() === located.text.toLowerCase()) ||
      aiTerms.some((existing) => existing.phrase.toLowerCase() === located.text.toLowerCase())
    ) {
      continue;
    }
    aiTerms.push({
      id: `vague-${slug(located.text)}-${aiTerms.length}`,
      phrase: located.text,
      explanation: term.explanation,
      ...(term.decisionKey ? { decisionKey: term.decisionKey } : {}),
    });
  }
  const vagueTerms = [...deterministicTerms, ...aiTerms].slice(0, 8);

  const openKeys = new Set(
    requirements
      .filter((requirement) => requirement.status === "Unclear" || requirement.status === "Missing")
      .map((requirement) => requirement.decisionKey),
  );
  const forks: ForkCard[] = [];
  const seen = new Set<string>();
  for (const fork of draft.forks) {
    if (!openKeys.has(fork.decisionKey) || seen.has(fork.decisionKey)) continue;
    const ids = fork.options.map((option) => option.id);
    if (!ids.includes("a") || !ids.includes("b")) continue;
    const options = fork.options
      .map((option) => ({ ...option }))
      .sort((left, right) => left.id.localeCompare(right.id)) as [ForkOption, ForkOption];
    forks.push({
      decisionKey: fork.decisionKey,
      question: fork.question,
      options,
      source: engine === "rules" ? "template" : engine,
    });
    seen.add(fork.decisionKey);
  }
  for (const template of templateForks([...openKeys])) {
    if (seen.has(template.decisionKey)) continue;
    forks.push(template);
    seen.add(template.decisionKey);
  }

  return {
    requirements,
    vagueTerms,
    forks,
    notice: analysisNotice(saved, engine !== "rules"),
  };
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
    const value =
      checked.status === "Missing"
        ? "Not decided"
        : checked.status === "Excluded"
          ? fact.value || `No ${fact.key}`
          : definition
            ? definition.value(quote)
            : fact.value;
    result.push({
      id: `fact-${slug(fact.key)}-${result.length}`,
      key: fact.key,
      decisionKey: fact.decisionKey ?? definition?.decisionKey ?? fact.key,
      title: definition?.title ?? fact.key,
      value,
      status: checked.status,
      quote,
      start: located?.start ?? 0,
      end: located?.end ?? 0,
      reason:
        checked.note ||
        fact.reason ||
        (checked.status === "Confirmed" ? "A clear statement supports this." : "The request does not state a definite outcome."),
      source,
    });
    if (result.length >= 40) break;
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

export function mergeRequirementDrafts(
  request: string,
  requirements: Array<{
    decisionKey: Requirement["decisionKey"];
    status: Requirement["status"];
    value: string;
    quote: string;
    reason: string;
  }>,
): Requirement[] {
  const draft: AnalysisDraft = {
    requirements: requirements.map((requirement) => ({ ...requirement })),
    vagueTerms: [],
    forks: [],
  };
  return validateAnalysis(request, draft, "rules").requirements;
}
