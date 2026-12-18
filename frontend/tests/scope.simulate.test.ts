import { describe, expect, it } from "vitest";
import { nodeId } from "@/lib/scope/ids";
import { applyVariant, buildScenario, impactSummary } from "@/lib/scope/simulate";
import { makeProject } from "./scopeFixtures";

const at = "2026-12-16T09:00:00.000Z";

describe("parallel build simulator", () => {
  it("builds two different plans for one decision", () => {
    const project = makeProject();
    const scenario = buildScenario(project, nodeId("decision", "booking"), at);
    expect(scenario).not.toBeNull();
    expect(scenario?.valueA).not.toBe(scenario?.valueB);
    expect(scenario?.planA.deliverables.length).toBeGreaterThan(0);
    expect(scenario?.planB.deliverables.length).toBeGreaterThan(0);
    expect(scenario?.diff.onlyA.length).toBeGreaterThan(0);
    expect(scenario?.diff.onlyB.length).toBeGreaterThan(0);
    expect(scenario?.status).toBe("draft");
  });

  it("describes impact without inventing hours or prices", () => {
    const project = makeProject();
    const scenario = buildScenario(project, nodeId("decision", "booking"), at)!;
    const summary = impactSummary(scenario);
    expect(summary).toMatch(/\d+ possible deliverables/);
    expect(summary).not.toMatch(/\d+\s*(hours|hrs|days|weeks|£|\$|€)/i);
  });

  it("records a chosen plan without approving its deliverables", () => {
    const project = makeProject();
    const approvedBefore = project.nodes.filter((node) => node.status === "approved").map((node) => node.id);
    const result = applyVariant(project, nodeId("decision", "booking"), "b", "Asha", at);
    expect(result.error).toBeNull();
    const decision = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(decision?.status).toBe("proposed");
    expect(decision?.origin).toBe("freelancer");
    const deliverables = result.project.nodes.filter(
      (node) => node.decisionKey === "booking" && node.type === "deliverable",
    );
    expect(deliverables.length).toBeGreaterThan(0);
    expect(deliverables.every((node) => node.status === "proposed")).toBe(true);
    const approvedAfter = result.project.nodes.filter((node) => node.status === "approved").map((node) => node.id);
    expect(approvedAfter).toEqual(approvedBefore);
    expect(result.project.scenarios.some((scenario) => scenario.status === "chosen_b")).toBe(true);
    expect(result.project.admissions.some((entry) => entry.kind === "simulation")).toBe(true);
    expect(result.project.admissions.at(-1)?.detail).toContain("none approved automatically");
  });

  it("replaces an earlier simulation of the same decision instead of duplicating it", () => {
    const first = applyVariant(makeProject(), nodeId("decision", "booking"), "a", "Asha", at);
    const second = applyVariant(first.project, nodeId("decision", "booking"), "b", "Asha", at);
    const scenarios = second.project.scenarios.filter(
      (scenario) => scenario.decisionId === nodeId("decision", "booking"),
    );
    expect(scenarios).toHaveLength(1);
    expect(scenarios[0]?.status).toBe("chosen_b");
  });

  it("refuses a decision that is no longer in the graph", () => {
    const result = applyVariant(makeProject(), "node_missing", "a", "Asha", at);
    expect(result.error).toContain("no longer in the graph");
  });

  it("labels each plan with its source so templates are distinguishable from AI", () => {
    const scenario = buildScenario(makeProject(), nodeId("decision", "booking"), at)!;
    expect(scenario.planA.source).toBe("template");
    expect(scenario.planB.source).toBe("template");
    expect(scenario.origin).toBe("template");
  });
});
