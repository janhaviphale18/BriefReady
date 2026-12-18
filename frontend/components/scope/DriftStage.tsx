"use client";

import { ArrowRight, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { CountChips } from "@/components/scope/CountChips";
import { OpenItems, ProposalCard } from "@/components/scope/ReplyParts";
import { ChangeRequestPanel, DriftSummary, DriftTimeline, PendingRisk, StoredMessages } from "@/components/scope/DriftPanels";
import { latestBaseline } from "@/lib/scope/baseline";
import { impactFromGraph } from "@/lib/scope/impact";
import { useScopeStore } from "@/lib/scope/store";

function placeholderFor(project: { nodes: Array<{ type: string; status: string; title: string }> }): string {
  const open = project.nodes.find(
    (node) =>
      node.type === "decision" &&
      (node.status === "open" || node.status === "conflicted" || node.status === "proposed"),
  );
  if (!open) return "Paste a new client email that changes the agreed scope.";
  return `For example: “Please also add ${open.title.toLowerCase()}.” Only a specific outcome becomes a proposal.`;
}

export function DriftStage() {
  const project = useScopeStore((state) => state.project);
  const draftChange = useScopeStore((state) => state.draftChange);
  const reading = useScopeStore((state) => state.reading);
  const setDraftChange = useScopeStore((state) => state.setDraftChange);
  const readClientChange = useScopeStore((state) => state.readClientChange);
  const setStage = useScopeStore((state) => state.setStage);

  if (!project) return null;
  const baseline = latestBaseline(project);
  const pending = project.proposals.filter((proposal) => proposal.status === "pending");
  const openItems = project.openItems ?? [];
  const rootIds = [
    ...new Set(
      pending.flatMap((proposal) =>
        proposal.changes.flatMap((change) =>
          change.targetNodeIds.filter((id) => project.nodes.some((node) => node.id === id)),
        ),
      ),
    ),
  ];
  const ripple = impactFromGraph(
    { messages: project.messages, nodes: project.nodes, edges: project.edges },
    rootIds,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CountChips
          project={project}
          keys={["totalNodes", "clientBacked", "approved", "openDecisions", "exclusions", "deferrals", "suggestions"]}
        />
        {!baseline && (
          <Button variant="secondary" onClick={() => setStage("baseline")}>
            Freeze a baseline first
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="space-y-4">
          <section className="panel">
            <label htmlFor="scope-change" className="flex items-center gap-2 text-sm font-bold">
              <MessageSquare className="size-4 text-cobalt" aria-hidden="true" />
              Paste the new client message
            </label>
            <p className="mt-1 text-xs leading-relaxed text-ink/70">
              This is the change-request input, not the reply input. The message is stored with its date and source,
              then turned into proposals that wait for your verdict. Nothing changes automatically.
            </p>
            <textarea
              id="scope-change"
              className="field mt-3 min-h-28 resize-y"
              value={draftChange}
              onChange={(event) => setDraftChange(event.target.value)}
              maxLength={20000}
              placeholder={placeholderFor(project)}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-ink/70">
                {draftChange.length.toLocaleString()} / 20,000 characters · draft kept in this browser
              </p>
              <Button
                onClick={() => void readClientChange()}
                disabled={reading || draftChange.trim().length === 0}
              >
                {reading ? <Spinner label="Reading the change request" /> : <ArrowRight className="size-4" aria-hidden="true" />}
                {reading ? "" : "Read change request"}
              </Button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink/70">
              Repeating the same message creates no duplicate proposal. Rejections stay rejected when the same wording
              arrives again.
            </p>
          </section>
          <StoredMessages project={project} />
          <PendingRisk pending={pending} ripple={ripple} />
        </div>

        <div className="space-y-4">
          <DriftSummary project={project} />
          <DriftTimeline project={project} />
          <ChangeRequestPanel project={project} />
        </div>
      </div>

      <OpenItems project={project} />
      <section aria-label="Pending changes in drift" className="space-y-2">
        <h3 className="text-sm font-bold">
          Pending proposals after this message
          {openItems.length > 0 ? ` · ${openItems.length} open item${openItems.length === 1 ? "" : "s"}` : ""}
        </h3>
        {pending.length === 0 ? (
          <p className="rounded-xl border border-ink/10 bg-white px-3.5 py-3 text-sm text-ink/70">
            No change is waiting. A reconfirmation or no-change reply creates no proposal.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {pending.map((proposal) => (
              <ProposalCard key={proposal.id} proposal={proposal} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
