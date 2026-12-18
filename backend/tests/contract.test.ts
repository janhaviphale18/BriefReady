import { readFileSync } from "node:fs";
import type { Express } from "express";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

let app: Express;

function readContract(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(`../../contract/${name}`, import.meta.url), "utf8")) as Record<
    string,
    unknown
  >;
}

const demoRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.";

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.LLM_MODE = "rules";
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
  const module = await import("../src/app.js");
  app = module.app;
});

describe("backend contract fixtures", () => {
  it("returns the same top level analysis keys as the fixture", async () => {
    const response = await request(app).post("/api/analyze").send({ request: demoRequest });
    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual(Object.keys(readContract("analyze.rules.json")).sort());
    expect(response.body.sample).toBe(true);
    expect(response.body.saved).toBe(false);
  });

  it("returns the same top level health keys as the fixture", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual(Object.keys(readContract("health.rules.json")).sort());
    expect(response.body.extraction).toBe("rules");
    expect(response.body.savedSamples).toBe(readContract("health.rules.json").savedSamples);
  });
});
