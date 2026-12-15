"use client";

import { ArrowRight, Check, CircleSlash, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EvidenceBadge, OriginBadge, ScopeStatusBadge } from "@/components/scope/ScopeBadges";
import { decisionTemplates } from "@/lib/scope/templates";
import type { ScopeNode } from "@/lib/scope/model";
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

  if (!project) return null;
  const decisions = project.nodes.filter((node) => node.type === "decision").sort((a, b) => decisionRank(a) - decisionRank(b));
  const approved = decisions.filter((node) => node.status === "approved").length;
  const open = decisions.filter((node) => node.status === "open" || node.status === "conflicted").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <span className="chip">{decisions.length} decisions</span>
          <span className="chip">{approved} approved</span>
          <span className="chip">{open} open</span>
          <span className="chip">{project.nodes.filter((node) => node.origin === "template").length} template-derived</span>
        </div>
        <Button variant="secondary" onClick={() => setStage("graph")}>
          Open the graph
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <ul className="space-y-2.5">
        {decisions.map((node) => {
          const evidence = node.evidence?.status ?? "none";
          const canApprove = node.status !== "approved" && node.status !== "excluded";
          return (
            <li key={node.id} className="panel">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-base font-bold">{node.title}</h3>
                    <ScopeStatusBadge status={node.status} />
                    <OriginBadge origin={node.origin} />
                    <EvidenceBadge status={evidence} />
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/70">{node.detail}</p>
                  {node.evidence ? (
                    <blockquote className="mt-2 border-l-2 border-cobalt/40 pl-3 text-xs italic leading-relaxed text-ink/55">
                      “{node.evidence.quote}”
                    </blockquote>
                  ) : (
                    <p className="mt-2 text-xs font-semibold text-ink/45">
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

      <p className="text-xs leading-relaxed text-ink/50">
        Approving promotes the item to agreed scope and writes your name and the time into its history. An inferred item
        is never counted as agreed scope, even if the wording sounds definite.
      </p>
    </div>
  );
}
