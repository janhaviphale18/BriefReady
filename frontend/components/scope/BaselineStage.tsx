"use client";

import { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  History,
  Lock,
  Radar,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EvidenceTable, HistoryList, ProjectTransfer } from "@/components/scope/BaselinePanels";
import type { Project } from "@/lib/scope/model";
import { latestBaseline, receiptMarkdown } from "@/lib/scope/baseline";
import { exportFileName } from "@/lib/scope/exportImport";
import { stageReady } from "@/lib/scope/stages";
import { useScopeStore } from "@/lib/scope/store";
import { copyText, downloadText, formatDateTime } from "@/lib/format";

type Tab = "receipt" | "evidence" | "history" | "export";

const tabs: Array<{ id: Tab; label: string; icon: typeof FileText }> = [
  { id: "receipt", label: "Receipt", icon: FileText },
  { id: "evidence", label: "Evidence", icon: BadgeCheck },
  { id: "history", label: "History", icon: History },
  { id: "export", label: "Export", icon: Download },
];

export function BaselineStage() {
  const project = useScopeStore((state) => state.project);
  const freeze = useScopeStore((state) => state.freeze);
  const setStage = useScopeStore((state) => state.setStage);
  const [note, setNote] = useState("");
  const [tab, setTab] = useState<Tab>("receipt");
  const [feedback, setFeedback] = useState("");

  if (!project) return null;

  const baseline = latestBaseline(project);
  const ready = stageReady(project, "baseline");
  const approved = project.nodes.filter((node) => node.status === "approved");
  const markdown = receiptMarkdown(project, baseline);

  function onFreeze() {
    freeze(note.trim());
    setNote("");
    setFeedback("Baseline frozen. The receipt now records the approval.");
  }

  async function onCopy() {
    const copied = await copyText(markdown);
    setFeedback(copied ? "Receipt copied as Markdown." : "Copy failed. Select the receipt and copy it manually.");
  }

  function downloadReceipt(target: Project) {
    const name = exportFileName(target).replace(".briefready.json", ".receipt.md");
    downloadText(name, markdown);
    setFeedback("Receipt downloaded as Markdown.");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        <section className="panel space-y-3">
          <div>
            <p className="eyebrow">Freeze the version</p>
            <h3 className="mt-1 flex items-center gap-1.5 text-lg font-extrabold tracking-[-0.03em]">
              <Lock className="size-4 text-cobalt" aria-hidden="true" />
              New baseline
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink/60">
              {approved.length} approved item{approved.length === 1 ? "" : "s"} will be snapshotted with the current
              graph. A baseline is never edited: later work creates a new version.
            </p>
          </div>
          <label className="block text-xs font-bold text-ink/60">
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
            <p className="rounded-lg border border-unclear/25 bg-unclear/5 px-3 py-2 text-xs font-semibold text-unclear">
              {ready.reason}
            </p>
          )}
          <Button onClick={onFreeze} disabled={!ready.ok} className="w-full">
            <ClipboardCheck className="size-4" aria-hidden="true" />
            Freeze v{project.baselines.length + 1}
          </Button>
          <p className="text-[11px] leading-relaxed text-ink/45">
            Your display name and the time are written into the approval record.
          </p>
        </section>

        <section className="panel space-y-2">
          <h3 className="text-sm font-bold">Baseline history</h3>
          {project.baselines.length === 0 ? (
            <p className="text-xs leading-relaxed text-ink/55">No version frozen yet.</p>
          ) : (
            <ol className="space-y-1.5">
              {project.baselines.slice().reverse().map((item) => (
                <li key={item.id} className="rounded-lg border border-ink/10 bg-fog px-2.5 py-2 text-[11px] leading-relaxed">
                  <p className="flex items-center justify-between gap-2 font-bold">
                    <span>v{item.version}</span>
                    <span className="text-ink/45">{formatDateTime(item.createdAt)}</span>
                  </p>
                  <p className="text-ink/60">
                    {item.graph.nodes.length} nodes, {item.graph.edges.length} relations
                  </p>
                  <p className="text-ink/60">By {item.approval.approvedBy}</p>
                  {item.approval.note && <p className="mt-0.5 italic text-ink/55">“{item.approval.note}”</p>}
                  <p className="mt-0.5 text-ink/55">{item.changelog.slice(0, 3).join(" · ")}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel space-y-2">
          <h3 className="text-sm font-bold">Keep going</h3>
          <Button variant="secondary" onClick={() => setStage("drift")} disabled={project.baselines.length === 0} className="w-full">
            <Radar className="size-4" aria-hidden="true" />
            Watch for drift
          </Button>
          <Button variant="ghost" onClick={() => setStage("graph")} className="w-full">
            Open the graph
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </section>
      </div>

      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="chip">{project.nodes.length} nodes</span>
          <span className="chip">{approved.length} approved</span>
          <span className="chip">{project.admissions.length} audit entries</span>
          {baseline && <span className="chip border-confirmed/25 text-confirmed">Latest v{baseline.version}</span>}
        </div>

        <div role="tablist" aria-label="Baseline views" className="flex flex-wrap gap-1.5 print-hide">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  active ? "border-ink bg-ink text-white" : "border-ink/15 bg-white text-ink/65 hover:border-ink/35 hover:text-ink"
                }`}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        {feedback && (
          <p role="status" className="rounded-lg border border-confirmed/25 bg-confirmed/5 px-3 py-2 text-xs font-semibold text-confirmed print-hide">
            {feedback}
          </p>
        )}

        {tab === "receipt" && (
          <section className="panel space-y-3" role="tabpanel" aria-label="Receipt">
            <div className="flex flex-wrap items-center justify-between gap-2 print-hide">
              <div>
                <h3 className="text-sm font-bold">Scope receipt</h3>
                <p className="text-xs text-ink/55">Markdown, with every label and open decision.</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="secondary" onClick={() => void onCopy()}>
                  <Copy className="size-4" aria-hidden="true" />
                  Copy
                </Button>
                <Button variant="secondary" onClick={() => downloadReceipt(project)}>
                  <Download className="size-4" aria-hidden="true" />
                  Download
                </Button>
              </div>
            </div>
            <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap rounded-xl border border-ink/10 bg-fog p-3 text-[11px] leading-relaxed text-ink/75">
              {markdown}
            </pre>
          </section>
        )}

        {tab === "evidence" && (
          <section className="panel space-y-2" role="tabpanel" aria-label="Evidence">
            <h3 className="text-sm font-bold">Evidence ledger</h3>
            <p className="text-xs leading-relaxed text-ink/55">
              A quote is verified only when it still matches the source message character for character. Migrated
              quotes stay unverified until you re-check them.
            </p>
            <EvidenceTable project={project} />
          </section>
        )}

        {tab === "history" && (
          <section className="panel space-y-2" role="tabpanel" aria-label="History">
            <h3 className="text-sm font-bold">Audit history</h3>
            <p className="text-xs leading-relaxed text-ink/55">
              Every analysis, reply, verdict, edit, simulation and baseline is recorded with an actor and a time.
            </p>
            <HistoryList project={project} />
          </section>
        )}

        {tab === "export" && (
          <section className="panel space-y-2" role="tabpanel" aria-label="Export">
            <h3 className="text-sm font-bold">Project file</h3>
            <ProjectTransfer project={project} />
          </section>
        )}
      </div>
    </div>
  );
}
