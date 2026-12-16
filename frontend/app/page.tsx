import Link from "next/link";
import {
  ArrowRight,
  ClipboardPaste,
  FileCheck2,
  GitFork,
  MessageSquare,
  Quote,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Tags,
} from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ForkSplit } from "@/components/landing/ForkSplit";
import { ScopeSection } from "@/components/landing/ScopeSection";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Status } from "@/lib/types";

const steps = [
  {
    title: "Paste",
    icon: ClipboardPaste,
    body: "Drop in the client's message exactly as it arrived. Keep the loose wording.",
  },
  {
    title: "Label",
    icon: Tags,
    body: "Every decision gets Confirmed, Unclear, Missing or Excluded, backed by an exact quote.",
  },
  {
    title: "Fork",
    icon: GitFork,
    body: "See the two builds the same words allow, with a plain preview of each.",
  },
  {
    title: "Reply",
    icon: MessageSquare,
    body: "Paste their answer. Each proposed change waits for your verdict.",
  },
  {
    title: "Receipt",
    icon: ReceiptText,
    body: "Take settled scope, open decisions, checklist blockers and an editable Markdown brief.",
  },
];

const exampleOutcomes: Array<{ title: string; status: Status; note: string }> = [
  { title: "Booking flow", status: "Unclear", note: "“book tables soon”" },
  { title: "Visual style", status: "Unclear", note: "“modern website”" },
  { title: "Launch date", status: "Unclear", note: "“soon”" },
  { title: "Content supplier", status: "Confirmed", note: "“We will provide the menu.”" },
  { title: "Online payment", status: "Missing", note: "not mentioned" },
  { title: "Pages", status: "Missing", note: "not mentioned" },
  { title: "Finish line", status: "Missing", note: "not mentioned" },
];

