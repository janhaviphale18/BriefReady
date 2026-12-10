"use client";

import { useMemo, useState } from "react";
import { Highlighter, Lock, Quote, Sparkles, Wand2 } from "lucide-react";
import { annotate, buildQuoteIntervals, buildVagueIntervals } from "@/lib/quotes";
import type { Requirement, VagueTerm } from "@/lib/types";

interface RequestPanelProps {
  request: string;
  requirements: Requirement[];
  vagueTerms: VagueTerm[];
  activeQuote: string | null;
  step: number;
  analysing: boolean;
  onRequestChange: (value: string) => void;
  onAnalyse: () => void;
}

export function RequestPanel({
  request,
  requirements,
  vagueTerms,
  activeQuote,
  step,
  analysing,
  onRequestChange,
  onAnalyse,
}: RequestPanelProps) {
  const [activeVague, setActiveVague] = useState<string | null>(null);
  const quotes = useMemo(
    () =>
      buildQuoteIntervals(
        request,
        requirements.filter((requirement) => requirement.quote).map((requirement) => ({
          id: requirement.id,
          quote: requirement.quote,
        })),
        activeQuote,
      ),
    [request, requirements, activeQuote],
  );
  const vague = useMemo(() => buildVagueIntervals(request, vagueTerms), [request, vagueTerms]);
  const segments = useMemo(() => annotate(request, quotes, vague), [request, quotes, vague]);
  const activeTerm = vagueTerms.find((term) => term.id === activeVague) ?? null;
  const remaining = 4000 - request.length;
  const tooShort = request.trim().length < 20;

  if (step === 0) {
    return (
      <section className="panel flex flex-col gap-4" aria-labelledby="request-heading">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">
              <Wand2 className="size-3.5" aria-hidden="true" />
              Paste
            </p>
            <h2 id="request-heading" className="mt-1.5 text-2xl font-extrabold">
              The client&apos;s words
            </h2>
          </div>
          <span className="chip">English · 20–4000</span>
        </div>
        <label className="sr-only" htmlFor="client-request">
          Client request
        </label>
        <textarea
          id="client-request"
          className="field min-h-64 resize-y font-medium leading-relaxed"
          aria-describedby="request-privacy request-counter"
          value={request}
          maxLength={4000}
          onChange={(event) => onRequestChange(event.target.value)}
          placeholder="Paste the client's message exactly as they sent it."
          rows={12}
          disabled={analysing}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span id="request-counter" className={remaining < 200 ? "font-semibold text-unclear" : "text-ink/55"}>
            {request.length} / 4000 characters
          </span>
          {tooShort && request.length > 0 && <span className="text-missing">At least 20 characters</span>}
        </div>
        <div className="rounded-xl border border-ink/10 bg-fog p-3">
          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-ink/60" id="request-privacy">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            Your text is sent to Google Gemini or Groq only when you press check. Don&apos;t paste confidential or personal details.
          </p>
        </div>
        <button
          className="btn-primary w-full py-3 text-base"
          onClick={onAnalyse}
          disabled={analysing || tooShort || request.length > 4000}
          aria-busy={analysing}
        >
          {analysing ? (
            <>
              <Sparkles className="size-4 motion-safe:animate-pulse" aria-hidden="true" />
              Reading the request…
            </>
          ) : (
            <>
              Check the request
              <Sparkles className="size-4" aria-hidden="true" />
            </>
          )}
        </button>
        <p className="text-center text-[11px] text-ink/45">
          AI proposes. Code checks every quote. You approve every change.
        </p>
      </section>
    );
  }

  return (
    <section className="panel" aria-labelledby="request-heading">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="eyebrow">
            <Quote className="size-3.5" aria-hidden="true" />
            Original request
          </p>
          <h2 id="request-heading" className="mt-1.5 text-xl font-extrabold">
            Unchanged, always visible
          </h2>
        </div>
        <span className="chip">
          <Lock className="size-3" aria-hidden="true" />
          {request.trim().split(/\s+/).length} words
        </span>
      </div>
      <div className="scroll-thin max-h-52 overflow-y-auto rounded-xl border border-ink/10 bg-fog p-3.5 text-[15px] leading-[1.85] sm:max-h-72 lg:max-h-[52vh]">
        <p>
          {segments.map((segment, index) => {
            const hasActive = segment.quotes.some((quote) => quote.active);
            const hasQuote = segment.quotes.length > 0;
            const hasVague = segment.vague.length > 0;
            const quoteClass = hasActive ? "request-quote-active" : "request-quote";
            if (hasQuote && hasVague) {
              return (
                <span key={index} className={quoteClass}>
                  <span
                    role="note"
                    tabIndex={0}
                    aria-label={`Unclear word: ${segment.vague.map((term) => term.phrase).join(", ")}`}
                    className="request-vague"
                    onMouseEnter={() => setActiveVague(segment.vague[0]?.id ?? null)}
                    onFocus={() => setActiveVague(segment.vague[0]?.id ?? null)}
                  >
                    {segment.text}
                  </span>
                </span>
              );
            }
            if (hasQuote) {
              return (
                <span key={index} className={quoteClass}>
                  {segment.text}
                </span>
              );
            }
            if (hasVague) {
              return (
                <span
                  key={index}
                  role="note"
                  tabIndex={0}
                  aria-label={`Unclear word: ${segment.vague.map((term) => term.phrase).join(", ")}`}
                  className="request-vague"
                  onMouseEnter={() => setActiveVague(segment.vague[0]?.id ?? null)}
                  onFocus={() => setActiveVague(segment.vague[0]?.id ?? null)}
                >
                  {segment.text}
                </span>
              );
            }
            return <span key={index}>{segment.text}</span>;
          })}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink/55">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-5 rounded-[2px] bg-cobalt/20" aria-hidden="true" />
          Exact quote
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block border-b-2 border-dotted border-unclear pb-0.5 leading-none" aria-hidden="true">
            soon
          </span>
          Vague word
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Highlighter className="size-3" aria-hidden="true" />
          Hover a label to find its quote
        </span>
      </div>
      {vagueTerms.length > 0 && (
        <div className="mt-3 border-t border-dashed border-ink/15 pt-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">Words doing too much work</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {vagueTerms.map((term) => (
              <button
                key={term.id}
                type="button"
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  activeVague === term.id
                    ? "border-unclear bg-unclear text-white"
                    : "border-unclear/25 bg-unclear/5 text-unclear hover:bg-unclear/10"
                }`}
                onMouseEnter={() => setActiveVague(term.id)}
                onFocus={() => setActiveVague(term.id)}
                onClick={() => setActiveVague(activeVague === term.id ? null : term.id)}
                aria-pressed={activeVague === term.id}
              >
                {term.phrase}
              </button>
            ))}
          </div>
          <div className="mt-2 min-h-10 rounded-lg bg-unclear/5 px-3 py-2 text-xs leading-relaxed text-unclear" role="status">
            {activeTerm ? (
              <>
                <strong>“{activeTerm.phrase}”</strong> — {activeTerm.explanation}
              </>
            ) : (
              "Hover or focus a dotted word to see why it is ambiguous."
            )}
          </div>
        </div>
      )}
    </section>
  );
}
