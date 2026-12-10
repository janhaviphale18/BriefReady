"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Copy, ExternalLink, GitFork, MessageCircleQuestion, Split } from "lucide-react";
import { useWorkspaceStore } from "@/lib/store";
import { copyText, whatsappUrl } from "@/lib/format";
import { decisionFor } from "@/lib/decisions";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ForkPreview } from "./ForkPreview";
import { Button } from "@/components/ui/Button";

function buildClientMessage(
  request: string,
  cards: ReturnType<typeof useWorkspaceStore.getState>["forks"],
  questions: ReturnType<typeof useWorkspaceStore.getState>["questions"],
): string {
  const topQuestions = questions.slice(0, 5);
  const lines: string[] = [
    "Hi — before I build this, I need to settle a few points in your request.",
    "",
    `Your request: “${request.trim()}”`,
    "",
  ];
  if (cards.length > 0) {
    lines.push("The words allow more than one build:");
    lines.push("");
    cards.forEach((card, index) => {
      const optionA = card.options[0];
      const optionB = card.options[1];
      lines.push(`${index + 1}. ${decisionFor(card.decisionKey).title}`);
      lines.push(`A) ${optionA.title}: ${optionA.summary}`);
      lines.push(`B) ${optionB.title}: ${optionB.summary}`);
      lines.push("Which one matches what you mean?");
      lines.push("");
    });
  }
  if (topQuestions.length > 0) {
    lines.push("I also need a clear answer on:");
    topQuestions.forEach((question, index) => {
      lines.push(`${index + 1}. ${question.text}`);
    });
    lines.push("");
  }
  lines.push("Please reply in full sentences. A yes on its own does not tell me which build you mean.");
  return lines.join("\n");
}

export function ForkStep() {
  const request = useWorkspaceStore((state) => state.request);
  const forks = useWorkspaceStore((state) => state.forks);
  const questions = useWorkspaceStore((state) => state.questions);
  const setStep = useWorkspaceStore((state) => state.setStep);
  const [feedback, setFeedback] = useState("");
  const [showMessage, setShowMessage] = useState(false);
  const message = useMemo(() => buildClientMessage(request, forks, questions), [request, forks, questions]);

  async function copyMessage() {
    const copied = await copyText(message);
    setFeedback(copied ? "Client message copied." : "Copy failed. Open the preview and copy it by hand.");
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Step 3 of 5</p>
        <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Two builds the words both allow.</h2>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink/65">
          Each hole is one undecided thing. Show the client the difference before either version becomes work.
        </p>
      </div>

      {forks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center">
          <Split className="mx-auto size-8 text-ink/30" aria-hidden="true" />
          <p className="mt-3 font-display text-xl font-bold">No loopholes left in the top decisions.</p>
          <p className="mt-1 text-sm text-ink/55">Move to the client reply or take the receipt.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button variant="secondary" onClick={() => setStep(3)}>
              Add client reply
            </Button>
            <Button onClick={() => setStep(4)}>View receipt</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {forks.map((card, index) => {
            const decision = decisionFor(card.decisionKey);
            return (
              <section key={card.decisionKey} className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-cobalt/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-cobalt">
                        <GitFork className="size-3.5" aria-hidden="true" />
                        Loophole {index + 1}
                      </span>
                      <StatusBadge status={index === 0 ? "Unclear" : "Missing"} subtle />
                    </div>
                    <h3 className="mt-2 text-xl font-bold">{decision.title}</h3>
                    <p className="mt-0.5 text-sm text-ink/60">{card.question}</p>
                  </div>
                  <span className="chip">Differs on: {decision.short}</span>
                </div>

                <div className="relative mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="pointer-events-none absolute left-1/2 top-0 z-10 hidden -translate-x-1/2 rounded-full border border-ink/15 bg-white px-2 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-ink/50 sm:block">
                    same words
                  </div>
                  {card.options.map((option) => (
                    <div key={option.id} className="rounded-xl border border-ink/10 bg-fog p-3">
                      <div className="mb-2 flex items-start gap-2">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink font-display text-sm font-extrabold text-white">
                          {option.id.toUpperCase()}
                        </span>
                        <div>
                          <p className="text-sm font-bold">{option.title}</p>
                          <p className="text-xs leading-relaxed text-ink/60">{option.summary}</p>
                        </div>
                      </div>
                      <ForkPreview option={option} label={option.id.toUpperCase() as "A" | "B"} />
                      <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink/55">
                        <span className="mt-0.5 font-bold text-ink/75">Work:</span>
                        {option.workImpact}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <section className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5" aria-labelledby="questions-heading">
        <div className="flex items-start gap-2.5">
          <MessageCircleQuestion className="mt-0.5 size-5 shrink-0 text-cobalt" aria-hidden="true" />
          <div>
            <h3 id="questions-heading" className="text-xl font-bold">
              Questions to send
            </h3>
            <p className="text-xs text-ink/55">Ranked by what will cause the most rework if it stays silent.</p>
          </div>
        </div>
        <ol className="mt-3 space-y-2">
          {questions.slice(0, 5).map((question) => (
            <li key={question.id} className="flex gap-3 rounded-lg bg-fog px-3 py-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white text-xs font-extrabold text-ink/60">
                {question.rank}
              </span>
              <div>
                <p className="text-sm font-medium leading-snug">{question.text}</p>
                <p className="text-[11px] text-ink/45">{question.reason}</p>
              </div>
            </li>
          ))}
          {questions.length === 0 && <li className="text-sm text-ink/55">No open questions.</li>}
        </ol>
      </section>

      <section className="rounded-2xl border border-cobalt/20 bg-cobalt/5 p-4 sm:p-5">
        <h3 className="text-lg font-bold">One plain-language message</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink/60">
          Includes the top {Math.min(3, forks.length)} forks and {Math.min(5, questions.length)} questions. No jargon,
          no scores, no invented facts.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={copyMessage}>
            <Copy className="size-4" aria-hidden="true" />
            Copy client message
          </Button>
          <a
            className="btn-secondary"
            href={whatsappUrl(message)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="size-4" aria-hidden="true" />
            Open in WhatsApp
          </a>
          <Button variant="ghost" onClick={() => setShowMessage((value) => !value)}>
            {showMessage ? "Hide preview" : "Preview message"}
          </Button>
        </div>
        {showMessage && (
          <textarea
            className="field mt-3 min-h-52 font-mono text-xs"
            readOnly
            value={message}
            aria-label="Client message preview"
          />
        )}
        {feedback && (
          <p role="status" className="mt-2 text-xs font-semibold text-ink/70">
            {feedback}
          </p>
        )}
      </section>

      <div className="flex justify-end">
        <Button onClick={() => setStep(3)}>
          Add the client reply
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
