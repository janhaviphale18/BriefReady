import { describe, expect, it } from "vitest";
import { briefFileName, buildBrief } from "@/lib/brief";
import { demoRequest, demoRequirements, requirement } from "./fixtures";

describe("buildBrief", () => {
  it("writes the original request, settled scope and open decisions", () => {
    const brief = buildBrief({
      request: demoRequest,
      requirements: demoRequirements(),
      vagueTerms: [
        {
          id: "vague-soon",
          phrase: "soon",
          explanation: "No date. “Soon” could mean next week or next quarter.",
          decisionKey: "launch",
        },
      ],
      generatedAt: "2026-12-10T10:00:00.000Z",
    });

    expect(brief).toContain("# BriefReady scope brief");
    expect(brief).toContain("Generated 10 December 2026.");
    expect(brief).toContain("## Original request");
    expect(brief).toContain("> I want a modern website for my restaurant.");
    expect(brief).toContain("## Confirmed requirements");
    expect(brief).toContain("- Content supplier: Client supplies the menu");
    expect(brief).toContain('  Quote: “We will provide the menu.”');
    expect(brief).toContain("## Unclear wording");
    expect(brief).toContain("- “soon”: No date.");
    expect(brief).toContain("## Missing decisions");
    expect(brief).toContain("- Online payment: not mentioned by the client.");
    expect(brief).toContain("## Deliverables checklist");
    expect(brief).toContain("Booking or enquiry form — To be confirmed (blocked by: Booking flow).");
    expect(brief).toContain("## Client questions");
    expect(brief).toContain("1. Should customers send an enquiry, or pick a live available time slot?");
  });

  it("writes an excluded section and a clear empty state", () => {
    const brief = buildBrief({
      request: "A small site.",
      requirements: [
        requirement("payment", "Excluded", "No online payment", "We don't need online payment."),
      ],
      vagueTerms: [],
      questions: [],
      generatedAt: "2026-12-10T10:00:00.000Z",
    });

    expect(brief).toContain("## Excluded or out of scope");
    expect(brief).toContain("- Online payment: No online payment");
    expect(brief).toContain('  Quote: “We don\'t need online payment.”');
    expect(brief).toContain("No open questions. Every checked decision is settled.");
    expect(brief).toContain("No deliverables yet.");
  });

  it("makes a safe file name from the first sentence", () => {
    expect(briefFileName("I want a modern website for my restaurant. Customers should be able to book tables soon.")).toBe(
      "briefready-i-want-a-modern-website-for-my-restaurant.md",
    );
    expect(briefFileName("")).toBe("briefready-brief.md");
  });
});
