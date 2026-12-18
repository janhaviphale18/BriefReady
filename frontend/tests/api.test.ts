import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeRequest, fetchHealth, readReply, simulateDecision, verifyClaims } from "@/lib/api";
import { analysis, claim, replyPatch } from "./fixtures";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const baseUrl = "http://localhost:3000";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client provider metadata", () => {
  it("accepts Groq provider metadata and claim shape for analysis", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          ...analysis(),
          engine: "groq",
          provider: "groq",
          model: "openai/gpt-oss-20b",
          attempts: 2,
        }),
      ),
    );

    const result = await analyzeRequest("I need a website for my restaurant.");
    expect(result.provider).toBe("groq");
    expect(result.engine).toBe("groq");
    expect(result.attempts).toBe(2);
    expect(result.model).toBe("openai/gpt-oss-20b");
    expect(result.claims[0]?.category).toBe("content");
  });

  it("accepts Groq provider metadata for a reply and validates patches", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          engine: "groq",
          provider: "groq",
          model: "openai/gpt-oss-20b",
          attempts: 2,
          saved: false,
          patches: [replyPatch()],
          notice: "",
          readAt: "2026-12-10T10:05:00.000Z",
        }),
      ),
    );

    const result = await readReply("I need a website.", "Customers must choose a time slot.", [], []);
    expect(result.provider).toBe("groq");
    expect(result.patches).toHaveLength(1);
    expect(result.patches[0]?.kind).toBe("modification");
  });

  it("rejects a legacy reply response shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          engine: "rules",
          provider: "rules",
          attempts: 0,
          saved: false,
          proposals: [],
          notice: "",
          readAt: "2026-12-10T10:05:00.000Z",
        }),
      ),
    );
    await expect(readReply("request", "reply", [], [])).rejects.toMatchObject({ code: "BAD_RESPONSE" });
  });

  it("sends claims to the batched verifier", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        results: [{ id: "content", support: "yes", uncovered: "", reason: "Quote supports the claim." }],
        checked: true,
        engine: "gemini",
        provider: "gemini",
        model: "gemini-test",
        attempts: 1,
        notice: "",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await verifyClaims("We will provide the menu.", [
      claim({ id: "content", category: "content", title: "Content", quote: "We will provide the menu.", value: "Menu" }),
    ]);
    expect(result.checked).toBe(true);
    expect(result.results[0]?.support).toBe("yes");
    const call = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
    expect(call[0]).toBe("/api/verify");
    expect(JSON.parse(call[1].body).claims[0].id).toBe("content");
  });

  it("validates simulation plans from the server", async () => {
    const plan = {
      title: "Enquiry first",
      deliverables: [{ title: "Enquiry form", linksTo: "Booking flow" }],
      dependencies: [],
      newDecisions: [],
      questions: [],
      risks: [],
      acceptance: ["Enquiry arrives"],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          source: "template",
          engine: "rules",
          provider: "rules",
          attempts: 0,
          plans: { planA: plan, planB: { ...plan, title: "Live slots" } },
          notice: "Template fallback.",
          simulatedAt: "2026-12-10T10:00:00.000Z",
        }),
      ),
    );
    const result = await simulateDecision({
      decision: { id: "d1", title: "Booking flow" },
      agreed: [],
      excluded: [],
      related: [],
    });
    expect(result.source).toBe("template");
    expect(result.plans.planA.title).toBe("Enquiry first");
  });

  it("maps structured API errors and keeps the text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ error: { code: "AI_UNAVAILABLE", message: "Providers unavailable.", keepText: true } }, 503),
      ),
    );
    await expect(analyzeRequest("Some request with enough characters.")).rejects.toMatchObject({
      status: 503,
      code: "AI_UNAVAILABLE",
      keepText: true,
    });
  });

  it("reads the configured provider list from health", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          ok: true,
          aiConfigured: false,
          mode: "rules",
          provider: "gemini",
          fallbackProvider: "groq",
          model: "rules",
          fallbackModel: null,
          extraction: "rules",
          capabilities: { analysis: true, reply: true, scopeGraph: true, simulation: true, drift: true },
          providers: {
            gemini: { configured: false, model: "gemini-3.5-flash-lite", fallbackModel: "gemini-3.5-flash-lite" },
            groq: { configured: false, model: "openai/gpt-oss-20b" },
          },
          savedSamples: 2,
          now: "2026-12-10T10:00:00.000Z",
        }),
      ),
    );

    const health = await fetchHealth();
    expect(health.provider).toBe("gemini");
    expect(health.fallbackProvider).toBe("groq");
    expect(health.mode).toBe("rules");
    expect(baseUrl).toContain("localhost");
  });
});
