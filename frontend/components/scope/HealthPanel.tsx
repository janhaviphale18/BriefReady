"use client";

import { CircleAlert, ShieldCheck } from "lucide-react";
import { evidenceCounts } from "@/lib/scope/build";
import { graphHealth } from "@/lib/scope/graphHealth";
import type { Project } from "@/lib/scope/model";

const issueLabels: Record<string, string> = {
  duplicate_node: "Duplicate node",
  duplicate_edge: "Duplicate relation",
  edge_missing_node: "Relation points nowhere",
  self_edge: "Node relates to itself",
  depends_on_cycle: "Dependency loop",
  client_without_evidence: "Client claim without a quote",
  approved_without_support: "Approval without support",
  approved_inferred: "Inference approved as scope",
  deliverable_without_producer: "Deliverable has no owner",
  produces_excluded: "Excluded work still produced",
};

export function HealthPanel({ project }: { project: Project }) {
  const health = graphHealth(project);
  const evidence = evidenceCounts(project);
  const stats: Array<[string, number, string]> = [
    ["Nodes", health.totalNodes, "ink"],
    ["Approved scope", health.approvedScope, "confirmed"],
    ["Open decisions", health.openDecisions, health.openDecisions > 0 ? "unclear" : "ink"],
    ["Unsupported approvals", health.unsupportedApproved, health.unsupportedApproved > 0 ? "missing" : "ink"],
    ["Inferred, awaiting you", health.inferredAwaitingApproval, health.inferredAwaitingApproval > 0 ? "unclear" : "ink"],
    ["Blocked deliverables", health.blockedDeliverables, health.blockedDeliverables > 0 ? "missing" : "ink"],
    ["Quotes verified", evidence.verified, "confirmed"],
    ["Quotes unverified", evidence.unverified, evidence.unverified > 0 ? "missing" : "ink"],
  ];

  return (
    <section className="panel space-y-3" aria-label="Graph health">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-4 text-cobalt" aria-hidden="true" />
        <h3 className="text-sm font-bold">Graph health</h3>
      </div>
      <dl className="grid grid-cols-2 gap-1.5">
        {stats.map(([label, value, tone]) => (
          <div key={label} className="rounded-lg border border-ink/10 bg-fog px-2.5 py-2">
            <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink/45">{label}</dt>
            <dd className={`font-display text-xl font-extrabold ${tone === "missing" ? "text-missing" : tone === "unclear" ? "text-unclear" : tone === "confirmed" ? "text-confirmed" : ""}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {health.issues.length === 0 ? (
        <p className="rounded-lg border border-confirmed/20 bg-confirmed/5 px-3 py-2 text-xs font-semibold text-confirmed">
          No structural problems found.
        </p>
      ) : (
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold text-missing">
            <CircleAlert className="size-4" aria-hidden="true" />
            {health.issues.length} problem{health.issues.length === 1 ? "" : "s"} to clear
          </p>
          <ul className="mt-1.5 space-y-1">
            {health.issues.slice(0, 6).map((issue, index) => (
              <li key={`${issue.code}-${index}`} className="rounded-lg border border-missing/15 bg-missing/5 px-2.5 py-1.5 text-[11px] leading-relaxed text-ink/70">
                <span className="font-bold text-missing">{issueLabels[issue.code] ?? issue.code}</span>
                {" · "}
                {issue.message}
              </li>
            ))}
          </ul>
          {health.issues.length > 6 && (
            <p className="mt-1 text-[11px] text-ink/45">Plus {health.issues.length - 6} more.</p>
          )}
        </div>
      )}
    </section>
  );
}
