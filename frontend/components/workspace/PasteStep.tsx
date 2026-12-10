"use client";

import { ArrowRight, ClipboardPaste, FileText, ShieldCheck } from "lucide-react";
import { samples } from "@/lib/samples";
import { useWorkspaceStore } from "@/lib/store";

export function PasteStep() {
  const setRequest = useWorkspaceStore((state) => state.setRequest);
  const request = useWorkspaceStore((state) => state.request);
  const analysing = useWorkspaceStore((state) => state.analysing);

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Step 1 of 5</p>
        <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Start with their exact words.</h2>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink/65">
          Paste the message as it arrived. Do not tidy it. The loose phrase is the thing we are looking for.
        </p>
      </div>

      <div className="grid gap-3">
        <div className="flex items-start gap-3 rounded-xl border border-ink/10 bg-white p-3.5">
          <ClipboardPaste className="mt-0.5 size-5 shrink-0 text-cobalt" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Keep the original untouched</p>
            <p className="text-xs leading-relaxed text-ink/60">
              Every later step shows this same text. Quotes only count when they appear in it.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-ink/10 bg-white p-3.5">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-confirmed" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">No account, no database</p>
            <p className="text-xs leading-relaxed text-ink/60">
              Saved briefs stay in this browser. Only the check sends your text to the AI provider.
            </p>
          </div>
        </div>
      </div>

      <section aria-labelledby="samples-heading" className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">
              <FileText className="size-3.5" aria-hidden="true" />
              Three samples
            </p>
            <h3 id="samples-heading" className="mt-1.5 text-xl font-extrabold">
              Use a saved sample
            </h3>
          </div>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink/55">
          These three requests have a clearly labelled saved result. Everything else is checked live.
        </p>
        <div className="mt-3 space-y-2">
          {samples.map((sample) => (
            <button
              key={sample.key}
              type="button"
              disabled={analysing}
              onClick={() => setRequest(sample.text)}
              className={`group w-full rounded-xl border p-3 text-left transition disabled:opacity-50 ${
                request === sample.text
                  ? "border-cobalt bg-cobalt/5"
                  : "border-ink/10 bg-fog hover:border-cobalt/40 hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold">{sample.label}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cobalt">
                  {request === sample.text ? "Selected" : "Use sample"}
                  <ArrowRight className="size-3 transition group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-ink/55">{sample.description}</p>
            </button>
          ))}
        </div>
      </section>

      <div className="rounded-xl border border-cobalt/15 bg-cobalt/5 p-3.5 text-xs leading-relaxed text-ink/65">
        <strong className="text-ink">What happens next:</strong> label each decision, see the two builds the words allow,
        read the client reply, then take a receipt with blockers. The receipt is available immediately.
      </div>
    </div>
  );
}
