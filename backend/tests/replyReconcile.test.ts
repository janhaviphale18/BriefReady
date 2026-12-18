import { describe, expect, it } from "vitest";
import { readReplyDetails } from "../src/domain/rules.js";

describe("scoped reply reconciliation", () => {
  it("blocks only the excluded decision and still reads separate topics", () => {
    const result = readReplyDetails("We need online ordering and online payment.", [], {
      facts: [{ key: "ordering", status: "Excluded", value: "No online ordering" }],
      exclusions: [{ key: "ordering", title: "Ordering flow" }],
    });
    expect(result.scopeChanges.map((change) => change.key)).toEqual(["onlinePayment"]);
    expect(result.openItems[0]).toMatchObject({ key: "ordering", kind: "exclusion_conflict" });
  });

  it("reports a deposit against an excluded online payment as one contradiction", () => {
    const result = readReplyDetails("We'll take an online deposit.", [], {
      facts: [
        {
          key: "onlinePayment",
          status: "Excluded",
          value: "No online payment",
          quote: "We don't need online payment.",
        },
      ],
    });
    expect(result.scopeChanges).toHaveLength(1);
    expect(result.scopeChanges[0]).toMatchObject({
      key: "onlinePayment",
      kind: "contradiction",
      conflict: true,
      previousQuote: "We don't need online payment.",
      support: "supported",
    });
  });

  it("treats a moved launch date as a refinement without a conflict", () => {
    const result = readReplyDetails("Launch by 15 March.", [], {
      facts: [
        {
          key: "launch",
          status: "Confirmed",
          value: "Launch in March",
          quote: "The site should launch in March.",
        },
      ],
    });
    expect(result.scopeChanges[0]).toMatchObject({
      key: "launch",
      kind: "modification",
      conflict: false,
      refinement: true,
      after: { status: "Confirmed", value: "Launch by 15 March" },
    });
    expect(result.scopeChanges[0]?.warnings).toEqual([]);
  });

  it("suppresses a repeated confirmed fact", () => {
    const result = readReplyDetails("The site should launch in March.", [], {
      facts: [
        {
          key: "launch",
          status: "Confirmed",
          value: "Launch in March",
          quote: "The site should launch in March.",
        },
      ],
    });
    expect(result.scopeChanges).toEqual([]);
  });

  it("suppresses a launch reply that repeats the same normalised date", () => {
    const result = readReplyDetails("Launch by 15 March.", [], {
      facts: [
        {
          key: "launch",
          status: "Confirmed",
          value: "Launch on 15 March",
          quote: "Launch is planned for 15 March.",
          normalised: "15 March",
        },
      ],
    });
    expect(result.scopeChanges).toEqual([]);
  });

  it("keeps a different normalised launch date as a refinement", () => {
    const result = readReplyDetails("Launch by 15 March.", [], {
      facts: [
        {
          key: "launch",
          status: "Confirmed",
          value: "Launch in March",
          quote: "The site should launch in March.",
          normalised: "March",
        },
      ],
    });
    expect(result.scopeChanges[0]).toMatchObject({
      key: "launch",
      kind: "modification",
      refinement: true,
      conflict: false,
      after: { status: "Confirmed", value: "Launch by 15 March" },
    });
  });

  it("reconciles a shop reply against the shop decision, not ordering", () => {
    const result = readReplyDetails("We do want a shop for a few small pieces.", [], {
      facts: [
        {
          key: "shop",
          status: "Unclear",
          value: "Online shop not decided",
          quote: "We are not sure whether we want a shop yet.",
        },
        {
          key: "ordering",
          status: "Missing",
          value: "Not decided",
          quote: "",
        },
      ],
    });
    expect(result.scopeChanges).toHaveLength(1);
    expect(result.scopeChanges[0]).toMatchObject({
      key: "shop",
      title: "Online shop",
      kind: "modification",
      before: { status: "Unclear" },
      after: { status: "Confirmed", value: "Online shop" },
      support: "supported",
    });
    expect(result.scopeChanges.some((change) => change.key === "ordering")).toBe(false);
  });

  it("asks for clarification when a decision is named without its outcome", () => {
    const result = readReplyDetails("We've decided the ordering flow.", [], {
      facts: [{ key: "ordering", status: "Unclear", value: "Online ordering, still undecided" }],
    });
    expect(result.scopeChanges).toEqual([]);
    expect(result.openItems[0]).toMatchObject({ key: "ordering", kind: "clarification" });
  });

  it("defers only the mentioned topic", () => {
    const result = readReplyDetails("We'll decide the booking flow later.", [], {
      facts: [
        { key: "booking", status: "Unclear", value: "A booking flow, enquiry or live slots" },
        { key: "launch", status: "Missing", value: "Not decided" },
      ],
    });
    expect(result.scopeChanges).toHaveLength(1);
    expect(result.scopeChanges[0]).toMatchObject({
      key: "booking",
      kind: "deferral",
      after: { status: "Deferred" },
    });
    expect(result.openItems.some((item) => item.key === "booking" && item.kind === "deferred")).toBe(
      true,
    );
  });

  it("keeps a bare thank-you as no change", () => {
    const result = readReplyDetails("Thanks, that works.", [], {
      facts: [{ key: "ordering", status: "Missing", value: "Not decided" }],
    });
    expect(result.scopeChanges).toEqual([]);
    expect(result.openItems.some((item) => item.kind === "missing")).toBe(true);
  });
});
