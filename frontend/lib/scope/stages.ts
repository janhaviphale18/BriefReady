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
  { id: "label", label: "Label", summary: "Check each decision, its evidence and its origin." },
  { id: "graph", label: "Graph", summary: "See the Scope DNA and the gaps that block approval." },
  { id: "simulate", label: "Simulate", summary: "Compare two parallel builds for one open decision." },
  { id: "reply", label: "Reply", summary: "Read the client reply and update the graph." },
  { id: "baseline", label: "Baseline", summary: "Approve and freeze a version with a receipt." },
  { id: "drift", label: "Drift", summary: "Catch scope changes after the baseline." },
];

export function stageIndex(stage: Stage): number {
  return stages.indexOf(stage);
}

export function hasOpenDecision(project: Project): boolean {
  return project.nodes.some(
    (node) => node.status === "open" || node.status === "proposed" || node.status === "conflicted",
  );
}

export function stageReady(project: Project | null, stage: Stage): { ok: boolean; reason: string } {
  if (stage === "paste") return { ok: true, reason: "" };
  if (!project) return { ok: false, reason: "Paste and check a request first." };
  if (stage === "simulate" && !hasOpenDecision(project)) {
    return { ok: false, reason: "There is no open decision to compare." };
  }
  if (stage === "drift" && project.baselines.length === 0) {
    return { ok: false, reason: "Freeze a baseline before watching for drift." };
  }
  return { ok: true, reason: "" };
}

export function baselineReady(project: Project | null): { ok: boolean; reason: string } {
  if (!project) return { ok: false, reason: "Paste and check a request first." };
  if (!project.nodes.some((node) => node.status === "approved")) {
    return { ok: false, reason: "Approve at least one decision before freezing a baseline." };
  }
  return { ok: true, reason: "" };
}
