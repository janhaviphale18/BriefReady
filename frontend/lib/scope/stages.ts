import { baselineReadiness } from "./baseline";
import type { Project } from "./model";

export const stages = ["paste", "label", "graph", "simulate", "reply", "baseline", "drift"] as const;
export type Stage = (typeof stages)[number];

export interface StageInfo {
  id: Stage;
  label: string;
  summary: string;
}

export const stageInfo: StageInfo[] = [
  { id: "paste", label: "Paste", summary: "Paste the client request or a long email thread." },
  { id: "label", label: "Label", summary: "Check each claim, its quote and its evidence level." },
  { id: "graph", label: "Graph", summary: "See the scope graph and the gaps blocking approval." },
  { id: "simulate", label: "Simulate", summary: "Compare two hypotheses for one open claim. Choosing only proposes." },
  { id: "reply", label: "Reply", summary: "Read a client reply and turn changes into proposals." },
  { id: "baseline", label: "Baseline", summary: "Confirm items and freeze an immutable version with a receipt." },
  { id: "drift", label: "Drift", summary: "Handle post-baseline changes and export a change order." },
];

export function stageIndex(stage: Stage): number {
  return stages.indexOf(stage);
}

export function hasOpenDecision(project: Project): boolean {
  return project.nodes.some(
    (node) =>
      node.type === "decision" &&
      (node.status === "open" || node.status === "proposed" || node.status === "conflicted"),
  );
}

export function stageReady(project: Project | null, stage: Stage): { ok: boolean; reason: string } {
  if (stage === "paste") return { ok: true, reason: "" };
  if (!project) return { ok: false, reason: "Paste and check a request first." };
  if (stage === "simulate" && !hasOpenDecision(project)) {
    return { ok: false, reason: "There is no open claim to compare." };
  }
  if (stage === "drift" && project.baselines.length === 0) {
    return { ok: false, reason: "Freeze a baseline before watching for drift." };
  }
  if (stage === "baseline" && project.nodes.length === 0) {
    return { ok: false, reason: "Analyse a request before freezing a baseline." };
  }
  return { ok: true, reason: "" };
}

export function baselineReady(project: Project | null): { ok: boolean; reason: string } {
  const readiness = baselineReadiness(project);
  return { ok: readiness.ok, reason: readiness.ok ? readiness.warnings[0] ?? "" : readiness.reason };
}
