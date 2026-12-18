import { edgeId } from "@/lib/scope/ids";
import type { ScopeEdge, ScopeGraph, ScopeNode } from "@/lib/scope/model";

export const at = "2026-12-15T10:00:00.000Z";

export function node(
  overrides: Partial<ScopeNode> & Pick<ScopeNode, "id" | "type" | "title">,
): ScopeNode {
  return {
    detail: "",
    status: "proposed",
    origin: "template",
    evidence: null,
    scenarioTag: null,
    decisionKey: null,
    createdAt: at,
    history: [],
    ...overrides,
  };
}

export function edge(type: ScopeEdge["type"], from: string, to: string): ScopeEdge {
  return { id: edgeId(type, from, to), type, from, to, note: "", createdAt: at };
}

export function emptyGraph(): ScopeGraph {
  return { messages: [], nodes: [], edges: [] };
}
