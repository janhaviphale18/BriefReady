import { describe, expect, it } from "vitest";
import { analysisJsonSchema, replyJsonSchema } from "../src/llm/jsonSchema.js";

function findKeys(value: unknown, key: string): string[] {
  if (Array.isArray(value)) return value.flatMap((entry) => findKeys(entry, key));
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  return Object.entries(record).flatMap(([entryKey, entry]) => [
    ...(entryKey === key ? [entryKey] : []),
    ...findKeys(entry, key),
  ]);
}

describe("Gemini response schemas", () => {
  it("avoids array maxItems limits that Gemini rejects as too many states", () => {
    expect(findKeys(analysisJsonSchema, "maxItems")).toEqual([]);
    expect(findKeys(replyJsonSchema, "maxItems")).toEqual([]);
  });

  it("keeps every required analysis field", () => {
    expect(analysisJsonSchema.required).toEqual(["requirements", "vagueTerms", "forks"]);
  });
});
