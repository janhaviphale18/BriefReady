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

const structuralCodes = new Set([
  "duplicate_node",
  "duplicate_edge",
  "edge_missing_node",
  "self_edge",
  "depends_on_cycle",
  "deliverable_without_producer",
  "produces_excluded",
]);

export function HealthPanel({ project }: { project: Project }) {
  const health = graphHealth(project);
  const evidence = evidenceCounts(project);
  const structural = health.issues.filter((issue) => structuralCodes.has(issue.code));
  const semantic = health.issues.filter((issue) => !structuralCodes.has(issue.code));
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

  const groups: Array<[string, string, typeof structural]> = [
    [
      "Structure",
      structural.length === 0 ? "No broken links or duplicate nodes." : `${structural.length} structural problem${structural.length === 1 ? "" : "s"}.`,
      structural,
    ],
    [
      "Meaning",
      semantic.length === 0 ? "Every client claim has a quote and every approval has support." : `${semantic.length} meaning problem${semantic.length === 1 ? "" : "s"}.`,
      semantic,
    ],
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
            <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink/70">{label}</dt>
            <dd className={`font-display text-xl font-extrabold ${tone === "missing" ? "text-missing" : tone === "unclear" ? "text-unclear" : tone === "confirmed" ? "text-confirmed" : ""}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {groups.map(([title, summary, issues]) => (
        <div key={title}>
          <p className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="flex items-center gap-1.5">
              {issues.length === 0 ? (
                <ShieldCheck className="size-3.5 text-confirmed" aria-hidden="true" />
              ) : (
                <CircleAlert className="size-3.5 text-missing" aria-hidden="true" />
              )}
              {title}
            </span>
            <span className={issues.length === 0 ? "text-confirmed" : "text-missing"}>{issues.length}</span>
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink/70">{summary}</p>
          {issues.length > 0 && (
            <ul className="mt-1.5 space-y-1">
              {issues.slice(0, 4).map((issue, index) => (
                <li key={`${issue.code}-${index}`} className="rounded-lg border border-missing/15 bg-missing/5 px-2.5 py-1.5 text-[11px] leading-relaxed text-ink/70">
                  <span className="font-bold text-missing">{issueLabels[issue.code] ?? issue.code}</span>
                  {" · "}
                  {issue.message}
                </li>
              ))}
              {issues.length > 4 && (
                <li className="text-[11px] text-ink/70">Plus {issues.length - 4} more.</li>
              )}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}
