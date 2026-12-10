import { describe, expect, it } from "vitest";
import { validateAnalysis } from "../src/validators/analyze.js";
import { validateReply } from "../src/validators/reply.js";
import type { AnalysisDraft, ReplyDraft } from "../src/schemas/index.js";

const request = "We need a modern five page website. Launch by 20 January.";

function draft(overrides: Partial<AnalysisDraft> = {}): AnalysisDraft {
  return { requirements: [], vagueTerms: [], forks: [], ...overrides };
}

describe("analysis validators", () => {
  it("cannot confirm a quote that is not in the request", () => {
    const result = validateAnalysis(
      request,
      draft({
        requirements: [
          {
            decisionKey: "pages",
            status: "Confirmed",
            value: "Five pages",
            quote: "five pages with a booking system",
            reason: "Client said so",
          },
        ],
      }),
      "gemini",
    );
    const pages = result.requirements.find((requirement) => requirement.decisionKey === "pages");
    expect(pages?.status).toBe("Unclear");
    expect(pages?.quote).toBe("");
  });

  it("keeps hedge words unclear", () => {
    const result = validateAnalysis(
      request,
      draft({
        requirements: [
          {
            decisionKey: "style",
            status: "Confirmed",
            value: "Modern",
            quote: "modern",
            reason: "Client chose a style",
          },
        ],
      }),
      "gemini",
    );
    expect(result.requirements.find((requirement) => requirement.decisionKey === "style")?.status).toBe("Unclear");
  });

  it("never turns a negation into a positive requirement", () => {
    const result = validateAnalysis(
      "We don't need online payment.",
      draft({
        requirements: [
          {
            decisionKey: "payment",
            status: "Confirmed",
            value: "Online payment",
            quote: "don't need online payment",
            reason: "Client mentioned payment",
          },
        ],
      }),
      "gemini",
    );
    expect(result.requirements.find((requirement) => requirement.decisionKey === "payment")?.status).toBe("Unclear");
  });

  it("keeps an exclusion without negative wording open", () => {
    const result = validateAnalysis(
      request,
      draft({
        requirements: [
          {
            decisionKey: "payment",
            status: "Excluded",
            value: "No payment",
            quote: "modern five page website",
            reason: "Excluded",
          },
        ],
      }),
      "gemini",
    );
    expect(result.requirements.find((requirement) => requirement.decisionKey === "payment")?.status).toBe("Unclear");
  });

  it("only keeps fork cards for open decisions", () => {
    const result = validateAnalysis(
      "We need five pages. Launch by 20 January.",
      draft({
        requirements: [
          { decisionKey: "pages", status: "Confirmed", value: "Five pages", quote: "five pages", reason: "Clear" },
          { decisionKey: "launch", status: "Confirmed", value: "20 January", quote: "20 January", reason: "Clear" },
        ],
        forks: [
          {
            decisionKey: "payment",
            question: "Pay online?",
            options: [
              {
                id: "a",
                title: "No payment",
                summary: "Pay separately",
                workImpact: "Low",
                blocks: [
                  { type: "note", label: "No payment" },
                  { type: "button", label: "Enquire" },
                ],
              },
              {
                id: "b",
                title: "Pay online",
                summary: "Pay now",
                workImpact: "High",
                blocks: [
                  { type: "price", label: "Deposit" },
                  { type: "button", label: "Pay" },
                ],
              },
            ],
          },
        ],
      }),
      "gemini",
    );
    expect(result.forks.filter((fork) => fork.source === "gemini").every((fork) => fork.decisionKey === "payment")).toBe(
      true,
    );
    expect(result.requirements.find((requirement) => requirement.decisionKey === "pages")?.status).toBe("Confirmed");
  });
});

const replyDraft = (overrides: Partial<ReplyDraft> = {}): ReplyDraft => ({
  proposals: [],
  ...overrides,
});

describe("reply validators", () => {
  it("drops a proposal whose quote is invented", () => {
    const result = validateReply(
      "Customers must choose a time slot.",
      [{ decisionKey: "booking", status: "Unclear", value: "Booking" }],
      replyDraft({
        proposals: [
          {
            decisionKey: "booking",
            status: "Confirmed",
            value: "Live slots",
            quote: "Customers want live slots with deposits",
            reason: "Confirmed",
          },
        ],
      }),
      "gemini",
    );
    expect(result.proposals).toEqual([]);
  });

  it("requires an exact quote", () => {
    const result = validateReply(
      "Customers must choose a time slot.",
      [{ decisionKey: "booking", status: "Unclear", value: "Booking" }],
      replyDraft({
        proposals: [
          {
            decisionKey: "booking",
            status: "Confirmed",
            value: "Live slots",
            quote: "choose a time slot",
            reason: "Confirmed",
          },
        ],
      }),
      "gemini",
    );
    expect(result.proposals[0]?.after.status).toBe("Confirmed");
  });

  it("keeps a bare yes empty", () => {
    const result = validateReply(
      "Yes, that works.",
      [{ decisionKey: "booking", status: "Unclear", value: "Booking" }],
      replyDraft({
        proposals: [
          {
            decisionKey: "booking",
            status: "Confirmed",
            value: "Booking",
            quote: "Yes, that works.",
            reason: "Yes",
          },
        ],
      }),
      "gemini",
    );
    expect(result.proposals).toEqual([]);
    expect(result.notice).toContain("bare yes");
  });

  it("keeps hedged proposals open", () => {
    const result = validateReply(
      "Maybe payments later.",
      [{ decisionKey: "payment", status: "Missing", value: "Not decided" }],
      replyDraft({
        proposals: [
          {
            decisionKey: "payment",
            status: "Confirmed",
            value: "Payment",
            quote: "Maybe payments later.",
            reason: "Payment",
          },
        ],
      }),
      "gemini",
    );
    expect(result.proposals[0]?.after.status).toBe("Unclear");
    expect(result.proposals[0]?.followUp).toBeTruthy();
  });

  it("flags conflicts without changing the prior value", () => {
    const result = validateReply(
      "We don't need online payment.",
      [{ decisionKey: "payment", status: "Confirmed", value: "Online payment" }],
      replyDraft({
        proposals: [
          {
            decisionKey: "payment",
            status: "Excluded",
            value: "No payment",
            quote: "don't need online payment",
            reason: "Excluded",
          },
        ],
      }),
      "gemini",
    );
    expect(result.proposals[0]?.conflict).toBe(true);
    expect(result.proposals[0]?.before.value).toBe("Online payment");
  });
});
