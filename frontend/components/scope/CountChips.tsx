"use client";

import { countLabels, scopeCounts, type ScopeCounts } from "@/lib/scope/counts";
import type { Project } from "@/lib/scope/model";
import type { Stage } from "@/lib/scope/stages";
import { useScopeStore } from "@/lib/scope/store";

const defaultKeys: Array<keyof ScopeCounts> = [
  "totalNodes",
  "decisions",
  "clientBacked",
  "approved",
  "openDecisions",
  "exclusions",
  "deferrals",
  "suggestions",
];

export function CountChips({
  project,
  keys = defaultKeys,
}: {
  project: Project;
  keys?: Array<keyof ScopeCounts>;
}) {
  const setStage = useScopeStore((state) => state.setStage);
  const counts = scopeCounts(project);
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Scope counts">
      {keys.map((key) => {
        const meta = countLabels[key];
        const targetStage = meta.stage as Stage;
        return (
          <button
            key={key}
            type="button"
            data-count-key={key}
            onClick={() => setStage(targetStage)}
            title={`${meta.hint} Open ${targetStage}.`}
            aria-label={`${counts[key]} ${meta.label}. ${meta.hint} Open ${targetStage}.`}
            className="chip transition hover:border-cobalt/40 hover:text-cobalt"
          >
            {counts[key]} {meta.label}
          </button>
        );
      })}
    </div>
  );
}
