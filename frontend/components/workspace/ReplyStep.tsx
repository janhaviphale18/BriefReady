"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  Lock,
  MessageSquare,
  Pencil,
  Quote,
  Send,
  Undo2,
  X,
} from "lucide-react";
import { useWorkspaceStore } from "@/lib/store";
import { statuses } from "@/lib/types";
import type { Proposal, Status } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { engineLabel } from "@/lib/engine";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";

const replyPrompts = [
  {
    label: "Demo reply",
    text: "Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.",
  },
  {
    label: "Bare yes",
    text: "Yes, that works.",
  },
  {
    label: "Five pages",
    text: "No, we need five pages.",
  },
  {
    label: "Add payment",
    text: "We also need payment integration.",
  },
  {
    label: "No payment",
    text: "We don't need online payment.",
  },
  {
    label: "Maybe later",
    text: "Maybe payments later.",
  },
];

function needsConfirmation(proposal: Proposal): boolean {
  return proposal.conflict || proposal.rejectedPrior;
}

export function ReplyStep() {
  const request = useWorkspaceStore((state) => state.request);
  const draftReply = useWorkspaceStore((state) => state.draftReply);
  const setDraftReply = useWorkspaceStore((state) => state.setDraftReply);
  const readClientReply = useWorkspaceStore((state) => state.readClientReply);
  const proposals = useWorkspaceStore((state) => state.proposals);
  const replyRounds = useWorkspaceStore((state) => state.replyRounds);
  const reading = useWorkspaceStore((state) => state.reading);
  const acceptProposal = useWorkspaceStore((state) => state.acceptProposal);
  const rejectProposal = useWorkspaceStore((state) => state.rejectProposal);
  const undoLastVerdict = useWorkspaceStore((state) => state.undoLastVerdict);
  const history = useWorkspaceStore((state) => state.history);
  const setStep = useWorkspaceStore((state) => state.setStep);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<Status>("Unclear");
  const [editValue, setEditValue] = useState("");
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const pending = proposals.length;
  const latestRound = replyRounds[replyRounds.length - 1];
  const blockedByPending = pending > 0;
  const canRead = draftReply.trim().length > 0 && !blockedByPending && !reading;

  function startEdit(proposal: Proposal) {
    setEditingId(proposal.id);
    setEditStatus(proposal.after.status);
    setEditValue(proposal.after.value);
    setErrors((current) => ({ ...current, [proposal.id]: "" }));
  }

  function cancelEdit() {
    setEditingId(null);
    setEditValue("");
  }

  function setConfirmation(id: string, value: boolean) {
    setConfirmed((current) => ({ ...current, [id]: value }));
    setErrors((current) => ({ ...current, [id]: "" }));
  }

  function approve(proposal: Proposal) {
    if (needsConfirmation(proposal) && !confirmed[proposal.id]) {
      setErrors((current) => ({
        ...current,
        [proposal.id]: "Confirm that you checked the client's exact words before this change.",
      }));
      return;
    }
    const edits = editingId === proposal.id ? { status: editStatus, value: editValue } : undefined;
    const result = acceptProposal(proposal.id, edits);
    if (!result.ok) {
      setErrors((current) => ({ ...current, [proposal.id]: result.error ?? "That verdict could not be saved." }));
      return;
    }
    setErrors((current) => ({ ...current, [proposal.id]: "" }));
    setConfirmed((current) => ({ ...current, [proposal.id]: false }));
    if (editingId === proposal.id) cancelEdit();
  }

  function reject(proposal: Proposal) {
    rejectProposal(proposal.id);
    setErrors((current) => ({ ...current, [proposal.id]: "" }));
    setConfirmed((current) => ({ ...current, [proposal.id]: false }));
    if (editingId === proposal.id) cancelEdit();
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Step 4 of 5</p>
        <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Read the reply like a contract.</h2>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink/65">
          Every proposal shows the exact words that caused it. Nothing changes until you approve it.
        </p>
      </div>

      <section className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5" aria-labelledby="reply-composer-heading">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="eyebrow">
              <MessageSquare className="size-3.5" aria-hidden="true" />
              Client reply
            </p>
            <h3 id="reply-composer-heading" className="mt-1.5 text-xl font-extrabold">
              Paste what they sent back
            </h3>
          </div>
          {pending > 0 && (
            <span className="chip border-unclear/30 bg-unclear/5 text-unclear">
              {pending} {pending === 1 ? "proposal" : "proposals"} waiting
            </span>
          )}
        </div>
        <label className="sr-only" htmlFor="client-reply">
          Client reply
        </label>
        <textarea
          id="client-reply"
          className="field mt-3 min-h-32 resize-y font-medium leading-relaxed"
          value={draftReply}
          maxLength={4000}
          rows={5}
          disabled={reading}
          onChange={(event) => setDraftReply(event.target.value)}
          placeholder="Paste the client's exact reply. A bare yes will not change anything."
        />
        <p className="mt-2 flex items-start gap-2 text-[11px] leading-relaxed text-ink/70">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Your text is sent to Google Gemini or Groq. Don&apos;t paste confidential or personal details.
        </p>
        <div className="mt-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/70">Test replies</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {replyPrompts.map((prompt) => (
              <button
                key={prompt.label}
                type="button"
                className="rounded-full border border-ink/15 bg-fog px-2.5 py-1 text-xs font-semibold text-ink/70 transition hover:border-cobalt/40 hover:bg-white hover:text-cobalt disabled:opacity-50"
                disabled={reading || blockedByPending}
                onClick={() => setDraftReply(prompt.text)}
              >
                {prompt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={() => void readClientReply()} disabled={!canRead} aria-busy={reading}>
            {reading ? (
              <>
                <Send className="size-4 motion-safe:animate-pulse" aria-hidden="true" />
                Reading the reply…
              </>
            ) : (
              <>
                <Send className="size-4" aria-hidden="true" />
                Read the reply
              </>
            )}
          </Button>
          {blockedByPending && (
            <p className="text-xs font-semibold text-unclear">
              Decide the {pending === 1 ? "pending proposal" : "pending proposals"} first.
            </p>
          )}
        </div>
      </section>

      {pending > 0 && (
        <section className="space-y-3" aria-labelledby="proposals-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="proposals-heading" className="text-xl font-extrabold">
              {pending} {pending === 1 ? "proposal" : "proposals"} for your verdict
            </h3>
            <Button variant="ghost" onClick={undoLastVerdict} disabled={history.length === 0}>
              <Undo2 className="size-4" aria-hidden="true" />
              Undo last verdict
            </Button>
          </div>
          {proposals.map((proposal) => {
            const editing = editingId === proposal.id;
            const requiresCheck = needsConfirmation(proposal);
            const error = errors[proposal.id];
            return (
              <article key={proposal.id} className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/70">{proposal.title}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      <StatusBadge status={proposal.before.status} />
                      <span className="text-ink/70">{proposal.before.status === "Missing" ? "not mentioned" : proposal.before.value}</span>
                      <ArrowRight className="size-4 text-ink/35" aria-hidden="true" />
                      <StatusBadge status={proposal.after.status} />
                      <span className="font-semibold text-ink/85">{proposal.after.value}</span>
                    </div>
                  </div>
                  <span className="chip capitalize">{proposal.source === "rules" ? "Rule-based" : `Generated by ${engineLabel(proposal.source)}`}</span>
                </div>

                {proposal.conflict && (
                  <p className="mt-3 flex items-start gap-2 rounded-lg border border-missing/25 bg-missing/5 px-3 py-2 text-xs font-semibold leading-relaxed text-missing">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    This changes a decision the request already settled. Approve only if the client has stated the new
                    outcome explicitly.
                  </p>
                )}
                {proposal.rejectedPrior && (
                  <p className="mt-3 flex items-start gap-2 rounded-lg border border-unclear/25 bg-unclear/5 px-3 py-2 text-xs font-semibold leading-relaxed text-unclear">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    You rejected this change before. It is back with new client words. Check them before approving.
                  </p>
                )}

                <blockquote className="mt-3 rounded-lg bg-fog px-3 py-2.5">
                  <p className="flex items-start gap-2 text-sm leading-relaxed text-ink/80">
                    <Quote className="mt-0.5 size-4 shrink-0 text-cobalt" aria-hidden="true" />
                    <span>“{proposal.quote}”</span>
                  </p>
                  <p className="mt-1.5 pl-6 text-[11px] text-ink/70">{proposal.reason}</p>
                </blockquote>

                {proposal.warnings.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {proposal.warnings.map((warning) => (
                      <li key={warning} className="flex items-start gap-2 text-xs leading-relaxed text-unclear">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                        {warning}
                      </li>
                    ))}
                  </ul>
                )}

                {proposal.followUp && (
                  <p className="mt-3 rounded-lg border border-unclear/20 bg-unclear/5 px-3 py-2 text-xs leading-relaxed text-unclear">
                    <strong>Still open:</strong> {proposal.followUp}
                  </p>
                )}

                {editing && (
                  <div className="mt-3 grid gap-2 rounded-xl border border-cobalt/20 bg-cobalt/5 p-3 sm:grid-cols-[8rem_1fr]">
                    <label className="block text-xs font-bold uppercase tracking-[0.1em] text-ink/70">
                      Status
                      <select
                        className="field-sm mt-1"
                        value={editStatus}
                        onChange={(event) => setEditStatus(event.target.value as Status)}
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-bold uppercase tracking-[0.1em] text-ink/70">
                      Wording on the receipt
                      <input
                        className="field-sm mt-1"
                        value={editValue}
                        maxLength={180}
                        onChange={(event) => setEditValue(event.target.value)}
                        placeholder="What exactly should the receipt say?"
                      />
                    </label>
                  </div>
                )}

                {requiresCheck && (
                  <label className="mt-3 flex items-start gap-2 rounded-lg border border-ink/10 bg-fog px-3 py-2 text-xs leading-relaxed text-ink/70">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 accent-cobalt"
                      checked={Boolean(confirmed[proposal.id])}
                      onChange={(event) => setConfirmation(proposal.id, event.target.checked)}
                    />
                    I checked the client&apos;s exact words for this change.
                  </label>
                )}

                {error && (
                  <p role="alert" className="mt-2 rounded-lg border border-missing/20 bg-missing/5 px-3 py-2 text-xs text-missing">
                    {error}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={() => approve(proposal)}>
                    <Check className="size-4" aria-hidden="true" />
                    {editing ? "Approve with edits" : requiresCheck ? "Approve change" : "Approve"}
                  </Button>
                  <Button variant="ghost" onClick={() => (editing ? cancelEdit() : startEdit(proposal))}>
                    <Pencil className="size-4" aria-hidden="true" />
                    {editing ? "Cancel edit" : "Edit wording"}
                  </Button>
                  <Button variant="danger" onClick={() => reject(proposal)}>
                    <X className="size-4" aria-hidden="true" />
                    Reject
                  </Button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {pending === 0 && latestRound && (
        <section className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5" aria-live="polite">
          <p className="text-sm font-semibold">
            {latestRound.proposals.length === 0
              ? "This reply proposed no change."
              : "Every proposal from this reply has a verdict."}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink/70">{latestRound.notice}</p>
        </section>
      )}

      {replyRounds.length > 0 && (
        <section className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5" aria-labelledby="rounds-heading">
          <div className="flex items-start gap-2.5">
            <FileText className="mt-0.5 size-5 shrink-0 text-cobalt" aria-hidden="true" />
            <div>
              <h3 id="rounds-heading" className="text-xl font-extrabold">
                Reply history
              </h3>
              <p className="text-xs text-ink/70">Every reply, every verdict, in order.</p>
            </div>
          </div>
          <ol className="mt-3 space-y-2">
            {replyRounds.map((round, index) => {
              const accepted = round.proposals.filter((proposal) => proposal.verdict === "accepted").length;
              const edited = round.proposals.filter((proposal) => proposal.verdict === "edited").length;
              const rejected = round.proposals.filter((proposal) => proposal.verdict === "rejected").length;
              const stillPending = round.proposals.filter((proposal) => proposal.verdict === "pending").length;
              return (
                <li key={round.id} className="rounded-xl border border-ink/10 bg-fog p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-ink/70">
                    <span>Reply {index + 1}</span>
                    <span>
                      {formatDateTime(round.at)} · {engineLabel(round.engine)}
                      {round.model ? ` · ${round.model}` : ""}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/80">“{round.text}”</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    {accepted > 0 && <span className="rounded-full bg-confirmed/10 px-2 py-0.5 text-confirmed">{accepted} approved</span>}
                    {edited > 0 && <span className="rounded-full bg-cobalt/10 px-2 py-0.5 text-cobalt">{edited} edited</span>}
                    {rejected > 0 && <span className="rounded-full bg-missing/10 px-2 py-0.5 text-missing">{rejected} rejected</span>}
                    {stillPending > 0 && <span className="rounded-full bg-unclear/10 px-2 py-0.5 text-unclear">{stillPending} waiting</span>}
                    {round.proposals.length === 0 && <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/70">no change</span>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" onClick={() => setStep(2)}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to forks
        </Button>
        <Button onClick={() => setStep(4)}>
          View receipt
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      {pending > 0 && (
        <p className="text-xs text-ink/70">
          The receipt can wait, but it is already available. Pending proposals are not in the brief until you approve
          them.
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {request ? `${pending} pending proposals.` : ""}
      </span>
    </div>
  );
}
