import { admissionId, edgeId, nodeId } from "./ids";
import type { NodeHistory, Plan, Project, Scenario, ScopeEdge, ScopeNode } from "./model";
import { isSimulatable, removableForDecision } from "./simulate";

export function applySimulatedPlan(
  project: Project,
  decisionId: string,
  tag: "a" | "b",
  plan: Plan,
  actor: string,
  at: string,
  scenario: Scenario,
): { project: Project; error: string | null } {
  const decision = project.nodes.find((node) => node.id === decisionId);
  if (!decision?.decisionKey) return { project, error: "That decision is no longer in the graph." };
  if (!isSimulatable(decision)) {
    return { project, error: "This decision is not open, so there is nothing to simulate." };
  }

  const decisionKey = decision.decisionKey;
  const removedIds = new Set(
    project.nodes.filter((node) => removableForDecision(node, decisionKey)).map((node) => node.id),
  );
  const nodes: ScopeNode[] = project.nodes.filter((node) => !removedIds.has(node.id));
  const edges: ScopeEdge[] = project.edges.filter(
    (edge) => !removedIds.has(edge.from) && !removedIds.has(edge.to),
  );

  const entry: NodeHistory = {
    at,
    action: "edited",
    note: `Simulated plan ${tag.toUpperCase()} from AI by ${actor}.`,
    fromStatus: decision.status,
    toStatus: "proposed",
  };
  const replacement: ScopeNode = {
    ...decision,
    detail: plan.value,
    status: "proposed",
    origin: "freelancer",
    history: [...decision.history, entry].slice(-60),
  };
  const index = nodes.findIndex((node) => node.id === decision.id);
  if (index >= 0) nodes[index] = replacement;
  else nodes.push(replacement);

  const deliverableIds: string[] = [];
  for (const title of plan.deliverables) {
    const id = nodeId("deliverable", `${decisionKey}:ai:${title}`);
    deliverableIds.push(id);
    if (!nodes.some((node) => node.id === id)) {
      nodes.push({
        id,
        type: "deliverable",
        title,
        detail: `Produced by the simulated ${decision.title.toLowerCase()} plan.`,
        status: "proposed",
        origin: "freelancer",
        evidence: null,
        scenarioTag: tag,
        decisionKey,
        createdAt: at,
        history: [
          {
            at,
            action: "created",
            note: "Simulated AI deliverable.",
            fromStatus: null,
            toStatus: "proposed",
          },
        ],
      });
    }
    const edge: ScopeEdge = {
      id: edgeId("produces", decision.id, id),
      type: "produces",
      from: decision.id,
      to: id,
      note: plan.value,
      createdAt: at,
    };
    if (!edges.some((item) => item.id === edge.id)) edges.push(edge);
  }

  for (const text of plan.acceptance) {
    const id = nodeId("acceptance", `${decisionKey}:ai:${text}`);
    if (!nodes.some((node) => node.id === id)) {
      nodes.push({
        id,
        type: "acceptance",
        title: text,
        detail: `Acceptance test for the simulated ${decision.title.toLowerCase()} plan.`,
        status: "proposed",
        origin: "freelancer",
        evidence: null,
        scenarioTag: tag,
        decisionKey,
        createdAt: at,
        history: [
          {
            at,
            action: "created",
            note: "Simulated AI acceptance test.",
            fromStatus: null,
            toStatus: "proposed",
          },
        ],
      });
    }
    for (const deliverableId of deliverableIds) {
      const edge: ScopeEdge = {
        id: edgeId("requires_test", deliverableId, id),
        type: "requires_test",
        from: deliverableId,
        to: id,
        note: "",
        createdAt: at,
      };
      if (!edges.some((item) => item.id === edge.id)) edges.push(edge);
    }
  }

  const scenarioRecord: Scenario = { ...scenario, status: tag === "a" ? "chosen_a" : "chosen_b" };
  const admission = {
    id: admissionId("simulation", at, `${decisionId}:ai:${tag}`),
    kind: "simulation" as const,
    at,
    title: `Plan ${tag.toUpperCase()} chosen`,
    detail: `${plan.value}. ${plan.deliverables.length} deliverables proposed, none approved automatically.`,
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
