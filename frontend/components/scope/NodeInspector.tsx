"use client";

import { useState } from "react";
import { BadgeCheck, CircleSlash, Clock, Quote, Save, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EvidenceBadge, OriginBadge, ScopeStatusBadge, SupportBadge, typeLabels } from "@/components/scope/ScopeBadges";
import type { ScopeNode } from "@/lib/scope/model";
import { useScopeStore } from "@/lib/scope/store";

function when(value: string): string {
  return `${value.slice(0, 10)} ${value.slice(11, 16)}`;
}

export function NodeInspector({ node }: { node: ScopeNode }) {
  const approve = useScopeStore((state) => state.approve);
  const setStatus = useScopeStore((state) => state.setStatus);
  const editNode = useScopeStore((state) => state.editNode);
  const refreshEvidence = useScopeStore((state) => state.refreshEvidence);
  const [title, setTitle] = useState(node.title);
  const [detail, setDetail] = useState(node.detail);
  const dirty = title.trim() !== node.title || detail !== node.detail;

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

      <label className="block text-xs font-bold uppercase tracking-[0.1em] text-ink/70">
        Title
        <input className="field-sm mt-1 normal-case tracking-normal" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} />
      </label>
      <label className="block text-xs font-bold uppercase tracking-[0.1em] text-ink/70">
        Detail
        <textarea className="field-sm mt-1 min-h-20 normal-case tracking-normal" value={detail} onChange={(event) => setDetail(event.target.value)} maxLength={800} />
      </label>
      <Button variant="secondary" onClick={() => editNode(node.id, { title: title.trim() || node.title, detail })} disabled={!dirty} className="w-full">
        <Save className="size-4" aria-hidden="true" />
        Save wording
      </Button>

      {node.evidence && (
        <div className="rounded-xl border border-ink/10 bg-fog p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">
            <Quote className="size-3.5" aria-hidden="true" />
            Source quote
          </p>
          <blockquote className="mt-1.5 text-sm italic leading-relaxed">“{node.evidence.quote}”</blockquote>
          <p className="mt-1 text-[11px] text-ink/70">
            Characters {node.evidence.start}–{node.evidence.end} of the source message
          </p>
          <Button variant="ghost" onClick={() => refreshEvidence(node.id)} className="mt-2 px-0 text-xs">
            <BadgeCheck className="size-4" aria-hidden="true" />
            Re-check this quote
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {node.status !== "approved" && node.status !== "excluded" && node.status !== "deferred" && (
          <Button onClick={() => approve(node.id)} className="px-3 py-1.5 text-xs">
            <BadgeCheck className="size-3.5" aria-hidden="true" />
            Approve
          </Button>
        )}
        {node.status !== "excluded" && (
          <Button variant="ghost" onClick={() => setStatus(node.id, "excluded")} className="text-xs">
            <CircleSlash className="size-3.5" aria-hidden="true" />
            Exclude
          </Button>
        )}
        {node.status !== "deferred" && (
          <Button variant="ghost" onClick={() => setStatus(node.id, "deferred")} className="text-xs">
            <Clock className="size-3.5" aria-hidden="true" />
            Defer
          </Button>
        )}
        {(node.status === "excluded" || node.status === "deferred" || node.status === "approved") && (
          <Button variant="ghost" onClick={() => setStatus(node.id, "open")} className="text-xs">
            <Undo2 className="size-3.5" aria-hidden="true" />
            Reopen
          </Button>
        )}
      </div>

      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/70">History</p>
        <ol className="mt-1.5 space-y-1">
          {node.history.slice(-6).reverse().map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="text-[11px] leading-relaxed text-ink/70">
              <span className="font-semibold text-ink/80">{entry.action.replaceAll("_", " ")}</span>
              {" · "}
              {when(entry.at)}
              {entry.note ? ` · ${entry.note}` : ""}
            </li>
          ))}
          {node.history.length === 0 && <li className="text-[11px] text-ink/70">No history yet.</li>}
        </ol>
      </div>
    </section>
  );
}
