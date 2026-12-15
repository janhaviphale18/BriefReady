"use client";

import { motion, useReducedMotion } from "motion/react";
import { GitFork, Quote } from "lucide-react";
import { forkTemplates } from "@/lib/decisions";
import { ForkPreview } from "@/components/workspace/ForkPreview";

export function ForkSplit() {
  const reduced = useReducedMotion();
  const [enquiry, liveSlots] = forkTemplates.booking;

  return (
    <div className="relative">
      <div className="rounded-2xl border border-ink/10 bg-white p-4 shadow-[0_30px_80px_-50px_rgba(20,33,61,0.6)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cobalt/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-cobalt">
            <GitFork className="size-3.5" aria-hidden="true" />
            One undecided thing
          </span>
          <span className="chip">Booking flow</span>
        </div>
        <blockquote className="mt-3 rounded-xl bg-fog px-3.5 py-3">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-ink/80">
            <Quote className="mt-0.5 size-4 shrink-0 text-cobalt" aria-hidden="true" />
            <span>
              “Customers should be able to book tables{" "}
              <span className="request-vague">soon</span>.”
            </span>
          </p>
        </blockquote>

        <div className="relative mt-4 grid gap-3 sm:grid-cols-2">
          <motion.div
            initial={reduced ? false : { opacity: 0, x: -18, rotate: -1.5 }}
            animate={{ opacity: 1, x: 0, rotate: -1.2 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="rounded-xl border border-ink/10 bg-paper p-3"
          >
            <p className="text-sm font-bold">A. Enquiry first</p>
            <p className="mb-2 text-[11px] leading-relaxed text-ink/70">A preferred date, confirmed by hand.</p>
            <ForkPreview option={enquiry} label="A" />
          </motion.div>
          <motion.div
            initial={reduced ? false : { opacity: 0, x: 18, rotate: 1.5 }}
            animate={{ opacity: 1, x: 0, rotate: 1.2 }}
            transition={{ duration: 0.5, ease: "easeOut", delay: 0.12 }}
            className="rounded-xl border border-ink/10 bg-paper p-3"
          >
            <p className="text-sm font-bold">B. Live slots</p>
            <p className="mb-2 text-[11px] leading-relaxed text-ink/70">A real time, held and confirmed.</p>
            <ForkPreview option={liveSlots} label="B" />
          </motion.div>
        </div>

        <motion.div
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut", delay: 0.35 }}
          className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-cobalt/20 bg-cobalt/5 px-3 py-2"
        >
          <p className="text-xs font-semibold text-ink/70">Same words. Different work. Different price.</p>
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-cobalt">Ask before building</span>
        </motion.div>
      </div>
      <span className="absolute -right-2 -top-3 hidden rotate-6 rounded-full border border-cobalt/25 bg-white px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-cobalt shadow-sm sm:inline-flex">
        Example
      </span>
    </div>
  );
}
