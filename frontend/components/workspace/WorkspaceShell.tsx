"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FolderOpen, RotateCcw, Save, TriangleAlert } from "lucide-react";
import { useWorkspaceStore } from "@/lib/store";
import { samples } from "@/lib/samples";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ErrorBanner, Notice, SkeletonLines } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { RequestPanel } from "./RequestPanel";
import { PasteStep } from "./PasteStep";
import { LabelStep } from "./LabelStep";
import { ForkStep } from "./ForkStep";
import { ReplyStep } from "./ReplyStep";
import { ReceiptStep } from "./ReceiptStep";
import { SaveBriefDialog } from "./SaveBriefDialog";

const steps = ["Paste", "Label", "Fork", "Reply", "Receipt"];

export function WorkspaceShell({ initialSample }: { initialSample?: string }) {
  const hydrated = useWorkspaceStore((state) => state.hydrated);
  const setHydrated = useWorkspaceStore((state) => state.setHydrated);
  const step = useWorkspaceStore((state) => state.step);
  const request = useWorkspaceStore((state) => state.request);
  const requirements = useWorkspaceStore((state) => state.requirements);
  const vagueTerms = useWorkspaceStore((state) => state.vagueTerms);
  const analysisNotice = useWorkspaceStore((state) => state.analysisNotice);
  const analysisSaved = useWorkspaceStore((state) => state.analysisSaved);
  const requestDirty = useWorkspaceStore((state) => state.requestDirty);
  const analysing = useWorkspaceStore((state) => state.analysing);
  const error = useWorkspaceStore((state) => state.error);
  const notice = useWorkspaceStore((state) => state.notice);
  const setRequest = useWorkspaceStore((state) => state.setRequest);
  const setStep = useWorkspaceStore((state) => state.setStep);
  const analyse = useWorkspaceStore((state) => state.analyse);
  const resetWorkspace = useWorkspaceStore((state) => state.resetWorkspace);
  const clearError = useWorkspaceStore((state) => state.clearError);
  const clearNotice = useWorkspaceStore((state) => state.clearNotice);
  const [activeQuote, setActiveQuote] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const appliedSample = useRef(false);
  const previousStep = useRef(step);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (useWorkspaceStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    return useWorkspaceStore.persist.onFinishHydration(() => setHydrated(true));
  }, [setHydrated]);

  useEffect(() => {
    if (!hydrated || appliedSample.current || !initialSample) return;
    const sample = samples.find((entry) => entry.key === initialSample);
    if (!sample) return;
    appliedSample.current = true;
    if (useWorkspaceStore.getState().request.trim().length === 0) setRequest(sample.text);
  }, [hydrated, initialSample, setRequest]);

  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step;
      if (step > 0) contentRef.current?.focus();
    }
  }, [step]);

  if (!hydrated) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6" aria-busy="true">
          <p className="mb-4 text-sm font-semibold text-ink/70">Loading this browser&apos;s workspace…</p>
          <SkeletonLines count={4} />
        </main>
      </div>
    );
  }

  const locked = requirements.length === 0;

  return (
    <div className="min-h-screen">
      <SiteHeader>
        <Link href="/briefs" className="btn-ghost px-2 sm:hidden" aria-label="My briefs">
          <FolderOpen className="size-4" aria-hidden="true" />
        </Link>
        <Button variant="secondary" onClick={() => setSaveOpen(true)} disabled={request.trim().length === 0}>
          <Save className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Save</span>
        </Button>
        <Button variant="ghost" onClick={() => setResetOpen(true)} disabled={request.trim().length === 0}>
          <RotateCcw className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">New</span>
        </Button>
      </SiteHeader>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6">
        <nav className="print-hide mb-4 overflow-x-auto" aria-label="Workspace steps">
          <ol className="flex min-w-max items-center gap-1 rounded-full border border-ink/10 bg-white p-1">
            {steps.map((label, index) => {
              const disabled = index > 0 && locked;
              const active = step === index;
              return (
                <li key={label}>
                  <button
                    type="button"
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition sm:px-4 ${
                      active ? "bg-ink text-white" : disabled ? "text-ink/40" : "text-ink/70 hover:bg-ink/5 hover:text-ink"
                    }`}
                    disabled={disabled}
                    aria-current={active ? "step" : undefined}
                    onClick={() => {
                      setActiveQuote(null);
                      setStep(index);
                    }}
                  >
                    <span
                      className={`grid size-5 place-items-center rounded-full text-[10px] font-extrabold ${
                        active ? "bg-white/15 text-white" : "bg-ink/5 text-ink/70"
                      }`}
                    >
                      {index + 1}
                    </span>
                    {label}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="print-hide space-y-3">
          <ErrorBanner message={error} onDismiss={clearError} />
          <Notice message={notice} onDismiss={clearNotice} />
          {requestDirty && step > 0 && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-xl border border-missing/25 bg-missing/5 px-3.5 py-3 text-xs font-semibold leading-relaxed text-missing"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              The request changed. Re-run the check before you save or export, so every quote matches the new text.
            </p>
          )}
          {step > 0 && step < 4 && (analysisNotice || analysisSaved) && (
            <p className="flex items-start gap-2 rounded-xl border border-unclear/25 bg-unclear/5 px-3.5 py-3 text-xs font-semibold leading-relaxed text-unclear">
              {analysisSaved
                ? "Sample request. Rule-based result, not an AI call on your text."
                : analysisNotice}
            </p>
          )}
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.4fr)] print:block">
          <aside className="print-hide min-w-0 lg:sticky lg:top-20 lg:self-start">
            <RequestPanel
              request={request}
              requirements={requirements}
              vagueTerms={vagueTerms}
              activeQuote={activeQuote}
              step={step}
              analysing={analysing}
              onRequestChange={setRequest}
              onAnalyse={() => void analyse()}
            />
          </aside>

          <div className="min-w-0 outline-none" tabIndex={-1} ref={contentRef}>
            {step === 0 && (
              <div className="space-y-5">
                {analysing && (
                  <div className="rounded-2xl border border-cobalt/20 bg-cobalt/5 p-4" role="status">
                    <p className="text-sm font-semibold text-cobalt">Checking the request…</p>
                    <p className="mt-1 text-xs text-ink/70">AI proposes. Code checks every quote before anything reaches the brief.</p>
                  </div>
                )}
                <PasteStep />
              </div>
            )}
            {step === 1 && <LabelStep activeQuote={activeQuote} onActiveQuote={setActiveQuote} />}
            {step === 2 && <ForkStep />}
            {step === 3 && <ReplyStep />}
            {step === 4 && <ReceiptStep onSave={() => setSaveOpen(true)} />}
          </div>
        </div>
      </main>

      <SaveBriefDialog open={saveOpen} onOpenChange={setSaveOpen} />

      <Dialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Start a new brief?"
        description="This clears the current workspace in this browser. Saved briefs and downloaded files are not touched."
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>
              Keep working
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetWorkspace();
                setActiveQuote(null);
                setResetOpen(false);
              }}
            >
              Clear workspace
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink/70">The original request and every verdict will be removed from this browser.</p>
      </Dialog>
    </div>
  );
}
