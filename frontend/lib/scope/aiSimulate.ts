import type {
  SimulateContext,
  SimulateRef,
  SimulateResponse,
  SimulatedPlan,
} from "./apiTypes";
import { scenarioId } from "./ids";
import type { Plan, Project, Scenario, ScopeNode } from "./model";
import { isSimulatable, scenarioDiff } from "./simulate";
import { decisionTemplateByKey } from "./templates";

function refOf(node: ScopeNode): SimulateRef {
  return {
    id: node.id,
    ...(node.decisionKey ? { key: node.decisionKey } : {}),
    title: node.title,
  };
}

export function buildSimulateContext(project: Project, decisionId: string): SimulateContext | null {
  const decision = project.nodes.find((node) => node.id === decisionId);
  if (!decision?.decisionKey || !isSimulatable(decision)) return null;

  const agreedNodes = project.nodes.filter(
    (node) => node.status === "approved" && node.id !== decision.id,
  );
  const agreedIds = new Set(agreedNodes.map((node) => node.id));
  const question =
    decisionTemplateByKey.get(decision.decisionKey)?.question ??
    `What should ${decision.title.toLowerCase()} be?`;

  return {
    decision: {
      id: decision.id,
      key: decision.decisionKey,
      title: decision.title,
      question,
    },
    agreed: agreedNodes.slice(0, 20).map(refOf),
    excluded: project.nodes
      .filter((node) => node.status === "excluded")
      .slice(0, 20)
      .map(refOf),
    related: project.nodes
      .filter(
        (node) =>
          node.id !== decision.id &&
          node.decisionKey === decision.decisionKey &&
          node.status !== "excluded" &&
          !agreedIds.has(node.id),
      )
      .slice(0, 20)
      .map(refOf),
  };
}

export function simulationSourceLabel(response: SimulateResponse): string {
  if (response.source !== "ai") return "From templates";
  return response.model
    ? `From AI (${response.provider}, ${response.model})`
    : `From AI (${response.provider})`;
}

function toPlan(draft: SimulatedPlan, project: Project): Plan {
  return {
    value: draft.title,
    source: "ai",
    deliverables: draft.deliverables.map((item) => item.title),
    requirements: [...new Set(draft.deliverables.map((item) => item.linksTo))],
    dependencies: draft.dependencies,
    technicalDecisions: [],
    newDecisions: draft.newDecisions,
    questions: draft.questions,
    risks: draft.risks,
    constraints: project.nodes
      .filter((node) => node.type === "constraint" || node.type === "exclusion")
      .map((node) => node.title),
    acceptance: draft.acceptance,
  };
}

export function simulationScenario(
  project: Project,
  decisionId: string,
  response: SimulateResponse,
  at: string,
): Scenario | null {
  if (response.source !== "ai" || !response.plans) return null;
  const decision = project.nodes.find((node) => node.id === decisionId);
  if (!decision?.decisionKey || !isSimulatable(decision)) return null;

  const planA = toPlan(response.plans.planA, project);
  const planB = toPlan(response.plans.planB, project);
  return {
    id: scenarioId(decisionId, planA.value, planB.value),
    projectId: project.id,
    decisionId,
    valueA: planA.value,
    valueB: planB.value,
    planA,
    planB,
    diff: scenarioDiff(planA, planB, project),
    status: "draft",
    origin: "ai",
    sourceLabel: simulationSourceLabel(response),
    createdAt: at,
  };
}
