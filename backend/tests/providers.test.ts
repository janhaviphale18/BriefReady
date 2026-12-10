import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateJson, LlmUnavailableError, type AttemptStep } from "../src/llm/client.js";
import { ProviderError, type ProviderAdapter } from "../src/llm/providers.js";
import type { AiProvider } from "../src/types.js";

const schema = z.object({ ok: z.boolean() });
const options = {
  system: "system prompt",
  user: "user prompt",
  schema,
  jsonSchema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
};

function adapter(name: AiProvider, call: ProviderAdapter["call"]): ProviderAdapter {
  return { name, configured: true, call };
}

function plan(...providers: AiProvider[]): AttemptStep[] {
  return providers.map((provider) => ({ provider, model: `${provider}-model` }));
}

describe("provider orchestration", () => {
  it("returns Gemini content and does not call Groq when Gemini succeeds", async () => {
    const groq = vi.fn();
    const result = await generateJson(options, {
      plan: plan("gemini", "groq", "groq"),
      providers: {
        gemini: adapter("gemini", async () => JSON.stringify({ ok: true })),
        groq: adapter("groq", groq),
      },
    });

    expect(result.engine).toBe("gemini");
    expect(result.provider).toBe("gemini");
    expect(result.model).toBe("gemini-model");
    expect(result.attempts).toBe(1);
    expect(result.data).toEqual({ ok: true });
    expect(groq).not.toHaveBeenCalled();
  });

  it("returns Groq content with provider metadata when Gemini fails", async () => {
    const result = await generateJson(options, {
      plan: plan("gemini", "groq", "groq"),
      providers: {
        gemini: adapter("gemini", async () => {
          throw new ProviderError("gemini", {
            status: 503,
            code: "UNAVAILABLE",
            message: "busy",
            retryable: true,
          });
        }),
        groq: adapter("groq", async () => JSON.stringify({ ok: true })),
      },
    });

    expect(result.engine).toBe("groq");
    expect(result.provider).toBe("groq");
    expect(result.model).toBe("groq-model");
    expect(result.attempts).toBe(2);
    expect(result.diagnostics).toHaveLength(2);
    expect(result.diagnostics[0]?.category).toBe("UNAVAILABLE");
    expect(result.diagnostics[0]?.schemaValid).toBe(false);
    expect(result.diagnostics[1]?.final).toBe(true);
    expect(result.diagnostics[1]?.schemaValid).toBe(true);
  });

  it("fails honestly when both providers fail", async () => {
    const failure = generateJson(options, {
      plan: plan("gemini", "groq"),
      providers: {
        gemini: adapter("gemini", async () => {
          throw new ProviderError("gemini", {
            status: 401,
            code: "UNAUTHENTICATED",
            message: "bad key",
            retryable: false,
          });
        }),
        groq: adapter("groq", async () => {
          throw new ProviderError("groq", {
            status: 401,
            code: "invalid_api_key",
            message: "bad key",
            retryable: false,
          });
        }),
      },
    });

    await expect(failure).rejects.toBeInstanceOf(LlmUnavailableError);
    await expect(failure).rejects.toMatchObject({
      attempts: 2,
      diagnostics: [
        { provider: "gemini", category: "UNAUTHENTICATED" },
        { provider: "groq", category: "invalid_api_key" },
      ],
    });
  });

  it("does not return a success when a provider returns invalid JSON", async () => {
    const result = await generateJson(options, {
      plan: plan("gemini", "groq"),
      providers: {
        gemini: adapter("gemini", async () => "not json"),
        groq: adapter("groq", async () => JSON.stringify({ ok: true })),
      },
    });

    expect(result.provider).toBe("groq");
    expect(result.diagnostics[0]?.category).toBe("INVALID_JSON");
    expect(result.diagnostics[0]?.jsonParsed).toBe(false);
    expect(result.data).toEqual({ ok: true });
  });

  it("rejects Zod-invalid content and falls back", async () => {
    const result = await generateJson(options, {
      plan: plan("gemini", "groq"),
      providers: {
        gemini: adapter("gemini", async () => JSON.stringify({ ok: "yes" })),
        groq: adapter("groq", async () => JSON.stringify({ ok: true })),
      },
    });

    expect(result.provider).toBe("groq");
    expect(result.diagnostics[0]?.category).toBe("SCHEMA_MISMATCH");
    expect(result.diagnostics[0]?.jsonParsed).toBe(true);
    expect(result.diagnostics[0]?.schemaValid).toBe(false);
  });

  it("aborts a slow provider and continues to the fallback", async () => {
    vi.useFakeTimers();
    try {
      const slow = adapter(
        "gemini",
        ({ signal }) =>
          new Promise<string>((_resolve, reject) => {
            const stop = () => reject(new Error("aborted"));
            if (signal.aborted) stop();
            else signal.addEventListener("abort", stop, { once: true });
          }),
      );

      const pending = generateJson(options, {
        plan: plan("gemini", "groq"),
        providers: {
          gemini: slow,
          groq: adapter("groq", async () => JSON.stringify({ ok: true })),
        },
      });

      await vi.advanceTimersByTimeAsync(25000);
      const result = await pending;

      expect(result.provider).toBe("groq");
      expect(result.diagnostics[0]?.category).toBe("TIMEOUT");
      expect(result.attempts).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("honours Retry-After for a rate-limited retry", async () => {
    let calls = 0;
    const gemini = adapter("gemini", async () => {
      calls += 1;
      if (calls === 1) {
        throw new ProviderError("gemini", {
          status: 429,
          code: "RATE_LIMITED",
          message: "slow down",
          retryable: true,
          retryAfterMs: 0,
        });
      }
      return JSON.stringify({ ok: true });
    });

    const result = await generateJson(options, {
      plan: plan("gemini", "gemini"),
      providers: { gemini },
    });

    expect(result.provider).toBe("gemini");
    expect(result.attempts).toBe(2);
    expect(result.diagnostics[0]?.status).toBe(429);
    expect(calls).toBe(2);
  });

  it("reports a missing provider configuration without retrying forever", async () => {
    const failure = generateJson(options, {
      plan: plan("gemini"),
      providers: {
        gemini: adapter("gemini", async () => {
          throw new ProviderError("gemini", {
            status: null,
            code: "NOT_CONFIGURED",
            message: "Gemini is not configured.",
            retryable: false,
          });
        }),
      },
    });

    await expect(failure).rejects.toMatchObject({
      attempts: 1,
      diagnostics: [{ provider: "gemini", category: "NOT_CONFIGURED" }],
    });
  });

  it("never turns repeated malformed output into a success", async () => {
    const failure = generateJson(options, {
      plan: plan("gemini", "groq"),
      providers: {
        gemini: adapter("gemini", async () => "{}"),
        groq: adapter("groq", async () => '{"ok": "definitely"}'),
      },
    });

    await expect(failure).rejects.toBeInstanceOf(LlmUnavailableError);
    await expect(failure).rejects.toMatchObject({
      attempts: 2,
      diagnostics: [
        { provider: "gemini", category: "SCHEMA_MISMATCH" },
        { provider: "groq", category: "SCHEMA_MISMATCH" },
      ],
    });
  });
});
