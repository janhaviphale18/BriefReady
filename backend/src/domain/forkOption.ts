import type { DecisionKey, ForkOption, PreviewBlock } from "../types.js";

export type ForkOptionMap = Record<DecisionKey, [ForkOption, ForkOption]>;

export function option(
  id: "a" | "b",
  title: string,
  summary: string,
  blocks: PreviewBlock[],
  workImpact: string,
): ForkOption {
  return { id, title, summary, blocks, workImpact };
}
