"use client";

import { ArrowRight, Check, Clock, MessageSquare, Radar, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { driftSinceBaseline, latestBaseline } from "@/lib/scope/baseline";
import type { ChangeProposal } from "@/lib/scope/model";
import { useScopeStore } from "@/lib/scope/store";

function ProposalCard({ proposal }: { proposal: ChangeProposal }) {
  const decideProposal = useScopeStore((state) => state.decideProposal);
  const change = proposal.changes[0];
  if (!change) return null;
  return (
    <li className="panel space-y-2.5 border-l-4 border-l-cobalt">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-cobalt">
          {change.type.replaceAll("_", " ")}
        </p>
        <h3 className="mt-0.5 text-base font-bold">
          {change.proposedTitle ?? "Change"} — {change.proposedStatus ?? "open"}
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-ink/70">{proposal.summary}</p>
      </div>
      <blockquote className="border-l-2 border-confirmed/40 pl-3 text-sm italic leading-relaxed text-ink/70">
        “{change.quote}”
      </blockquote>
      <div className="grid gap-1.5 text-xs text-ink/65 sm:grid-cols-2">
        <p>
          <span className="font-bold">Before:</span> {change.before}
        </p>
        <p>
          <span className="font-bold">After:</span> {change.after}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {proposal.impact.deliverables.length > 0 && <span className="chip">Deliverables: {proposal.impact.deliverables.join(", ")}</span>}
        {proposal.impact.openDecisions.length > 0 && <span className="chip">Still open: {proposal.impact.openDecisions.join(", ")}</span>}
        {proposal.impact.questions.length > 0 && <span className="chip">Questions: {proposal.impact.questions.join(", ")}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button onClick={() => decideProposal(proposal.id, "accepted")} className="px-3 py-1.5 text-xs">
          <Check className="size-3.5" aria-hidden="true" />
          Accept change
        </Button>
        <Button variant="ghost" onClick={() => decideProposal(proposal.id, "rejected")} className="text-xs">
          <X className="size-3.5" aria-hidden="true" />
          Reject
        </Button>
        <Button variant="ghost" onClick={() => decideProposal(proposal.id, "deferred")} className="text-xs">
          <Clock className="size-3.5" aria-hidden="true" />
          Defer
        </Button>
      </div>
    </li>
  );
}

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
        <p className="mt-2 text-xs leading-relaxed text-ink/60">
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

export function ReplyStage({ mode = "reply" }: { mode?: "reply" | "drift" }) {
  const project = useScopeStore((state) => state.project);
  const draftReply = useScopeStore((state) => state.draftReply);
  const reading = useScopeStore((state) => state.reading);
  const setDraftReply = useScopeStore((state) => state.setDraftReply);
  const readClientReply = useScopeStore((state) => state.readClientReply);

  if (!project) return null;
  const pending = project.proposals.filter((proposal) => proposal.status === "pending");

  return (
    <div className="space-y-4">
      {mode === "drift" && <DriftSummary />}

      <section className="panel">
        <label htmlFor="scope-reply" className="flex items-center gap-2 text-sm font-bold">
          <MessageSquare className="size-4 text-cobalt" aria-hidden="true" />
          {mode === "drift" ? "Paste the new client message" : "Paste the client reply"}
        </label>
        <p className="mt-1 text-xs leading-relaxed text-ink/55">
          Every proposed change quotes the reply and waits for your verdict. Nothing is applied automatically.
        </p>
        <textarea
          id="scope-reply"
          className="field mt-3 min-h-32 resize-y"
          value={draftReply}
          onChange={(event) => setDraftReply(event.target.value)}
          maxLength={8000}
          placeholder="Yes, we need live slots. Payment can stay offline. Launch by 20 January."
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink/45">{draftReply.length.toLocaleString()} / 8,000 characters</p>
          <Button onClick={() => void readClientReply()} disabled={reading || draftReply.trim().length === 0}>
            {reading ? <Spinner label="Reading the reply" /> : <ArrowRight className="size-4" aria-hidden="true" />}
            {reading ? "" : "Read the reply"}
          </Button>
        </div>
      </section>

      <section aria-label="Pending changes">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            {pending.length} pending change{pending.length === 1 ? "" : "s"}
          </h3>
          {project.proposals.length > pending.length && (
            <span className="chip">{project.proposals.length - pending.length} already decided</span>
          )}
        </div>
        {pending.length === 0 ? (
          <p className="mt-2 rounded-xl border border-ink/10 bg-white px-3.5 py-3 text-sm text-ink/60">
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
