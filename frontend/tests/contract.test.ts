import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  analysisResponseSchema,
  healthResponseSchema,
  replyResponseSchema,
  simulateResponseSchema,
  verifyResponseSchema,
} from "@/lib/apiSchemas";

function readContract(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../contract/${name}`, import.meta.url), "utf8"));
}

describe("shared API contract fixtures", () => {
  it("accepts the analyze rules fixture with open claims", () => {
    const parsed = analysisResponseSchema.safeParse(readContract("analyze.rules.json"));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.engine).toBe("rules");
      expect(parsed.data.saved).toBe(false);
      expect(parsed.data.claims.length).toBeGreaterThan(0);
      expect(parsed.data.claims.some((claim) => claim.category !== "other")).toBe(true);
    }
  });

  it("accepts the verify fixture", () => {
    const parsed = verifyResponseSchema.safeParse(readContract("verify.rules.json"));
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.checked).toBe(false);
  });

  it("accepts the reply fixture with classified patches", () => {
    const parsed = replyResponseSchema.safeParse(readContract("reply.rules.json"));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.patches.length).toBeGreaterThan(0);
      expect(parsed.data.patches[0]?.kind).toBeTruthy();
    }
  });

  it("accepts the simulate fallback fixture", () => {
    const parsed = simulateResponseSchema.safeParse(readContract("simulate.template.json"));
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.source).toBe("template");
  });

  it("accepts the health fixture with extraction capabilities", () => {
    const parsed = healthResponseSchema.safeParse(readContract("health.rules.json"));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.extraction).toBe("rules");
      expect(parsed.data.capabilities.drift).toBe(true);
      expect(parsed.data.savedSamples).toBe(4);
    }
  });
});
