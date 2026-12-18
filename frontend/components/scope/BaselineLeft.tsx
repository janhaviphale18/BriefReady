"use client";

import { useState } from "react";
import { ArrowRight, ClipboardCheck, Lock, Radar } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Project } from "@/lib/scope/model";
import { baselineReadiness } from "@/lib/scope/baseline";
import { baselineReady } from "@/lib/scope/stages";
import { useScopeStore } from "@/lib/scope/store";
import { formatLocalDateTime } from "@/lib/format";

export function BaselineLeft({ project }: { project: Project }) {
  const freeze = useScopeStore((state) => state.freeze);
  const setStage = useScopeStore((state) => state.setStage);
  const [note, setNote] = useState("");
  const [acknowledgedFor, setAcknowledgedFor] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const ready = baselineReady(project);
  const readiness = baselineReadiness(project);
  const approved = project.nodes.filter((node) => node.status === "approved");
  const acknowledged = acknowledgedFor === project.updatedAt;
  const blockedByWarnings = readiness.warnings.length > 0 && !acknowledged;

  function onFreeze() {
    if (!ready.ok || blockedByWarnings) return;
    freeze(note.trim());
    const state = useScopeStore.getState();
    setFeedback(
      state.error || "Baseline frozen. The receipt now records the approval and warnings.",
    );
    if (!state.error) {
      setNote("");
      setAcknowledgedFor(null);
    }
  }

  return (
    <div className="space-y-3 lg:sticky lg:top-20 lg:self-start">
      <section className="panel space-y-3">
        <div>
          <p className="eyebrow">Freeze the version</p>
          <h3 className="mt-1 flex items-center gap-1.5 text-lg font-extrabold tracking-[-0.03em]">
            <Lock className="size-4 text-cobalt" aria-hidden="true" />
            New baseline
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink/70">
            {approved.length} item{approved.length === 1 ? "" : "s"} confirmed by you will be snapshotted with the
            current graph. A baseline is never edited: later work creates a new immutable version.
          </p>
        </div>
        <label className="block text-xs font-bold text-ink/70">
          Why this version
          <input
            className="field-sm mt-1"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={300}
            placeholder="Agreed after the second client call"
          />
        </label>
        {!ready.ok && (
          <p role="alert" className="rounded-lg border border-unclear/25 bg-unclear/5 px-3 py-2 text-xs font-semibold text-unclear">
            {ready.reason}
          </p>
        )}
        {readiness.warnings.length > 0 && (
          <div className="space-y-1.5 rounded-lg border border-unclear/25 bg-unclear/5 px-3 py-2">
            <p className="text-xs font-bold text-unclear">Warnings before freezing</p>
            <ul className="space-y-1 text-[11px] leading-relaxed text-ink/75">
              {readiness.warnings.map((warning) => (
                <li key={warning}>• {warning}</li>
              ))}
            </ul>
            <label className="flex items-start gap-2 text-[11px] font-semibold leading-relaxed text-ink/80">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => setAcknowledgedFor(event.target.checked ? project.updatedAt : null)}
                className="mt-0.5"
              />
              I reviewed these warnings and want to freeze this version anyway.
            </label>
          </div>
        )}
        <Button onClick={onFreeze} disabled={!ready.ok || blockedByWarnings} className="w-full">
          <ClipboardCheck className="size-4" aria-hidden="true" />
          Freeze v{project.baselines.length + 1}
        </Button>
        {feedback && (
          <p role="status" className="rounded-lg border border-confirmed/25 bg-confirmed/5 px-3 py-2 text-xs font-semibold text-confirmed">
            {feedback}
          </p>
        )}
        <p className="text-[11px] leading-relaxed text-ink/70">
          Your display name and the local time are written into the approval record. Zero confirmed items never
          freezes.
        </p>
      </section>

      <section className="panel space-y-2">
        <h3 className="text-sm font-bold">Baseline history</h3>
        {project.baselines.length === 0 ? (
          <p className="text-xs leading-relaxed text-ink/70">No version frozen yet.</p>
        ) : (
          <ol className="space-y-1.5">
            {project.baselines
              .slice()
              .reverse()
              .map((item) => (
                <li key={item.id} className="rounded-lg border border-ink/10 bg-fog px-2.5 py-2 text-[11px] leading-relaxed">
                  <p className="flex items-center justify-between gap-2 font-bold">
                    <span>v{item.version}</span>
                    <span className="text-ink/70">{formatLocalDateTime(item.createdAt)}</span>
                  </p>
                  <p className="text-ink/70">
                    {item.graph.nodes.length} nodes, {item.graph.edges.length} relations
                  </p>
                  <p className="text-ink/70">By {item.approval.approvedBy}</p>
                  {item.approval.note && <p className="mt-0.5 italic text-ink/70">“{item.approval.note}”</p>}
                  <p className="mt-0.5 text-ink/70">{item.changelog.slice(0, 3).join(" · ")}</p>
                </li>
              ))}
          </ol>
        )}
      </section>

      <section className="panel space-y-2">
        <h3 className="text-sm font-bold">Keep going</h3>
        <Button
          variant="secondary"
          onClick={() => setStage("drift")}
          disabled={project.baselines.length === 0}
          className="w-full"
        >
          <Radar className="size-4" aria-hidden="true" />
          Watch for drift
        </Button>
        <Button variant="ghost" onClick={() => setStage("graph")} className="w-full">
          Open the graph
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </section>
    </div>
  );
}
