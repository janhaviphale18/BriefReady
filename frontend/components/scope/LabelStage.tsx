"use client";

import { ArrowRight, Check, CircleSlash, Clock, PencilLine, Sparkles, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CountChips } from "@/components/scope/CountChips";
import { EvidenceBadge, OriginBadge, ScopeStatusBadge, SupportBadge } from "@/components/scope/ScopeBadges";
import { canApproveNode } from "@/lib/scope/evidence";
import { isManualExclusion } from "@/lib/scope/exclusions";
import type { ScopeNode } from "@/lib/scope/model";
import { templateSuggestions } from "@/lib/scope/suggestions";
import { useScopeStore } from "@/lib/scope/store";

const labelKeys = [
  "decisions",
  "clientBacked",
  "approved",
  "stated",
  "openDecisions",
  "deferrals",
  "exclusions",
  "suggestions",
] as const;

function categoryLabel(node: ScopeNode): string {
  if (!node.decisionKey) return "Other";
  return node.decisionKey.replace(/[-_]+/g, " ").replace(/^./, (letter) => letter.toUpperCase());
}

export function LabelStage() {
  const project = useScopeStore((state) => state.project);
  const approve = useScopeStore((state) => state.approve);
  const setStatus = useScopeStore((state) => state.setStatus);
  const setStage = useScopeStore((state) => state.setStage);
  const dismissed = useScopeStore((state) => state.dismissedSuggestions);
  const dismissSuggestion = useScopeStore((state) => state.dismissSuggestion);

  if (!project) return null;
  const decisions = project.nodes.filter((node) => node.type === "decision");
  const suggestions = templateSuggestions(project).filter((item) => !dismissed.includes(item.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CountChips project={project} keys={[...labelKeys]} />
        <Button variant="secondary" onClick={() => setStage("graph")}>
          Open the graph
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <p className="rounded-xl border border-ink/10 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-ink/70">
        Three separate levels: <strong className="text-ink">Quote found</strong> means the exact words exist in the
        client message; <strong className="text-ink">Supports the claim (AI-checked)</strong> is one batched check of
        the claim against that quote; <strong className="text-ink">Confirmed by you</strong> is your explicit approval.
        They are never the same thing.
      </p>

      <ul className="space-y-2.5">
        {decisions.map((node) => {
          const evidence = node.evidence?.status ?? "none";
          const check = canApproveNode(node);
          const showApprove = node.status !== "approved" && node.status !== "excluded" && node.status !== "deferred";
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
                    <span className="chip">{categoryLabel(node)}</span>
                    {node.refinement && <span className="chip border-cobalt/25 text-cobalt">Refines stated wording</span>}
                    {node.normalised && <span className="chip">Normalised: {node.normalised}</span>}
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
                      No quote. This is an assumption until you confirm it explicitly.
                    </p>
                  )}
                  {node.supportReason && (
                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink/70">
                      Check reason: {node.supportReason}
                      {node.supportUncovered ? ` Uncovered: ${node.supportUncovered}` : ""}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {showApprove && (
                    <Button
                      onClick={() => approve(node.id)}
                      disabled={!check.ok}
                      title={check.ok ? "Confirm this item as agreed scope." : check.reason}
                      className="px-3 py-1.5 text-xs"
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                      Confirm
                    </Button>
                  )}
                  {node.status !== "excluded" && node.status !== "approved" && (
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
                    Inspect in graph
                  </Button>
                </div>
              </div>
              {showApprove && !check.ok && (
                <p className="mt-2 rounded-lg border border-unclear/25 bg-unclear/5 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-unclear">
                  Cannot confirm yet: {check.reason}
                </p>
              )}
            </li>
          );
        })}
        {decisions.length === 0 && (
          <li className="panel text-sm text-ink/70">No claims were extracted. Edit the request or add wording manually.</li>
        )}
      </ul>

      <details className="panel" aria-label="Template suggestions">
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm font-bold">
          <span className="flex items-center gap-1.5">
            <Sparkles className="size-4 text-cobalt" aria-hidden="true" />
            Template suggestions ({suggestions.length}) — separate from scope
          </span>
          <span className="text-[11px] font-semibold text-ink/70">Collapsed · never nodes, counts or receipt lines</span>
        </summary>
        <p className="mt-2 text-xs leading-relaxed text-ink/70">
          These questions come from the decision library, not from the client&apos;s words. Dismissing one only hides
          the suggestion. Suggestions never create nodes, never affect counts and never appear in the receipt.
        </p>
        {suggestions.length === 0 ? (
          <p className="mt-3 text-xs text-ink/70">No template suggestions remain. They were dismissed or already covered by a client claim.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {suggestions.map((item) => (
              <li key={item.id} className="rounded-xl border border-ink/10 bg-fog px-3 py-2">
                <p className="text-xs font-bold">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink/70">{item.question}</p>
                <button
                  type="button"
                  onClick={() => dismissSuggestion(item.id)}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-ink/70 hover:text-ink"
                  aria-label={`Dismiss suggestion: ${item.title}`}
                >
                  <X className="size-3" aria-hidden="true" />
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        )}
      </details>

      <p className="text-xs leading-relaxed text-ink/70">
        Confirming writes your name and the local time into the item&apos;s history. An inferred item needs an explicit
        edit before confirmation. Excluding or deferring affects only that one item, never its category. A manual
        exclusion stays in place when a later client reply mentions the same topic.
      </p>
    </div>
  );
}
