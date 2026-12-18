import { isCriticalDecision } from "./evidence";
import { admissionId, baselineId } from "./ids";
import type { Baseline, GraphSnapshot, Project, ScopeNode } from "./model";

export type DriftKind = "added" | "removed" | "status" | "wording" | "evidence" | "relation";

export interface DriftItem {
  kind: DriftKind;
  nodeId: string;
  title: string;
  before: string;
  after: string;
}

function cloneSnapshot(snapshot: GraphSnapshot): GraphSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as GraphSnapshot;
}

export function snapshotOf(project: Project): GraphSnapshot {
  return cloneSnapshot({ messages: project.messages, nodes: project.nodes, edges: project.edges });
}

function nodeMap(snapshot: GraphSnapshot): Map<string, ScopeNode> {
  return new Map(snapshot.nodes.map((node) => [node.id, node]));
}

export function diffSnapshots(previous: GraphSnapshot | null, current: GraphSnapshot): DriftItem[] {
  if (!previous) return [];
  const before = nodeMap(previous);
  const after = nodeMap(current);
  const items: DriftItem[] = [];
  for (const node of current.nodes) {
    const old = before.get(node.id);
    if (!old) {
      items.push({ kind: "added", nodeId: node.id, title: node.title, before: "", after: node.status });
      continue;
    }
    if (old.status !== node.status) {
      items.push({ kind: "status", nodeId: node.id, title: node.title, before: old.status, after: node.status });
    }
    if (old.detail !== node.detail) {
      items.push({ kind: "wording", nodeId: node.id, title: node.title, before: old.detail, after: node.detail });
    }
    if ((old.evidence?.status ?? "none") !== (node.evidence?.status ?? "none")) {
      items.push({
        kind: "evidence",
        nodeId: node.id,
        title: node.title,
        before: old.evidence ? "Quote found" : "No quote",
        after: node.evidence ? "Quote found" : "No quote",
      });
    }
  }
  for (const node of previous.nodes) {
    if (!after.has(node.id)) {
      items.push({ kind: "removed", nodeId: node.id, title: node.title, before: node.status, after: "" });
    }
  }
  const currentEdges = new Set(current.edges.map((edge) => edge.id));
  const previousEdges = new Set(previous.edges.map((edge) => edge.id));
  for (const edge of current.edges) {
    if (!previousEdges.has(edge.id)) {
      items.push({ kind: "relation", nodeId: edge.id, title: edge.type.replaceAll("_", " "), before: "", after: "added" });
    }
  }
  for (const edge of previous.edges) {
    if (!currentEdges.has(edge.id)) {
      items.push({ kind: "relation", nodeId: edge.id, title: edge.type.replaceAll("_", " "), before: "removed", after: "" });
    }
  }
  return items;
}

export function latestBaseline(project: Project): Baseline | null {
  return project.baselines[project.baselines.length - 1] ?? null;
}

export function driftSinceBaseline(project: Project): DriftItem[] {
  const baseline = latestBaseline(project);
  if (!baseline) return [];
  return diffSnapshots(baseline.graph, snapshotOf(project));
}

export function baselineReadiness(project: Project | null): { ok: boolean; reason: string; warnings: string[] } {
  if (!project) return { ok: false, reason: "Paste and check a request first.", warnings: [] };
  const approved = project.nodes.filter((node) => node.status === "approved");
  if (approved.length === 0) {
    return { ok: false, reason: "Confirm at least one item by you before freezing a baseline.", warnings: [] };
  }
  const warnings: string[] = [];
  const critical = project.nodes.filter(isCriticalDecision);
  if (critical.length > 0) {
    warnings.push(
      `${critical.length} critical decision${critical.length === 1 ? "" : "s"} still unresolved: ${critical
        .slice(0, 4)
        .map((node) => node.title)
        .join(", ")}.`,
    );
  }
  const weak = project.nodes.filter(
    (node) => node.status === "stated" && (node.support === "unclear" || node.support === "contradicted"),
  );
  if (weak.length > 0) {
    warnings.push(
      `${weak.length} stated item${weak.length === 1 ? "" : "s"} did not fully match the quote and remain open.`,
    );
  }
  const unverified = project.nodes.filter((node) => node.evidence?.status === "unverified").length;
  if (unverified > 0) warnings.push(`${unverified} quote${unverified === 1 ? "" : "s"} not found in the source message.`);
  if (project.baselines.length > 0 && driftSinceBaseline(project).length === 0) {
    warnings.push("Nothing changed since the last baseline. A new version would repeat the same snapshot.");
  }
  return { ok: true, reason: "", warnings };
}

function freezeChangelog(parent: Baseline | null, snapshot: GraphSnapshot): string[] {
  const items = diffSnapshots(parent?.graph ?? null, snapshot).slice(0, 40).map((item) => {
    if (item.kind === "added") return `Added ${item.title}`;
    if (item.kind === "removed") return `Removed ${item.title}`;
    if (item.kind === "status") return `${item.title}: ${item.before} to ${item.after}`;
    if (item.kind === "wording") return `Reworded ${item.title}`;
    if (item.kind === "evidence") return `Evidence for ${item.title}: ${item.before} to ${item.after}`;
    return `Relation ${item.title} ${item.after || item.before}`;
  });
  return items.length > 0 ? items : ["First baseline."];
}

export function freezeBaseline(
  project: Project,
  actor: string,
  note: string,
  at: string,
): { project: Project; baseline: Baseline } {
  const parent = latestBaseline(project);
  const version = project.baselines.length + 1;
  const snapshot = snapshotOf(project);
  const baseline: Baseline = {
    id: baselineId(project.id, version),
    version,
    projectId: project.id,
    graph: snapshot,
    createdAt: at,
    approval: { approvedBy: actor, approvedAt: at, note: note.slice(0, 300) },
    changelog: freezeChangelog(parent, snapshot),
    parentVersion: parent?.version ?? null,
  };
  return {
    baseline,
    project: {
      ...project,
      baselines: [...project.baselines, baseline],
      admissions: [
        ...project.admissions,
        {
          id: admissionId("baseline", at, `v${version}`),
          kind: "baseline",
          at,
          title: `Baseline v${version} frozen`,
          detail: `${snapshot.nodes.length} nodes and ${snapshot.edges.length} relations. Confirmed by ${actor}.`,
          quote: null,
          actor,
        },
      ],
      updatedAt: at,
    },
  };
}