const promises = [
  {
    title: "Find the fork before it becomes work.",
    icon: GitFork,
    body: "One vague phrase can mean an enquiry form or a live booking engine. BriefReady shows both versions while the change is still free.",
  },
  {
    title: "A quote or it didn't happen.",
    icon: Quote,
    body: "AI proposes labels. Code checks that every quote exists in the client's words. Hedged or negated wording stays open. You approve every change.",
  },
  {
    title: "Leave with a receipt.",
    icon: FileCheck2,
    body: "The brief separates agreed scope from open decisions and names what each open decision holds up. Copy it, print it or download the Markdown.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader>
        <Link href="/briefs" className="hidden text-xs font-semibold text-ink/70 hover:text-ink sm:inline-flex">
          My briefs
        </Link>
        <Link href="/workspace" className="btn-primary px-4 py-2 text-xs">
          Open workspace
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </SiteHeader>

      <main>
        <section className="relative overflow-hidden border-b border-ink/10 bg-mist">
          <div className="grid-paper pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-7xl gap-9 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-16">
            <div>
              <p className="eyebrow">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Scope before work
              </p>
              <h1 className="mt-3 text-5xl font-extrabold leading-[0.98] tracking-[-0.05em] sm:text-6xl lg:text-7xl">
                The client asked for a website.{" "}
                <span className="text-cobalt">Half of it is still undecided.</span>
              </h1>
              <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-ink/70 sm:text-lg">
                Paste their message. BriefReady labels what is settled, shows the two builds their words allow, reads
                their reply, and hands you a receipt with the blockers named.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Link href="/workspace" className="btn-primary px-6 py-3 text-base">
                  Check a client request
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link href="/workspace?sample=restaurant" className="btn-secondary px-6 py-3 text-base">
                  Try the restaurant sample
                </Link>
              </div>
              <p className="mt-3 text-xs font-semibold text-ink/70">
                <Link href="/scope" className="underline decoration-cobalt/40 underline-offset-4 hover:text-cobalt">
                  Or open the Round 3 Scope Reality Engine
                </Link>{" "}
                for the project graph, parallel builds and drift radar.
              </p>
              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink/70">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-confirmed" aria-hidden="true" />
                No account. Saved in this browser. AI proposes; code checks every quote; you approve every change.
              </p>
              <dl className="mt-7 grid max-w-md grid-cols-3 gap-2">
                {[
                  ["5", "steps"],
                  ["3", "samples"],
                  ["0", "logins"],
                ].map(([value, label]) => (
                  <div key={label} className="rounded-xl border border-ink/10 bg-white/70 px-3 py-2.5">
                    <dt className="sr-only">{label}</dt>
                    <dd>
                      <span className="font-display text-2xl font-extrabold tracking-[-0.04em]">{value}</span>
                      <span className="ml-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink/70">{label}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <ForkSplit />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16" aria-labelledby="promises-heading">
          <div className="max-w-2xl">
            <p className="eyebrow">Why it exists</p>
            <h2 id="promises-heading" className="mt-2 text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
              The expensive part is the sentence nobody checked.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink/65">
              A request is not a brief. BriefReady turns the gap into visible choices, exact evidence and a receipt you
              can send before the build starts.
            </p>
          </div>
          <div className="mt-7 grid gap-3 md:grid-cols-3">
            {promises.map((promise, index) => {
              const Icon = promise.icon;
              return (
                <article key={promise.title} className="rounded-2xl border border-ink/10 bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="grid size-10 place-items-center rounded-xl bg-cobalt/10 text-cobalt">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-3xl font-extrabold text-ink/70">0{index + 1}</span>
                  </div>
                  <h3 className="mt-3 text-xl font-extrabold leading-tight">{promise.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/70">{promise.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="border-y border-ink/10 bg-white/60" aria-labelledby="steps-heading">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="max-w-2xl">
                <p className="eyebrow">How it works</p>
                <h2 id="steps-heading" className="mt-2 text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
                  Five steps. One original request.
                </h2>
              </div>
              <Link href="/workspace" className="btn-secondary">
                Start with a request
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <ol className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="rounded-2xl border border-ink/10 bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid size-9 place-items-center rounded-lg bg-ink text-white">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/70">
                        {index + 1} / 5
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-extrabold">{step.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink/70">{step.body}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <ScopeSection />

        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16" aria-labelledby="demo-heading">
          <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <p className="eyebrow">The restaurant demo</p>
              <h2 id="demo-heading" className="mt-2 text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
                One message. Three open decisions before you quote.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink/65">
                The restaurant request looks simple until you split it. Booking could be an enquiry form or a live
                diary. “Soon” is not a date. “Modern” is not a direction. The menu is supplied; payment, pages and the
                finish line are silent.
              </p>
              <p className="mt-3 text-[15px] leading-relaxed text-ink/65">
                Paste the client reply and the same screen shows what changed, what stayed open and what each decision
                is holding up. The receipt is available from the first check, not after a five-step gate.
              </p>
              <Link href="/workspace?sample=restaurant" className="btn-primary mt-5">
                Run the demo
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/70">Example outcomes</p>
                <span className="chip">Restaurant sample</span>
              </div>
              <ul className="mt-3 space-y-2">
                {exampleOutcomes.map((outcome) => (
                  <li
                    key={outcome.title}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-fog px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-semibold">{outcome.title}</p>
                      <p className="text-[11px] text-ink/70">{outcome.note}</p>
                    </div>
                    <StatusBadge status={outcome.status} />
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] leading-relaxed text-ink/70">
                The sample has a clearly labelled saved result. Other requests are checked live by Gemini, with Groq as
                the fallback, or by the labelled rules engine when no AI provider is configured.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-ink/10 bg-ink text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-5 px-4 py-10 sm:px-6 md:flex-row md:items-center">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/70">Before the build</p>
              <h2 className="mt-2 max-w-xl text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">
                Find the undecided thing while it is still cheap to change.
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/workspace" className="btn-primary bg-white px-5 py-3 text-ink hover:bg-mist">
                Check a request
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/briefs"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                My briefs
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/10 bg-mist">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-ink/70 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>
            <strong className="text-ink">BriefReady</strong> · A scope receipt for freelance web work. Not a contract.
          </p>
          <p className="max-w-xl leading-relaxed">
            Requests are sent to Google Gemini or Groq only when you press Check the request, Read the reply, or open
            Simulate. Don&apos;t paste confidential or personal details. Briefs stay in this browser.
          </p>
        </div>
      </footer>
    </div>
  );
}
