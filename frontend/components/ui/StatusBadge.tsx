import { Ban, CheckCircle2, CircleAlert, CircleDashed } from "lucide-react";
import type { Status } from "@/lib/types";

const config = {
  Confirmed: {
    icon: CheckCircle2,
    className: "border-confirmed/25 bg-confirmed/8 text-confirmed",
    short: "Settled",
  },
  Unclear: {
    icon: CircleAlert,
    className: "border-unclear/25 bg-unclear/8 text-unclear",
    short: "Open",
  },
  Missing: {
    icon: CircleDashed,
    className: "border-missing/25 bg-missing/8 text-missing",
    short: "Open",
  },
  Excluded: {
    icon: Ban,
    className: "border-ink/20 bg-ink/5 text-ink/70",
    short: "Settled",
  },
} satisfies Record<Status, { icon: typeof CheckCircle2; className: string; short: string }>;

export function statusTone(status: Status): string {
  return config[status].className;
}

export function StatusBadge({ status, subtle = false }: { status: Status; subtle?: boolean }) {
  const item = config[status];
  const Icon = item.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] ${
        subtle ? "border-ink/15 bg-white text-ink/70" : item.className
      }`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {status}
    </span>
  );
}

export function StatusDot({ status }: { status: Status }) {
  const item = config[status];
  const Icon = item.icon;
  return <Icon className={`size-4 ${item.className.split(" ").at(-1) ?? ""}`} aria-hidden="true" />;
}
