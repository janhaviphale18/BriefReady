"use client";

import { ArrowRight, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { OpenItems, ProposalCard } from "@/components/scope/ReplyParts";
import { CountChips } from "@/components/scope/CountChips";
import type { Project } from "@/lib/scope/model";
import { useScopeStore } from "@/lib/scope/store";

function placeholderFor(project: Project): string {
  const open = project.nodes.find(
    (node) => node.type === "decision" && (node.status === "open" || node.status === "conflicted"),
  );
  if (!open) return "Paste the client answer. A bare yes or thanks changes nothing.";
  return `For example: “We have decided ${open.title.toLowerCase()} should be …” A real answer needs a specific outcome.`;
}

export function ReplyStage() {
  const project = useScopeStore((state) => state.project);
  const draftReply = useScopeStore((state) => state.draftReply);
  const reading = useScopeStore((state) => state.reading);
  const setDraftReply = useScopeStore((state) => state.setDraftReply);
  const readClientReply = useScopeStore((state) => state.readClientReply);

  if (!project) return null;
  const pending = project.proposals.filter((proposal) => proposal.status === "pending");
  const decided = project.proposals.length - pending.length;
  const openItems = project.openItems ?? [];

  return (
    <div className="space-y-4">
      <CountChips project={project} keys={["decisions", "clientBacked", "approved", "openDecisions", "exclusions", "deferrals"]} />

      <section className="panel">
        <label htmlFor="scope-reply" className="flex items-center gap-2 text-sm font-bold">
          <MessageSquare className="size-4 text-cobalt" aria-hidden="true" />
          Paste the client reply
        </label>
        <p className="mt-1 text-xs leading-relaxed text-ink/70">
          The reply model sees the graph with node IDs and returns patches against existing items or new ones. The
          server derives the real before state and validates each quote. Reconfirmations create no proposal.
        </p>
        <textarea
          id="scope-reply"
          className="field mt-3 min-h-32 resize-y"
          value={draftReply}
          onChange={(event) => setDraftReply(event.target.value)}
          maxLength={20000}
          placeholder={placeholderFor(project)}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink/70">{draftReply.length.toLocaleString()} / 20,000 characters · draft kept in this browser</p>
          <Button onClick={() => void readClientReply()} disabled={reading || draftReply.trim().length === 0}>
            {reading ? <Spinner label="Reading the reply" /> : <ArrowRight className="size-4" aria-hidden="true" />}
            {reading ? "" : "Read the reply"}
          </Button>
        </div>
      </section>

      <div className="flex flex-wrap gap-1.5">
        <span className="chip">{pending.length} pending proposal{pending.length === 1 ? "" : "s"}</span>
        <span className="chip">{decided} already decided</span>
        <span className="chip">{openItems.length} open items</span>
      </div>

      {pending.length > 1 && (
        <nav aria-label="Pending changes" className="flex flex-wrap gap-1.5">
          {pending.map((proposal, index) => (
            <a key={proposal.id} href={`#proposal-${proposal.id}`} className="chip hover:border-cobalt/40 hover:text-cobalt">
              {index + 1}. {proposal.summary || proposal.changes[0]?.proposedTitle || "Change"}
            </a>
          ))}
        </nav>
      )}

      <OpenItems project={project} />

      <section aria-label="Pending change list">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            {pending.length} pending proposal{pending.length === 1 ? "" : "s"}
          </h3>
          {project.proposals.length > pending.length && (
            <span className="chip">{project.proposals.length - pending.length} already decided</span>
          )}
        </div>
        {pending.length === 0 ? (
          <p className="mt-2 rounded-xl border border-ink/10 bg-white px-3.5 py-3 text-sm text-ink/70">
            No change is waiting. Paste a reply to check it against the graph. Repeating a message or a rejected reply
            creates no duplicate proposal.
          </p>
        ) : (
          <ul className="mt-2 space-y-2.5">
            {pending.map((proposal) => (
              <ProposalCard key={proposal.id} proposal={proposal} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
