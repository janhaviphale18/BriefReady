import type { ScopeEdge, ScopeGraph, ScopeNode } from "./model";

export type GraphIssueCode =
  | "duplicate_node"
  | "duplicate_edge"
  | "edge_missing_node"
  | "self_edge"
  | "depends_on_cycle"
  | "client_without_evidence"
  | "approved_without_support"
  | "approved_inferred"
  | "deliverable_without_producer"
  | "produces_excluded";

export interface GraphIssue {
  code: GraphIssueCode;
  message: string;
  nodeIds: string[];
  edgeIds: string[];
}

export interface GraphHealth {
  totalNodes: number;
  clientNodes: number;
  evidenceNodes: number;
  unverifiedEvidence: number;
  inferredAwaitingApproval: number;
  orphanNodes: number;
  unsupportedApproved: number;
  approvedScope: number;
  openDecisions: number;
  blockedDeliverables: number;
  issues: GraphIssue[];
}

export function nodeById(graph: ScopeGraph): Map<string, ScopeNode> {
  return new Map(graph.nodes.map((node) => [node.id, node]));
}

export function outgoingEdges(graph: ScopeGraph, nodeId: string, type?: string): ScopeEdge[] {
  return graph.edges.filter((edge) => edge.from === nodeId && (!type || edge.type === type));
}

export function incomingEdges(graph: ScopeGraph, nodeId: string, type?: string): ScopeEdge[] {
  return graph.edges.filter((edge) => edge.to === nodeId && (!type || edge.type === type));
}

export function dependsOnCycle(graph: ScopeGraph): string[] | null {
  const adjacency = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (edge.type !== "depends_on") continue;
    const list = adjacency.get(edge.from) ?? [];
    list.push(edge.to);
    adjacency.set(edge.from, list);
  }
  const state = new Map<string, number>();
  const stack: string[] = [];
  let cycle: string[] | null = null;

  const visit = (id: string): boolean => {
    const current = state.get(id) ?? 0;
    if (current === 1) {
      const start = stack.indexOf(id);
      cycle = [...stack.slice(start), id];
      return true;
    }
    if (current === 2) return false;
    state.set(id, 1);
    stack.push(id);
    for (const next of adjacency.get(id) ?? []) {
      if (visit(next)) return true;
    }
    stack.pop();
    state.set(id, 2);
    return false;
  };

  for (const id of adjacency.keys()) {
    if (visit(id)) break;
  }
  return cycle;
}

export function hasApprovalRecord(node: ScopeNode): boolean {
  return node.history.some((entry) => entry.action === "approved" && entry.toStatus === "approved");
}

export function hasVerifiedEvidence(node: ScopeNode): boolean {
  return node.evidence !== null && node.evidence.status === "verified";
}

export function countsAsScope(node: ScopeNode): boolean {
  return node.status === "approved" && node.origin !== "inferred";
}

