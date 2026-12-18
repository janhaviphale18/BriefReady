"use client";

import { useState } from "react";
import { ArrowRight, Check, Clock, HelpCircle, ListChecks, Pencil, Save, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { ChangeProposal, OpenItem, Project } from "@/lib/scope/model";
import { useScopeStore } from "@/lib/scope/store";
import { scopeStatusMeta, SupportBadge } from "@/components/scope/ScopeBadges";

const openKindLabels: Record<OpenItem["kind"], string> = {
  open: "Open",
  missing: "Missing",
  deferred: "Deferred",
  exclusion_conflict: "Exclusion conflict",
  clarification: "Clarification needed",
};

export function ProposalCard({ proposal }: { proposal: ChangeProposal }) {
  const decideProposal = useScopeStore((state) => state.decideProposal);
  const project = useScopeStore((state) => state.project);
  const change = proposal.changes[0];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState((change?.after ?? "").replace(/^[A-Za-z]+:\s*/, ""));
  if (!change) return null;
  const target = project?.nodes.find((node) => change.targetNodeIds.includes(node.id));
  const changesAgreed = target?.status === "approved";
  const status = scopeStatusMeta[change.proposedStatus ?? "open"];
  return (
    <li id={`proposal-${proposal.id}`} className="panel scroll-mt-24 space-y-2.5 border-l-4 border-l-cobalt">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-cobalt">
          {change.type.replaceAll("_", " ")}
        </p>
        <h3 className="mt-0.5 text-base font-bold">
          {change.proposedTitle ?? "Change"} — {status.label}
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-ink/70">{proposal.summary}</p>
        {(change.refinement || change.normalised || change.support) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {change.refinement && <span className="chip border-cobalt/25 text-cobalt">Refines stated wording</span>}
            {change.normalised && <span className="chip">Date: {change.normalised}</span>}
            {change.support && <SupportBadge level={change.support} source={change.supportSource} />}
            {change.type === "contradiction" && (
              <span className="chip border-missing/25 text-missing">Conflicts with current scope</span>
            )}
          </div>
        )}
      </div>
      <blockquote className="border-l-2 border-confirmed/40 pl-3 text-sm italic leading-relaxed text-ink/70">
        “{change.quote}”
      </blockquote>
      <div className="grid gap-1.5 text-xs text-ink/70 sm:grid-cols-2">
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
        {changesAgreed && <span className="chip border-missing/25 text-missing">Changes agreed scope</span>}
      </div>
      {proposal.decisionNote && (
        <p className="rounded-lg border border-unclear/25 bg-unclear/5 px-3 py-2 text-xs font-semibold leading-relaxed text-unclear">
          {proposal.decisionNote}
        </p>
      )}
      {changesAgreed && target && (
        <p className="rounded-lg border border-missing/25 bg-missing/5 px-3 py-2 text-xs font-semibold leading-relaxed text-missing">
          {target.title} is already agreed. Accepting this moves it to {status.label}, so review it again.
        </p>
      )}
      {editing && (
        <div className="space-y-1.5 rounded-lg border border-cobalt/25 bg-cobalt/5 p-2.5">
          <label htmlFor={`edit-${proposal.id}`} className="text-[11px] font-bold text-cobalt">
            Edit the proposed value before accepting
          </label>
          <input
            id={`edit-${proposal.id}`}
            className="field-sm"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={300}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {editing ? (
          <Button
            onClick={() => decideProposal(proposal.id, "accepted", { after: draft })}
            disabled={draft.trim().length === 0}
            className="px-3 py-1.5 text-xs"
          >
            <Save className="size-3.5" aria-hidden="true" />
            Save edited change
          </Button>
        ) : (
          <Button onClick={() => decideProposal(proposal.id, "accepted")} className="px-3 py-1.5 text-xs">
            <Check className="size-3.5" aria-hidden="true" />
            {change.type === "deferral"
              ? "Accept deferral"
              : change.type === "removal"
                ? "Accept exclusion"
                : changesAgreed
                  ? "Accept and re-approve"
                  : "Accept change"}
          </Button>
        )}
        <Button variant="ghost" onClick={() => decideProposal(proposal.id, "rejected")} className="text-xs">
          <X className="size-3.5" aria-hidden="true" />
          Reject
        </Button>
        <Button variant="ghost" onClick={() => decideProposal(proposal.id, "deferred")} className="text-xs">
          <Clock className="size-3.5" aria-hidden="true" />
          Defer
        </Button>
        <Button
          variant="ghost"
          onClick={() => decideProposal(proposal.id, "clarification_requested")}
          className="text-xs"
        >
          <HelpCircle className="size-3.5" aria-hidden="true" />
          Ask to clarify
        </Button>
        <Button variant="ghost" onClick={() => setEditing((value) => !value)} className="text-xs">
          <Pencil className="size-3.5" aria-hidden="true" />
          {editing ? "Cancel edit" : "Edit"}
        </Button>
      </div>
    </li>
  );
}

export function OpenItems({ project }: { project: Project }) {
  const setStage = useScopeStore((state) => state.setStage);
  const items: OpenItem[] = project.openItems ?? [];
  if (items.length === 0) return null;
  const conflicts = items.filter((item) => item.kind === "exclusion_conflict");
  const clarifications = items.filter((item) => item.kind === "clarification");
  const deferred = items.filter((item) => item.kind === "deferred");
  const reviewable = conflicts.length > 0 || clarifications.length > 0;
  return (
    <section className="panel space-y-2" aria-label="Open items">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-bold">
          <ListChecks className="size-4 text-cobalt" aria-hidden="true" />
          Open items after this reply
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <span className="chip">{items.length} open</span>
          {clarifications.length > 0 && (
            <span className="chip border-unclear/25 text-unclear">{clarifications.length} clarification</span>
          )}
          {deferred.length > 0 && (
            <span className="chip">{deferred.length} deferred</span>
          )}
          {conflicts.length > 0 && (
            <span className="chip border-missing/25 text-missing">{conflicts.length} exclusion conflict</span>
          )}
        </div>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {items.slice(0, 12).map((item, index) => (
          <li
            key={`${item.key}-${index}`}
            className={`rounded-lg border px-2.5 py-2 text-[11px] leading-relaxed ${
              item.kind === "exclusion_conflict"
                ? "border-missing/25 bg-missing/5 text-missing"
                : item.kind === "clarification"
                  ? "border-unclear/25 bg-unclear/5 text-unclear"
                  : "border-ink/10 bg-fog text-ink/70"
            }`}
          >
            <p className="font-bold">
              {item.title} · {openKindLabels[item.kind]}
            </p>
            <p>{item.reason}</p>
            {item.quote && <p className="mt-0.5 italic">“{item.quote}”</p>}
          </li>
        ))}
      </ul>
      {reviewable && (
        <Button variant="secondary" onClick={() => setStage("graph")} className="text-xs">
          {conflicts.length > 0 ? "Review exclusions in the graph" : "Review open decisions in the graph"}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Button>
      )}
    </section>
  );
}
