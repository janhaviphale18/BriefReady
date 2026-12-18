"use client";

import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Plan } from "@/lib/scope/model";
import { useScopeStore } from "@/lib/scope/store";

export function PlanCard({
  tag,
  plan,
  chosen,
  pending,
  decisionId,
  sourceLabel,
}: {
  tag: "A" | "B";
  plan: Plan;
  chosen: boolean;
  pending: boolean;
  decisionId: string;
  sourceLabel: string;
}) {
  const choosePlan = useScopeStore((state) => state.choosePlan);
  const disabled = pending || (chosen && !pending);
  return (
    <article className={`panel flex flex-col gap-3 border-t-4 ${tag === "A" ? "border-t-cobalt" : "border-t-confirmed"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/70">Plan {tag} hypothesis</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink/70">{sourceLabel}</p>
          <h3 className="mt-1 text-xl font-extrabold tracking-[-0.03em]">{plan.value}</h3>
        </div>
        {(pending || chosen) && (
          <span className="inline-flex items-center gap-1 rounded-full border border-confirmed/30 bg-confirmed/8 px-2 py-0.5 text-[10px] font-bold uppercase text-confirmed">
            <Check className="size-3" aria-hidden="true" />
            {pending ? "Waiting" : "Chosen"}
          </span>
        )}
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">Deliverables</p>
        <ul className="mt-1 space-y-0.5 text-sm">
          {plan.deliverables.map((item) => (
            <li key={item}>• {item}</li>
          ))}
          {plan.deliverables.length === 0 && <li className="text-ink/70">No deliverable listed.</li>}
        </ul>
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">Dependencies</p>
        <p className="mt-1 text-sm text-ink/70">{plan.dependencies.length > 0 ? plan.dependencies.join(", ") : "None."}</p>
      </div>
      {plan.newDecisions.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">New decisions</p>
          <ul className="mt-1 space-y-0.5 text-sm">
            {plan.newDecisions.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">Acceptance</p>
        <ul className="mt-1 space-y-0.5 text-sm">
          {plan.acceptance.map((item) => (
            <li key={item}>• {item}</li>
          ))}
          {plan.acceptance.length === 0 && <li className="text-ink/70">No acceptance test listed.</li>}
        </ul>
      </div>
      {plan.risks.length > 0 && (
        <div className="rounded-lg border border-unclear/20 bg-unclear/5 p-2.5 text-xs leading-relaxed text-ink/70">
          <span className="font-bold text-unclear">Watch:</span> {plan.risks.join(" ")}
        </div>
      )}
      <Button
        variant={tag === "A" ? "primary" : "secondary"}
        onClick={() => choosePlan(decisionId, tag === "A" ? "a" : "b")}
        disabled={!decisionId || disabled}
        className="mt-auto w-full"
      >
        {pending ? "Waiting for your decision" : chosen ? "Plan is the current hypothesis" : `Propose plan ${tag}`}
        {!disabled && <ArrowRight className="size-4" aria-hidden="true" />}
      </Button>
      <p className="text-[10px] leading-relaxed text-ink/70">
        Proposing adds one pending change. No node, edge or confirmation changes until you accept it.
      </p>
    </article>
  );
}
