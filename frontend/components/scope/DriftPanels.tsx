"use client";

import { useState } from "react";
import { Copy, Download, FileDiff, History, Radar, Route } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { changeOrderMarkdown, clientChangeRequestMessage, scopeCreepSummary } from "@/lib/scope/changeOrder";
import { diffSnapshots, driftSinceBaseline, latestBaseline, snapshotOf } from "@/lib/scope/baseline";
import { exportFileName } from "@/lib/scope/exportImport";
import type { RippleNode } from "@/lib/scope/impact";
import type { ChangeProposal, Project } from "@/lib/scope/model";
import { copyText, downloadText, formatLocalDateTime } from "@/lib/format";

const messageLabels: Record<string, string> = { request: "Original request", reply: "Client reply", change: "Client change request" };

export const driftKindLabels: Record<string, string> = {
  added: "Added",
  removed: "Removed",
  status: "Status changed",
  wording: "Wording changed",
  evidence: "Quote state changed",
  relation: "Relation changed",
};

export function StoredMessages({ project }: { project: Project }) {
  const messages = project.messages.slice().reverse();
  return (
    <section className="panel" aria-label="Stored client messages">
      <h3 className="flex items-center gap-1.5 text-sm font-bold">
        <History className="size-4 text-cobalt" aria-hidden="true" />
        Stored client messages
      </h3>
      {messages.length === 0 ? (
        <p className="mt-2 text-xs text-ink/70">No client message is stored yet.</p>
      ) : (
        <ol className="mt-2 space-y-2">
          {messages.slice(0, 8).map((message) => (
            <li key={message.id} className="rounded-lg border border-ink/10 bg-fog px-2.5 py-2">
              <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="uppercase tracking-[0.08em] text-cobalt">
                  {messageLabels[message.kind] ?? message.kind}
                </span>
                <span className="text-ink/70">{formatLocalDateTime(message.receivedAt)}</span>
              </p>
              <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-ink/75">{message.text}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function PendingRisk({ pending, ripple }: { pending: ChangeProposal[]; ripple: RippleNode[] }) {
  return (
    <section className="panel" aria-label="Pending-risk preview">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-bold">
          <Route className="size-4 text-cobalt" aria-hidden="true" />
          Pending-risk preview
        </h3>
        <span className="chip">{pending.length} pending</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink/70">
        {pending.length === 0
          ? "No proposal is waiting. Pending risk appears here before anything touches the confirmed scope."
          : `${pending.length} proposal${pending.length === 1 ? "" : "s"} could change the graph if accepted. Review before/after in each card below.`}
      </p>
      {ripple.length > 0 && (
        <div className="mt-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">Graph impact ripple</p>
          <ul className="mt-1 space-y-1">
            {ripple.slice(0, 12).map((item) => (
              <li key={item.id} className="rounded-lg border border-ink/10 bg-fog px-2.5 py-1.5 text-[11px] leading-relaxed text-ink/70">
                <span className="font-bold text-ink">{item.title}</span> · {item.type} · depth {item.depth}
                {item.edgeType !== "root" ? ` · via ${item.edgeType.replaceAll("_", " ")}` : " · direct target"}
              </li>
            ))}
          </ul>
        </div>
      )}
      {pending.length > 0 && ripple.length === 0 && (
        <p className="mt-2 text-[11px] font-semibold text-ink/70">
          No existing node is reached by these proposals; anything new would be created only after acceptance.
        </p>
      )}
    </section>
  );
}

export function DriftSummary({ project }: { project: Project }) {
  const baseline = latestBaseline(project);
  const drift = driftSinceBaseline(project);
  return (
    <section className="panel" aria-label="Drift summary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-bold">
          <Radar className="size-4 text-cobalt" aria-hidden="true" />
          {baseline ? `Drift since baseline v${baseline.version}` : "No baseline yet"}
        </h3>
        <span className={`chip ${drift.length > 0 ? "border-missing/25 text-missing" : "border-confirmed/25 text-confirmed"}`}>
          {drift.length} change{drift.length === 1 ? "" : "s"}
        </span>
      </div>
      {!baseline ? (
        <p className="mt-2 text-xs leading-relaxed text-ink/70">
          Freeze a baseline to start watching drift. The timeline and change order appear once a version exists.
        </p>
      ) : (
        <>
          <ul className="mt-2 space-y-1.5">
            {scopeCreepSummary(project).map((line) => (
              <li key={line} className="text-[11px] leading-relaxed text-ink/70">
                {line}
              </li>
            ))}
          </ul>
          {drift.length > 0 && (
            <ul className="mt-2 space-y-1">
              {drift.slice(0, 12).map((item, index) => (
                <li key={`${item.nodeId}-${index}`} className="rounded-lg border border-ink/10 bg-fog px-2.5 py-1.5 text-[11px] leading-relaxed text-ink/70">
                  <span className="font-bold uppercase tracking-wide text-missing">
                    {driftKindLabels[item.kind] ?? item.kind}
                  </span>{" "}
                  · {item.title}
                  {(item.before || item.after) && ` (${item.before || "none"} → ${item.after || "none"})`}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export function DriftTimeline({ project }: { project: Project }) {
  const baseline = latestBaseline(project);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (!baseline) return null;
  const selectedBaseline = project.baselines.find((item) => item.id === selectedId) ?? baseline;
  const comparison = diffSnapshots(selectedBaseline.graph, snapshotOf(project));
  return (
    <section className="panel" aria-label="Version timeline and comparison">
      <h3 className="flex items-center gap-1.5 text-sm font-bold">
        <FileDiff className="size-4 text-cobalt" aria-hidden="true" />
        Version timeline and comparison
      </h3>
      <ol className="mt-2 space-y-1.5">
        {project.baselines
          .slice()
          .reverse()
          .map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                aria-pressed={selectedBaseline.id === item.id}
                className={`w-full rounded-lg border px-2.5 py-2 text-left text-[11px] leading-relaxed transition ${
                  selectedBaseline.id === item.id
                    ? "border-cobalt bg-cobalt/5 text-ink"
                    : "border-ink/10 bg-fog text-ink/70 hover:border-ink/30"
                }`}
              >
                <span className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span>
                    v{item.version}
                    {item.version === baseline.version ? " · latest" : ""}
                  </span>
                  <span>{formatLocalDateTime(item.createdAt)}</span>
                </span>
                <span className="block text-ink/70">
                  {item.graph.nodes.length} nodes, {item.graph.edges.length} relations · {item.approval.approvedBy}
                </span>
                {item.approval.note && <span className="block italic text-ink/70">“{item.approval.note}”</span>}
                <span className="block text-ink/70">{item.changelog.slice(0, 2).join(" · ")}</span>
              </button>
            </li>
          ))}
      </ol>
      <div className="mt-2 rounded-lg border border-ink/10 bg-fog px-2.5 py-2">
        <p className="text-[11px] font-bold text-ink">
          v{selectedBaseline.version} compared with the live graph
        </p>
        {comparison.length === 0 ? (
          <p className="mt-1 text-[11px] text-ink/70">The live graph matches this baseline exactly.</p>
        ) : (
          <ul className="mt-1 space-y-1 text-[11px] leading-relaxed text-ink/70">
            {comparison.slice(0, 10).map((item, index) => (
              <li key={`${item.nodeId}-${item.kind}-${index}`}>
                {driftKindLabels[item.kind] ?? item.kind}: {item.title}
                {item.before || item.after ? ` (${item.before || "none"} → ${item.after || "none"})` : ""}
              </li>
            ))}
            {comparison.length > 10 && <li>Plus {comparison.length - 10} more changes.</li>}
          </ul>
        )}
      </div>
    </section>
  );
}

export function ChangeRequestPanel({ project }: { project: Project }) {
  const [feedback, setFeedback] = useState("");
  const clientMessage = clientChangeRequestMessage(project);
  const changeOrder = changeOrderMarkdown(project);

  async function copy(label: string, text: string) {
    const ok = await copyText(text);
    setFeedback(ok ? `${label} copied.` : `Copy failed for ${label}. Select the text and copy it manually.`);
  }

  function download() {
    const name = exportFileName(project).replace(".briefready.json", ".change-order.md");
    downloadText(name, changeOrder);
    setFeedback("Change order downloaded as Markdown.");
  }

  return (
    <section className="panel" aria-label="Client-ready change request">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">Client-ready change request</h3>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="secondary" onClick={() => void copy("Change request message", clientMessage)} className="px-3 py-1.5 text-xs">
            <Copy className="size-3.5" aria-hidden="true" />
            Copy message
          </Button>
          <Button variant="secondary" onClick={() => void copy("Change order", changeOrder)} className="px-3 py-1.5 text-xs">
            <Copy className="size-3.5" aria-hidden="true" />
            Copy change order
          </Button>
          <Button variant="secondary" onClick={download} className="px-3 py-1.5 text-xs">
            <Download className="size-3.5" aria-hidden="true" />
            Download change order
          </Button>
        </div>
      </div>
      <pre tabIndex={0} aria-label="Client change request message" className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-xl border border-ink/10 bg-fog p-3 text-[11px] leading-relaxed text-ink/80">
        {clientMessage}
      </pre>
      {feedback && (
        <p role="status" className="mt-2 rounded-lg border border-confirmed/25 bg-confirmed/5 px-3 py-2 text-xs font-semibold text-confirmed">
          {feedback}
        </p>
      )}
    </section>
  );
}
