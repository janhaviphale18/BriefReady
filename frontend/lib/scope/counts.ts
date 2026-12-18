import type { Project, ScopeNode } from "./model";
import { templateSuggestions, type TemplateSuggestion } from "./suggestions";

export interface ScopeSets {
  nodes: ScopeNode[];
  decisions: ScopeNode[];
  clientBacked: ScopeNode[];
  approved: ScopeNode[];
  exclusions: ScopeNode[];
  deferrals: ScopeNode[];
  openDecisions: ScopeNode[];
  stated: ScopeNode[];
  suggestions: TemplateSuggestion[];
}

export interface ScopeCounts {
  totalNodes: number;
  decisions: number;
  clientBacked: number;
  approved: number;
  exclusions: number;
  deferrals: number;
  openDecisions: number;
  stated: number;
  suggestions: number;
}

export function scopeSets(project: Project): ScopeSets {
  const nodes = project.nodes;
  const decisions = nodes.filter((node) => node.type === "decision");
  return {
    nodes,
    decisions,
    clientBacked: nodes.filter((node) => node.origin === "client" && node.evidence?.status === "verified"),
    approved: nodes.filter((node) => node.status === "approved"),
    exclusions: nodes.filter((node) => node.status === "excluded"),
    deferrals: nodes.filter((node) => node.status === "deferred"),
    openDecisions: decisions.filter(
      (node) => node.status === "open" || node.status === "proposed" || node.status === "conflicted",
    ),
    stated: decisions.filter((node) => node.status === "stated"),
    suggestions: templateSuggestions(project),
  };
}

export function scopeCounts(project: Project): ScopeCounts {
  const sets = scopeSets(project);
  return {
    totalNodes: sets.nodes.length,
    decisions: sets.decisions.length,
    clientBacked: sets.clientBacked.length,
    approved: sets.approved.length,
    exclusions: sets.exclusions.length,
    deferrals: sets.deferrals.length,
    openDecisions: sets.openDecisions.length,
    stated: sets.stated.length,
    suggestions: sets.suggestions.length,
  };
}

export function evidenceCounts(project: Project): { verified: number; unverified: number } {
  let verified = 0;
  let unverified = 0;
  for (const node of project.nodes) {
    if (!node.evidence) continue;
    if (node.evidence.status === "verified") verified += 1;
    else unverified += 1;
  }
  return { verified, unverified };
}

export const countLabels: Record<keyof ScopeCounts, { label: string; hint: string; stage: string }> = {
  totalNodes: { label: "nodes", hint: "Every claim, decision and deliverable in the graph.", stage: "graph" },
  decisions: { label: "claims", hint: "Claim nodes extracted from client wording or added by hand.", stage: "label" },
  clientBacked: { label: "client-backed", hint: "Claims whose exact quote was found in a stored client message.", stage: "graph" },
  approved: { label: "approved", hint: "Items you explicitly approved. Nothing is approved automatically.", stage: "baseline" },
  exclusions: { label: "excluded", hint: "Claims explicitly ruled out by a client quote or by you.", stage: "graph" },
  deferrals: { label: "deferred", hint: "Claims postponed to a later phase, never counted as agreed scope.", stage: "graph" },
  openDecisions: { label: "open", hint: "Unresolved claims or proposals still waiting for an outcome.", stage: "graph" },
  stated: { label: "stated", hint: "Claims stated by the client but not approved by you yet.", stage: "label" },
  suggestions: { label: "suggestions", hint: "Template ideas not in the graph, counts or receipt. They are never scope nodes.", stage: "label" },
};
