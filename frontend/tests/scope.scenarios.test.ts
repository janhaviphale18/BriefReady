import { describe, expect, it } from "vitest";
import { latestBaseline } from "@/lib/scope/baseline";
import { applyProposal } from "@/lib/scope/changes";
import { scopeCounts } from "@/lib/scope/counts";
import { approveNode } from "@/lib/scope/graphMutations";
import { nodeId } from "@/lib/scope/ids";
import { applyVerification } from "@/lib/scope/build";
import type { Project } from "@/lib/scope/model";
import { choosePlanIntoProject } from "@/lib/scope/planChoice";
import { buildScenario, buildSimulateContext, isSimulatable, scenarioFromResponse, simulationSourceLabel } from "@/lib/scope/scenarios";
import { makeProject } from "./scopeFixtures";

const at = "2026-12-16T09:00:00.000Z";
const bookingId = nodeId("decision", "booking");

describe("simulation hypotheses", () => {
  it("builds two labelled template hypotheses for one open claim", () => {
    const project = makeProject();
    const scenario = buildScenario(project, bookingId, at);
    expect(scenario).not.toBeNull();
    expect(scenario?.valueA).not.toBe(scenario?.valueB);
    expect(scenario?.planA.deliverables.length).toBeGreaterThan(0);
    expect(scenario?.planB.deliverables.length).toBeGreaterThan(0);
    expect((scenario?.diff.onlyA.length ?? 0) + (scenario?.diff.onlyB.length ?? 0)).toBeGreaterThan(0);
    expect(scenario?.origin).toBe("template");
    expect(scenario?.sourceLabel).toBe("Decision library template");
    expect(isSimulatable(project.nodes.find((node) => node.id === bookingId)!)).toBe(true);
  });

  it("never simulates excluded or approved claims", () => {
    const project = makeProject();
    const payment = project.nodes.find((node) => node.id === nodeId("decision", "payment"));
    expect(isSimulatable(payment!)).toBe(false);
    expect(buildScenario(project, nodeId("decision", "payment"), at)).toBeNull();
    expect(buildSimulateContext(project, nodeId("decision", "payment"))).toBeNull();
    const approved = {
      ...project,
      nodes: project.nodes.map((node) =>
        node.id === bookingId
          ? {
              ...node,
              status: "approved" as const,
              detail: "Live slots",
              history: [
                ...node.history,
                { at, action: "approved" as const, note: "Confirmed", fromStatus: "open" as const, toStatus: "approved" as const },
              ],
            }
          : node,
      ),
    };
    expect(isSimulatable(approved.nodes.find((node) => node.id === bookingId)!)).toBe(false);
    expect(buildScenario(approved, bookingId, at)).toBeNull();
  });

  it("builds context with agreed, excluded and related refs kept separate", () => {
    const base = makeProject();
    const context = buildSimulateContext(base, bookingId);
    expect(context?.decision.id).toBe(bookingId);
    expect(context?.excluded.map((ref) => ref.title)).toContain("Online payment");
    expect(context?.excluded.some((ref) => ref.id === bookingId)).toBe(false);
    expect(context?.related.every((ref) => ref.id !== bookingId)).toBe(true);
  });

  it("labels template responses and AI responses by provider", () => {
    const project = makeProject();
    const scenario = buildScenario(project, bookingId, at)!;
    const plans = {
      planA: {
        title: "Enquiry first",
        deliverables: [{ title: "Enquiry form", linksTo: scenario.planA.requirements[0] ?? "Booking" }],
        dependencies: [],
        newDecisions: [],
        questions: [],
        risks: [],
        acceptance: ["Enquiry arrives by email"],
      },
      planB: {
        title: "Live slots",
        deliverables: [{ title: "Slot picker", linksTo: "Booking" }],
        dependencies: [],
        newDecisions: [],
        questions: [],
        risks: [],
        acceptance: ["Slot confirmed instantly"],
      },
    };
    const template = scenarioFromResponse(
      project,
      bookingId,
      { source: "template", engine: "rules", provider: "rules", attempts: 0, plans, notice: "", simulatedAt: at },
      at,
    );
    expect(template?.origin).toBe("template");
    const ai = scenarioFromResponse(
      project,
      bookingId,
      {
        source: "ai",
        engine: "gemini",
        provider: "gemini",
        model: "gemini-test",
        attempts: 1,
        plans,
        notice: "",
        simulatedAt: at,
      },
      at,
    );
    expect(ai?.origin).toBe("ai");
    expect(ai?.sourceLabel).toContain("gemini");
    expect(ai?.sourceLabel).toContain("gemini-test");
    expect(
      simulationSourceLabel({
        source: "template",
        engine: "gemini",
        provider: "gemini",
        attempts: 2,
        plans,
        notice: "",
        simulatedAt: at,
      }),
    ).toContain("Template fallback");
  });
});

