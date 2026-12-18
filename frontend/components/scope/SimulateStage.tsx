"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CircleSlash, GitFork, Scale } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { PlanCard } from "@/components/scope/PlanCard";
import { nowIso } from "@/lib/scope/project";
import { buildScenario, impactSummary, simulatableDecisions } from "@/lib/scope/scenarios";
import { decisionTemplateByKey } from "@/lib/scope/templates";
import { useScopeStore } from "@/lib/scope/store";

export function SimulateStage() {
  const project = useScopeStore((state) => state.project);
  const setStage = useScopeStore((state) => state.setStage);
  const simulate = useScopeStore((state) => state.simulate);
  const simulating = useScopeStore((state) => state.simulating);
  const simulation = useScopeStore((state) => state.simulation);
  const candidates = useMemo(() => (project ? simulatableDecisions(project) : []), [project]);
  const excluded = useMemo(
    () =>
      project
        ? project.nodes.filter(
            (node) =>
              node.type === "decision" &&
              (node.status === "excluded" || node.status === "deferred" || node.status === "approved"),
          ).length
        : 0,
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
        <p className="text-sm font-semibold">
          There is no open claim to compare. Decided, confirmed and excluded items are never simulated.
        </p>
        <Button variant="secondary" onClick={() => setStage("graph")}>
          Open the graph
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const simulationForDecision = simulation?.decisionId === decision.id ? simulation : null;
  const scenario = simulationForDecision?.scenario ?? buildScenario(project, decision.id, nowIso());
  if (!scenario) {
    return (
      <div className="panel space-y-2">
        <p className="text-sm font-semibold">
          {simulating ? "Asking for validated plan hypotheses…" : "No plan hypotheses are available for this claim yet."}
        </p>
        {simulating && <Spinner label="Checking plan hypotheses" />}
      </div>
    );
  }
  const recorded = project.scenarios.find((item) => item.decisionId === decision.id);
  const pendingPlan = project.proposals.find(
    (item) => item.status === "pending" && item.kind === "plan" && item.planDecisionId === decision.id,
  );
  const sourceLabel = simulationForDecision?.sourceLabel ?? scenario.sourceLabel ?? "Decision library template";
  const diff = scenario.diff;
  const question =
    decisionTemplateByKey.get(decision.decisionKey ?? "")?.question ?? `What should ${decision.title.toLowerCase()} be?`;

  return (
    <div className="space-y-4">
      <section className="panel">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-cobalt">
              <Scale className="size-4" aria-hidden="true" />
              One open claim, two plan hypotheses
            </p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.03em]">{decision.title}</h3>
            <p className="mt-1 text-sm text-ink/70">{question}</p>
          </div>
          <label className="text-xs font-bold text-ink/70">
            Open claim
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
            {excluded} decided or excluded item{excluded === 1 ? "" : "s"} kept out of this selector.
          </p>
        )}
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-ink/10 bg-fog px-3 py-2 text-xs leading-relaxed text-ink/70">
          <GitFork className="mt-0.5 size-4 shrink-0 text-cobalt" aria-hidden="true" />
          {simulating
            ? "Checking for AI plan hypotheses. Any fallback is labelled by the server."
            : `${sourceLabel}. These are hypotheses, not agreed scope. `}
          Counts and the diff are computed here; no hours, prices or dates are invented. Impact: {impactSummary(scenario)}.
        </p>
        {simulationForDecision?.notice && (
          <p className="mt-1.5 text-[11px] font-semibold text-ink/70">{simulationForDecision.notice}</p>
        )}
        {pendingPlan && (
          <p className="mt-2 rounded-lg border border-confirmed/25 bg-confirmed/5 px-3 py-2 text-xs font-semibold leading-relaxed text-confirmed">
            Plan {pendingPlan.planTag?.toUpperCase()} is waiting as a pending proposal. Accept or reject it in Reply or
            Drift. Choosing the other plan supersedes this stale hypothesis.
          </p>
        )}
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        <PlanCard
          tag="A"
          plan={scenario.planA}
          chosen={recorded?.status === "chosen_a"}
          pending={pendingPlan?.planTag === "a"}
          decisionId={decision.id}
          sourceLabel={sourceLabel}
        />
        <PlanCard
          tag="B"
          plan={scenario.planB}
          chosen={recorded?.status === "chosen_b"}
          pending={pendingPlan?.planTag === "b"}
          decisionId={decision.id}
          sourceLabel={sourceLabel}
        />
      </div>

      <section className="panel">
        <h3 className="text-sm font-bold">The fork in words</h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-ink/10 bg-fog p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink/70">Only plan A</p>
            <p className="mt-1 text-xs text-ink/70">
              {diff.onlyA.length > 0 ? diff.onlyA.join(", ") : "Nothing unique."}
            </p>
          </div>
          <div className="rounded-lg border border-ink/10 bg-fog p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink/70">Only plan B</p>
            <p className="mt-1 text-xs text-ink/70">
              {diff.onlyB.length > 0 ? diff.onlyB.join(", ") : "Nothing unique."}
            </p>
          </div>
          <div className="rounded-lg border border-ink/10 bg-fog p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink/70">Shared confirmed work</p>
            <p className="mt-1 text-xs text-ink/70">
              {diff.shared.length > 0 ? diff.shared.join(", ") : "No shared confirmed work yet."}
            </p>
          </div>
        </div>
        {diff.changedDependencies.length > 0 && (
          <p className="mt-2 text-xs leading-relaxed text-ink/70">
            Dependencies touched: {diff.changedDependencies.join(", ")}.
          </p>
        )}
        {diff.newDecisions.length > 0 && (
          <p className="mt-1 text-xs leading-relaxed text-ink/70">New decisions to settle: {diff.newDecisions.join(" ")}</p>
        )}
        {diff.newQuestions.length > 0 && (
          <p className="mt-1 text-xs leading-relaxed text-unclear">Ask before build: {diff.newQuestions.join(" ")}</p>
        )}
        {diff.newRisks.length > 0 && (
          <p className="mt-1 text-xs leading-relaxed text-unclear">Watch: {diff.newRisks.join(" ")}</p>
        )}
        {diff.newAcceptance.length > 0 && (
          <p className="mt-1 text-xs leading-relaxed text-ink/70">Acceptance: {diff.newAcceptance.join(" · ")}</p>
        )}
      </section>
    </div>
  );
}
