import { countsAsScope, graphIssues, hasVerifiedEvidence, incomingEdges, type GraphIssue } from "./graph";
import type { ScopeGraph, ScopeNode } from "./model";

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
        const source: ScopeNode | undefined = graph.nodes.find((candidate) => candidate.id === edge.from);
        return !source || source.status !== "approved";
      });
    }).length,
    issues,
  };
}
