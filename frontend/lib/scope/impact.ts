import type { Impact, Project, ScopeGraph } from "./model";

export interface RippleNode {
  id: string;
  title: string;
  type: string;
  depth: number;
  edgeType: string;
}

export function impactFromGraph(graph: ScopeGraph, rootIds: string[], maxDepth = 4): RippleNode[] {
  const present = new Map(graph.nodes.map((node) => [node.id, node]));
  const queue: Array<{ id: string; depth: number; edgeType: string }> = [];
  const seen = new Set<string>();
  for (const id of rootIds) {
    if (present.has(id) && !seen.has(id)) {
      seen.add(id);
      queue.push({ id, depth: 0, edgeType: "root" });
    }
  }
  const ripple: RippleNode[] = [];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    const node = present.get(current.id);
    if (node) ripple.push({ id: node.id, title: node.title, type: node.type, depth: current.depth, edgeType: current.edgeType });
    if (current.depth >= maxDepth) continue;
    for (const edge of graph.edges) {
      const nextId = edge.from === current.id ? edge.to : edge.to === current.id ? edge.from : null;
      if (!nextId || seen.has(nextId)) continue;
      seen.add(nextId);
      queue.push({ id: nextId, depth: current.depth + 1, edgeType: edge.type });
    }
  }
  return ripple;
}

export function impactForGraph(project: Project, rootIds: string[]): Impact {
  const ripple = impactFromGraph({ messages: project.messages, nodes: project.nodes, edges: project.edges }, rootIds);
  const affectedNodeIds = ripple.map((item) => item.id);
  const byId = new Map(project.nodes.map((node) => [node.id, node]));
  return {
    deliverables: ripple.filter((item) => item.type === "deliverable").map((item) => item.title),
    dependencies: ripple
      .filter((item) => item.edgeType === "depends_on" || item.edgeType === "blocks")
      .map((item) => item.title),
    openDecisions: ripple
      .filter((item) => byId.get(item.id)?.type === "decision" && byId.get(item.id)?.status !== "approved")
      .map((item) => item.title),
    acceptance: ripple.filter((item) => item.type === "acceptance").map((item) => item.title),
    questions: ripple.filter((item) => item.type === "question").map((item) => item.title),
    affectedNodeIds,
  };
}

export function impactedNodeIds(project: Project, nodeId: string): string[] {
  return impactFromGraph({ messages: project.messages, nodes: project.nodes, edges: project.edges }, [nodeId]).map(
    (item) => item.id,
  );
}
