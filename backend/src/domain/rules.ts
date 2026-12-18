import type { ForkCard, Requirement, ScopeFact, VagueTerm } from "../types.js";
import { extractFacts } from "./extractFacts.js";
import { requirementsFromFacts } from "./decisionValues.js";
import { templateForks } from "./forks.js";
import { detectVagueTerms } from "./vagueTerms.js";

export { requirementsFromFacts, valueForDecision } from "./decisionValues.js";
export { detectVagueTerms } from "./vagueTerms.js";
export {
  legacyKeyForAtomic,
  readReplyDetails,
  readReplyRules,
  replyBefore,
  type ReplyDetails,
} from "./replyDetails.js";
export { scopeChangeFromProposal } from "./replyReconcile.js";

export function analyseRules(text: string): {
  requirements: Requirement[];
  vagueTerms: VagueTerm[];
  forks: ForkCard[];
  facts: ScopeFact[];
} {
  const facts = extractFacts(text);
  const requirements = requirementsFromFacts(facts, text);
  const openKeys = requirements
    .filter((requirement) => requirement.status === "Unclear" || requirement.status === "Missing")
    .map((requirement) => requirement.decisionKey);
  return {
    requirements,
    vagueTerms: detectVagueTerms(text),
    forks: templateForks(openKeys),
    facts,
  };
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

export function replyNotice(proposals: unknown[]): string {
  if (proposals.length > 0) return "";
  return "No decision found. A bare yes changes nothing, so ask the client to state the outcome in a full sentence.";
}
