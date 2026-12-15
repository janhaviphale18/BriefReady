"use client";

import type { ReactNode } from "react";
import { Lock, TriangleAlert } from "lucide-react";
import { stageInfo, stageReady, type Stage } from "@/lib/scope/stages";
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
                      : "border-ink/10 bg-white/50 text-ink/35"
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

export function StageHeading({ stage, action }: { stage: Stage; action?: ReactNode }) {
  const info = stageInfo.find((item) => item.id === stage);
  if (!info) return null;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow">Stage {stageInfo.indexOf(info) + 1} of 7</p>
        <h2 className="mt-1 text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">{info.label}</h2>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink/65">{info.summary}</p>
      </div>
      {action}
    </div>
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
