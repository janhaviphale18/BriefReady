import { describe, expect, it } from "vitest";
import { graphIssues } from "@/lib/scope/graph";
import { nodeId } from "@/lib/scope/ids";
import { expandDecision, skeletonGraph } from "@/lib/scope/templateGraph";
import { at } from "./graphFixtures";

describe("template graph expansion", () => {
  it("creates decision, deliverable and acceptance nodes with stable ids", () => {
    const expanded = expandDecision(
      {
        key: "booking",
        status: "open",
        value: "A booking flow",
        evidence: null,
        origin: "template",
        tag: "a",
      },
      at,
    );
    expect(expanded.nodes.some((item) => item.type === "decision")).toBe(true);
    expect(expanded.nodes.some((item) => item.type === "deliverable")).toBe(true);
    expect(expanded.nodes.some((item) => item.type === "acceptance")).toBe(true);
    const ids = expanded.nodes.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    const again = expandDecision(
      {
        key: "booking",
        status: "open",
        value: "A booking flow",
        evidence: null,
        origin: "template",
        tag: "a",
      },
      at,
    );
    expect(again.nodes.map((item) => item.id)).toEqual(ids);
  });

  it("links decisions that depend on each other and drops work behind an exclusion", () => {
    const graph = skeletonGraph(
      [
        {
          key: "booking",
          status: "approved",
          value: "Customers send an enquiry",
          evidence: null,
          origin: "freelancer",
          tag: "a",
        },
        {
          key: "payment",
          status: "excluded",
          value: "No online payment",
          evidence: null,
          origin: "template",
          tag: "b",
        },
      ],
      at,
    );
    const dependency = graph.edges.find(
      (item) =>
        item.type === "depends_on" &&
        item.from === nodeId("decision", "booking") &&
        item.to === nodeId("decision", "payment"),
    );
    expect(dependency).toBeDefined();
    const codes = graphIssues(graph).map((issue) => issue.code);
    expect(codes).not.toContain("depends_on_cycle");
    expect(codes).not.toContain("edge_missing_node");
    expect(codes).not.toContain("produces_excluded");
    const paymentDeliverable = graph.nodes.find(
      (item) => item.type === "deliverable" && item.decisionKey === "payment",
    );
    expect(paymentDeliverable).toBeUndefined();
  });

  it("returns an empty expansion for an unknown decision key", () => {
    const expanded = expandDecision(
      {
        key: "not-a-decision",
        status: "open",
        value: "",
        evidence: null,
        origin: "template",
        tag: "a",
      },
      at,
    );
    expect(expanded.nodes).toEqual([]);
    expect(expanded.edges).toEqual([]);
  });
});
