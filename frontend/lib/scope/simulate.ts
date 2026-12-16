import { admissionId, edgeId, nodeId, scenarioId } from "./ids";
import type { NodeHistory, Plan, Project, Scenario, ScenarioDiff, ScopeEdge, ScopeNode } from "./model";
import { decisionTemplateByKey, variantFor, type DecisionTemplate } from "./templates";
import { expandDecision } from "./templateGraph";

function decisionByKey(project: Project, key: string): ScopeNode | null {
  return project.nodes.find((node) => node.id === nodeId("decision", key)) ?? null;
}

export function isSimulatable(node: ScopeNode): boolean {
  if (node.type !== "decision") return false;
  return node.status === "open" || node.status === "proposed" || node.status === "conflicted";
}

export function simulatableDecisions(project: Project): ScopeNode[] {
  return project.nodes.filter(isSimulatable);
}

function templateFor(decision: ScopeNode): DecisionTemplate | null {
  const known = decision.decisionKey ? decisionTemplateByKey.get(decision.decisionKey) : undefined;
  if (known) return known;
  if (!decision.decisionKey) return null;
  const title = decision.title;
  const lower = title.toLowerCase();
  return {
    key: decision.decisionKey,
    title,
    priority: 99,
    optional: false,
    question: `What should ${lower} be?`,
    short: title,
    fallbackValue: decision.detail || "Not decided",
    unclearValue: decision.detail || "Not decided",
    trigger: /$^/,
    dependsOn: [],
    variantA: {
      value: decision.detail && decision.detail !== "Not decided" ? decision.detail : `Keep ${lower} as discussed`,
      deliverables: [`${title} written down`],
      acceptance: [`The client confirms ${lower} in writing.`],
    },
    variantB: {
      value: `Agree a different ${lower}`,
      deliverables: [`${title} alternative written down`],
      acceptance: [`The client confirms the alternative for ${lower}.`],
    },
  };
}

function approvedTitles(project: Project): string[] {
  return project.nodes
    .filter((node) => node.status === "approved" && node.type !== "decision")
    .map((node) => node.title);
}

export function buildPlan(project: Project, template: DecisionTemplate, tag: "a" | "b"): Plan {
  const variant = variantFor(template, tag);
  const dependencyTitles: string[] = [];
  const openDependencies: string[] = [];
  for (const key of template.dependsOn) {
    const dependency = decisionByKey(project, key);
    if (!dependency) continue;
    dependencyTitles.push(dependency.title);
    if (dependency.status !== "approved" && dependency.status !== "excluded") openDependencies.push(dependency.title);
  }
  return {
    value: variant.value,
    source: "template",
    deliverables: variant.deliverables,
    requirements: [template.question],
    dependencies: dependencyTitles,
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

export function buildScenario(project: Project, decisionId: string, at: string): Scenario | null {
  const decision = project.nodes.find((node) => node.id === decisionId);
  if (!decision?.decisionKey) return null;
  if (!isSimulatable(decision)) return null;
  const template = templateFor(decision);
  if (!template) return null;
  const planA = buildPlan(project, template, "a");
  const planB = buildPlan(project, template, "b");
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
    sourceLabel: "From templates",
    createdAt: at,
  };
}

export function removableForDecision(node: ScopeNode, decisionKey: string): boolean {
  if (node.decisionKey !== decisionKey) return false;
  if (node.type !== "deliverable" && node.type !== "acceptance") return false;
  if (node.scenarioTag === "a" || node.scenarioTag === "b") return true;
  return node.origin === "template" && (node.status === "proposed" || node.status === "open");
}

export function applyVariant(
  project: Project,
  decisionId: string,
  tag: "a" | "b",
  actor: string,
  at: string,
): { project: Project; error: string | null } {
  const decision = project.nodes.find((node) => node.id === decisionId);
  if (!decision?.decisionKey) return { project, error: "That decision is no longer in the graph." };
  if (!isSimulatable(decision)) {
    return { project, error: "This decision is not open, so there is nothing to simulate." };
  }
  const template = templateFor(decision);
  if (!template) return { project, error: "That decision is not part of the template library." };
  const scenario = buildScenario(project, decisionId, at);
  if (!scenario) return { project, error: "The two plans could not be built." };

  const removedIds = new Set(
    project.nodes.filter((node) => removableForDecision(node, decision.decisionKey ?? "")).map((node) => node.id),
  );
  const keptNodes = project.nodes.filter((node) => !removedIds.has(node.id));
  const keptEdges = project.edges.filter((edge) => !removedIds.has(edge.from) && !removedIds.has(edge.to));
  const expanded = expandDecision(
    {
      key: template.key,
      status: "proposed",
      value: variantFor(template, tag).value,
      evidence: decision.evidence,
      origin: "freelancer",
      tag,
    },
    at,
  );
  const nodes: ScopeNode[] = [...keptNodes];
  const edges: ScopeEdge[] = [...keptEdges];
  for (const node of expanded.nodes) {
    if (node.id === decision.id) {
      const entry: NodeHistory = {
        at,
        action: "edited",
        note: `Simulated plan ${tag.toUpperCase()} by ${actor}.`,
        fromStatus: decision.status,
        toStatus: "proposed",
      };
      const replacement: ScopeNode = {
        ...node,
        detail: variantFor(template, tag).value,
        status: "proposed",
        origin: "freelancer",
        history: [...decision.history, entry].slice(-60),
      };
      const index = nodes.findIndex((item) => item.id === node.id);
      if (index >= 0) nodes[index] = replacement;
      else nodes.push(replacement);
    } else if (!nodes.some((item) => item.id === node.id)) {
      nodes.push(node);
    }
  }
  for (const edge of expanded.edges) {
    if (!edges.some((item) => item.id === edge.id)) edges.push(edge);
  }

  const scenarioRecord: Scenario = { ...scenario, status: tag === "a" ? "chosen_a" : "chosen_b" };
  const admission = {
    id: admissionId("simulation", at, `${decisionId}:${tag}`),
    kind: "simulation" as const,
    at,
    title: `Plan ${tag.toUpperCase()} chosen`,
    detail: `${variantFor(template, tag).value}. ${expanded.nodes.filter((node) => node.type === "deliverable").length} deliverables proposed, none approved automatically.`,
    quote: null,
    actor,
  };

  return {
    project: {
      ...project,
      nodes,
      edges,
      scenarios: [...project.scenarios.filter((item) => item.decisionId !== decisionId), scenarioRecord],
      admissions: [...project.admissions, admission],
      updatedAt: at,
    },
    error: null,
  };
}

export function impactSummary(scenario: Scenario): string {
  const deliverables = new Set([...scenario.planA.deliverables, ...scenario.planB.deliverables]);
  return `${deliverables.size} possible deliverables, ${scenario.diff.newAcceptance.length} acceptance tests, ${scenario.diff.newQuestions.length} open questions`;
}

export function edgeCountFor(project: Project, decisionId: string): number {
  return project.edges.filter((edge) => edge.from === decisionId || edge.to === decisionId).length;
}

export function scenarioEdgeId(projectId: string, decisionId: string): string {
  return edgeId("requires_approval", projectId, decisionId);
}
