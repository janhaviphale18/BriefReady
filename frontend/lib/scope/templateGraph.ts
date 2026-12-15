import { edgeId, nodeId } from "./ids";
import type {
  Evidence,
  NodeOrigin,
  NodeStatus,
  ScopeEdge,
  ScopeGraph,
  ScopeNode,
} from "./model";
import { decisionTemplateByKey, variantFor, type DecisionTemplate } from "./templates";

export interface DecisionInput {
  key: string;
  status: NodeStatus;
  value: string;
  evidence: Evidence | null;
  origin: NodeOrigin;
  tag: "a" | "b";
}

function decisionNode(template: DecisionTemplate, input: DecisionInput, at: string): ScopeNode {
  return {
    id: nodeId("decision", template.key),
    type: "decision",
    title: template.title,
    detail: input.value,
    status: input.status,
    origin: input.origin,
    evidence: input.evidence,
    scenarioTag: null,
    decisionKey: template.key,
    createdAt: at,
    history: [
      {
        at,
        action: "created",
        note: "Converted into the scope graph.",
        fromStatus: null,
        toStatus: input.status,
      },
    ],
  };
}

function childStatus(status: NodeStatus): NodeStatus {
  if (status === "excluded") return "excluded";
  if (status === "approved") return "proposed";
  return "proposed";
}

export function expandDecision(
  input: DecisionInput,
  at: string,
): { nodes: ScopeNode[]; edges: ScopeEdge[] } {
  const template = decisionTemplateByKey.get(input.key);
  if (!template) return { nodes: [], edges: [] };
  const decision = decisionNode(template, input, at);
  if (input.status === "excluded") {
    return { nodes: [decision], edges: [] };
  }
  const variant = variantFor(template, input.tag);
  const status = childStatus(input.status);
  const nodes: ScopeNode[] = [decision];
  const edges: ScopeEdge[] = [];

  for (const label of variant.deliverables) {
    const deliverable: ScopeNode = {
      id: nodeId("deliverable", `${template.key}:${label}`),
      type: "deliverable",
      title: label,
      detail: `Produced by ${template.title.toLowerCase()}.`,
      status,
      origin: "template",
      evidence: null,
      scenarioTag: null,
      decisionKey: template.key,
      createdAt: at,
      history: [
        {
          at,
          action: "created",
          note: "Template deliverable.",
          fromStatus: null,
          toStatus: status,
        },
      ],
    };
    nodes.push(deliverable);
    edges.push({
      id: edgeId("produces", decision.id, deliverable.id),
      type: "produces",
      from: decision.id,
      to: deliverable.id,
      note: variant.value,
      createdAt: at,
    });
  }

  for (const text of variant.acceptance) {
    const acceptance: ScopeNode = {
      id: nodeId("acceptance", `${template.key}:${text}`),
      type: "acceptance",
      title: text,
      detail: `Acceptance test for ${template.title.toLowerCase()}.`,
      status,
      origin: "template",
      evidence: null,
      scenarioTag: null,
      decisionKey: template.key,
      createdAt: at,
      history: [
        {
          at,
          action: "created",
          note: "Template acceptance test.",
          fromStatus: null,
          toStatus: status,
        },
      ],
    };
    nodes.push(acceptance);
    for (const label of variant.deliverables) {
      const deliverableId = nodeId("deliverable", `${template.key}:${label}`);
      edges.push({
        id: edgeId("requires_test", deliverableId, acceptance.id),
        type: "requires_test",
        from: deliverableId,
        to: acceptance.id,
        note: "",
        createdAt: at,
      });
    }
  }

  return { nodes, edges };
}

export function linkDependencies(nodes: ScopeNode[], edges: ScopeEdge[], at: string): ScopeEdge[] {
  const present = new Set(nodes.map((node) => node.decisionKey).filter((key): key is string => key !== null));
  const added: ScopeEdge[] = [];
  for (const key of present) {
    const template = decisionTemplateByKey.get(key);
    if (!template) continue;
    for (const dependency of template.dependsOn) {
      if (!present.has(dependency)) continue;
      added.push({
        id: edgeId("depends_on", nodeId("decision", key), nodeId("decision", dependency)),
        type: "depends_on",
        from: nodeId("decision", key),
        to: nodeId("decision", dependency),
        note: "",
        createdAt: at,
      });
    }
  }
  return added;
}

export function skeletonGraph(inputs: DecisionInput[], at: string, messages: ScopeGraph["messages"] = []): ScopeGraph {
  const nodes: ScopeNode[] = [];
  const edges: ScopeEdge[] = [];
  for (const input of inputs) {
    const expanded = expandDecision(input, at);
    for (const node of expanded.nodes) {
      if (!nodes.some((candidate) => candidate.id === node.id)) nodes.push(node);
    }
    for (const edge of expanded.edges) {
      if (!edges.some((candidate) => candidate.id === edge.id)) edges.push(edge);
    }
  }
  for (const edge of linkDependencies(nodes, edges, at)) {
    if (!edges.some((candidate) => candidate.id === edge.id)) edges.push(edge);
  }
  return { messages, nodes, edges };
}
