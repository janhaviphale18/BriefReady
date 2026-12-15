import { describe, expect, it } from "vitest";
import { driftSinceBaseline, freezeBaseline, latestBaseline, receiptMarkdown, snapshotOf } from "@/lib/scope/baseline";
import { approveNode, removeNode } from "@/lib/scope/graphMutations";
import { nodeId } from "@/lib/scope/ids";
import { makeProject } from "./scopeFixtures";

const at = "2026-12-16T09:00:00.000Z";
const later = "2026-12-17T09:00:00.000Z";

function approvedProject() {
  const project = makeProject();
  const graph = approveNode(project, nodeId("decision", "content"), "Asha", at, "").graph;
  return { ...project, ...graph };
}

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
        node.id === nodeId("decision", "booking")
          ? { ...node, status: "deferred" as const }
          : node,
      ),
    };
    const second = freezeBaseline(changed, "Asha", "Second", later);
    expect(second.baseline.version).toBe(2);
    expect(second.baseline.parentVersion).toBe(1);
    expect(second.baseline.changelog.some((line) => line.includes("Booking flow"))).toBe(true);
  });

  it("spots status, wording, evidence, addition and removal drift", () => {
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
    const withoutContent = { ...withAdded, ...removeNode(withAdded, nodeId("decision", "content")) };
    const items = driftSinceBaseline(withoutContent);
    const kinds = items.map((item) => item.kind);
    expect(kinds).toContain("status");
    expect(kinds).toContain("wording");
    expect(kinds).toContain("added");
    expect(kinds).toContain("removed");
  });

  it("snapshots only the graph, not the audit history", () => {
    const project = approvedProject();
    const snapshot = snapshotOf(project);
    expect(Object.keys(snapshot).sort()).toEqual(["edges", "messages", "nodes"]);
    expect("admissions" in snapshot).toBe(false);
  });

  it("keeps the sample label honest in the receipt", () => {
    const sample = receiptMarkdown(makeProject({ sample: true }), null);
    expect(sample).toContain("Sample request. Rule-based result, not an AI call on the client text.");
    const rules = receiptMarkdown(makeProject(), null);
    expect(rules).toContain("Rules-engine result. Limited extraction, not AI parity.");
    expect(rules).toContain("## Open decisions");
    expect(rules).toContain("No baseline frozen yet.");
  });

  it("writes the approved baseline and drift into the receipt", () => {
    const { project: frozen } = freezeBaseline(approvedProject(), "Asha", "Agreed", at);
    const receipt = receiptMarkdown(frozen, latestBaseline(frozen));
    expect(receipt).toContain("Version 1 frozen");
    expect(receipt).toContain("by Asha");
    expect(receipt).toContain("## Agreed scope");
    expect(receipt).toContain("**Content supplier**");
  });
});
