"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, CircleSlash, GitFork, Scale } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buildScenario, impactSummary, simulatableDecisions } from "@/lib/scope/simulate";
import { decisionTemplateByKey } from "@/lib/scope/templates";
import type { Plan } from "@/lib/scope/model";
import { nowIso } from "@/lib/scope/project";
import { useScopeStore } from "@/lib/scope/store";

function PlanCard({
  tag,
  plan,
  chosen,
  decisionId,
  sourceLabel,
}: {
  tag: "A" | "B";
  plan: Plan;
  chosen: boolean;
  decisionId: string;
  sourceLabel: string;
}) {
  const choosePlan = useScopeStore((state) => state.choosePlan);
  return (
    <article className={`panel flex flex-col gap-3 border-t-4 ${tag === "A" ? "border-t-cobalt" : "border-t-confirmed"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/70">Plan {tag}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink/50">{sourceLabel}</p>
          <h3 className="mt-1 text-xl font-extrabold tracking-[-0.03em]">{plan.value}</h3>
        </div>
        {chosen && (
          <span className="inline-flex items-center gap-1 rounded-full border border-confirmed/30 bg-confirmed/8 px-2 py-0.5 text-[10px] font-bold uppercase text-confirmed">
            <Check className="size-3" aria-hidden="true" />
            Recorded
          </span>
        )}
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">Deliverables</p>
        <ul className="mt-1 space-y-0.5 text-sm">
          {plan.deliverables.map((item) => (
            <li key={item}>• {item}</li>
          ))}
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
        </ul>
      </div>
      {plan.risks.length > 0 && (
        <div className="rounded-lg border border-unclear/20 bg-unclear/5 p-2.5 text-xs leading-relaxed text-ink/70">
          <span className="font-bold text-unclear">Watch:</span> {plan.risks.join(" ")}
        </div>
      )}
      <Button
        variant={tag === "A" ? "primary" : "secondary"}
        onClick={() => decisionId && choosePlan(decisionId, tag === "A" ? "a" : "b")}
        disabled={!decisionId || chosen}
        className="mt-auto w-full"
      >
        {chosen ? "Chosen" : `Choose plan ${tag}`}
        {!chosen && <ArrowRight className="size-4" aria-hidden="true" />}
      </Button>
    </article>
  );
}

export function SimulateStage() {
  const project = useScopeStore((state) => state.project);
  const setStage = useScopeStore((state) => state.setStage);
  const simulate = useScopeStore((state) => state.simulate);
  const simulating = useScopeStore((state) => state.simulating);
  const simulation = useScopeStore((state) => state.simulation);
  const candidates = useMemo(
    () => (project ? simulatableDecisions(project).filter((node) => node.decisionKey !== null) : []),
    [project],
  );
  const excluded = useMemo(
    () => (project ? project.nodes.filter((node) => node.type === "decision" && node.status === "excluded").length : 0),
    [project],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const decision = useMemo(
    () => candidates.find((node) => node.id === selectedId) ?? candidates[0],
    [candidates, selectedId],
  );
  const decisionId = decision?.id;

  useEffect(() => {
    if (decisionId) void simulate(decisionId);
  }, [decisionId, simulate]);

  if (!project) return null;
  if (!decision) {
    return (
      <div className="panel space-y-3">
        <p className="text-sm font-semibold">There is no open decision with a template to compare.</p>
        <Button variant="secondary" onClick={() => setStage("graph")}>
          Open the graph
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const aiScenario =
    simulation?.decisionId === decision.id && simulation.source === "ai" ? simulation.scenario : null;
  const scenario = aiScenario ?? buildScenario(project, decision.id, nowIso());
  if (!scenario) return null;
  const recorded = project.scenarios.find((item) => item.decisionId === decision.id);
  const diff = scenario.diff;
  const sourceLabel = scenario.sourceLabel || (scenario.origin === "template" ? "From templates" : "From AI");
  const aiUnavailable = !simulating && simulation?.decisionId === decision.id && simulation.source === "template";

  return (
    <div className="space-y-4">
      <section className="panel">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-cobalt">
              <Scale className="size-4" aria-hidden="true" />
              One decision, two parallel builds
            </p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.03em]">{decision.title}</h3>
            <p className="mt-1 text-sm text-ink/70">
              {decisionTemplateByKey.get(decision.decisionKey ?? "")?.question ??
                `What should ${decision.title.toLowerCase()} be?`}
            </p>
          </div>
          <label className="text-xs font-bold text-ink/70">
            Open decision
            <select
              className="field-sm mt-1"
              value={decision.id}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {candidates.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        {excluded > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-ink/70">
            <CircleSlash className="size-3.5 text-missing" aria-hidden="true" />
            {excluded} excluded item{excluded === 1 ? "" : "s"} removed from this selector. Only genuinely unresolved
            decisions can be compared.
          </p>
        )}
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-ink/10 bg-fog px-3 py-2 text-xs leading-relaxed text-ink/70">
          <GitFork className="mt-0.5 size-4 shrink-0 text-cobalt" aria-hidden="true" />
          {simulating
            ? "Checking whether AI plans are available. The validated template plans are shown meanwhile."
            : scenario.origin === "ai"
              ? "These plans came from the AI provider and were checked by code."
              : simulation
                ? "AI plans are unavailable, so these plans come from the BriefReady decision library."
                : "The template plans are shown while AI plans are checked."}{" "}
          Counts and the diff are computed here, and no hours, prices or dates are invented. Impact:{" "}
          {impactSummary(scenario)}.
        </p>
        {aiUnavailable && (
          <p className="mt-1.5 text-[11px] font-semibold text-ink/60">{simulation?.notice}</p>
        )}
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <PlanCard
          tag="A"
          plan={scenario.planA}
          chosen={recorded?.status === "chosen_a"}
          decisionId={decision.id}
          sourceLabel={sourceLabel}
        />
        <PlanCard
          tag="B"
          plan={scenario.planB}
          chosen={recorded?.status === "chosen_b"}
          decisionId={decision.id}
          sourceLabel={sourceLabel}
        />
      </div>

      <section className="panel">
        <h3 className="text-sm font-bold">The fork in words</h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-ink/10 bg-fog p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink/70">Only plan A</p>
            <p className="mt-1 text-xs text-ink/70">{diff.onlyA.length > 0 ? diff.onlyA.join(", ") : "Nothing unique."}</p>
          </div>
          <div className="rounded-lg border border-ink/10 bg-fog p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink/70">Only plan B</p>
            <p className="mt-1 text-xs text-ink/70">{diff.onlyB.length > 0 ? diff.onlyB.join(", ") : "Nothing unique."}</p>
          </div>
          <div className="rounded-lg border border-ink/10 bg-fog p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink/70">Shared already</p>
            <p className="mt-1 text-xs text-ink/70">{diff.shared.length > 0 ? diff.shared.join(", ") : "No approved shared work yet."}</p>
          </div>
        </div>
        {diff.newQuestions.length > 0 && (
          <p className="mt-2 text-xs leading-relaxed text-unclear">
            Ask before build: {diff.newQuestions.join(" ")}
          </p>
        )}
      </section>
    </div>
  );
}
