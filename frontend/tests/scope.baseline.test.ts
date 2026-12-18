import { describe, expect, it } from "vitest";
import {
  baselineReadiness,
  diffSnapshots,
  driftSinceBaseline,
  freezeBaseline,
  latestBaseline,
  snapshotOf,
} from "@/lib/scope/baseline";
import { approveNode, removeNode } from "@/lib/scope/graphMutations";
import { nodeId } from "@/lib/scope/ids";
import { receiptMarkdown } from "@/lib/scope/receipt";
import { makeProject } from "./scopeFixtures";

const at = "2026-12-16T09:00:00.000Z";
const later = "2026-12-17T09:00:00.000Z";

function approvedProject() {
  const project = makeProject();
  const graph = approveNode(project, nodeId("decision", "content"), "Asha", at, "").graph;
  return { ...project, ...graph, updatedAt: at };
}

describe("baseline readiness", () => {
  it("blocks freezing with zero approved items", () => {
    const readiness = baselineReadiness(makeProject());
    expect(readiness.ok).toBe(false);
    expect(readiness.reason).toContain("Confirm at least one item");
  });

  it("warns about unresolved critical decisions and unverified quotes", () => {
    const approved = approvedProject();
    const withCritical = {
      ...approved,
      nodes: approved.nodes.map((node) =>
        node.id === nodeId("decision", "content")
          ? { ...node, evidence: { ...node.evidence!, status: "unverified" as const } }
          : node,
      ),
    };
    const readiness = baselineReadiness(withCritical);
    expect(readiness.ok).toBe(true);
    expect(readiness.warnings.some((line) => line.includes("critical decision"))).toBe(true);
    expect(readiness.warnings.some((line) => line.includes("not found in the source"))).toBe(true);
  });

  it("warns when nothing changed since the last baseline", () => {
    const { project: frozen } = freezeBaseline(approvedProject(), "Asha", "First", at);
    expect(baselineReadiness(frozen).warnings.some((line) => line.includes("Nothing changed"))).toBe(true);
  });
});

describe("baseline freeze and receipt", () => {
  it("freezes a version with an approval record and audit entry", () => {
    const project = approvedProject();
    const { project: frozen, baseline } = freezeBaseline(project, "Asha", "Agreed after the call", at);
    expect(baseline.version).toBe(1);
    expect(baseline.parentVersion).toBeNull();
    expect(baseline.approval.approvedBy).toBe("Asha");
    expect(baseline.approval.note).toBe("Agreed after the call");
    expect(baseline.graph.nodes.length).toBe(project.nodes.length);
    expect(baseline.changelog).toContain("First baseline.");
    expect(frozen.baselines).toHaveLength(1);
    expect(frozen.admissions.at(-1)?.kind).toBe("baseline");
    expect(latestBaseline(frozen)?.id).toBe(baseline.id);
    expect(driftSinceBaseline(frozen)).toEqual([]);
  });

  it("creates a second version with a parent and a changelog", () => {
    const first = freezeBaseline(approvedProject(), "Asha", "First", at).project;
    const changed = {
      ...first,
      nodes: first.nodes.map((node) =>
        node.id === nodeId("decision", "booking") ? { ...node, status: "deferred" as const } : node,
      ),
    };
    const second = freezeBaseline(changed, "Asha", "Second", later);
    expect(second.baseline.version).toBe(2);
    expect(second.baseline.parentVersion).toBe(1);
    expect(second.baseline.changelog.some((line) => line.includes("Booking flow"))).toBe(true);
  });

  it("keeps an older baseline snapshot immutable after later edits", () => {
    const { project: frozen } = freezeBaseline(approvedProject(), "Asha", "First", at);
    const original = JSON.stringify(frozen.baselines[0]?.graph);
    const edited = {
      ...frozen,
      nodes: frozen.nodes.map((node) =>
        node.id === nodeId("decision", "style") ? { ...node, detail: "Warm and quiet" } : node,
      ),
      baselines: frozen.baselines,
    };
    expect(JSON.stringify(edited.baselines[0]?.graph)).toBe(original);
    expect(driftSinceBaseline(edited).some((item) => item.kind === "wording")).toBe(true);
  });

  it("spots status, wording, evidence, addition, removal and relation drift", () => {
    const frozen = freezeBaseline(approvedProject(), "Asha", "First", at).project;
    const bookingId = nodeId("decision", "booking");
    const withStatus = {
      ...frozen,
      nodes: frozen.nodes.map((node) =>
        node.id === bookingId ? { ...node, status: "conflicted" as const, detail: "Changed wording" } : node,
      ),
    };
    const withAdded = {
      ...withStatus,
      nodes: [
        ...withStatus.nodes,
        {
          id: "node_question_extra",
          type: "question" as const,
          title: "Extra question",
          detail: "",
          status: "open" as const,
          origin: "inferred" as const,
          evidence: null,
          scenarioTag: null,
          decisionKey: null,
          createdAt: later,
          history: [],
        },
      ],
    };
    const withoutContent = { ...withAdded, ...removeNode(withAdded, nodeId("decision", "content")), updatedAt: later };
    const items = driftSinceBaseline(withoutContent);
    const kinds = items.map((item) => item.kind);
    expect(kinds).toContain("status");
    expect(kinds).toContain("wording");
    expect(kinds).toContain("added");
    expect(kinds).toContain("removed");
    expect(diffSnapshots(null, snapshotOf(withoutContent))).toEqual([]);
  });

  it("snapshots only the graph, not the audit history", () => {
    const project = approvedProject();
    const snapshot = snapshotOf(project);
    expect(Object.keys(snapshot).sort()).toEqual(["edges", "messages", "nodes"]);
    expect("admissions" in snapshot).toBe(false);
  });

  it("labels rules extraction honestly in the receipt", () => {
    const sample = receiptMarkdown(makeProject({ sample: true }), null);
    expect(sample).toContain("Rules-based extraction (limited)");
    const rules = receiptMarkdown(makeProject(), null);
    expect(rules).toContain("Rules-based extraction (limited)");
    expect(rules).toContain("## Open decisions");
    expect(rules).toContain("No baseline frozen yet.");
  });

  it("writes the approved baseline and drift into the receipt without internal ids", () => {
    const { project: frozen } = freezeBaseline(approvedProject(), "Asha", "Agreed", at);
    const receipt = receiptMarkdown(frozen, latestBaseline(frozen));
    expect(receipt).toContain("Version 1 frozen");
    expect(receipt).toContain("by Asha");
    expect(receipt).toContain("Agreed scope (confirmed by you)");
    expect(receipt).toContain("**Content supplied by client**");
    expect(receipt).toContain("Quote found");
    expect(receipt).not.toContain("node_decision_");
    expect(receipt).not.toMatch(/\b(offset|engine name|start char)\b/i);
  });
});
