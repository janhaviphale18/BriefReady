import { edgeId } from "./ids";
import type { EdgeType, NodeHistory, NodeStatus, ScopeEdge, ScopeGraph, ScopeNode } from "./model";

export interface MutationResult {
  graph: ScopeGraph;
  error: string | null;
}

function clone(graph: ScopeGraph): ScopeGraph {
  return { messages: graph.messages, nodes: [...graph.nodes], edges: [...graph.edges] };
}

export function addNode(graph: ScopeGraph, node: ScopeNode): MutationResult {
  if (graph.nodes.some((candidate) => candidate.id === node.id)) {
    return { graph, error: `That node already exists: ${node.title}.` };
  }
  const next = clone(graph);
  next.nodes.push(node);
  return { graph: next, error: null };
}

export function addEdge(
  graph: ScopeGraph,
  type: EdgeType,
  from: string,
  to: string,
  createdAt: string,
  note = "",
): MutationResult {
  if (!graph.nodes.some((node) => node.id === from) || !graph.nodes.some((node) => node.id === to)) {
    return { graph, error: "A relation must connect two nodes that exist." };
  }
  if (from === to) {
    return { graph, error: "A node cannot relate to itself." };
  }
  const id = edgeId(type, from, to);
  if (graph.edges.some((edge) => edge.id === id)) {
    return { graph, error: "That relation already exists." };
  }
  const next = clone(graph);
  next.edges.push({ id, type, from, to, note, createdAt });
  return { graph: next, error: null };
}

export function removeEdge(graph: ScopeGraph, id: string): ScopeGraph {
  return { ...graph, edges: graph.edges.filter((edge) => edge.id !== id) };
}

export function removeNode(graph: ScopeGraph, id: string): ScopeGraph {
  return {
    messages: graph.messages,
    nodes: graph.nodes.filter((node) => node.id !== id),
    edges: graph.edges.filter((edge) => edge.from !== id && edge.to !== id),
  };
}

export function updateNode(
  graph: ScopeGraph,
  id: string,
  patch: Partial<Pick<ScopeNode, "title" | "detail" | "status" | "origin" | "decisionKey" | "scenarioTag">>,
  at: string,
  note: string,
): ScopeGraph {
  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      if (node.id !== id) return node;
      const statusChanged = patch.status !== undefined && patch.status !== node.status;
      const action: NodeHistory["action"] = statusChanged ? "status_changed" : "edited";
      const toStatus: NodeStatus | null = statusChanged ? (patch.status ?? null) : null;
      const entry: NodeHistory = {
        at,
        action,
        note,
        fromStatus: statusChanged ? node.status : null,
        toStatus,
      };
      return {
        ...node,
        ...patch,
        history: [...node.history, entry].slice(-60),
      };
    }),
  };
}

export function approveNode(
  graph: ScopeGraph,
  id: string,
  actor: string,
  at: string,
  note: string,
): MutationResult {
  const node = graph.nodes.find((candidate) => candidate.id === id);
  if (!node) return { graph, error: "That node no longer exists." };
  if (node.status === "approved") return { graph, error: "That node is already approved." };
  const answered = node.history.some((entry) => entry.action === "edited");
  if (
    node.type === "decision" &&
    (node.detail.trim() === "" || node.detail.trim() === "Not decided" || (node.status === "open" && !answered))
  ) {
    return { graph, error: "Record the agreed answer before approving this decision." };
  }
  const origin = node.origin === "inferred" ? "freelancer" : node.origin;
  const next = {
    ...graph,
    nodes: graph.nodes.map((candidate) =>
      candidate.id === id
        ? {
            ...candidate,
            origin,
            status: "approved" as const,
            history: [
              ...candidate.history,
              {
                at,
                action: "approved" as const,
                note: note || `Approved by ${actor}.`,
                fromStatus: candidate.status,
                toStatus: "approved" as const,
              },
            ].slice(-60),
          }
        : candidate,
    ),
  };
  return { graph: next, error: null };
}

export function setNodeStatus(
  graph: ScopeGraph,
  id: string,
  status: NodeStatus,
  at: string,
  note: string,
): MutationResult {
  const node = graph.nodes.find((candidate) => candidate.id === id);
  if (!node) return { graph, error: "That node no longer exists." };
  if (status === "approved") return { graph, error: "Use approveNode so the approval is recorded." };
  const action: NodeHistory["action"] =
    status === "excluded" ? "excluded" : status === "deferred" ? "deferred" : "status_changed";
  const next = {
    ...graph,
    nodes: graph.nodes.map((candidate) =>
      candidate.id === id
        ? {
            ...candidate,
            status,
            history: [
              ...candidate.history,
              {
                at,
                action,
                note,
                fromStatus: candidate.status,
                toStatus: status,
              },
            ].slice(-60),
          }
        : candidate,
    ),
  };
  return { graph: next, error: null };
}

export function edgesOf(graph: ScopeGraph, nodeId: string): ScopeEdge[] {
  return graph.edges.filter((edge) => edge.from === nodeId || edge.to === nodeId);
}
