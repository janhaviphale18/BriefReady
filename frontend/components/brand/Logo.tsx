import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 rounded-lg font-display text-lg font-extrabold tracking-[-0.04em] text-ink"
      aria-label="BriefReady home"
    >
      <span className="grid size-8 place-items-center rounded-lg bg-ink text-white">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M7 3v5.5c0 2.2 2 3.1 2 5.3V21" strokeLinecap="round" />
          <path d="M7 3v5.5c0 2.2-2 3.1-2 5.3" strokeLinecap="round" opacity="0.55" />
          <path d="M17 3v4.5c0 2-2 3-2 5V21" strokeLinecap="round" opacity="0.55" />
          <path d="M17 3v4.5c0 2 2 3 2 5" strokeLinecap="round" opacity="0.75" />
        </svg>
      </span>
      {!compact && (
        <span>
          Brief<span className="text-cobalt">Ready</span>
        </span>
      )}
    </Link>
  );
}
