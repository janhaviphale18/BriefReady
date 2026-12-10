import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const savedEnv = {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL,
  GEMINI_FALLBACK_MODEL: process.env.GEMINI_FALLBACK_MODEL,
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  GROQ_MODEL: process.env.GROQ_MODEL,
  AI_PRIMARY_PROVIDER: process.env.AI_PRIMARY_PROVIDER,
  AI_FALLBACK_PROVIDER: process.env.AI_FALLBACK_PROVIDER,
};

function restore(key: keyof typeof savedEnv): void {
  const value = savedEnv[key];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

beforeEach(() => {
  vi.resetModules();
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
  process.env.GEMINI_MODEL = "gemini-primary";
  process.env.GEMINI_FALLBACK_MODEL = "gemini-fallback";
  process.env.GROQ_MODEL = "groq-model";
  process.env.AI_PRIMARY_PROVIDER = "gemini";
  process.env.AI_FALLBACK_PROVIDER = "groq";
});

afterEach(() => {
  (Object.keys(savedEnv) as Array<keyof typeof savedEnv>).forEach(restore);
  vi.resetModules();
});

describe("attempt plan", () => {
  it("has no attempts when neither provider is configured", async () => {
    const { buildAttemptPlan } = await import("../src/llm/client.js");
    expect(buildAttemptPlan()).toEqual([]);
  });

  it("keeps the Gemini-only model plan when Groq is not configured", async () => {
    process.env.GEMINI_API_KEY = "test-gemini";
    const { buildAttemptPlan } = await import("../src/llm/client.js");
    expect(buildAttemptPlan()).toEqual([
      { provider: "gemini", model: "gemini-primary" },
      { provider: "gemini", model: "gemini-fallback" },
      { provider: "gemini", model: "gemini-fallback" },
    ]);
  });

  it("uses Groq when only Groq is configured", async () => {
    process.env.GROQ_API_KEY = "test-groq";
    const { buildAttemptPlan } = await import("../src/llm/client.js");
    expect(buildAttemptPlan()).toEqual([
      { provider: "groq", model: "groq-model" },
      { provider: "groq", model: "groq-model" },
      { provider: "groq", model: "groq-model" },
    ]);
  });

  it("tries Gemini once, then Groq twice when both are configured", async () => {
    process.env.GEMINI_API_KEY = "test-gemini";
    process.env.GROQ_API_KEY = "test-groq";
    const { buildAttemptPlan } = await import("../src/llm/client.js");
    expect(buildAttemptPlan()).toEqual([
      { provider: "gemini", model: "gemini-primary" },
      { provider: "groq", model: "groq-model" },
      { provider: "groq", model: "groq-model" },
    ]);
  });

  it("respects reversed provider configuration", async () => {
    process.env.GEMINI_API_KEY = "test-gemini";
    process.env.GROQ_API_KEY = "test-groq";
    process.env.AI_PRIMARY_PROVIDER = "groq";
    process.env.AI_FALLBACK_PROVIDER = "gemini";
    const { buildAttemptPlan } = await import("../src/llm/client.js");
    expect(buildAttemptPlan()).toEqual([
      { provider: "groq", model: "groq-model" },
      { provider: "gemini", model: "gemini-primary" },
      { provider: "gemini", model: "gemini-primary" },
    ]);
  });

  it("disables the secondary provider when the fallback is none", async () => {
    process.env.GEMINI_API_KEY = "test-gemini";
    process.env.GROQ_API_KEY = "test-groq";
    process.env.AI_FALLBACK_PROVIDER = "none";
    const { buildAttemptPlan } = await import("../src/llm/client.js");
    expect(buildAttemptPlan()).toEqual([
      { provider: "gemini", model: "gemini-primary" },
      { provider: "gemini", model: "gemini-fallback" },
      { provider: "gemini", model: "gemini-fallback" },
    ]);
  });
});
