import type { NodeStatus, Project, ScopeNode } from "./model";

const manualExclusionNote = /^Marked excluded by /;

export function isManualExclusion(node: ScopeNode): boolean {
  if (node.status !== "excluded") return false;
  return node.history.some((entry) => entry.action === "excluded" && manualExclusionNote.test(entry.note));
}

export function manualExclusionNodes(project: Project): ScopeNode[] {
  return project.nodes.filter(isManualExclusion);
}

export function keyOf(node: ScopeNode): string {
  return node.decisionKey ?? node.id;
}

export function excludedKeys(project: Project): string[] {
  return project.nodes.filter((node) => node.status === "excluded").map(keyOf);
}

export function deferredKeys(project: Project): string[] {
  return project.nodes.filter((node) => node.status === "deferred").map(keyOf);
}

export function statusLabelFor(status: NodeStatus): string {
  if (status === "approved") return "approved by you";
  if (status === "stated") return "stated by the client";
  if (status === "excluded") return "excluded";
  if (status === "deferred") return "deferred";
  if (status === "proposed") return "proposed";
  if (status === "conflicted") return "in conflict";
  return "still open";
}
