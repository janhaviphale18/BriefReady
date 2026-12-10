import type { ReactNode } from "react";

export function SectionHeading({
  eyebrow,
  title,
  description,
  as: Tag = "h2",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  as?: "h1" | "h2";
}) {
  return (
    <div className="space-y-2.5">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <Tag className="text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">{title}</Tag>
      {description && <p className="max-w-2xl text-[15px] leading-relaxed text-ink/65">{description}</p>}
    </div>
  );
}

const tones = {
  ink: "text-ink",
  confirmed: "text-confirmed",
  unclear: "text-unclear",
  missing: "text-missing",
};

export function Stat({
  label,
  value,
  tone = "ink",
}: {
  label: string;
  value: ReactNode;
  tone?: keyof typeof tones;
}) {
  return (
    <div className="rounded-xl border border-ink/10 bg-white px-3.5 py-3">
      <p className={`font-display text-2xl font-extrabold tracking-[-0.04em] ${tones[tone]}`}>{value}</p>
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/50">{label}</p>
    </div>
  );
}
