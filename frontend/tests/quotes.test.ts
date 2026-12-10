import { describe, expect, it } from "vitest";
import {
  allOccurrences,
  annotate,
  buildQuoteIntervals,
  buildVagueIntervals,
  hasHedge,
  hasNegation,
  locateQuote,
  quoteExists,
} from "@/lib/quotes";

describe("locateQuote", () => {
  it("finds an exact phrase", () => {
    const source = "I want a modern website for my restaurant.";
    expect(locateQuote(source, "modern website")).toEqual({
      start: 9,
      end: 23,
      text: "modern website",
    });
  });

  it("finds a phrase across collapsed whitespace", () => {
    const source = "I want a   modern\nwebsite for my restaurant.";
    expect(locateQuote(source, "modern website")?.text).toBe("modern\nwebsite");
    expect(quoteExists(source, "modern website")).toBe(true);
  });

  it("returns null when the words are not there", () => {
    expect(locateQuote("A small site.", "online payment")).toBeNull();
    expect(quoteExists("A small site.", "")).toBe(false);
  });
});

describe("allOccurrences", () => {
  it("finds every appearance", () => {
    const occurrences = allOccurrences("soon, and soon again, then soon.", "soon");
    expect(occurrences).toHaveLength(3);
    expect(occurrences.map((occurrence) => occurrence.start)).toEqual([0, 10, 27]);
  });
});

describe("annotation", () => {
  it("builds active quote intervals", () => {
    const source = "We will provide the menu. The menu is short.";
    const intervals = buildQuoteIntervals(source, [{ id: "content", quote: "menu" }], "menu");

    expect(intervals).toHaveLength(2);
    expect(intervals.every((interval) => interval.active)).toBe(true);
    expect(intervals[0]?.quote).toBe("menu");
  });

  it("splits text into segments with quote and vague metadata", () => {
    const source = "Book tables soon.";
    const quotes = buildQuoteIntervals(source, [{ id: "booking", quote: "Book tables" }], null);
    const vague = buildVagueIntervals(source, [
      { id: "vague-soon", phrase: "soon", explanation: "No date." },
    ]);
    const segments = annotate(source, quotes, vague);

    expect(segments.map((segment) => segment.text).join("")).toBe(source);
    expect(segments.some((segment) => segment.quotes.length > 0)).toBe(true);
    expect(segments.some((segment) => segment.vague.length > 0)).toBe(true);
  });
});

describe("hedge and negation checks", () => {
  it("recognises hedged wording", () => {
    expect(hasHedge("The design might be simple.")).toBe(true);
    expect(hasHedge("Launch soon.")).toBe(true);
    expect(hasHedge("Launch by 20 January.")).toBe(false);
    expect(hasHedge("Could you confirm?")).toBe(true);
  });

  it("recognises negation", () => {
    expect(hasNegation("We don't need online payment.")).toBe(true);
    expect(hasNegation("No online payment.")).toBe(true);
    expect(hasNegation("We need online payment.")).toBe(false);
  });
});
