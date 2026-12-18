"use client";

import { useState } from "react";
import { BadgeCheck, Copy, Download, FileText, History } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CountChips } from "@/components/scope/CountChips";
import { BaselineLeft } from "@/components/scope/BaselineLeft";
import { EvidenceTable, HistoryList, ProjectTransfer } from "@/components/scope/BaselinePanels";
import { latestBaseline } from "@/lib/scope/baseline";
import { receiptMarkdown } from "@/lib/scope/receipt";
import { exportFileName } from "@/lib/scope/exportImport";
import { useScopeStore } from "@/lib/scope/store";
import { copyText, downloadText } from "@/lib/format";

type Tab = "receipt" | "evidence" | "history" | "export";

const tabs: Array<{ id: Tab; label: string; icon: typeof FileText }> = [
  { id: "receipt", label: "Receipt", icon: FileText },
  { id: "evidence", label: "Evidence", icon: BadgeCheck },
  { id: "history", label: "History", icon: History },
  { id: "export", label: "Export", icon: Download },
];

export function BaselineStage() {
  const project = useScopeStore((state) => state.project);
  const [tab, setTab] = useState<Tab>("receipt");
  const [feedback, setFeedback] = useState("");

  if (!project) return null;
  const baseline = latestBaseline(project);
  const markdown = receiptMarkdown(project, baseline);
  const receiptName = exportFileName(project).replace(".briefready.json", ".receipt.md");

  async function onCopy() {
    const copied = await copyText(markdown);
    setFeedback(copied ? "Receipt copied as Markdown." : "Copy failed. Select the receipt and copy it manually.");
  }

  function downloadReceipt() {
    downloadText(receiptName, markdown);
    setFeedback("Receipt downloaded as Markdown.");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <BaselineLeft project={project} />

      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <CountChips
            project={project}
            keys={["totalNodes", "clientBacked", "approved", "openDecisions", "exclusions", "deferrals", "suggestions"]}
          />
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
                  active
                    ? "border-ink bg-ink text-white"
                    : "border-ink/15 bg-white text-ink/70 hover:border-ink/35 hover:text-ink"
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
                <p className="text-xs text-ink/70">
                  Readable titles, local times and validated quotes only. No internal IDs, engine names or offsets.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="secondary" onClick={() => void onCopy()}>
                  <Copy className="size-4" aria-hidden="true" />
                  Copy
                </Button>
                <Button variant="secondary" onClick={downloadReceipt}>
                  <Download className="size-4" aria-hidden="true" />
                  Download
                </Button>
              </div>
            </div>
            <pre tabIndex={0} aria-label="Scope receipt" className="max-h-[540px] overflow-auto whitespace-pre-wrap rounded-xl border border-ink/10 bg-fog p-3 text-[11px] leading-relaxed text-ink/75">
              {markdown}
            </pre>
          </section>
        )}

        {tab === "evidence" && (
          <section className="panel space-y-2" role="tabpanel" aria-label="Evidence">
            <h3 className="text-sm font-bold">Evidence ledger</h3>
            <p className="text-xs leading-relaxed text-ink/70">
              A quote is “Quote found” only when it still matches the stored source message character for character.
              Migrated quotes stay “Quote not found” until you re-check them. Support is the separate AI check.
            </p>
            <EvidenceTable project={project} />
          </section>
        )}

        {tab === "history" && (
          <section className="panel space-y-2" role="tabpanel" aria-label="History">
            <h3 className="text-sm font-bold">Audit history</h3>
            <p className="text-xs leading-relaxed text-ink/70">
              Every analysis, reply, verdict, edit, simulation and baseline is recorded with an actor and a local time.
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
