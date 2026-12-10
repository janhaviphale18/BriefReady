import type { Engine } from "./types";

export function engineLabel(engine: Engine | null): string {
  if (engine === "gemini") return "Gemini";
  if (engine === "groq") return "Groq";
  return "Rule-based";
}

export function engineExtraction(engine: Engine | null): string {
  if (!engine || engine === "rules") return "Rule-based extraction";
  return `${engineLabel(engine)} extraction`;
}
