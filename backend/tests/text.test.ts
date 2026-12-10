import { describe, expect, it } from "vitest";
import { locateQuote, quoteExists } from "../src/domain/text.js";

describe("quote matching", () => {
  it("finds an exact quote", () => {
    expect(locateQuote("We need five pages.", "five pages")).toEqual({
      start: 8,
      end: 18,
      text: "five pages",
    });
  });

  it("returns null for a paraphrase", () => {
    expect(quoteExists("We need five pages.", "five pages please")).toBe(false);
  });

  it("matches across collapsed whitespace and returns the original text", () => {
    const source = "We need five\n   pages by March.";
    const located = locateQuote(source, "five pages");
    expect(located?.text).toBe("five\n   pages");
    expect(source).toContain(located?.text ?? "");
  });

  it("rejects an empty quote", () => {
    expect(quoteExists("We need five pages.", "   ")).toBe(false);
  });
});
