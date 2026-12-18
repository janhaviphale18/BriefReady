import { describe, expect, it } from "vitest";
import type { SimulateRequest, SimulationDraft } from "../src/schemas/index.js";
import { validateSimulation } from "../src/validators/simulate.js";

const context: SimulateRequest = {
  decision: { id: "node-booking", key: "booking", title: "Booking flow", question: "How should bookings work?" },
  agreed: [{ id: "node-content", title: "Content supplied by client" }],
  excluded: [{ id: "node-payment", title: "Online payment" }],
  related: [{ id: "node-launch", title: "Launch timing" }],
};

function plans(): SimulationDraft {
  return {
    planA: {
      title: "Booking flow: Enquiry first",
      deliverables: [
        { title: "Enquiry form", linksTo: "Booking flow" },
        { title: "Manual confirmation", linksTo: "Booking flow" },
      ],
      dependencies: ["Launch timing"],
      newDecisions: ["Deposit rule"],
      questions: ["How are enquiries confirmed?"],
      risks: ["Manual handling depends on staff."],
      acceptance: ["Enquiry arrives in the client inbox."],
    },
    planB: {
      title: "Booking flow: Live slots",
      deliverables: [
        { title: "Slot picker", linksTo: "Booking flow" },
        { title: "Manual confirmation", linksTo: "Booking flow" },
      ],
      dependencies: ["Launch timing"],
      newDecisions: ["Deposit rule"],
      questions: ["Which slots can be reserved?"],
      risks: ["Slot capacity depends on the studio."],
      acceptance: ["Customer reserves a time slot."],
    },
  };
}

function errorsFor(mutate: (draft: SimulationDraft) => void): string[] {
  const draft = plans();
  mutate(draft);
  const check = validateSimulation(context, draft);
  return check.ok ? [] : check.errors;
}

describe("simulation plan validation", () => {
  it("accepts two distinct hypotheses linked to the decision and its dependencies", () => {
    const check = validateSimulation(context, plans());
    expect(check.ok).toBe(true);
    if (check.ok) expect(check.plans.planA.title).not.toBe(check.plans.planB.title);
  });

  it("allows links to the decision id, key or title and to agreed or related requirements", () => {
    const draft = plans();
    draft.planA.deliverables = [
      { title: "Enquiry form", linksTo: "node-booking" },
      { title: "Client content slot", linksTo: "Content supplied by client" },
    ];
    draft.planB.deliverables = [
      { title: "Slot picker", linksTo: "booking" },
      { title: "Client content slot", linksTo: "Content supplied by client" },
    ];
    expect(validateSimulation(context, draft).ok).toBe(true);
  });

  it("requires distinct titles, shared dependencies and shared new decisions", () => {
    expect(errorsFor((draft) => (draft.planB.title = draft.planA.title)).some((line) => line.includes("different outcomes"))).toBe(true);
    expect(errorsFor((draft) => (draft.planB.dependencies = ["Studio capacity"])).some((line) => line.includes("same dependencies"))).toBe(true);
    expect(errorsFor((draft) => (draft.planB.newDecisions = ["Refund rule"])).some((line) => line.includes("same new decisions"))).toBe(true);
  });

  it("requires each plan to contribute a deliverable and shared titles to link the same way", () => {
    const same = errorsFor((draft) => {
      draft.planA.deliverables = [{ title: "Enquiry form", linksTo: "Booking flow" }];
      draft.planB.deliverables = [{ title: "Enquiry form", linksTo: "Booking flow" }];
    });
    expect(same.some((line) => line.includes("at least one deliverable"))).toBe(true);
    const mismatch = errorsFor((draft) => {
      draft.planA.deliverables = [
        { title: "Shared form", linksTo: "Booking flow" },
        { title: "Enquiry form", linksTo: "Booking flow" },
      ];
      draft.planB.deliverables = [
        { title: "Shared form", linksTo: "Launch timing" },
        { title: "Slot picker", linksTo: "Booking flow" },
      ];
    });
    expect(mismatch.some((line) => line.includes("same requirement"))).toBe(true);
  });

  it("rejects links outside the graph", () => {
    const errors = errorsFor((draft) => (draft.planA.deliverables[0]!.linksTo = "Imaginary page"));
    expect(errors.some((line) => line.includes("link to the decision or a requirement title exactly"))).toBe(true);
  });

  it("rejects prices, durations, weekdays, months and dates anywhere in a plan", () => {
    const samples = ["Costs £500", "Build takes 3 weeks", "Live by Monday", "Launch in March", "Due 2026-03-15", "Ready next week"];
    for (const text of samples) {
      const errors = errorsFor((draft) => (draft.planA.questions = [text]));
      expect(errors.some((line) => line.includes("must not include hours, prices or dates")), text).toBe(true);
    }
  });

  it("never reintroduces an excluded item or treats agreed scope as unresolved", () => {
    const reintroduced = errorsFor((draft) => {
      draft.planA.deliverables[0] = { title: "Online payment form", linksTo: "Booking flow" };
    });
    expect(reintroduced.some((line) => line.includes("reintroduces excluded"))).toBe(true);
    const reproposed = errorsFor((draft) => {
      draft.planA.deliverables[0] = { title: "Content supplied by client", linksTo: "Booking flow" };
    });
    expect(reproposed.some((line) => line.includes("re-proposes agreed"))).toBe(true);
    const unresolved = errorsFor((draft) => {
      draft.planA.questions = ["Who writes the content supplied by client?"];
    });
    expect(unresolved.some((line) => line.includes("treats agreed"))).toBe(true);
    const decisionLinks = errorsFor((draft) => {
      draft.planA.deliverables[0] = { title: "Enquiry form", linksTo: "Booking flow / extra" };
    });
    expect(decisionLinks.length).toBeGreaterThan(0);
  });
});
