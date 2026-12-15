"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  ListChecks,
  Pencil,
  Printer,
  Quote,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useWorkspaceStore } from "@/lib/store";
import { buildBlockers, buildChecklist, blockerSummary } from "@/lib/checklist";
import { decisionFor } from "@/lib/decisions";
import { briefFileName } from "@/lib/brief";
import { copyText, downloadText, formatDate, formatDateTime } from "@/lib/format";
import { engineExtraction } from "@/lib/engine";
import type { DecisionKey, LedgerEntry, Requirement } from "@/lib/types";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Stat } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

function titleFor(key: DecisionKey, requirements: Requirement[]): string {
  return requirements.find((requirement) => requirement.decisionKey === key)?.title ?? decisionFor(key).title;
}

function RequirementLine({ requirement }: { requirement: Requirement }) {
  return (
    <li className="print-break border-b border-dashed border-ink/15 py-2.5 first:pt-0 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold">{requirement.title}</p>
          <p className="mt-0.5 text-sm text-ink/75">{requirement.value}</p>
        </div>
        <StatusBadge status={requirement.status} />
      </div>
      {requirement.quote && (
        <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink/70">
          <Quote className="mt-0.5 size-3 shrink-0 text-cobalt" aria-hidden="true" />
          <span>“{requirement.quote}”</span>
        </p>
      )}
    </li>
  );
}

function LedgerLine({ entry }: { entry: LedgerEntry }) {
  return (
    <li className="print-break border-b border-dashed border-ink/15 py-2 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <p className="text-xs font-bold">{entry.title}</p>
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink/70">{formatDateTime(entry.at)}</span>
      </div>
      <p className="mt-0.5 text-[11px] leading-relaxed text-ink/70">{entry.detail}</p>
      {entry.quote && <p className="mt-0.5 text-[11px] italic text-ink/70">“{entry.quote}”</p>}
    </li>
  );
}

