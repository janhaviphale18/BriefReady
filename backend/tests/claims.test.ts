import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { analyseRules, replyDraftsRules } from "../src/domain/rulesFallback.js";
import { locateQuote } from "../src/domain/text.js";
import type { ClaimDraft } from "../src/types.js";
import { analysisNotice, guardedStatus, safeTitle, validateClaims } from "../src/validators/claims.js";

function draft(overrides: Partial<ClaimDraft> = {}): ClaimDraft {
  return {
    category: "content",
    title: "Content supplied",
    quote: "We will provide the menu.",
    status: "stated",
    scope: "first_version",
    value: "Menu",
    reason: "",
    ...overrides,
  };
}

const source = "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu. We don't need online payment.";

describe("status guards", () => {
  it("keeps hedged, undecided, partial-list, relative-date and negated claims open", () => {
    expect(guardedStatus(draft({ title: "Modern", status: "stated" }), "I want a modern website.").status).toBe("open");
    expect(guardedStatus(draft({ status: "stated" }), "Payment is not decided yet.").status).toBe("open");
    expect(guardedStatus(draft({ status: "stated" }), "We need pages such as gallery and about.").status).toBe("open");
    expect(guardedStatus(draft({ status: "stated" }), "We need it live before summer.").status).toBe("open");
    expect(
      guardedStatus(draft({ status: "stated" }), "We also want a gallery and a page about us.").status,
    ).toBe("stated");
    expect(guardedStatus(draft({ status: "stated" }), "We need about 5 pages.").status).toBe("open");
    const negated = guardedStatus(draft({ status: "stated" }), "We don't need online payment.");
    expect(negated.status).toBe("open");
    expect(negated.warning).toContain("Negated");
  });

  it("requires explicit wording for exclusion and deferral", () => {
    const fakeExclude = guardedStatus(draft({ status: "excluded", quote: "We need a blog." }), "We need a blog.");
    expect(fakeExclude.status).toBe("open");
    expect(fakeExclude.warning).toContain("negative wording");
    const realExclude = guardedStatus(draft({ status: "excluded" }), "We don't need online payment.");
    expect(realExclude).toEqual({ status: "excluded", scope: "unspecified", warning: null });
    const fakeDefer = guardedStatus(draft({ status: "deferred", quote: "We need a blog." }), "We need a blog.");
    expect(fakeDefer.status).toBe("open");
    const realDefer = guardedStatus(draft({ status: "deferred", quote: "Blog can wait." }), "Blog later phase.");
    expect(realDefer).toEqual({ status: "deferred", scope: "later", warning: null });
  });

  it("turns a stated claim scoped to later into a deferral", () => {
    const later = guardedStatus(draft({ status: "stated", scope: "later" }), "We will provide the menu.");
    expect(later).toEqual({ status: "deferred", scope: "later", warning: null });
  });

  it("forces open or hedged unknowns to open, and humanises raw titles", () => {
    expect(guardedStatus(draft({ status: "open" }), "Some wording.").status).toBe("open");
    expect(guardedStatus(draft({ status: "open" }), "A modern look maybe.").scope).toBe("unspecified");
    expect(safeTitle("bookingFlow", "booking-flow")).toBe("Booking flow");
    expect(safeTitle("online-payment", "payment")).toBe("Payment");
    expect(safeTitle("Client supplies menu", "content")).toBe("Client supplies menu");
  });
});

