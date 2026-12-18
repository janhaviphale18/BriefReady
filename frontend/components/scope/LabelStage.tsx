"use client";

import { ArrowRight, Check, CircleSlash, Clock, PencilLine, Sparkles, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EvidenceBadge, OriginBadge, ScopeStatusBadge, SupportBadge } from "@/components/scope/ScopeBadges";
import { isManualExclusion } from "@/lib/scope/exclusions";
import type { ScopeNode } from "@/lib/scope/model";
import { templateSuggestions } from "@/lib/scope/suggestions";
import { decisionTemplates } from "@/lib/scope/templates";
import { useScopeStore } from "@/lib/scope/store";

const priority = new Map<string, number>(
  decisionTemplates.map((template, index) => [template.key, index]),
);

function decisionRank(node: ScopeNode): number {
  if (!node.decisionKey) return 999;
  return priority.get(node.decisionKey) ?? 500;
}

export function LabelStage() {
  const project = useScopeStore((state) => state.project);
  const approve = useScopeStore((state) => state.approve);
  const setStatus = useScopeStore((state) => state.setStatus);
  const setStage = useScopeStore((state) => state.setStage);
  const dismissed = useScopeStore((state) => state.dismissedSuggestions);
  const dismissSuggestion = useScopeStore((state) => state.dismissSuggestion);

  if (!project) return null;
  const decisions = project.nodes
    .filter((node) => node.type === "decision")
    .sort((a, b) => decisionRank(a) - decisionRank(b));
  const approved = decisions.filter((node) => node.status === "approved").length;
  const open = decisions.filter(
    (node) => node.status === "open" || node.status === "proposed" || node.status === "conflicted",
  ).length;
  const excluded = decisions.filter((node) => node.status === "excluded").length;
  const deferred = decisions.filter((node) => node.status === "deferred").length;
  const stated = decisions.filter((node) => node.status === "stated").length;
  const suggestions = templateSuggestions(project).filter((item) => !dismissed.includes(item.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <span className="chip">{decisions.length} decisions</span>
          <span className="chip border-confirmed/25 text-confirmed">{approved} approved</span>
          <span className="chip">{stated} stated</span>
          <span className="chip">{open} open</span>
          <span className="chip">{deferred} deferred</span>
          <span className="chip">{excluded} excluded</span>
          <span className="chip">{suggestions.length} suggestions</span>
        </div>
        <Button variant="secondary" onClick={() => setStage("graph")}>
          Open the graph
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <ul className="space-y-2.5">
        {decisions.map((node) => {
          const evidence = node.evidence?.status ?? "none";
          const canApprove = node.status !== "approved" && node.status !== "excluded" && node.status !== "deferred";
          return (
            <li key={node.id} className="panel">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-base font-bold">{node.title}</h3>
                    <ScopeStatusBadge status={node.status} />
                    <OriginBadge origin={node.origin} />
                    <EvidenceBadge status={evidence} />
                    {node.support && <SupportBadge level={node.support} source={node.supportSource} />}
                    {node.refinement && <span className="chip border-cobalt/25 text-cobalt">Refines stated wording</span>}
                    {node.normalised && <span className="chip">Date: {node.normalised}</span>}
                    {isManualExclusion(node) && (
                      <span className="chip border-missing/25 text-missing">Excluded by you</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/70">{node.detail}</p>
                  {node.evidence ? (
                    <blockquote className="mt-2 border-l-2 border-cobalt/40 pl-3 text-xs italic leading-relaxed text-ink/70">
                      “{node.evidence.quote}”
                    </blockquote>
                  ) : (
                    <p className="mt-2 text-xs font-semibold text-ink/70">
                      No quote. This is an assumption or template item until you confirm it.
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {canApprove && (
                    <Button onClick={() => approve(node.id)} className="px-3 py-1.5 text-xs">
                      <Check className="size-3.5" aria-hidden="true" />
                      Approve
                    </Button>
                  )}
                  {node.status !== "excluded" && (
                    <Button variant="ghost" onClick={() => setStatus(node.id, "excluded")} className="text-xs">
                      <CircleSlash className="size-3.5" aria-hidden="true" />
                      Exclude
                    </Button>
                  )}
                  {node.status !== "deferred" && node.status !== "excluded" && node.status !== "approved" && (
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
                  <Button variant="ghost" onClick={() => setStage("graph")} className="text-xs">
                    <PencilLine className="size-3.5" aria-hidden="true" />
                    Edit in graph
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <section className="panel" aria-label="Suggested questions">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <Sparkles className="size-4 text-cobalt" aria-hidden="true" />
              Suggested questions — not yet requested by client
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink/70">
              These questions come from the decision library, not from the client&apos;s words. They are not scope
              until you ask the client and record an answer.
            </p>
          </div>
          <span className="chip">{suggestions.length} left</span>
        </div>
        {suggestions.length === 0 ? (
          <p className="mt-3 text-xs text-ink/70">No template suggestions remain. You dismissed them all.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {suggestions.map((item) => (
              <li key={item.id} className="rounded-xl border border-ink/10 bg-fog px-3 py-2">
                <p className="text-xs font-bold">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink/70">{item.question}</p>
                <button
                  type="button"
                  onClick={() => dismissSuggestion(item.id)}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-ink/60 hover:text-ink"
                  aria-label={`Dismiss suggestion: ${item.title}`}
                >
                  <X className="size-3" aria-hidden="true" />
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs leading-relaxed text-ink/70">
        Approving promotes the item to agreed scope and writes your name and the time into its history. An inferred item
        is never counted as agreed scope, even if the wording sounds definite. Deferring keeps an item out of the way
        without approving or excluding it. A manual exclusion is kept when a later client reply mentions the same topic.
      </p>
    </div>
  );
}
