"use client";

import { useState } from "react";
import { Download, FileJson, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EvidenceBadge } from "@/components/scope/ScopeBadges";
import { exportFileName, exportProject, parseProjectFile } from "@/lib/scope/exportImport";
import type { Project } from "@/lib/scope/model";
import { useScopeStore } from "@/lib/scope/store";
import { copyText, downloadText, formatLocalDateTime } from "@/lib/format";

export function EvidenceTable({ project }: { project: Project }) {
  const refreshEvidence = useScopeStore((state) => state.refreshEvidence);
  const rows = project.nodes
    .filter((node) => node.evidence)
    .sort((left, right) => {
      const rank = { unverified: 0, verified: 1 } as const;
      return rank[left.evidence?.status ?? "unverified"] - rank[right.evidence?.status ?? "unverified"];
    });

  if (rows.length === 0) {
    return <p className="text-sm text-ink/70">No quote is attached to this graph yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left text-xs">
        <caption className="sr-only">Evidence attached to each node</caption>
        <thead>
          <tr className="border-b border-ink/10 text-[10px] uppercase tracking-[0.1em] text-ink/70">
            <th scope="col" className="py-2 pr-3 font-bold">Node</th>
            <th scope="col" className="py-2 pr-3 font-bold">Quote</th>
            <th scope="col" className="py-2 pr-3 font-bold">Evidence level</th>
            <th scope="col" className="py-2 font-bold">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((node) => (
            <tr key={node.id} className="border-b border-ink/5 align-top">
              <td className="py-2 pr-3 font-semibold">{node.title}</td>
              <td className="py-2 pr-3 italic text-ink/70">“{node.evidence?.quote}”</td>
              <td className="py-2 pr-3">
                <EvidenceBadge status={node.evidence?.status ?? "none"} />
                <p className="mt-1 text-[10px] text-ink/70">
                  {node.evidence?.status === "verified"
                    ? "Exact words found in the stored source message."
                    : "Not found in the stored source message."}
                </p>
              </td>
              <td className="py-2">
                <Button variant="ghost" onClick={() => refreshEvidence(node.id)} className="px-2 py-1 text-[11px]">
                  Re-check
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HistoryList({ project }: { project: Project }) {
  const entries = project.admissions.slice().reverse();
  if (entries.length === 0) {
    return <p className="text-sm text-ink/70">No audit entry has been recorded yet.</p>;
  }
  return (
    <ol className="space-y-1.5">
      {entries.map((entry) => (
        <li key={entry.id} className="rounded-lg border border-ink/10 bg-fog px-3 py-2 text-xs leading-relaxed">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold uppercase tracking-wide text-cobalt">{entry.kind}</span>
            <span className="text-ink/70">{formatLocalDateTime(entry.at)}</span>
            <span className="text-ink/70">· {entry.actor}</span>
          </div>
          <p className="mt-0.5 font-semibold text-ink/80">{entry.title}</p>
          <p className="text-ink/70">{entry.detail}</p>
        </li>
      ))}
    </ol>
  );
}

export function ProjectTransfer({ project }: { project: Project }) {
  const replaceProject = useScopeStore((state) => state.replaceProject);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  function downloadProject() {
    downloadText(exportFileName(project), exportProject(project), "application/json;charset=utf-8");
    setFeedback("Project file downloaded.");
    setError("");
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 4_000_000) {
      setError("That file is larger than 4 MB. Choose a BriefReady project file.");
      return;
    }
    const text = await file.text();
    const parsed = parseProjectFile(text);
    if (!parsed.project) {
      setError(parsed.error ?? "That file could not be read.");
      setFeedback("");
      return;
    }
    replaceProject(parsed.project);
    setError("");
    setFeedback(`Imported ${parsed.project.name}.`);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={downloadProject}>
          <Download className="size-4" aria-hidden="true" />
          Download project file
        </Button>
        <label className="btn-ghost cursor-pointer">
          <Upload className="size-4" aria-hidden="true" />
          Import project file
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              void onFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-ink/70">
        <FileJson className="mt-0.5 size-4 shrink-0 text-cobalt" aria-hidden="true" />
        The file keeps every node, relation, baseline, proposal and audit entry. It never leaves this browser unless you
        download it. Importing replaces the project currently open.
      </p>
      {error && (
        <p role="alert" className="rounded-lg border border-missing/25 bg-missing/5 px-3 py-2 text-xs font-semibold text-missing">
          {error}
        </p>
      )}
      {feedback && (
        <p role="status" className="rounded-lg border border-confirmed/25 bg-confirmed/5 px-3 py-2 text-xs font-semibold text-confirmed">
          {feedback}
        </p>
      )}
    </div>
  );
}

export async function copyReceipt(markdown: string): Promise<boolean> {
  return copyText(markdown);
}
