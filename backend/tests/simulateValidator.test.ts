import { describe, expect, it } from "vitest";
import type { SimulateRequest, SimulationDraft } from "../src/schemas/index.js";
import { validateSimulation } from "../src/validators/simulate.js";

function makeRequest(): SimulateRequest {
  return {
    decision: {
      id: "node_decision_booking",
      key: "booking",
      title: "Booking flow",
      question: "Should customers send an enquiry, or pick a live time slot?",
    },
    agreed: [
      { id: "node_statement_contact", title: "Contact details" },
      { id: "node_statement_content", title: "Content supplier" },
    ],
    excluded: [{ id: "node_exclusion_payment", title: "Online payment" }],
    related: [{ id: "node_requirement_style", title: "Calm visual style" }],
  };
}

function makeDraft(): SimulationDraft {
  return {
    planA: {
      title: "Hosted booking form with a manual reply",
      deliverables: [
        { title: "Booking request form", linksTo: "Booking flow" },
        { title: "Manual reply checklist", linksTo: "Contact details" },
      ],
      dependencies: ["Contact details"],
      newDecisions: ["Who replies to booking requests?"],
      questions: ["Who replies to booking requests?"],
      risks: ["The client may reply slowly."],
      acceptance: ["A visitor can send a booking request and sees a confirmation."],
    },
    planB: {
      title: "Live slot picker with instant confirmation",
      deliverables: [
        { title: "Availability calendar", linksTo: "Booking flow" },
        { title: "Instant slot confirmation", linksTo: "Calm visual style" },
      ],
      dependencies: ["Contact details"],
      newDecisions: ["Who replies to booking requests?"],
      questions: ["Who replies to booking requests?"],
      risks: ["The client may reply slowly."],
      acceptance: ["A visitor can pick a free slot and sees an instant confirmation."],
    },
  };
}

function run(mutate: (draft: SimulationDraft) => void, request = makeRequest()) {
  const draft = structuredClone(makeDraft());
  mutate(draft);
  return validateSimulation(request, draft);
}

describe("simulation validator", () => {
  it("accepts two plans that obey every scope rule", () => {
    expect(validateSimulation(makeRequest(), makeDraft())).toEqual({ ok: true, plans: makeDraft() });
  });

  it("rejects plans that describe the same decision outcome", () => {
    const result = run((draft) => {
      draft.planB.title = draft.planA.title;
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain("two different outcomes");
  });

  it("rejects an excluded feature when a deliverable reintroduces it", () => {
    const result = run((draft) => {
      draft.planA.deliverables.push({ title: "Online payment checkout", linksTo: "Booking flow" });
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain('reintroduces excluded "Online payment"');
  });

  it("rejects re-proposing or relinking an agreed node", () => {
    const reProposed = run((draft) => {
      draft.planA.deliverables.push({ title: "Contact details", linksTo: "Booking flow" });
    });
    const relinked = run((draft) => {
      draft.planA.deliverables[1]!.linksTo = "Contact details and opening hours";
    });
    expect(reProposed.ok).toBe(false);
    expect(relinked.ok).toBe(false);
  });

  it("rejects a plan that treats an agreed node as unresolved", () => {
    const result = run((draft) => {
      draft.planA.questions.push("Do we still need Contact details?");
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain("treats agreed");
  });

  it("rejects a deliverable that does not link to the decision or a known requirement", () => {
    const result = run((draft) => {
      draft.planA.deliverables[0]!.linksTo = "The unknown newsletter";
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain("must link to the decision");
  });

  it("rejects shared deliverables that link to different requirements", () => {
    const result = run((draft) => {
      draft.planB.deliverables.push({ title: "Booking request form", linksTo: "Contact details" });
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain("same requirement in both plans");
  });

  it("rejects plan dependencies that differ", () => {
    const result = run((draft) => {
      draft.planB.dependencies.push("Content supplier");
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain("same dependencies");
  });

  it("rejects a plan with no unique deliverable", () => {
    const result = run((draft) => {
      draft.planB.deliverables = structuredClone(draft.planA.deliverables);
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain("at least one deliverable");
  });

  it.each(["2 hours", "£450", "March 2027", "12/03/2027", "next week"])(
    "rejects a plan that contains %s",
    (phrase) => {
      const result = run((draft) => {
        draft.planA.acceptance.push(`Ready in ${phrase}.`);
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.join(" ")).toContain("hours, prices or dates");
    },
  );
});
