import type { SimulateContext, SimulateRef, SimulateResponse, SimulatedPlan } from "./apiTypes";
import { scenarioId } from "./ids";
import type { Plan, Project, Scenario, ScenarioDiff, ScopeNode } from "./model";
import { decisionTemplateByKey, variantFor, type DecisionTemplate } from "./templates";

export function isSimulatable(node: ScopeNode): boolean {
  return (
    node.type === "decision" &&
    (node.status === "open" || node.status === "proposed" || node.status === "conflicted")
  );
}

export function simulatableDecisions(project: Project): ScopeNode[] {
  return project.nodes.filter(isSimulatable);
}

function refOf(node: ScopeNode): SimulateRef {
  return { id: node.id, ...(node.decisionKey ? { key: node.decisionKey } : {}), title: node.title };
}

export function buildSimulateContext(project: Project, decisionId: string): SimulateContext | null {
  const decision = project.nodes.find((node) => node.id === decisionId);
  if (!decision || !isSimulatable(decision)) return null;
  const agreed = project.nodes.filter((node) => node.status === "approved" && node.id !== decision.id);
  const agreedIds = new Set(agreed.map((node) => node.id));
  const question =
    (decision.decisionKey ? decisionTemplateByKey.get(decision.decisionKey)?.question : undefined) ??
    `What should ${decision.title.toLowerCase()} be?`;
  const related = project.nodes.filter(
    (node) =>
      node.id !== decision.id &&
      node.status !== "excluded" &&
      !agreedIds.has(node.id) &&
      node.decisionKey !== null &&
      node.decisionKey === decision.decisionKey,
  );
  return {
    decision: {
      id: decision.id,
      ...(decision.decisionKey ? { key: decision.decisionKey } : {}),
      title: decision.title,
      question,
    },
    agreed: agreed.slice(0, 20).map(refOf),
    excluded: project.nodes.filter((node) => node.status === "excluded" && node.id !== decision.id).slice(0, 20).map(refOf),
    related: related.slice(0, 20).map(refOf),
  };
}

export function simulationSourceLabel(response: SimulateResponse): string {
  if (response.source !== "ai") return "Template fallback (labelled by the server)";
  return response.model
    ? `AI plan (${response.provider}, ${response.model})`
    : `AI plan (${response.provider})`;
}

function approvedTitles(project: Project): string[] {
  return project.nodes
    .filter((node) => node.status === "approved" && node.type !== "decision")
    .map((node) => node.title);
}

export function scenarioDiff(planA: Plan, planB: Plan, project: Project): ScenarioDiff {
  const shared = approvedTitles(project).filter(
    (title) => !planA.deliverables.includes(title) && !planB.deliverables.includes(title),
  );
  return {
    shared,
    onlyA: planA.deliverables.filter((item) => !planB.deliverables.includes(item)),
    onlyB: planB.deliverables.filter((item) => !planA.deliverables.includes(item)),
    changedDependencies: [...new Set([...planA.dependencies, ...planB.dependencies])],
    newDecisions: [...new Set([...planA.newDecisions, ...planB.newDecisions])],
    newQuestions: [...new Set([...planA.questions, ...planB.questions])],
    newRisks: [...new Set([...planA.risks, ...planB.risks])],
    newAcceptance: [...new Set([...planA.acceptance, ...planB.acceptance])],
  };
}

function templateFor(decision: ScopeNode): DecisionTemplate | null {
  if (!decision.decisionKey) return null;
  return decisionTemplateByKey.get(decision.decisionKey) ?? null;
}

export function buildTemplatePlan(
  project: Project,
  template: DecisionTemplate,
  tag: "a" | "b",
): Plan {
  const variant = variantFor(template, tag);
  const dependencies: string[] = [];
  const openDependencies: string[] = [];
  for (const key of template.dependsOn) {
    const dependency = project.nodes.find((node) => node.decisionKey === key);
    if (!dependency) continue;
    dependencies.push(dependency.title);
    if (dependency.status !== "approved" && dependency.status !== "excluded") {
      openDependencies.push(dependency.title);
    }
  }
  return {
    value: variant.value,
    source: "template",
    deliverables: variant.deliverables,
    requirements: [template.question],
    dependencies,
    technicalDecisions: template.dependsOn.map((key) => `Reuse the ${key} decision`),
    newDecisions: template.dependsOn.map((key) => `The ${key} decision must be settled.`),
    questions: openDependencies.map((title) => `Can ${title.toLowerCase()} be settled before this build starts?`),
    risks: openDependencies.map((title) => `${title} is still open, so this plan may change.`),
    constraints: project.nodes
      .filter((node) => node.type === "constraint" || node.type === "exclusion")
      .map((node) => node.title),
    acceptance: variant.acceptance,
  };
}

export function buildScenario(project: Project, decisionId: string, at: string): Scenario | null {
  const decision = project.nodes.find((node) => node.id === decisionId);
  if (!decision || !isSimulatable(decision)) return null;
  const template = templateFor(decision);
  if (!template) return null;
  const planA = buildTemplatePlan(project, template, "a");
  const planB = buildTemplatePlan(project, template, "b");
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
    origin: "template",
    sourceLabel: "Decision library template",
    createdAt: at,
  };
}

function toPlan(draft: SimulatedPlan, project: Project, source: "ai" | "template"): Plan {
  return {
    value: draft.title,
    source,
    deliverables: draft.deliverables.map((item) => item.title),
    requirements: [...new Set(draft.deliverables.map((item) => item.linksTo).filter(Boolean))],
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

export function scenarioFromResponse(
  project: Project,
  decisionId: string,
  response: SimulateResponse,
  at: string,
): Scenario | null {
  const decision = project.nodes.find((node) => node.id === decisionId);
  if (!decision || !isSimulatable(decision)) return null;
  const source = response.source === "ai" ? "ai" : "template";
  const planA = toPlan(response.plans.planA, project, source);
  const planB = toPlan(response.plans.planB, project, source);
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
    origin: source,
    sourceLabel: simulationSourceLabel(response),
    createdAt: at,
  };
}

export function impactSummary(scenario: Scenario): string {
  const deliverables = new Set([...scenario.planA.deliverables, ...scenario.planB.deliverables]);
  return `${deliverables.size} possible deliverables, ${scenario.diff.newAcceptance.length} acceptance tests, ${scenario.diff.newQuestions.length} open questions`;
}
