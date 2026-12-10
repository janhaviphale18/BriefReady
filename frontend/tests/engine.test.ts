import { describe, expect, it } from "vitest";
import { engineExtraction, engineLabel } from "@/lib/engine";
import { analysisEntry } from "@/lib/ledger";
import { requirement } from "./fixtures";

describe("engine labels", () => {
  it("names the provider that actually responded", () => {
    expect(engineLabel("gemini")).toBe("Gemini");
    expect(engineLabel("groq")).toBe("Groq");
    expect(engineLabel("rules")).toBe("Rule-based");
    expect(engineLabel(null)).toBe("Rule-based");
  });

  it("labels extraction honestly", () => {
    expect(engineExtraction("gemini")).toBe("Gemini extraction");
    expect(engineExtraction("groq")).toBe("Groq extraction");
    expect(engineExtraction("rules")).toBe("Rule-based extraction");
    expect(engineExtraction(null)).toBe("Rule-based extraction");
  });

  it("writes the actual provider into the ledger detail", () => {
    const entry = analysisEntry(
      [requirement("booking", "Unclear", "Enquiry or live slots")],
      "2026-12-10T10:00:00.000Z",
      "groq",
      false,
    );

    expect(entry.detail).toContain("Groq extraction.");
    expect(entry.detail).not.toContain("Gemini");
  });
});
