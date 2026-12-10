import { decisionFor, templateFork } from "./decisions";
import type { DecisionKey, ForkCard, Question, Requirement } from "./types";

export function rankOpenDecisions(requirements: Requirement[]): Question[] {
  return requirements
    .filter((requirement) => requirement.status === "Unclear" || requirement.status === "Missing")
    .sort((left, right) => {
      const leftDecision = decisionFor(left.decisionKey);
      const rightDecision = decisionFor(right.decisionKey);
      if (leftDecision.priority !== rightDecision.priority) {
        return leftDecision.priority - rightDecision.priority;
      }
      if (left.status !== right.status) return left.status === "Unclear" ? -1 : 1;
      return left.decisionKey.localeCompare(right.decisionKey);
    })
    .map((requirement, index) => ({
      id: `question-${requirement.decisionKey}`,
      decisionKey: requirement.decisionKey,
      text: decisionFor(requirement.decisionKey).question,
      reason:
        requirement.status === "Unclear"
          ? "The words allow more than one outcome."
          : "Nobody has decided this. Silence becomes assumed work.",
      rank: index + 1,
    }));
}

export function topQuestions(requirements: Requirement[], limit = 5): Question[] {
  return rankOpenDecisions(requirements).slice(0, limit);
}

export function openKeys(requirements: Requirement[]): DecisionKey[] {
  return rankOpenDecisions(requirements).map((question) => question.decisionKey);
}

export function buildForks(requirements: Requirement[], available: ForkCard[]): ForkCard[] {
  return rankOpenDecisions(requirements)
    .slice(0, 3)
    .map((question) => {
      const match = available.find((fork) => fork.decisionKey === question.decisionKey);
      return match ?? templateFork(question.decisionKey);
    });
}
