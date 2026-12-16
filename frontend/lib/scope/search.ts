import type { ScopeNode } from "./model";

export const graphFilters = ["all", "open", "approved", "excluded", "template"] as const;
export type GraphFilter = (typeof graphFilters)[number];

export function matchesFilter(node: Pick<ScopeNode, "status" | "origin">, filter: GraphFilter): boolean {
  if (filter === "all") return true;
  if (filter === "open") {
    return (
      node.status === "open" || node.status === "proposed" || node.status === "conflicted" || node.status === "deferred"
    );
  }
  if (filter === "approved") return node.status === "approved";
  if (filter === "excluded") return node.status === "excluded";
  return node.origin === "template";
}

export function searchNodes(
  nodes: ScopeNode[],
  query: string,
  filter: GraphFilter,
  evidenceOnly: boolean,
): ScopeNode[] {
  const needle = query.trim().toLowerCase();
  return nodes
    .filter((node) => matchesFilter(node, filter))
    .filter((node) => !evidenceOnly || node.evidence?.status === "verified")
    .filter((node) => !needle || `${node.title} ${node.detail} ${node.type}`.toLowerCase().includes(needle))
    .sort((left, right) => left.title.localeCompare(right.title));
}

export function verifiedEvidenceCount(nodes: ScopeNode[]): number {
  return nodes.filter((node) => node.evidence?.status === "verified").length;
}
