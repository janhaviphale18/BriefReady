"use client";

import { Lock, TriangleAlert } from "lucide-react";
import { stageInfo, stageReady } from "@/lib/scope/stages";
import { useScopeStore } from "@/lib/scope/store";

export function StageRail() {
  const stage = useScopeStore((state) => state.stage);
  const project = useScopeStore((state) => state.project);
  const setStage = useScopeStore((state) => state.setStage);

  return (
    <nav aria-label="Scope stages" className="print-hide">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {stageInfo.map((item, index) => {
          const active = item.id === stage;
          const readiness = stageReady(project, item.id);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setStage(item.id)}
                aria-current={active ? "step" : undefined}
                title={readiness.ok ? item.summary : readiness.reason}
                className={`flex w-full flex-col gap-1 rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-ink bg-ink text-white"
                    : readiness.ok
                      ? "border-ink/15 bg-white text-ink/75 hover:border-ink/35 hover:text-ink"
                      : "border-ink/10 bg-white/50 text-ink/70"
                }`}
              >
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]">
                  {index + 1}
                  {!readiness.ok && <Lock className="size-3" aria-hidden="true" />}
                </span>
                <span className="text-sm font-bold">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function RequestWarning({ message }: { message: string }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-missing/25 bg-missing/5 px-3.5 py-3 text-xs font-semibold leading-relaxed text-missing">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}
