import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analysisResponseSchema, healthResponseSchema } from "@/lib/api";

function readContract(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../contract/${name}`, import.meta.url), "utf8"));
}

describe("shared API contract fixtures", () => {
  it("accepts the analysis fixture with the sample flag", () => {
    const parsed = analysisResponseSchema.safeParse(readContract("analyze.rules.json"));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.saved).toBe(false);
      expect(parsed.data.sample).toBe(true);
    }
  });

  it("accepts the health fixture with extraction capabilities", () => {
    const parsed = healthResponseSchema.safeParse(readContract("health.rules.json"));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.extraction).toBe("rules");
      expect(parsed.data.capabilities.scopeGraph).toBe(true);
      expect(parsed.data.savedSamples).toBe(4);
    }
  });
});
