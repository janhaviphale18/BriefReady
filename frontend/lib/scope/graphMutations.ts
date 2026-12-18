import { canApproveNode } from "./evidence";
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
  patch: Partial<Pick<ScopeNode, "title" | "detail" | "origin">>,
  at: string,
  note: string,
): MutationResult {
  const node = graph.nodes.find((candidate) => candidate.id === id);
  if (!node) return { graph, error: "That node no longer exists." };
  if (node.status === "approved") {
    return {
      graph,
      error: `${node.title} is confirmed by you. Propose a client change and use Accept and re-approve to alter it.`,
    };
  }
  const title = patch.title?.trim() || node.title;
  const detail = patch.detail ?? node.detail;
  const origin = patch.origin ?? node.origin;
  const changed = title !== node.title || detail !== node.detail || origin !== node.origin;
  if (!changed) return { graph, error: "Nothing changed yet." };
  const entry: NodeHistory = {
    at,
    action: "edited",
    note,
    fromStatus: null,
    toStatus: null,
  };
  const updated: ScopeNode = {
    ...node,
    title: title.slice(0, 160),
    detail: detail.slice(0, 800),
    origin,
    support: "unchecked",
    supportSource: "none",
    supportReason: undefined,
    supportUncovered: undefined,
    history: [...node.history, entry].slice(-60),
  };
  return {
    graph: { ...graph, nodes: graph.nodes.map((candidate) => (candidate.id === id ? updated : candidate)) },
    error: null,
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
  const check = canApproveNode(node);
  if (!check.ok) return { graph, error: check.reason };
  const origin = node.origin === "inferred" || node.origin === "template" ? "freelancer" : node.origin;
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
                note: note || `Confirmed by ${actor}.`,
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
  if (status === "approved") return { graph, error: "Use approve so the approval is recorded with your name." };
  if (node.status === "approved") {
    return {
      graph,
      error: `${node.title} is confirmed by you. Accepted client changes can be re-approved from their proposal card.`,
    };
  }
  if (node.status === status) return { graph, error: `That item is already ${status}.` };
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
