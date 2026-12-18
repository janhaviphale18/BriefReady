"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FolderOpen, Info, Redo2, RotateCcw, Undo2 } from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { ErrorBanner, Notice, SkeletonLines } from "@/components/ui/Feedback";
import { StageRail } from "@/components/scope/StageRail";
import { PasteStage } from "@/components/scope/PasteStage";
import { LabelStage } from "@/components/scope/LabelStage";
import { GraphStage } from "@/components/scope/GraphStage";
import { SimulateStage } from "@/components/scope/SimulateStage";
import { ReplyStage } from "@/components/scope/ReplyStage";
import { BaselineStage } from "@/components/scope/BaselineStage";
import { sampleByKey } from "@/lib/samples";
import { evidenceCounts } from "@/lib/scope/build";
import { stageInfo } from "@/lib/scope/stages";
import { useScopeStore } from "@/lib/scope/store";

const engineLabels: Record<string, string> = {
  gemini: "AI extraction · Gemini",
  groq: "AI extraction · Groq",
  rules: "Rules engine · limited extraction",
  sample: "Sample request · rules engine",
};

export function ScopeShell({ initialSample }: { initialSample?: string }) {
  const hydrated = useScopeStore((state) => state.hydrated);
  const setHydrated = useScopeStore((state) => state.setHydrated);
  const stage = useScopeStore((state) => state.stage);
  const project = useScopeStore((state) => state.project);
  const saving = useScopeStore((state) => state.saving);
  const draftRequest = useScopeStore((state) => state.draftRequest);
  const draftReply = useScopeStore((state) => state.draftReply);
  const setDraftRequest = useScopeStore((state) => state.setDraftRequest);
  const error = useScopeStore((state) => state.error);
  const notice = useScopeStore((state) => state.notice);
  const clearError = useScopeStore((state) => state.clearError);
  const clearNotice = useScopeStore((state) => state.clearNotice);
  const undo = useScopeStore((state) => state.undo);
  const redo = useScopeStore((state) => state.redo);
  const newProject = useScopeStore((state) => state.newProject);
  const [resetOpen, setResetOpen] = useState(false);
  const appliedSample = useRef(false);

  useEffect(() => {
    if (useScopeStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    return useScopeStore.persist.onFinishHydration(() => setHydrated(true));
  }, [setHydrated]);

  useEffect(() => {
    if (!hydrated || appliedSample.current || !initialSample) return;
    const sample = sampleByKey(initialSample);
    if (!sample) return;
    appliedSample.current = true;
    if (useScopeStore.getState().draftRequest.trim().length === 0) setDraftRequest(sample.text);
  }, [hydrated, initialSample, setDraftRequest]);

  if (!hydrated) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6" aria-busy="true">
          <p className="mb-4 text-sm font-semibold text-ink/70">Loading this browser&apos;s scope project…</p>
          <SkeletonLines count={4} />
        </main>
      </div>
    );
  }

  const evidence = project ? evidenceCounts(project) : { verified: 0, unverified: 0 };
  const decisions = project ? project.nodes.filter((node) => node.type === "decision") : [];
  const approved = decisions.filter((node) => node.status === "approved").length;
  const open = decisions.filter((node) => node.status === "open" || node.status === "proposed" || node.status === "conflicted").length;
  const deferred = decisions.filter((node) => node.status === "deferred").length;
  const excluded = decisions.filter((node) => node.status === "excluded").length;
  const draftKept =
    (stage === "paste" && draftRequest.trim().length > 0) || (stage !== "paste" && draftReply.trim().length > 0);
  const engineLabel = project
    ? project.sampleKey
      ? engineLabels.sample
      : engineLabels[project.engine ?? ""] ?? "Unknown extraction engine"
    : "";

  return (
    <div className="min-h-screen">
      <SiteHeader>
        <Link href="/projects" className="btn-ghost px-2 sm:px-3">
          <FolderOpen className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Projects</span>
        </Link>
        <Button variant="ghost" onClick={undo} className="px-2 sm:px-3">
          <Undo2 className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Undo</span>
        </Button>
        <Button variant="ghost" onClick={redo} className="px-2 sm:px-3">
          <Redo2 className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Redo</span>
        </Button>
        <Button variant="secondary" onClick={() => setResetOpen(true)} className="px-2 sm:px-3">
          <RotateCcw className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">New</span>
        </Button>
      </SiteHeader>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">Website scope workspace</p>
            <h1 className="mt-1 truncate font-display text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">
              {project?.name ?? "New scope project"}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {project && <span className="chip">{engineLabel}</span>}
              {project && <span className="chip">{project.nodes.length} nodes</span>}
              {project && <span className="chip">{approved} approved</span>}
              {project && <span className="chip">{open} open</span>}
              {project && <span className="chip">{deferred} deferred</span>}
              {project && <span className="chip">{excluded} excluded</span>}
              {evidence.verified > 0 && (
                <span className="chip border-confirmed/25 text-confirmed">{evidence.verified} quotes verified</span>
              )}
              {evidence.unverified > 0 && (
                <span className="chip border-missing/25 text-missing">{evidence.unverified} quotes unverified</span>
              )}
              {draftKept && <span className="chip">Draft kept in this browser</span>}
              {saving && <span className="chip">Saving…</span>}
            </div>
          </div>
        </div>

        <div className="mt-4 print-hide">
          <StageRail />
        </div>

        <div className="mt-4 space-y-3">
          <ErrorBanner message={error} onDismiss={clearError} />
          <Notice message={notice} onDismiss={clearNotice} />
          {project && stage !== "paste" && (
            <p className="flex items-start gap-2 rounded-xl border border-ink/10 bg-white px-3.5 py-2.5 text-[11px] leading-relaxed text-ink/70">
              <Info className="mt-0.5 size-4 shrink-0 text-cobalt" aria-hidden="true" />
              Website scope only. Internal business systems such as accounting, stock or staff rota software are not
              modelled. An approved item needs a verified quote or an explicit approval by you.
            </p>
          )}
          {project && evidence.unverified > 0 && (
            <p className="rounded-xl border border-missing/25 bg-missing/5 px-3.5 py-2.5 text-[11px] font-semibold leading-relaxed text-missing">
              {evidence.unverified} migrated quote{evidence.unverified === 1 ? "" : "s"} still unverified. Open Baseline
              → Evidence and re-check each one before you rely on it.
            </p>
          )}
        </div>

        <div className="mt-4">
          <h2 className="sr-only">{stageInfo.find((item) => item.id === stage)?.label ?? "Scope"} stage</h2>
          {stage === "paste" && <PasteStage />}
          {stage === "label" && <LabelStage />}
          {stage === "graph" && <GraphStage />}
          {stage === "simulate" && <SimulateStage />}
          {stage === "reply" && <ReplyStage />}
          {stage === "baseline" && <BaselineStage />}
          {stage === "drift" && <ReplyStage mode="drift" />}
        </div>
      </main>

      <Dialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Start a new project?"
        description="The project open now stays saved in this browser. You can open it again from Projects."
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>
              Keep working
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                newProject();
                setResetOpen(false);
              }}
            >
              Start new
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink/70">
          Starting new clears the open graph from this screen. Nothing is deleted, and every frozen baseline keeps its
          audit trail.
        </p>
      </Dialog>
    </div>
  );
}
