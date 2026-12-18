import type { DecisionKey, ForkCard, ForkOption } from "../types.js";
import { decisionByKey } from "./decisions.js";
import type { ForkOptionMap } from "./forkOption.js";
import { forkOptionsA } from "./forkOptionsA.js";
import { forkOptionsB } from "./forkOptionsB.js";

const forkOptions: ForkOptionMap = { ...forkOptionsA, ...forkOptionsB };

export function templateForks(openKeys: DecisionKey[]): ForkCard[] {
  return openKeys.flatMap((key) => {
    const decision = decisionByKey.get(key);
    const options = forkOptions[key];
    if (!decision || !options) return [];
    return [
      {
        decisionKey: key,
        question: decision.question,
        options,
        source: "template" as const,
      },
    ];
  });
}

export function isForkOption(value: ForkOption): boolean {
  return (
    (value.id === "a" || value.id === "b") &&
    value.title.trim().length > 0 &&
    value.summary.trim().length > 0 &&
    value.workImpact.trim().length > 0 &&
    Array.isArray(value.blocks) &&
    value.blocks.length >= 2 &&
    value.blocks.length <= 6
  );
}
