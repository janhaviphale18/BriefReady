export * from "./constants";
export * from "./schema";

import type { Message, ScopeEdge, ScopeNode } from "./schema";

export interface ScopeGraph {
  messages: Message[];
  nodes: ScopeNode[];
  edges: ScopeEdge[];
}

export function graphOf(project: { messages: Message[]; nodes: ScopeNode[]; edges: ScopeEdge[] }): ScopeGraph {
  return { messages: project.messages, nodes: project.nodes, edges: project.edges };
}
