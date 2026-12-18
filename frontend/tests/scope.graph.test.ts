import { describe, expect, it } from "vitest";
import { dependsOnCycle, graphIssues } from "@/lib/scope/graph";
import { graphHealth } from "@/lib/scope/graphHealth";
import { addEdge, addNode, approveNode, removeNode, setNodeStatus } from "@/lib/scope/graphMutations";
import type { ScopeGraph } from "@/lib/scope/model";
import { at, edge, emptyGraph, node } from "./graphFixtures";

describe("graph invariants", () => {
  it("detects a dependency cycle", () => {
    const first = node({ id: "a", type: "decision", title: "A", status: "approved" });
    const second = node({ id: "b", type: "decision", title: "B", status: "approved" });
    const graph: ScopeGraph = {
      messages: [],
      nodes: [first, second],
      edges: [edge("depends_on", "a", "b"), edge("depends_on", "b", "a")],
    };
    expect(dependsOnCycle(graph)).not.toBeNull();
    expect(graphIssues(graph).some((issue) => issue.code === "depends_on_cycle")).toBe(true);
  });

  it("flags an approved inference and an unsupported approval", () => {
    const graph: ScopeGraph = {
      messages: [],
      nodes: [
        node({ id: "one", type: "assumption", title: "Maybe accounts", status: "approved", origin: "inferred" }),
        node({ id: "two", type: "requirement", title: "Needs proof", status: "approved", origin: "client" }),
      ],
      edges: [],
    };
    const codes = graphIssues(graph).map((issue) => issue.code);
    expect(codes).toContain("approved_inferred");
    expect(codes).toContain("approved_without_support");
    expect(codes).toContain("client_without_evidence");
    expect(graphHealth(graph).unsupportedApproved).toBe(2);
  });

  it("counts approved client scope but not inferred work", () => {
    const graph: ScopeGraph = {
      messages: [],
      nodes: [
        node({ id: "one", type: "requirement", title: "Client scope", status: "approved", origin: "client" }),
        node({ id: "two", type: "assumption", title: "Inference", status: "approved", origin: "inferred" }),
        node({ id: "three", type: "decision", title: "Open", status: "open", origin: "template" }),
      ],
      edges: [],
    };
    const health = graphHealth(graph);
    expect(health.totalNodes).toBe(3);
    expect(health.approvedScope).toBe(1);
    expect(health.openDecisions).toBe(1);
    expect(health.orphanNodes).toBe(3);
  });
});

describe("graph mutations", () => {
  it("rejects duplicate nodes, missing endpoints and self relations", () => {
    const first = node({ id: "a", type: "requirement", title: "A" });
    const withNode = addNode(emptyGraph(), first);
    expect(withNode.error).toBeNull();
    expect(addNode(withNode.graph, first).error).not.toBeNull();
    expect(addEdge(emptyGraph(), "depends_on", "a", "missing", at).error).not.toBeNull();
    expect(addEdge(withNode.graph, "depends_on", "a", "a", at).error).not.toBeNull();
  });

  it("records an approval with an actor and clears inferred origin", () => {
    const graph: ScopeGraph = {
      messages: [],
      nodes: [node({ id: "a", type: "assumption", title: "Inferred", origin: "inferred" })],
      edges: [],
    };
    const approved = approveNode(graph, "a", "Asha", at, "");
    expect(approved.error).toBeNull();
    const target = approved.graph.nodes[0];
    expect(target?.status).toBe("approved");
    expect(target?.origin).toBe("freelancer");
    expect(target?.history.at(-1)?.action).toBe("approved");
    expect(target?.history.at(-1)?.note).toContain("Asha");
    expect(approveNode(approved.graph, "a", "Asha", at, "").error).toBe("That node is already approved.");
  });

  it("refuses to approve a decision that has no agreed answer yet", () => {
    const graph: ScopeGraph = {
      messages: [],
      nodes: [node({ id: "a", type: "decision", title: "Payment", detail: "Not decided" })],
      edges: [],
    };
    const blocked = approveNode(graph, "a", "Asha", at, "");
    expect(blocked.error).toContain("Record the agreed answer");
    expect(blocked.graph.nodes[0]?.status).not.toBe("approved");
  });

  it("refuses to approve an open decision until its wording is edited", () => {
    const graph: ScopeGraph = {
      messages: [],
      nodes: [
        node({
          id: "a",
          type: "decision",
          title: "Booking",
          detail: "A booking flow, enquiry or live slots",
          status: "open",
        }),
      ],
      edges: [],
    };
    const blocked = approveNode(graph, "a", "Asha", at, "");
    expect(blocked.error).toContain("Record the agreed answer");
    const answered: ScopeGraph = {
      ...graph,
      nodes: graph.nodes.map((item) =>
        item.id === "a"
          ? {
              ...item,
              detail: "Enquiry form, confirmed by phone",
              history: [{ at, action: "edited" as const, note: "Agreed on the call", fromStatus: null, toStatus: null }],
            }
          : item,
      ),
    };
    expect(approveNode(answered, "a", "Asha", at, "").error).toBeNull();
  });

  it("refuses to approve through the plain status setter", () => {
    const graph: ScopeGraph = {
      messages: [],
      nodes: [node({ id: "a", type: "requirement", title: "A" })],
      edges: [],
    };
    expect(setNodeStatus(graph, "a", "approved", at, "").error).toBe(
      "Use approveNode so the approval is recorded.",
    );
    expect(setNodeStatus(graph, "a", "excluded", at, "").graph.nodes[0]?.status).toBe("excluded");
  });

  it("removes a node together with every relation that touches it", () => {
    const graph: ScopeGraph = {
      messages: [],
      nodes: [
        node({ id: "a", type: "requirement", title: "A" }),
        node({ id: "b", type: "deliverable", title: "B" }),
      ],
      edges: [edge("produces", "a", "b")],
    };
    const removed = removeNode(graph, "a");
    expect(removed.nodes.map((item) => item.id)).toEqual(["b"]);
    expect(removed.edges).toEqual([]);
  });
});
