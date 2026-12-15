import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hash64, nodeId } from "@/lib/scope/ids";
import { locateQuote, verifiedEvidence } from "@/lib/scope/quote";

const word = fc.stringMatching(/^[A-Za-z0-9,.'-]{1,12}$/);
const sourceArbitrary = fc.array(word, { minLength: 1, maxLength: 30 }).map((words) => words.join(" "));

describe("content addressed ids", () => {
  it("is deterministic and changes with the key", () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (left, right) => {
        expect(hash64(left)).toBe(hash64(left));
        expect(nodeId("decision", left)).toBe(nodeId("decision", left));
        if (left.replace(/\s+/g, " ").trim() !== right.replace(/\s+/g, " ").trim()) {
          expect(nodeId("decision", left)).not.toBe(nodeId("decision", right));
        }
      }),
    );
  });

  it("normalises whitespace before hashing", () => {
    expect(nodeId("decision", "  a   b ")).toBe(nodeId("decision", "a b"));
  });
});

describe("quote location", () => {
  it("finds any whitespace collapsed slice and returns real offsets", () => {
    fc.assert(
      fc.property(sourceArbitrary, fc.nat(), fc.nat(), (source, startSeed, lengthSeed) => {
        const words = source.split(" ");
        const startIndex = startSeed % words.length;
        const take = 1 + (lengthSeed % Math.max(1, words.length - startIndex));
        const quote = words.slice(startIndex, startIndex + take).join(" ");
        const located = locateQuote(source, quote);
        expect(located).not.toBeNull();
        if (located) {
          expect(located.start).toBeGreaterThanOrEqual(0);
          expect(located.end).toBeGreaterThan(located.start);
          expect(located.end).toBeLessThanOrEqual(source.length);
        }
      }),
    );
  });

  it("builds verified evidence only when the quote exists", () => {
    const source = "We will provide the menu.";
    expect(verifiedEvidence("msg-1", source, "provide the menu")?.status).toBe("verified");
    expect(verifiedEvidence("msg-1", source, "we will not provide")?.status).toBe(undefined);
  });
});