export function graphIssues(graph: ScopeGraph): GraphIssue[] {
  const issues: GraphIssue[] = [];
  const nodes = new Map<string, ScopeNode>();
  const edges = new Set<string>();

  for (const node of graph.nodes) {
    if (nodes.has(node.id)) {
      issues.push({
        code: "duplicate_node",
        message: `Two nodes share the id ${node.id}.`,
        nodeIds: [node.id],
        edgeIds: [],
      });
    }
    nodes.set(node.id, node);
  }

  for (const edge of graph.edges) {
    if (edges.has(edge.id)) {
      issues.push({
        code: "duplicate_edge",
        message: `Two relations share the id ${edge.id}.`,
        nodeIds: [edge.from, edge.to],
        edgeIds: [edge.id],
      });
    }
    edges.add(edge.id);
    if (!nodes.has(edge.from) || !nodes.has(edge.to)) {
      issues.push({
        code: "edge_missing_node",
        message: "A relation points at a node that does not exist.",
        nodeIds: [edge.from, edge.to],
        edgeIds: [edge.id],
      });
    }
    if (edge.from === edge.to) {
      issues.push({
        code: "self_edge",
        message: "A node cannot relate to itself.",
        nodeIds: [edge.from],
        edgeIds: [edge.id],
      });
    }
  }

  for (const node of graph.nodes) {
    if (node.origin === "client" && node.evidence === null) {
      issues.push({
        code: "client_without_evidence",
        message: `"${node.title}" is marked as client wording but has no quote.`,
        nodeIds: [node.id],
        edgeIds: [],
      });
    }
    if (node.status === "approved" && !hasVerifiedEvidence(node) && !hasApprovalRecord(node)) {
      issues.push({
        code: "approved_without_support",
        message: `"${node.title}" is approved without a verified quote or an approval record.`,
        nodeIds: [node.id],
        edgeIds: [],
      });
    }
    if (node.status === "approved" && node.origin === "inferred") {
      issues.push({
        code: "approved_inferred",
        message: `"${node.title}" is an inference marked as agreed scope. Change its origin or keep it proposed.`,
        nodeIds: [node.id],
        edgeIds: [],
      });
    }
    if (node.type === "deliverable") {
      const producers = incomingEdges(graph, node.id, "produces");
      if (producers.length === 0) {
        issues.push({
          code: "deliverable_without_producer",
          message: `"${node.title}" has no requirement or decision that produces it.`,
          nodeIds: [node.id],
          edgeIds: [],
        });
      }
      for (const producer of producers) {
        const source = nodes.get(producer.from);
        if (source && source.type !== "requirement" && source.type !== "decision") {
          issues.push({
            code: "deliverable_without_producer",
            message: `"${node.title}" is produced by a ${source.type}, not a requirement or decision.`,
            nodeIds: [node.id, source.id],
            edgeIds: [producer.id],
          });
        }
      }
    }
  }

  for (const edge of graph.edges) {
    if (edge.type !== "produces") continue;
    const target = nodes.get(edge.to);
    if (target && target.status === "excluded") {
      issues.push({
        code: "produces_excluded",
        message: `"${target.title}" is excluded but something still produces it.`,
        nodeIds: [target.id],
        edgeIds: [edge.id],
      });
    }
  }

  const cycle = dependsOnCycle(graph);
  if (cycle) {
    issues.push({
      code: "depends_on_cycle",
      message: "Dependency edges form a loop. Break the loop before approving.",
      nodeIds: cycle,
      edgeIds: [],
    });
  }

  return issues;
}

export function graphHealth(graph: ScopeGraph): GraphHealth {
  const issues = graphIssues(graph);
  const connected = new Set<string>();
  for (const edge of graph.edges) {
    connected.add(edge.from);
    connected.add(edge.to);
  }

  return {
    totalNodes: graph.nodes.length,
    clientNodes: graph.nodes.filter((node) => node.origin === "client").length,
    evidenceNodes: graph.nodes.filter((node) => hasVerifiedEvidence(node)).length,
    unverifiedEvidence: graph.nodes.filter((node) => node.evidence?.status === "unverified").length,
    inferredAwaitingApproval: graph.nodes.filter(
      (node) => node.origin === "inferred" && node.status !== "approved" && node.status !== "excluded",
    ).length,
    orphanNodes: graph.nodes.filter((node) => !connected.has(node.id)).length,
    unsupportedApproved: issues.filter((issue) => issue.code === "approved_without_support").length,
    approvedScope: graph.nodes.filter(countsAsScope).length,
    openDecisions: graph.nodes.filter(
      (node) =>
        node.type === "decision" &&
        (node.status === "open" || node.status === "proposed" || node.status === "conflicted"),
    ).length,
    blockedDeliverables: graph.nodes.filter((node) => {
      if (node.type !== "deliverable") return false;
      if (node.status === "approved") return false;
      const producers = incomingEdges(graph, node.id, "produces");
      if (producers.length === 0) return true;
      return producers.some((edge) => {
        const source = graph.nodes.find((candidate) => candidate.id === edge.from);
        return !source || source.status !== "approved";
      });
    }).length,
    issues,
  };
}
