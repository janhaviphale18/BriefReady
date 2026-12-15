import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeRequest, fetchHealth, readReply } from "@/lib/api";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client provider metadata", () => {
  it("accepts Groq provider metadata for analysis", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          engine: "groq",
          provider: "groq",
          model: "openai/gpt-oss-20b",
          attempts: 2,
          saved: false,
          sample: false,
          requirements: [],
          vagueTerms: [],
          forks: [],
          notice: "",
          analysedAt: "2026-12-10T10:00:00.000Z",
        }),
      ),
    );

    const result = await analyzeRequest("I need a website for my restaurant.");
    expect(result.provider).toBe("groq");
    expect(result.engine).toBe("groq");
    expect(result.attempts).toBe(2);
    expect(result.model).toBe("openai/gpt-oss-20b");
  });

  it("accepts Groq provider metadata for a reply", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          engine: "groq",
          provider: "groq",
          model: "openai/gpt-oss-20b",
          attempts: 2,
          saved: false,
          proposals: [],
          notice: "No usable decision found.",
          readAt: "2026-12-10T10:05:00.000Z",
        }),
      ),
    );

    const result = await readReply("I need a website for my restaurant.", "Yes, that works.", []);
    expect(result.provider).toBe("groq");
    expect(result.proposals).toEqual([]);
  });

  it("reads the configured provider list from health", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          ok: true,
          aiConfigured: true,
          mode: "gemini",
          provider: "gemini",
          fallbackProvider: "groq",
          model: "gemini-3.5-flash-lite",
          fallbackModel: "openai/gpt-oss-20b",
          extraction: "ai",
          capabilities: {
            analysis: true,
            reply: true,
            scopeGraph: false,
            simulation: false,
            drift: false,
          },
          providers: {
            gemini: { configured: true, model: "gemini-3.5-flash-lite", fallbackModel: "gemini-3.5-flash-lite" },
            groq: { configured: true, model: "openai/gpt-oss-20b" },
          },
          savedSamples: 3,
          now: "2026-12-10T10:00:00.000Z",
        }),
      ),
    );

    const health = await fetchHealth();
    expect(health.provider).toBe("gemini");
    expect(health.fallbackProvider).toBe("groq");
    expect(health.providers.groq.configured).toBe(true);
  });
});
