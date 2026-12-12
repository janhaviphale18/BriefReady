import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ contents: "", fail: false }));

vi.mock("node:fs", () => ({
  readFileSync: () => {
    if (state.fail) throw Object.assign(new Error("missing"), { code: "ENOENT" });
    return state.contents;
  },
}));

const managedKeys = ["AI_PRIMARY_PROVIDER", "AI_FALLBACK_PROVIDER"] as const;
const saved = new Map<string, string | undefined>();

beforeEach(() => {
  for (const key of managedKeys) {
    saved.set(key, process.env[key]);
    delete process.env[key];
  }
  state.contents = "";
  state.fail = false;
  vi.resetModules();
});

afterEach(() => {
  for (const key of managedKeys) {
    const value = saved.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("environment file loading", () => {
  it("fills missing provider settings from backend/.env", async () => {
    state.contents = "AI_PRIMARY_PROVIDER=groq\nAI_FALLBACK_PROVIDER=none\n";

    await import("../src/env.js");

    expect(process.env.AI_PRIMARY_PROVIDER).toBe("groq");
    expect(process.env.AI_FALLBACK_PROVIDER).toBe("none");
  });

  it("keeps explicit process environment values ahead of backend/.env", async () => {
    process.env.AI_PRIMARY_PROVIDER = "gemini";
    process.env.AI_FALLBACK_PROVIDER = "groq";
    state.contents = "AI_PRIMARY_PROVIDER=groq\nAI_FALLBACK_PROVIDER=none\n";

    await import("../src/env.js");

    expect(process.env.AI_PRIMARY_PROVIDER).toBe("gemini");
    expect(process.env.AI_FALLBACK_PROVIDER).toBe("groq");
  });

  it("warns when backend/.env cannot be loaded", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    state.fail = true;

    await import("../src/env.js");

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Could not load backend/.env"));
  });
});
