import { describe, expect, it } from "vitest";
import { blockerSummary, buildBlockers, buildChecklist, orderedDependencyKeys } from "@/lib/checklist";
import { demoRequirements, requirement } from "./fixtures";

describe("buildChecklist", () => {
  it("drops items whose primary decision is excluded", () => {
    const requirements = [requirement("payment", "Excluded", "No online payment")];
    const checklist = buildChecklist(requirements);

    expect(checklist).toEqual([]);
  });

  it("marks only items with a true open dependency as blocked", () => {
    const checklist = buildChecklist(demoRequirements());
    const bookingForm = checklist.find((item) => item.id === "booking-form");
    const designMockups = checklist.find((item) => item.id === "design-mockups");
    const finalCopy = checklist.find((item) => item.id === "final-copy");

    expect(bookingForm?.status).toBe("To be confirmed");
    expect(bookingForm?.blockedBy).toEqual(["booking"]);
    expect(bookingForm?.doneWhen).toBeNull();
    expect(designMockups?.status).toBe("To be confirmed");
    expect(designMockups?.blockedBy).toEqual(["style"]);
    expect(finalCopy?.status).toBe("Ready");
    expect(finalCopy?.doneWhen).toBe("Approved copy is in place on every page.");
  });

  it("keeps an item ready when its dependency is confirmed", () => {
    const requirements = demoRequirements().map((item) =>
      item.decisionKey === "booking" ? { ...item, status: "Confirmed" as const, value: "Live slots" } : item,
    );
    const checklist = buildChecklist(requirements);
    const bookingForm = checklist.find((item) => item.id === "booking-form");

    expect(bookingForm?.status).toBe("Ready");
    expect(bookingForm?.blockedBy).toEqual([]);
    expect(bookingForm?.doneWhen).toBe(
      "The form records a preferred date or a live slot and the client receives it.",
    );
  });

  it("never counts an excluded dependency as a blocker", () => {
    const requirements = [
      requirement("pages", "Confirmed", "Five pages"),
      requirement("content", "Excluded", "Client will not supply content"),
    ];
    const checklist = buildChecklist(requirements);
    const contentPlan = checklist.find((item) => item.id === "page-content-plan");

    expect(contentPlan?.status).toBe("Ready");
    expect(contentPlan?.blockedBy).toEqual([]);
  });
});

describe("buildBlockers", () => {
  it("groups checklist items by each open decision", () => {
    const requirements = demoRequirements();
    const blockers = buildBlockers(requirements);
    const booking = blockers.find((group) => group.decisionKey === "booking");
    const payment = blockers.find((group) => group.decisionKey === "payment");

    expect(booking?.items.map((item) => item.id)).toEqual([
      "booking-form",
      "booking-confirmation",
      "booking-availability",
    ]);
    expect(payment?.items.map((item) => item.id)).toEqual(["payment-step", "payment-testing"]);
    expect(blockerSummary(blockers)).toContain("open decisions hold up");
  });

  it("removes a blocker when its decision is excluded", () => {
    const requirements = demoRequirements().map((item) =>
      item.decisionKey === "payment" ? { ...item, status: "Excluded" as const, value: "No online payment" } : item,
    );
    const blockers = buildBlockers(requirements);

    expect(blockers.find((group) => group.decisionKey === "payment")).toBeUndefined();
    expect(buildChecklist(requirements).some((item) => item.decisionKey === "payment")).toBe(false);
  });

  it("reports when nothing is blocked", () => {
    expect(buildBlockers([requirement("pages", "Confirmed", "Five pages")])).toEqual([]);
    expect(blockerSummary([])).toBe("No checklist items are blocked.");
  });

  it("orders open dependency keys by decision priority", () => {
    expect(orderedDependencyKeys(demoRequirements())).toEqual([
      "booking",
      "payment",
      "pages",
      "launch",
      "finishLine",
      "style",
    ]);
  });
});
