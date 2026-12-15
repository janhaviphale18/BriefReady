import { DISPLAY_NAME_KEY } from "../storage/keys";

export function normalizeDisplayName(value: string): string {
  const cleaned = value.replace(/\s+/g, " ").trim().slice(0, 80);
  return cleaned.length > 0 ? cleaned : "This browser";
}

export function readStoredDisplayName(): string {
  try {
    if (typeof localStorage === "undefined") return "This browser";
    const value = localStorage.getItem(DISPLAY_NAME_KEY);
    return value ? normalizeDisplayName(value) : "This browser";
  } catch {
    return "This browser";
  }
}
