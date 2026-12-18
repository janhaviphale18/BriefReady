"use client";

import { ArrowRight, MessageSquare, Radar } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { OpenItems, ProposalCard } from "@/components/scope/ReplyParts";
import { driftSinceBaseline, latestBaseline } from "@/lib/scope/baseline";
import type { Project } from "@/lib/scope/model";
import { useScopeStore } from "@/lib/scope/store";

function DriftSummary() {
  const project = useScopeStore((state) => state.project);
  const setStage = useScopeStore((state) => state.setStage);
  if (!project) return null;
  const baseline = latestBaseline(project);
  const drift = driftSinceBaseline(project);
  if (!baseline) {
    return (
      <section className="panel">
        <p className="text-sm font-semibold">No baseline yet. Freeze a version before watching for drift.</p>
        <Button variant="secondary" onClick={() => setStage("baseline")} className="mt-3">
          Go to Baseline
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </section>
    );
  }
  return (
    <section className="panel" aria-label="Scope drift">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-bold">
          <Radar className="size-4 text-cobalt" aria-hidden="true" />
          Drift since baseline v{baseline.version}
        </p>
        <span className={`chip ${drift.length > 0 ? "border-missing/25 text-missing" : "border-confirmed/25 text-confirmed"}`}>
          {drift.length} change{drift.length === 1 ? "" : "s"}
        </span>
      </div>
      {drift.length === 0 ? (
        <p className="mt-2 text-xs leading-relaxed text-ink/70">
          The live graph matches the frozen baseline exactly. Accept a client change below to create drift.
        </p>
      ) : (
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {drift.slice(0, 12).map((item, index) => (
            <li key={`${item.nodeId}-${index}`} className="rounded-lg border border-ink/10 bg-fog px-2.5 py-1.5 text-[11px] leading-relaxed text-ink/70">
              <span className="font-bold uppercase tracking-wide text-missing">{item.kind}</span> · {item.title}
              {item.before || item.after ? ` (${item.before || "none"} → ${item.after || "none"})` : ""}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function placeholderFor(project: Project): string {
  const open = project.nodes.find(
    (node) => node.type === "decision" && (node.status === "open" || node.status === "conflicted"),
  );
  if (!open) return "Paste the client answer. A bare yes or thanks changes nothing.";
  return `For example: “We have decided ${open.title.toLowerCase()} should be …” A real answer needs a specific outcome.`;
}

export function ReplyStage({ mode = "reply" }: { mode?: "reply" | "drift" }) {
  const project = useScopeStore((state) => state.project);
  const draftReply = useScopeStore((state) => state.draftReply);
  const reading = useScopeStore((state) => state.reading);
  const setDraftReply = useScopeStore((state) => state.setDraftReply);
  const readClientReply = useScopeStore((state) => state.readClientReply);

  if (!project) return null;
  const pending = project.proposals.filter((proposal) => proposal.status === "pending");
  const decided = project.proposals.length - pending.length;
  const openItems = project.openItems ?? [];

  return (
    <div className="space-y-4">
      {mode === "drift" && <DriftSummary />}

      <section className="panel">
        <label htmlFor="scope-reply" className="flex items-center gap-2 text-sm font-bold">
          <MessageSquare className="size-4 text-cobalt" aria-hidden="true" />
          {mode === "drift" ? "Paste the new client message" : "Paste the client reply"}
        </label>
        <p className="mt-1 text-xs leading-relaxed text-ink/70">
          Every proposed change quotes the reply and waits for your verdict. Nothing is applied automatically.
        </p>
        <textarea
          id="scope-reply"
          className="field mt-3 min-h-32 resize-y"
          value={draftReply}
          onChange={(event) => setDraftReply(event.target.value)}
          maxLength={20000}
          placeholder={placeholderFor(project)}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink/70">{draftReply.length.toLocaleString()} / 20,000 characters · draft kept in this browser</p>
          <Button onClick={() => void readClientReply()} disabled={reading || draftReply.trim().length === 0}>
            {reading ? <Spinner label="Reading the reply" /> : <ArrowRight className="size-4" aria-hidden="true" />}
            {reading ? "" : "Read the reply"}
          </Button>
        </div>
      </section>

      <div className="flex flex-wrap gap-1.5">
        <span className="chip">
          {pending.length} pending change{pending.length === 1 ? "" : "s"}
        </span>
        <span className="chip">{decided} already decided</span>
        <span className="chip">{openItems.length} open items</span>
      </div>

      {pending.length > 1 && (
        <nav aria-label="Pending changes" className="flex flex-wrap gap-1.5">
          {pending.map((proposal, index) => (
            <a
              key={proposal.id}
              href={`#proposal-${proposal.id}`}
              className="chip hover:border-cobalt/40 hover:text-cobalt"
            >
              {index + 1}. {proposal.changes[0]?.proposedTitle ?? "Change"}
            </a>
          ))}
        </nav>
      )}

      <OpenItems project={project} />

      <section aria-label="Pending change list">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            {pending.length} pending change{pending.length === 1 ? "" : "s"}
          </h3>
          {project.proposals.length > pending.length && (
            <span className="chip">{project.proposals.length - pending.length} already decided</span>
          )}
        </div>
        {pending.length === 0 ? (
          <p className="mt-2 rounded-xl border border-ink/10 bg-white px-3.5 py-3 text-sm text-ink/70">
            No change is waiting. Paste a reply to check it against the graph.
          </p>
        ) : (
          <ul className="mt-2 space-y-2.5">
            {pending.map((proposal) => (
              <ProposalCard key={proposal.id} proposal={proposal} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
