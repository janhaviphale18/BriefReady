import Link from "next/link";
import { ArrowRight, GitFork, Radar, ReceiptText } from "lucide-react";

const scopeCards = [
  {
    title: "Scope DNA",
    icon: GitFork,
    body: "Decisions, deliverables, acceptance tests and the relations between them. Every quote is verified or visibly unverified.",
  },
  {
    title: "Parallel Build Simulator",
    icon: Radar,
    body: "One decision, two builds. See what each plan adds before you choose. No hours, prices or dates are invented.",
  },
  {
    title: "Baseline and Drift Radar",
    icon: ReceiptText,
    body: "Freeze v1 with a named approval. Later replies become proposed changes, and drift shows exactly what moved.",
  },
];

export function ScopeSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16" aria-labelledby="scope-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <p className="eyebrow">Round 3 · Scope Reality Engine</p>
          <h2 id="scope-heading" className="mt-2 text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
            Freeze what was agreed. Then watch what moves.
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink/70">
            The same request becomes an evidence-backed project graph. Compare two parallel builds for one open
            decision, freeze a baseline, and see every later change against it.
          </p>
        </div>
        <Link href="/scope" className="btn-primary">
          Open the Scope Engine
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="mt-7 grid gap-3 md:grid-cols-3">
        {scopeCards.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.title} className="rounded-2xl border border-ink/10 bg-white p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-confirmed/10 text-confirmed">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-lg font-extrabold">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink/70">{item.body}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
