"use client";

import { ClipboardPaste, Sparkles, UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { samples } from "@/lib/samples";
import { useScopeStore } from "@/lib/scope/store";

export function PasteStage() {
  const draftRequest = useScopeStore((state) => state.draftRequest);
  const displayName = useScopeStore((state) => state.displayName);
  const analysing = useScopeStore((state) => state.analysing);
  const setDraftRequest = useScopeStore((state) => state.setDraftRequest);
  const setDisplayName = useScopeStore((state) => state.setDisplayName);
  const analyse = useScopeStore((state) => state.analyse);
  const startGuidedExample = useScopeStore((state) => state.startGuidedExample);

  const tooShort = draftRequest.trim().length < 20;
  const tooLong = draftRequest.length > 20000;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
      <section className="panel">
        <label htmlFor="scope-request" className="flex items-center gap-2 text-sm font-bold">
          <ClipboardPaste className="size-4 text-cobalt" aria-hidden="true" />
          Paste the enquiry exactly as it arrived
        </label>
        <p className="mt-1 text-xs leading-relaxed text-ink/70">
          Keep the loose wording. Every quote later has to match this text character for character. Long emails are
          fine up to 20,000 characters.
        </p>
        <textarea
          id="scope-request"
          className="field mt-3 min-h-56 resize-y font-medium"
          value={draftRequest}
          onChange={(event) => setDraftRequest(event.target.value)}
          placeholder="I need a website for my studio. We should be live before the season. I will send photos."
          maxLength={20000}
          spellCheck
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className={`text-xs font-semibold ${tooLong ? "text-missing" : "text-ink/70"}`}>
            {draftRequest.length.toLocaleString()} / 20,000 characters
          </p>
          <Button onClick={() => void analyse()} disabled={analysing || tooShort || tooLong}>
            {analysing ? <Spinner label="Checking the request" /> : <Sparkles className="size-4" aria-hidden="true" />}
            {analysing ? "" : "Check the request"}
          </Button>
        </div>
        <p className="mt-2 text-xs text-ink/70">
          {tooShort
            ? "Add at least 20 characters so there is something to check."
            : "Nothing is approved automatically. Every item waits for your decision."}
        </p>
      </section>

      <aside className="space-y-4">
        <section className="panel border-cobalt/25 bg-cobalt/5">
          <h3 className="text-sm font-bold">Guided example</h3>
          <p className="mt-1 text-xs leading-relaxed text-ink/70">
            Load a ready bakery project and walk the stages left to right: label, graph search, two-plan compare, reply,
            baseline and drift. Undo, redo and evidence mode are in the header and graph.
          </p>
          <Button onClick={() => void startGuidedExample()} disabled={analysing} className="mt-3 w-full">
            {analysing ? <Spinner label="Loading the guided example" /> : <Sparkles className="size-4" aria-hidden="true" />}
            {analysing ? "" : "Start guided example"}
          </Button>
        </section>

        <section className="panel">
          <h3 className="text-sm font-bold">Try a sample</h3>
          <p className="mt-1 text-xs leading-relaxed text-ink/70">
            Samples are labelled in the result. A rules result is not an AI call on your words.
          </p>
          <div className="mt-3 grid gap-2">
            {samples.map((sample) => (
              <button
                key={sample.key}
                type="button"
                onClick={() => setDraftRequest(sample.text)}
                className="rounded-xl border border-ink/15 bg-white px-3 py-2 text-left transition hover:border-cobalt/40 hover:bg-cobalt/5"
              >
                <span className="block text-sm font-bold">{sample.label}</span>
                <span className="block text-xs text-ink/70">{sample.description}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel">
          <label htmlFor="scope-display-name" className="flex items-center gap-2 text-sm font-bold">
            <UserRound className="size-4 text-cobalt" aria-hidden="true" />
            Approval name
          </label>
          <p className="mt-1 text-xs leading-relaxed text-ink/70">
            Optional. Stored only in this browser and written into approval history. Leave blank for “This browser”.
          </p>
          <input
            id="scope-display-name"
            className="field-sm mt-2"
            value={displayName === "This browser" ? "" : displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="This browser"
            maxLength={80}
            autoComplete="name"
          />
        </section>

        <section className="rounded-2xl border border-ink/10 bg-fog p-4 text-xs leading-relaxed text-ink/70">
          <p className="font-bold text-ink">What this stage does not do</p>
          <p className="mt-1">
            BriefReady analyses the website scope in the text. It does not model internal business systems such as
            accounting, stock or staff rota software, and it cannot see attachments.
          </p>
        </section>
      </aside>
    </div>
  );
}
