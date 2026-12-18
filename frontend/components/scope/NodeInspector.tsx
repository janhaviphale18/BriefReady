"use client";

import { useState } from "react";
import { BadgeCheck, CircleSlash, Clock, Quote, Save, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EvidenceBadge, OriginBadge, ScopeStatusBadge, SupportBadge, typeLabels } from "@/components/scope/ScopeBadges";
import { canApproveNode } from "@/lib/scope/evidence";
import { formatLocalDateTime } from "@/lib/format";
import type { ScopeNode } from "@/lib/scope/model";
import { useScopeStore } from "@/lib/scope/store";

export function NodeInspector({ node }: { node: ScopeNode }) {
  const approve = useScopeStore((state) => state.approve);
  const setStatus = useScopeStore((state) => state.setStatus);
  const editNode = useScopeStore((state) => state.editNode);
  const refreshEvidence = useScopeStore((state) => state.refreshEvidence);
  const [title, setTitle] = useState(node.title);
  const [detail, setDetail] = useState(node.detail);
  const dirty = title.trim() !== node.title || detail !== node.detail;
  const check = canApproveNode(node);
  const locked = node.status === "approved";

  return (
    <section className="panel space-y-3" aria-label="Selected node">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="chip">{typeLabels[node.type]}</span>
        <ScopeStatusBadge status={node.status} />
        <OriginBadge origin={node.origin} />
        <EvidenceBadge status={node.evidence?.status ?? "none"} />
        {node.support && <SupportBadge level={node.support} source={node.supportSource} />}
        {node.refinement && <span className="chip border-cobalt/25 text-cobalt">Refines stated wording</span>}
      </div>
      {node.normalised && (
        <p className="text-[11px] font-semibold text-ink/70">Normalised value: {node.normalised}</p>
      )}
      {node.supportReason && (
        <p className="rounded-lg border border-ink/10 bg-fog px-2.5 py-2 text-[11px] leading-relaxed text-ink/70">
          <span className="font-bold text-ink">Support check:</span> {node.supportReason}
          {node.supportUncovered ? ` Uncovered: ${node.supportUncovered}` : ""}
        </p>
      )}

      <label className="block text-xs font-bold uppercase tracking-[0.1em] text-ink/70">
        Title
        <input
          className="field-sm mt-1 normal-case tracking-normal"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={160}
          disabled={locked}
        />
      </label>
      <label className="block text-xs font-bold uppercase tracking-[0.1em] text-ink/70">
        Detail
        <textarea
          className="field-sm mt-1 min-h-20 normal-case tracking-normal"
          value={detail}
          onChange={(event) => setDetail(event.target.value)}
          maxLength={800}
          disabled={locked}
        />
      </label>
      <Button
        variant="secondary"
        onClick={() => editNode(node.id, { title: title.trim() || node.title, detail })}
        disabled={!dirty || locked}
        className="w-full"
      >
        <Save className="size-4" aria-hidden="true" />
        Save wording
      </Button>
      {locked && (
        <p className="rounded-lg border border-confirmed/25 bg-confirmed/5 px-2.5 py-2 text-[11px] leading-relaxed text-confirmed">
          Confirmed by you. It stays confirmed until a client change is accepted and re-approved from its proposal card.
        </p>
      )}

      {node.evidence && (
        <div className="rounded-xl border border-ink/10 bg-fog p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">
            <Quote className="size-3.5" aria-hidden="true" />
            Source quote
          </p>
          <blockquote className="mt-1.5 text-sm italic leading-relaxed">“{node.evidence.quote}”</blockquote>
          <p className="mt-1 text-[11px] text-ink/70">
            {node.evidence.status === "verified" ? "Quote found in the stored source message." : "Quote not found in the stored source message."}
          </p>
          <Button variant="ghost" onClick={() => refreshEvidence(node.id)} className="mt-2 px-0 text-xs">
            <BadgeCheck className="size-4" aria-hidden="true" />
            Re-check this quote
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {node.status !== "approved" && node.status !== "excluded" && node.status !== "deferred" && (
          <Button
            onClick={() => approve(node.id)}
            disabled={!check.ok}
            title={check.ok ? "Confirm this item as agreed scope." : check.reason}
            className="px-3 py-1.5 text-xs"
          >
            <BadgeCheck className="size-3.5" aria-hidden="true" />
            Confirm
          </Button>
        )}
        {node.status !== "excluded" && !locked && (
          <Button variant="ghost" onClick={() => setStatus(node.id, "excluded")} className="text-xs">
            <CircleSlash className="size-3.5" aria-hidden="true" />
            Exclude
          </Button>
        )}
        {node.status !== "deferred" && !locked && (
          <Button variant="ghost" onClick={() => setStatus(node.id, "deferred")} className="text-xs">
            <Clock className="size-3.5" aria-hidden="true" />
            Defer
          </Button>
        )}
        {(node.status === "excluded" || node.status === "deferred") && (
          <Button variant="ghost" onClick={() => setStatus(node.id, "open")} className="text-xs">
            <Undo2 className="size-3.5" aria-hidden="true" />
            Reopen
          </Button>
        )}
      </div>
      {!check.ok && node.status !== "approved" && node.status !== "excluded" && node.status !== "deferred" && (
        <p className="rounded-lg border border-unclear/25 bg-unclear/5 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-unclear">
          Cannot confirm yet: {check.reason}
        </p>
      )}

      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">History</p>
        <ol className="mt-1.5 space-y-1">
          {node.history
            .slice(-6)
            .reverse()
            .map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="text-[11px] leading-relaxed text-ink/70">
                <span className="font-semibold text-ink/80">{entry.action.replaceAll("_", " ")}</span>
                {" · "}
                {formatLocalDateTime(entry.at)}
                {entry.note ? ` · ${entry.note}` : ""}
              </li>
            ))}
          {node.history.length === 0 && <li className="text-[11px] text-ink/70">No history yet.</li>}
        </ol>
      </div>
    </section>
  );
}
