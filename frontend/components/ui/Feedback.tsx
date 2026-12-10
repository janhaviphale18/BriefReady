import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-missing/25 bg-missing/5 p-3.5 text-sm text-missing"
    >
      <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p className="flex-1 font-medium">{message}</p>
      <button className="rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wide" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}

export function Notice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-confirmed/25 bg-confirmed/5 p-3.5 text-sm text-confirmed"
    >
      <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p className="flex-1 font-medium">{message}</p>
      <button className="rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wide" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2" role="status">
      <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function SkeletonLines({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="space-y-2 rounded-xl border border-ink/10 bg-white p-4">
          <div className="h-3 w-1/3 rounded bg-ink/10" />
          <div className="h-3 w-4/5 rounded bg-ink/5" />
          <div className="h-3 w-2/3 rounded bg-ink/5" />
        </div>
      ))}
    </div>
  );
}
