import { proposalFromPlan } from "./proposalBuild";
import { admissionId, messageId } from "./ids";
import type { Project, Scenario } from "./model";

export function choosePlanIntoProject(
  project: Project,
  decisionId: string,
  tag: "a" | "b",
  scenario: Scenario,
  actor: string,
  at: string,
): { project: Project; notice: string; error: string | null } {
  const plan = tag === "a" ? scenario.planA : scenario.planB;
  const sourceMessageId = messageId("change", `plan:${decisionId}:${tag}`, project.proposals.length);
  let proposal;
  try {
    proposal = proposalFromPlan(project, decisionId, tag, plan, sourceMessageId, at);
  } catch (error) {
    return {
      project,
      notice: "",
      error: error instanceof Error ? error.message : "The plan could not be proposed.",
    };
  }
  const superseded = project.proposals.map((item) =>
    item.status === "pending" && item.kind === "plan" && item.planDecisionId === decisionId
      ? {
          ...item,
          status: "superseded" as const,
          decidedAt: at,
          decidedBy: actor,
          decisionNote: `Superseded by plan ${tag.toUpperCase()}.`,
        }
      : item,
  );
  const chosenScenario = { ...scenario, status: tag === "a" ? ("chosen_a" as const) : ("chosen_b" as const) };
  const next: Project = {
    ...project,
    proposals: [...superseded, proposal],
    scenarios: [...project.scenarios.filter((item) => item.decisionId !== decisionId), chosenScenario],
    admissions: [
      ...project.admissions,
      {
        id: admissionId("simulation", at, `${decisionId}:${tag}`),
        kind: "simulation",
        at,
        title: `Plan ${tag.toUpperCase()} proposed`,
        detail: `${plan.value}. Added as a pending proposal; no node or approval changed.`,
        quote: null,
        actor,
      },
    ],
    updatedAt: at,
  };
  return {
    project: next,
    notice: `Plan ${tag.toUpperCase()} added as a pending proposal. Nothing changed until you accept it.`,
    error: null,
  };
}