describe("claim validation", () => {
  it("validates quotes against the source, guards status and sanitises category", () => {
    const checked = validateClaims(
      source,
      [
        draft({ category: "Content", title: "Client supplies menu" }),
        draft({ category: "launch", title: "Launch date", quote: "This sentence is missing." }),
        draft({ category: "style", title: "Look", quote: "I want a modern website for my restaurant.", status: "stated" }),
      ],
      "gemini",
      "request",
      "2026-12-15T10:00:00.000Z",
    );
    expect(checked.claims).toHaveLength(2);
    expect(checked.claims[0]?.category).toBe("content");
    expect(checked.claims[0]?.quote).toBe("We will provide the menu.");
    expect(source.slice(checked.claims[0]!.start, checked.claims[0]!.end)).toBe("We will provide the menu.");
    expect(checked.claims[0]?.reason).toBe("gemini extraction.");
    expect(checked.claims[1]?.category).toBe("style");
    expect(checked.claims[1]?.status).toBe("open");
    expect(checked.warnings.some((line) => line.includes("Dropped"))).toBe(true);
    expect(checked.warnings.some((line) => line.includes("Hedged"))).toBe(true);
  });

  it("dedupes identical claims and keeps optional hints", () => {
    const checked = validateClaims(
      source,
      [
        draft({ normalised: "1 January", relatesToDecision: "Launch Date", reason: "Explicit." }),
        draft(),
      ],
      "gemini",
      "request",
      "2026-12-15T10:00:00.000Z",
    );
    expect(checked.claims).toHaveLength(1);
    expect(checked.claims[0]?.normalised).toBe("1 January");
    expect(checked.claims[0]?.relatesToDecision).toBe("launch-date");
    expect(checked.claims[0]?.reason).toBe("Explicit.");
  });

  it("labels notices honestly for sample and unconfigured modes", () => {
    expect(analysisNotice(true, true)).toContain("Sample request");
    expect(analysisNotice(false, false)).toContain("rule-based");
    expect(analysisNotice(false, true)).toBe("");
  });

  it("never emits a claim whose quote or offsets do not match the source", () => {
    const quotes = ["We will provide the menu.", "We don't need online payment.", "Customers should be able to book tables soon.", "missing text"];
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            quote: fc.constantFrom(...quotes),
            category: fc.constantFrom("content", "payment", "booking", "other", "Custom Thing"),
            status: fc.constantFrom("stated", "open", "excluded", "deferred" as const),
            scope: fc.constantFrom("first_version", "later", "unspecified" as const),
          }),
          { maxLength: 12 },
        ),
        (items) => {
          const checked = validateClaims(
            source,
            items.map((item) => draft({ ...item, title: "Item" })),
            "gemini",
            "request",
            "2026-12-15T10:00:00.000Z",
          );
          const ids = new Set(checked.claims.map((claim) => claim.id));
          expect(ids.size).toBe(checked.claims.length);
          for (const claim of checked.claims) {
            expect(source.slice(claim.start, claim.end)).toBe(claim.quote);
            expect(claim.category).not.toMatch(/[A-Z]/);
          }
        },
      ),
    );
  });
});

describe("locateQuote across whitespace", () => {
  it("finds a quote with collapsed spaces and returns exact offsets", () => {
    const text = "We will  provide\n the menu.";
    const located = locateQuote(text, "We will provide the menu.");
    expect(located).not.toBeNull();
    expect(text.slice(located!.start, located!.end)).toBe("We will  provide\n the menu.");
    expect(locateQuote(text, "not there")).toBeNull();
    expect(locateQuote(text, "  ")).toBeNull();
  });
});

describe("offline rules fallback", () => {
  it("extracts guarded open claims with exact quotes and honest reasons", () => {
    const result = analyseRules(source);
    expect(result.notice).toMatch(/limited/i);
    expect(result.claims.length).toBeGreaterThan(0);
    for (const claim of result.claims) {
      expect(source.slice(claim.start, claim.end)).toBe(claim.quote);
      expect(claim.reason).toContain("not AI");
    }
    const payment = result.claims.find((claim) => claim.category === "payment");
    expect(payment?.status).toBe("excluded");
  });

  it("only builds reply drafts for recognised categories and keeps unknown sentences out", () => {
    const drafts = replyDraftsRules("Customers must choose a time slot. Hmm interesting.", [
      { id: "node-booking", category: "booking", title: "Booking flow", status: "open", detail: "Not decided" },
    ]);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.target).toBe("node-booking");
    expect(drafts[0]?.status).toBe("stated");
    expect(replyDraftsRules("Thanks!", [])).toEqual([]);
  });
});
