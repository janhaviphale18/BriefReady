import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SimulateResponse } from "@/lib/types";
import { applySimulatedPlan } from "@/lib/scope/aiApply";
import {
  buildSimulateContext,
  simulationScenario,
  simulationSourceLabel,
} from "@/lib/scope/aiSimulate";
import { nodeId } from "@/lib/scope/ids";
import { useScopeStore } from "@/lib/scope/store";
import { makeProject, scopeAt } from "./scopeFixtures";

const api = vi.hoisted(() => ({ simulateDecision: vi.fn() }));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, simulateDecision: api.simulateDecision };
});

const decisionId = nodeId("decision", "booking");

function aiResponse(): SimulateResponse {
  return {
    source: "ai",
    engine: "gemini",
    provider: "gemini",
    model: "gemini-test",
    attempts: 2,
    plans: {
      planA: {
        title: "Hosted booking form with a manual reply",
        deliverables: [
          { title: "Booking request form", linksTo: "Booking flow" },
          { title: "Manual reply checklist", linksTo: "Content supplier" },
        ],
        dependencies: ["Content supplier"],
        newDecisions: ["Who replies to booking requests?"],
        questions: ["Who replies to booking requests?"],
        risks: ["The client may reply slowly."],
        acceptance: ["A visitor can send a booking request and sees a confirmation."],
      },
      planB: {
        title: "Live slot picker with instant confirmation",
        deliverables: [
          { title: "Availability calendar", linksTo: "Booking flow" },
          { title: "Instant slot confirmation", linksTo: "Content supplier" },
        ],
        dependencies: ["Content supplier"],
        newDecisions: ["Who replies to booking requests?"],
        questions: ["Who replies to booking requests?"],
        risks: ["The client may reply slowly."],
        acceptance: ["A visitor can pick a free slot and sees an instant confirmation."],
      },
    },
    notice: "Plans were generated from this scope and checked by code.",
    simulatedAt: scopeAt,
  };
}

function projectWithApprovedContent() {
  const project = makeProject();
  return {
    ...project,
    nodes: project.nodes.map((node) =>
      node.decisionKey === "content" ? { ...node, status: "approved" as const } : node,
    ),
  };
}

function reset() {
  useScopeStore.setState({
    hydrated: true,
    stage: "simulate",
    project: makeProject(),
    draftRequest: "",
    draftReply: "",
    displayName: "Asha",
    analysing: false,
    reading: false,
    simulating: false,
    simulation: null,
    saving: false,
    error: "",
    notice: "",
    history: [],
    future: [],
  });
}

