import { Ban, CheckCircle2, CircleAlert, CircleDashed, CircleDot, Flag, Quote, Sparkles } from "lucide-react";
import type { NodeOrigin, NodeStatus, NodeType } from "@/lib/scope/model";
import type { SupportLevel, SupportSource } from "@/lib/types";

export const scopeStatusMeta: Record<
  NodeStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  stated: { label: "Stated", className: "border-confirmed/25 bg-confirmed/8 text-confirmed", icon: CircleDot },
  open: { label: "Open", className: "border-unclear/25 bg-unclear/8 text-unclear", icon: CircleAlert },
  proposed: { label: "Proposed", className: "border-cobalt/25 bg-cobalt/8 text-cobalt", icon: CircleDashed },
  approved: { label: "Approved", className: "border-confirmed/30 bg-confirmed/10 text-confirmed", icon: CheckCircle2 },
  excluded: { label: "Excluded", className: "border-ink/20 bg-ink/5 text-ink/70", icon: Ban },
  deferred: { label: "Deferred", className: "border-unclear/20 bg-white text-unclear", icon: CircleDashed },
  conflicted: { label: "Conflicted", className: "border-missing/30 bg-missing/8 text-missing", icon: CircleAlert },
};

export const originMeta: Record<NodeOrigin, { label: string; className: string; icon: typeof Quote }> = {
  client: { label: "Client wording", className: "border-confirmed/25 bg-white text-confirmed", icon: Quote },
  inferred: { label: "Inferred", className: "border-unclear/25 bg-white text-unclear", icon: Sparkles },
  freelancer: { label: "Your decision", className: "border-cobalt/25 bg-white text-cobalt", icon: Flag },
  template: { label: "Template", className: "border-ink/15 bg-white text-ink/70", icon: CircleDashed },
};

export const typeLabels: Record<NodeType, string> = {
  statement: "Statement",
  requirement: "Requirement",
  decision: "Decision",
  assumption: "Assumption",
  constraint: "Constraint",
  exclusion: "Exclusion",
  deliverable: "Deliverable",
  acceptance: "Acceptance test",
  question: "Question",
};

export function ScopeStatusBadge({ status }: { status: NodeStatus }) {
  const meta = scopeStatusMeta[status];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] ${meta.className}`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function OriginBadge({ origin }: { origin: NodeOrigin }) {
  const meta = originMeta[origin];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export const supportMeta: Record<SupportLevel, { label: string; className: string; icon: typeof CheckCircle2 }> = {
  supported: { label: "Supported", className: "border-confirmed/25 bg-confirmed/8 text-confirmed", icon: CheckCircle2 },
  unclear: { label: "Support unclear", className: "border-unclear/25 bg-unclear/8 text-unclear", icon: CircleAlert },
  contradicted: { label: "Contradicted", className: "border-missing/30 bg-missing/8 text-missing", icon: Ban },
  unchecked: { label: "Unchecked", className: "border-ink/20 bg-ink/5 text-ink/70", icon: CircleDashed },
};

export const supportSourceLabels: Record<SupportSource, string> = {
  ai: "AI check",
  rules: "Rule check",
  none: "No check",
};

export function SupportBadge({ level, source }: { level: SupportLevel; source?: SupportSource }) {
  const meta = supportMeta[level];
  const Icon = meta.icon;
  const sourceLabel = source ? supportSourceLabels[source] : "";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}
      title={sourceLabel || undefined}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {meta.label}
      {sourceLabel ? ` · ${sourceLabel}` : ""}
    </span>
  );
}

export function EvidenceBadge({ status }: { status: "verified" | "unverified" | "none" }) {
  const meta =
    status === "verified"
      ? { label: "Quote verified", className: "border-confirmed/25 bg-confirmed/8 text-confirmed" }
      : status === "unverified"
        ? { label: "Quote unverified", className: "border-missing/25 bg-missing/8 text-missing" }
        : { label: "No quote", className: "border-ink/20 bg-ink/5 text-ink/70" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.className}`}>
      <Quote className="size-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
