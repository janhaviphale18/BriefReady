import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Braces,
  ClipboardPaste,
  GitBranch,
  GitCompareArrows,
  GitFork,
  MessageSquare,
  Radar,
  ShieldCheck,
  Sparkles,
  Tags,
} from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";

const stages = [
  { name: "Paste", note: "Keep the request exactly as it arrived." },
  { name: "Label", note: "Check every decision, quote and origin." },
  { name: "Graph", note: "See dependencies, gaps and blockers." },
  { name: "Simulate", note: "Compare two parallel builds for one decision." },
  { name: "Reply", note: "Reconcile a client reply before changing scope." },
  { name: "Baseline", note: "Approve and freeze a version with a receipt." },
  { name: "Drift", note: "Track every change after the baseline." },
];

const features = [
  {
    title: "Evidence-backed extraction",
    icon: BadgeCheck,
    body: "Paste the request or a long email thread. Each decision is extracted with an exact quote that must match the source text character for character, and unverified wording is flagged instead of trusted.",
  },
  {
    title: "Decision graph",
    icon: GitBranch,
    body: "Every deliverable, decision, dependency and open question becomes one connected graph. Search and filter it, or switch on evidence mode to see only items backed by a verified quote.",
  },
  {
    title: "Parallel build simulator",
    icon: GitFork,
    body: "Pick an open decision and compare two realistic builds side by side: deliverables, requirements, risks, acceptance checks and the work each option creates.",
  },
  {
    title: "Reply reconciliation",
    icon: MessageSquare,
    body: "Paste the client's answer and see each proposed change with its quote, before and after values, and impact. Accept, reject, edit or defer it; manual exclusions stay protected.",
  },
  {
    title: "Immutable baselines",
    icon: ShieldCheck,
    body: "Freeze an approved version with your name, time and a full snapshot. Baselines never mutate, and the receipt exports as Markdown for your records or client.",
  },
  {
    title: "Drift tracking",
    icon: Radar,
    body: "After a baseline is frozen, new replies and edits are compared against it. See what was added, removed, reworded or changed in status, then freeze a new version when needed.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader>
        <Link href="/workspace" className="btn-primary px-3 py-2 text-xs">
          <Sparkles className="size-4" aria-hidden="true" />
          Create a project
        </Link>
      </SiteHeader>

      <main>
        <section className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="eyebrow justify-center">
              <Braces className="size-3.5" aria-hidden="true" />
              Seven stages, one source of truth
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-[-0.05em] sm:text-6xl">
              Turn unclear requests into clear, controlled projects.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink/65 sm:text-lg">
              Paste what the client actually wrote, separate what is agreed from what is still open, and keep every
              later reply tied to the evidence behind it.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link href="/workspace" className="btn-primary px-5 py-3 text-sm">
                Create a project
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a href="#how-it-works" className="btn-secondary px-5 py-3 text-sm">
                See how it works
              </a>
            </div>
            <p className="mt-4 text-xs text-ink/70">
              No account. Projects stay in this browser. Works with AI extraction or a deterministic rules fallback.
            </p>
          </div>

          <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stages.map((stage, index) => (
              <div key={stage.name} className="panel">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cobalt">
                  Stage {index + 1}
                </p>
                <h2 className="mt-1.5 text-base font-bold">{stage.name}</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink/65">{stage.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-24 border-y border-ink/10 bg-white/60">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="max-w-2xl">
              <p className="eyebrow">See how it works</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">
                One project, seven stages, no hidden promises.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/65 sm:text-base">
                Start on Paste and move left to right. Nothing is approved automatically, and a baseline is only frozen
                when you choose to freeze it.
              </p>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article key={feature.title} className="panel flex flex-col gap-2">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl bg-cobalt/10 text-cobalt">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <h3 className="text-lg font-extrabold">{feature.title}</h3>
                    <p className="text-sm leading-relaxed text-ink/65">{feature.body}</p>
                  </article>
                );
              })}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link href="/workspace" className="btn-primary px-5 py-3 text-sm">
                <ClipboardPaste className="size-4" aria-hidden="true" />
                Create a project
              </Link>
              <Link href="/workspace?sample=bakery" className="btn-secondary px-5 py-3 text-sm">
                <Tags className="size-4" aria-hidden="true" />
                Try the bakery sample
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="panel">
              <GitCompareArrows className="size-5 text-cobalt" aria-hidden="true" />
              <h2 className="mt-2 text-base font-bold">Decide with a before and after</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink/65">
                Every reply proposal shows the current scope, the proposed value and the exact quote it came from.
              </p>
            </div>
            <div className="panel">
              <ShieldCheck className="size-5 text-cobalt" aria-hidden="true" />
              <h2 className="mt-2 text-base font-bold">Keep an audit trail</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink/65">
                Approvals, deferrals, exclusions and baseline freezes are written into the project history with a name
                and time.
              </p>
            </div>
            <div className="panel">
              <Radar className="size-5 text-cobalt" aria-hidden="true" />
              <h2 className="mt-2 text-base font-bold">Spot scope creep early</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink/65">
                Freeze a baseline, then compare later replies and edits against it instead of relying on memory.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-xs text-ink/70 sm:px-6">
          <p>BriefReady turns unclear requests into clear, controlled projects.</p>
          <div className="flex gap-4">
            <Link href="/workspace" className="font-semibold hover:text-ink">
              Workspace
            </Link>
            <Link href="/projects" className="font-semibold hover:text-ink">
              Projects
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