describe("choosing a plan creates a pending proposal only", () => {
  it("proposes plan A without mutating the graph until accepted", () => {
    const project = makeProject();
    const scenario = buildScenario(project, bookingId, at)!;
    const snapshotBefore = JSON.stringify({ nodes: project.nodes, edges: project.edges });
    const result = choosePlanIntoProject(project, bookingId, "a", scenario, "Asha", at);
    expect(result.error).toBeNull();
    expect(result.notice).toContain("pending proposal");
    expect(JSON.stringify({ nodes: result.project.nodes, edges: result.project.edges })).toBe(snapshotBefore);
    const pending = result.project.proposals.find((item) => item.status === "pending");
    expect(pending?.kind).toBe("plan");
    expect(pending?.planTag).toBe("a");
    expect(pending?.changes[0]?.proposedTitle).toBe("Booking flow");
    expect(result.project.scenarios[0]?.status).toBe("chosen_a");
    expect(scopeCounts(result.project).approved).toBe(scopeCounts(project).approved);
    expect(result.project.nodes.filter((node) => node.type === "deliverable")).toHaveLength(0);
    expect(result.project.admissions.at(-1)?.kind).toBe("simulation");
  });

  it("supersedes a stale pending plan when the other plan is chosen", () => {
    const project = makeProject();
    const scenario = buildScenario(project, bookingId, at)!;
    const first = choosePlanIntoProject(project, bookingId, "a", scenario, "Asha", at);
    const secondScenario = buildScenario(project, bookingId, at)!;
    const second = choosePlanIntoProject(first.project, bookingId, "b", secondScenario, "Asha", at);
    expect(second.error).toBeNull();
    const pending = second.project.proposals.filter((item) => item.status === "pending");
    expect(pending).toHaveLength(1);
    expect(pending[0]?.planTag).toBe("b");
    expect(second.project.proposals.some((item) => item.status === "superseded")).toBe(true);
    expect(second.project.scenarios.filter((item) => item.decisionId === bookingId)).toHaveLength(1);
    expect(second.project.scenarios[0]?.status).toBe("chosen_b");
    expect(second.project.nodes).toEqual(project.nodes);
  });

  it("creates deliverables, acceptance and relations only when the plan proposal is accepted", () => {
    const project = makeProject();
    const scenario = buildScenario(project, bookingId, at)!;
    const chosen = choosePlanIntoProject(project, bookingId, "a", scenario, "Asha", at);
    const proposal = chosen.project.proposals[0]!;
    const accepted = applyProposal(chosen.project, proposal.id, "Asha", "accepted", at, { reapprove: true });
    expect(accepted.error).toBeNull();
    const booking = accepted.project.nodes.find((node) => node.id === bookingId);
    expect(booking?.detail).toBe(scenario.planA.value);
    const deliverables = accepted.project.nodes.filter((node) => node.type === "deliverable");
    const acceptance = accepted.project.nodes.filter((node) => node.type === "acceptance");
    expect(deliverables.length).toBe(scenario.planA.deliverables.length);
    expect(acceptance.length).toBe(scenario.planA.acceptance.length);
    expect(accepted.project.edges.some((edge) => edge.type === "produces" && edge.from === bookingId)).toBe(true);
    expect(accepted.project.edges.some((edge) => edge.type === "requires_test")).toBe(true);
    expect(scopeCounts(accepted.project).approved).toBeGreaterThan(scopeCounts(project).approved);
  });

  it("refuses a missing claim and keeps no baseline change", () => {
    const project = makeProject();
    const scenario = buildScenario(project, bookingId, at)!;
    const result = choosePlanIntoProject(project, "missing", "a", scenario, "Asha", at);
    expect(result.error).toContain("no longer in the graph");
    expect(latestBaseline(result.project)).toBeNull();
  });
});

describe("verification downgrades do not auto-approve", () => {
  it("moves a partly supported stated claim to open and leaves a yes support stated", () => {
    const project = makeProject();
    const results = ["content", "booking", "launch", "style", "payment"].map((id) => ({
      id,
      support: "yes" as const,
      uncovered: "",
      reason: "Quote supports the claim.",
    }));
    const withPartly = results.map((item) =>
      item.id === "booking" ? { ...item, support: "partly" as const, uncovered: "Timing" } : item,
    );
    const verified = applyVerification(project, withPartly, true, at);
    const content = verified.nodes.find((node) => node.id === nodeId("decision", "content"));
    const booking = verified.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(content?.support).toBe("supported");
    expect(content?.supportSource).toBe("ai");
    expect(content?.status).toBe("stated");
    expect(booking?.support).toBe("unclear");
    expect(booking?.status).toBe("open");
    expect(verified.nodes.every((node) => node.status !== "approved" || node.history.some((h) => h.action === "approved"))).toBe(true);
    const restored = applyVerification(verified, results, false, at);
    const contentAfter = restored.nodes.find((node) => node.id === nodeId("decision", "content"));
    expect(contentAfter?.support).toBe("unchecked");
  });

  it("keeps approved items approved when verification reports no support", () => {
    const base = makeProject();
    const approved: Project = { ...base, ...approveNode(base, nodeId("decision", "content"), "Asha", at, "").graph };
    const result = applyVerification(
      approved,
      [{ id: "content", support: "no", uncovered: "", reason: "Does not match." }],
      true,
      at,
    );
    const content = result.nodes.find((node) => node.id === nodeId("decision", "content"));
    expect(content?.status).toBe("approved");
    expect(content?.support).toBe("contradicted");
  });
});
