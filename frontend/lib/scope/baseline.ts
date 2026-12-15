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

function nodeMap(snapshot: GraphSnapshot): Map<string, ScopeNode> {
  return new Map(snapshot.nodes.map((node) => [node.id, node]));
}

export function snapshotOf(project: Project): GraphSnapshot {
  return { messages: project.messages, nodes: project.nodes, edges: project.edges };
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
        before: old.evidence?.status ?? "none",
        after: node.evidence?.status ?? "none",
      });
    }
  }
  for (const node of previous.nodes) {
    if (!after.has(node.id)) {
      items.push({ kind: "removed", nodeId: node.id, title: node.title, before: node.status, after: "" });
    }
  }

  const edgeIds = new Set(current.edges.map((edge) => edge.id));
  const previousEdgeIds = new Set(previous.edges.map((edge) => edge.id));
  for (const edge of current.edges) {
    if (!previousEdgeIds.has(edge.id)) {
      items.push({ kind: "relation", nodeId: edge.id, title: edge.type, before: "", after: "added" });
    }
  }
  for (const edge of previous.edges) {
    if (!edgeIds.has(edge.id)) {
      items.push({ kind: "relation", nodeId: edge.id, title: edge.type, before: "removed", after: "" });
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

export function freezeBaseline(
  project: Project,
  actor: string,
  note: string,
  at: string,
): { project: Project; baseline: Baseline } {
  const parent = latestBaseline(project);
  const version = project.baselines.length + 1;
  const snapshot = snapshotOf(project);
  const changelog = diffSnapshots(parent?.graph ?? null, snapshot)
    .slice(0, 40)
    .map((item) => {
      if (item.kind === "added") return `Added ${item.title}`;
      if (item.kind === "removed") return `Removed ${item.title}`;
      if (item.kind === "status") return `${item.title}: ${item.before} to ${item.after}`;
      if (item.kind === "wording") return `Reworded ${item.title}`;
      if (item.kind === "evidence") return `Evidence ${item.title}: ${item.before} to ${item.after}`;
      return `Relation ${item.title} ${item.after || item.before}`;
    });
  const baseline: Baseline = {
    id: baselineId(project.id, version),
    version,
    projectId: project.id,
    graph: snapshot,
    createdAt: at,
    approval: { approvedBy: actor, approvedAt: at, note: note.slice(0, 300) },
    changelog: changelog.length > 0 ? changelog : ["First baseline."],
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
          detail: `${snapshot.nodes.length} nodes, ${snapshot.edges.length} relations. Approved by ${actor}.`,
          quote: null,
          actor,
        },
      ],
      updatedAt: at,
    },
  };
}

function section(title: string, lines: string[]): string {
  return [`## ${title}`, "", ...(lines.length > 0 ? lines : ["_None._"]), ""].join("\n");
}

function decisionLines(project: Project, statuses: string[]): string[] {
  return project.nodes
    .filter((node) => node.type === "decision" && statuses.includes(node.status))
    .map((node) => `- **${node.title}**: ${node.detail || "No detail."} (${node.status})`);
}

function nodeLines(project: Project, type: ScopeNode["type"], statuses: string[]): string[] {
  return project.nodes
    .filter(
      (node) => node.type === type && statuses.includes(node.status) && node.origin !== "template",
    )
    .map((node) => `- ${node.title}: ${node.status}${node.origin === "inferred" ? " (inferred)" : ""}`);
}

function approvalHistory(project: Project): string[] {
  const lines: string[] = [];
  for (const node of project.nodes) {
    for (const entry of node.history) {
      if (entry.action !== "approved") continue;
      lines.push(`- ${node.title}: ${entry.note || "Approved"} (${entry.at})`);
    }
  }
  return lines.slice(-40);
}

export function receiptMarkdown(project: Project, baseline: Baseline | null): string {
  const approved = decisionLines(project, ["approved"]);
  const open = decisionLines(project, ["open", "proposed", "conflicted", "deferred"]);
  const excluded = decisionLines(project, ["excluded"]);
  const stated = decisionLines(project, ["stated"]);
  const statements = nodeLines(project, "statement", ["stated", "approved"]);
  const deliverables = nodeLines(project, "deliverable", ["approved"]);
  const proposedDeliverables = nodeLines(project, "deliverable", ["proposed", "open", "deferred"]);
  const acceptance = nodeLines(project, "acceptance", ["approved"]);
  const inferred = project.nodes
    .filter((node) => node.origin === "inferred" && node.status !== "approved")
    .slice(0, 40)
    .map((node) => `- ${node.title} (${node.status})`);
  const templates = project.nodes
    .filter((node) => node.origin === "template")
    .slice(0, 40)
    .map((node) => `- ${node.title} (${node.type}, ${node.status})`);
  const evidence = project.nodes
    .filter((node) => node.evidence)
    .map(
      (node) =>
        `- ${node.title}: “${node.evidence?.quote ?? ""}” (${node.evidence?.status ?? "none"}, characters ${
          node.evidence?.start ?? 0
        }-${node.evidence?.end ?? 0})`,
    );
  const approval = baseline
    ? [`- Version ${baseline.version} frozen ${baseline.approval.approvedAt} by ${baseline.approval.approvedBy}.`]
    : ["- No baseline frozen yet."];
  const history = approvalHistory(project);
  const drift = baseline
    ? driftSinceBaseline(project).map((item) => `- ${item.kind}: ${item.title} (${item.before} to ${item.after})`)
    : [];
  const label =
    project.sampleKey !== null
      ? "Sample request. Rule-based result, not an AI call on the client text."
      : project.engine === "rules"
        ? "Rules-engine result. Limited extraction, not AI parity."
        : `Engine: ${project.engine ?? "unknown"}.`;

  return [
    `# Scope receipt: ${project.name}`,
    "",
    `${label}`,
    `Project ID: ${project.id}`,
    `Updated: ${project.updatedAt}`,
    "",
    section("Agreed scope", approved),
    section("Open decisions", open),
    section("Excluded", excluded),
    section("Stated by the client, not approved", stated),
    section("Client statements", statements),
    section("Deliverables, approved only", deliverables),
    section("Deliverables still proposed", proposedDeliverables),
    section("Acceptance tests, approved only", acceptance),
    section("Inferred, awaiting your decision", inferred),
    section("Template suggestions, not client requests", templates),
    section("Evidence ledger", evidence),
    section("Approval", approval),
    section("Approval history", history),
    section("Drift since baseline", drift),
  ].join("\n");
}