export function ReceiptStep({ onSave }: { onSave: () => void }) {
  const request = useWorkspaceStore((state) => state.request);
  const requirements = useWorkspaceStore((state) => state.requirements);
  const ledger = useWorkspaceStore((state) => state.ledger);
  const briefDraft = useWorkspaceStore((state) => state.briefDraft);
  const briefEdited = useWorkspaceStore((state) => state.briefEdited);
  const setBriefDraft = useWorkspaceStore((state) => state.setBriefDraft);
  const regenerateBrief = useWorkspaceStore((state) => state.regenerateBrief);
  const setStep = useWorkspaceStore((state) => state.setStep);
  const analysisEngine = useWorkspaceStore((state) => state.analysisEngine);
  const analysisNotice = useWorkspaceStore((state) => state.analysisNotice);
  const analysisSaved = useWorkspaceStore((state) => state.analysisSaved);
  const currentBriefName = useWorkspaceStore((state) => state.currentBriefName);
  const [feedback, setFeedback] = useState("");
  const [regenerateOpen, setRegenerateOpen] = useState(false);

  const confirmed = requirements.filter((requirement) => requirement.status === "Confirmed");
  const unclear = requirements.filter((requirement) => requirement.status === "Unclear");
  const missing = requirements.filter((requirement) => requirement.status === "Missing");
  const excluded = requirements.filter((requirement) => requirement.status === "Excluded");
  const settled = confirmed.length + excluded.length;
  const open = unclear.length + missing.length;
  const checklist = buildChecklist(requirements);
  const blocked = checklist.filter((item) => item.status === "To be confirmed");
  const ready = checklist.filter((item) => item.status === "Ready");
  const blockers = buildBlockers(requirements);
  const preparedOn = formatDate(new Date().toISOString());

  async function copyBrief() {
    const copied = await copyText(briefDraft);
    setFeedback(copied ? "Brief copied as Markdown." : "Copy failed. Select the text in the editor and copy it.");
  }

  function downloadBrief() {
    downloadText(briefFileName(request), briefDraft);
    setFeedback("Markdown file downloaded.");
  }

  function confirmRegenerate() {
    regenerateBrief();
    setRegenerateOpen(false);
    setFeedback("Brief regenerated from the current decisions.");
  }

  if (requirements.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center">
        <FileText className="mx-auto size-8 text-ink/30" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-extrabold">No receipt yet.</h2>
        <p className="mt-1 text-sm text-ink/70">Check a request first, then label at least one decision.</p>
        <Button className="mt-4" onClick={() => setStep(0)}>
          Start with a request
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="print-hide">
        <p className="eyebrow">Step 5 of 5</p>
        <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Take the receipt.</h2>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink/65">
          This is the scope you can send. It separates what is agreed, what is still open and what each open decision
          holds up.
        </p>
      </div>

      {(analysisNotice || analysisSaved) && (
        <p className="print-hide flex items-start gap-2 rounded-xl border border-unclear/25 bg-unclear/5 px-3.5 py-3 text-xs font-semibold leading-relaxed text-unclear">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {analysisSaved
            ? "Sample request. Rule-based result, not an AI call on your text."
            : analysisNotice || "Rule-based result. This is not an AI call."}
        </p>
      )}

      <div className="print-hide flex flex-wrap gap-2">
        <Button onClick={() => void copyBrief()}>
          <Copy className="size-4" aria-hidden="true" />
          Copy Markdown
        </Button>
        <Button variant="secondary" onClick={downloadBrief}>
          <Download className="size-4" aria-hidden="true" />
          Download .md
        </Button>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden="true" />
          Print / Save as PDF
        </Button>
        <Button variant="secondary" onClick={onSave}>
          <Save className="size-4" aria-hidden="true" />
          Save in this browser
        </Button>
      </div>

      {feedback && (
        <p role="status" className="print-hide rounded-lg border border-confirmed/20 bg-confirmed/5 px-3 py-2 text-xs font-semibold text-confirmed">
          {feedback}
        </p>
      )}

      <article className="receipt-paper receipt-teeth print-area overflow-hidden rounded-t-2xl px-5 pb-12 pt-6 sm:px-7">
        <header className="border-b-2 border-dashed border-ink/25 pb-4 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/70">BriefReady</p>
          <h3 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.04em]">Scope receipt</h3>
          <p className="mt-1 truncate text-xs font-semibold text-ink/70">{currentBriefName || "Client scope brief"}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-ink/70">Prepared {preparedOn}</p>
          <div className="mt-3 flex justify-center">
            <span className={open === 0 ? "receipt-stamp-ok" : "receipt-stamp"}>
              {open === 0 ? "All settled" : "Not signed"}
            </span>
          </div>
        </header>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Settled" value={settled} tone="confirmed" />
          <Stat label="Still open" value={open} tone={open > 0 ? "missing" : "confirmed"} />
          <Stat label="Checklist" value={checklist.length} />
          <Stat label="Blocked" value={blocked.length} tone={blocked.length > 0 ? "unclear" : "confirmed"} />
        </div>

        <section className="mt-5" aria-labelledby="receipt-confirmed">
          <h4 id="receipt-confirmed" className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-confirmed">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Agreed scope
          </h4>
          {confirmed.length === 0 ? (
            <p className="mt-2 text-sm text-ink/70">Nothing is confirmed yet.</p>
          ) : (
            <ul className="mt-2">
              {confirmed.map((requirement) => (
                <RequirementLine key={requirement.id} requirement={requirement} />
              ))}
            </ul>
          )}
        </section>

        {open > 0 && (
          <section className="mt-5" aria-labelledby="receipt-open">
            <h4 id="receipt-open" className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-missing">
              <AlertTriangle className="size-4" aria-hidden="true" />
              Still open
            </h4>
            <ul className="mt-2">
              {[...unclear, ...missing].map((requirement) => (
                <RequirementLine key={requirement.id} requirement={requirement} />
              ))}
            </ul>
          </section>
        )}

        {excluded.length > 0 && (
          <section className="mt-5" aria-labelledby="receipt-excluded">
            <h4 id="receipt-excluded" className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink/70">
              Out of scope
            </h4>
            <ul className="mt-2">
              {excluded.map((requirement) => (
                <RequirementLine key={requirement.id} requirement={requirement} />
              ))}
            </ul>
          </section>
        )}

        <section className="mt-5" aria-labelledby="receipt-blockers">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 id="receipt-blockers" className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink/70">
              What the open decisions hold up
            </h4>
            <span className="text-[10px] font-semibold text-ink/70">{blockerSummary(blockers)}</span>
          </div>
          {blockers.length === 0 ? (
            <p className="mt-2 text-sm text-ink/70">No checklist item is blocked by an open decision.</p>
          ) : (
            <div className="mt-2 space-y-2.5">
              {blockers.map((group) => (
                <div key={group.decisionKey} className="print-break rounded-lg border border-ink/10 bg-white/60 px-3 py-2">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    {group.title}
                    <StatusBadge status={group.status} />
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {group.items.map((item) => (
                      <li key={item.id} className="text-[11px] leading-relaxed text-ink/70">
                        {item.title}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-5" aria-labelledby="receipt-checklist">
          <h4 id="receipt-checklist" className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink/70">
            <ListChecks className="size-4" aria-hidden="true" />
            Deliverables checklist
          </h4>
          <p className="mt-1 text-[11px] text-ink/70">
            {ready.length} ready, {blocked.length} to be confirmed. A done-when line is shown only when nothing blocks
            the item.
          </p>
          <ul className="mt-2 space-y-1.5">
            {checklist.map((item) => (
              <li key={item.id} className="print-break rounded-lg border border-ink/10 bg-white/60 px-3 py-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-xs font-bold">{item.title}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] ${
                      item.status === "Ready" ? "bg-confirmed/10 text-confirmed" : "bg-unclear/10 text-unclear"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                {item.doneWhen ? (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink/70">Done when: {item.doneWhen}</p>
                ) : (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-unclear/80">
                    To be confirmed. Blocked by{" "}
                    {item.blockedBy.map((key) => titleFor(key, requirements)).join(", ")}.
                  </p>
                )}
              </li>
            ))}
            {checklist.length === 0 && <li className="text-sm text-ink/70">No deliverables yet.</li>}
          </ul>
        </section>

        <details className="mt-5 rounded-lg border border-ink/10 bg-white/60 px-3 py-2" open>
          <summary className="cursor-pointer text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink/70">
            Original request
          </summary>
          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink/65">{request}</p>
        </details>

        <section className="mt-5" aria-labelledby="receipt-ledger">
          <h4 id="receipt-ledger" className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink/70">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Verdict ledger
          </h4>
          <ul className="mt-2">
            {ledger.map((entry) => (
              <LedgerLine key={entry.id} entry={entry} />
            ))}
            {ledger.length === 0 && <li className="text-sm text-ink/70">No entries yet.</li>}
          </ul>
        </section>

        <footer className="mt-5 border-t-2 border-dashed border-ink/25 pt-3 text-center">
          <p className="text-[10px] leading-relaxed text-ink/70">
            Generated by BriefReady from the client&apos;s words. Not a contract.
            <br />
            Every open decision must be confirmed in writing.
          </p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-ink/70">
            {engineExtraction(analysisEngine)} · Generated in this browser
          </p>
        </footer>
      </article>

      <section className="print-hide rounded-2xl border border-ink/10 bg-white p-4 sm:p-5" aria-labelledby="brief-editor-heading">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="eyebrow">
              <Pencil className="size-3.5" aria-hidden="true" />
              Editable brief
            </p>
            <h3 id="brief-editor-heading" className="mt-1.5 text-xl font-extrabold">
              Markdown you can send
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink/70">
              Edit anything. Copy or download the file when it reads right. Regenerating replaces your edits.
            </p>
          </div>
          <span className="chip">{briefEdited ? "Edited by you" : "Generated from decisions"}</span>
        </div>
        <label className="sr-only" htmlFor="brief-editor">
          Editable brief
        </label>
        <textarea
          id="brief-editor"
          className="field mt-3 min-h-72 resize-y font-mono text-xs leading-relaxed"
          value={briefDraft}
          onChange={(event) => setBriefDraft(event.target.value)}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => (briefEdited ? setRegenerateOpen(true) : regenerateBrief())}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Regenerate brief
          </Button>
          <Button variant="ghost" onClick={() => void copyBrief()}>
            <Copy className="size-4" aria-hidden="true" />
            Copy
          </Button>
          <Button variant="ghost" onClick={downloadBrief}>
            <Download className="size-4" aria-hidden="true" />
            Download
          </Button>
        </div>
      </section>

      <div className="print-hide flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" onClick={() => setStep(3)}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to the reply
        </Button>
        <Button onClick={onSave}>
          <Save className="size-4" aria-hidden="true" />
          Save this brief
        </Button>
      </div>

      <Dialog
        open={regenerateOpen}
        onOpenChange={setRegenerateOpen}
        title="Regenerate the brief?"
        description="This replaces your edited Markdown with a fresh version built from the current decisions."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRegenerateOpen(false)}>
              Keep my edits
            </Button>
            <Button onClick={confirmRegenerate}>Regenerate</Button>
          </>
        }
      >
        <p className="text-sm text-ink/70">
          The decisions and checklist stay exactly as they are. Only the written brief changes.
        </p>
      </Dialog>
    </div>
  );
}