describe("AI simulation mapping", () => {
  it("sends the decision and compact approved, excluded and related context", () => {
    const context = buildSimulateContext(projectWithApprovedContent(), decisionId);
    expect(context).not.toBeNull();
    expect(context?.decision.id).toBe(decisionId);
    expect(context?.decision.key).toBe("booking");
    expect(context?.agreed.map((item) => item.title)).toContain("Content supplier");
    expect(context?.related.some((item) => item.title === "Booking flow")).toBe(false);
  });

  it("maps AI plans to a scenario and computes the diff in code", () => {
    const scenario = simulationScenario(makeProject(), decisionId, aiResponse(), scopeAt);
    expect(scenario).not.toBeNull();
    expect(scenario?.origin).toBe("ai");
    expect(scenario?.planA.source).toBe("ai");
    expect(scenario?.sourceLabel).toBe("From AI (gemini, gemini-test)");
    expect(scenario?.diff.onlyA).toContain("Booking request form");
    expect(scenario?.diff.onlyB).toContain("Availability calendar");
    expect(scenario?.diff.newDecisions).toContain("Who replies to booking requests?");
  });

  it("labels template fallback separately from a provider answer", () => {
    expect(simulationSourceLabel({ ...aiResponse(), source: "template", plans: null })).toBe("From templates");
  });

  it("applies the chosen AI plan without approving its deliverables", () => {
    const project = makeProject();
    const scenario = simulationScenario(project, decisionId, aiResponse(), scopeAt)!;
    const approvedBefore = project.nodes.filter((node) => node.status === "approved").map((node) => node.id);

    const result = applySimulatedPlan(project, decisionId, "a", scenario.planA, "Asha", scopeAt, scenario);

    expect(result.error).toBeNull();
    const decision = result.project.nodes.find((node) => node.id === decisionId);
    expect(decision?.detail).toBe(scenario.planA.value);
    expect(decision?.status).toBe("proposed");
    const deliverables = result.project.nodes.filter(
      (node) => node.decisionKey === "booking" && node.type === "deliverable" && node.scenarioTag === "a",
    );
    expect(deliverables.map((node) => node.title)).toEqual(scenario.planA.deliverables);
    expect(deliverables.every((node) => node.status === "proposed")).toBe(true);
    expect(result.project.nodes.filter((node) => node.status === "approved").map((node) => node.id)).toEqual(
      approvedBefore,
    );
    expect(result.project.scenarios.find((item) => item.decisionId === decisionId)?.status).toBe("chosen_a");
  });

  it("replaces an earlier AI plan instead of duplicating its nodes", () => {
    const scenario = simulationScenario(makeProject(), decisionId, aiResponse(), scopeAt)!;
    const first = applySimulatedPlan(makeProject(), decisionId, "a", scenario.planA, "Asha", scopeAt, scenario);
    const second = applySimulatedPlan(first.project, decisionId, "b", scenario.planB, "Asha", scopeAt, scenario);

    expect(second.project.nodes.some((node) => node.scenarioTag === "a")).toBe(false);
    expect(
      second.project.nodes.filter((node) => node.scenarioTag === "b" && node.type === "deliverable"),
    ).toHaveLength(2);
    expect(
      second.project.nodes.filter((node) => node.scenarioTag === "b" && node.type === "acceptance"),
    ).toHaveLength(1);
    expect(second.project.scenarios.filter((item) => item.decisionId === decisionId)).toHaveLength(1);
    expect(second.project.scenarios[0]?.status).toBe("chosen_b");
  });
});

describe("AI simulation store flow", () => {
  beforeEach(() => {
    api.simulateDecision.mockReset();
    reset();
  });

  it("stores a validated AI scenario and uses it when a plan is chosen", async () => {
    api.simulateDecision.mockResolvedValue(aiResponse());

    await useScopeStore.getState().simulate(decisionId);

    const state = useScopeStore.getState();
    expect(state.simulating).toBe(false);
    expect(state.simulation?.source).toBe("ai");
    expect(state.simulation?.scenario?.origin).toBe("ai");
    expect(state.simulation?.sourceLabel).toContain("gemini-test");

    state.choosePlan(decisionId, "a");
    const next = useScopeStore.getState().project;
    expect(next?.scenarios.find((item) => item.decisionId === decisionId)?.status).toBe("chosen_a");
    expect(next?.nodes.some((node) => node.scenarioTag === "a" && node.type === "deliverable")).toBe(true);
  });

  it("keeps the template plans when the API answers with a fallback", async () => {
    api.simulateDecision.mockResolvedValue({
      ...aiResponse(),
      source: "template",
      plans: null,
      engine: "rules",
      provider: "rules",
      model: undefined,
      attempts: 0,
    });

    await useScopeStore.getState().simulate(decisionId);

    const state = useScopeStore.getState();
    expect(state.simulation?.source).toBe("template");
    expect(state.simulation?.scenario).toBeNull();
    expect(state.simulation?.sourceLabel).toBe("From templates");
  });

  it("keeps the template plans when the network call fails", async () => {
    api.simulateDecision.mockRejectedValue(new Error("offline"));

    await useScopeStore.getState().simulate(decisionId);

    const state = useScopeStore.getState();
    expect(state.simulating).toBe(false);
    expect(state.simulation?.source).toBe("template");
    expect(state.simulation?.scenario).toBeNull();
  });
});
