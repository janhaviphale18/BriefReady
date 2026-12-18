import type { ClaimDraft } from "../types.js"; import type { ReplyPatchDraft } from "../schemas/index.js";
import type { ReplyRequest } from "../schemas/index.js";

const stop = new Set([
  "the", "a", "an", "we", "our", "site", "website", "should", "will", "would", "want", "need", "to", "be",
  "in", "on", "by", "for", "is", "are", "it", "that", "this", "have", "has", "decided", "now", "please",
  "can", "could", "must", "planned", "plan", "at", "as", "of", "with", "and", "do", "does", "not", "no",
]);

export function tokens(value: string): Set<string> {
  return new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 1 && !stop.has(word)),
  );
}

function overlap(left: string, right: string): number {
  const a = tokens(left);
  const b = tokens(right);
  let hits = 0;
  for (const word of a) if (b.has(word)) hits += 1;
  const total = Math.max(1, Math.min(a.size, b.size));
  return hits / total;
}

export function resolveTarget(target: string, draft: ReplyPatchDraft, request: ReplyRequest): string | null {
  const cleaned = target.replace(/^node:/i, "").trim();
  if (cleaned.toLowerCase() === "new" || cleaned === "") return null;
  const exact = request.nodes.find((node) => node.id === cleaned);
  if (exact) return exact.id;
  const hint = draft.category?.toLowerCase();
  if (hint) {
    const byCategory = request.nodes.find((node) => (node.category ?? "").toLowerCase() === hint);
    if (byCategory) return byCategory.id;
  }
  let best: { id: string; score: number } | null = null;
  for (const node of request.nodes) {
    const score = Math.max(
      overlap(draft.value ?? "", node.detail),
      overlap(draft.title ?? "", node.title),
      hint && (node.category ?? "").toLowerCase() === hint ? 0.8 : 0,
    );
    if (score >= 0.5 && (!best || score > best.score)) best = { id: node.id, score };
  }
  return best?.id ?? null;
}

export function dedupePatchesByTarget(
  drafts: ReplyPatchDraft[],
  request: ReplyRequest,
): Array<{ draft: ReplyPatchDraft; targetId: string | null }> {
  const byKey = new Map<string, { draft: ReplyPatchDraft; targetId: string | null }>();
  for (const draft of drafts) {
    const targetId = resolveTarget(draft.target, draft, request);
    const key = targetId ?? `new:${(draft.category ?? draft.title ?? "item").toLowerCase()}`;
    byKey.set(key, { draft, targetId });
  }
  return [...byKey.values()];
}

export function validClaimDraft(value: unknown): value is ClaimDraft {
  return Boolean(value && typeof value === "object");
}
