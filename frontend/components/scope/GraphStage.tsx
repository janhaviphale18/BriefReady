"use client";

import { useState } from "react";
import { GitBranch } from "lucide-react";
import { GraphCanvas } from "@/components/scope/GraphCanvas";
import { HealthPanel } from "@/components/scope/HealthPanel";
import { NodeInspector } from "@/components/scope/NodeInspector";
import { useScopeStore } from "@/lib/scope/store";

const edgeLegend: Array<[string, string]> = [
  ["produces", "Decision creates a deliverable"],
  ["requires_test", "Deliverable needs this acceptance test"],
  ["depends_on", "Decision waits on another decision"],
  ["blocks", "Open question blocks a decision"],
];

export function GraphStage() {
  const project = useScopeStore((state) => state.project);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!project) return null;
  const active =
    project.nodes.find((node) => node.id === selectedId) ??
    project.nodes.find((node) => node.type === "decision") ??
    project.nodes[0];

  return (
    <div className="grid gap-4 xl:grid-cols-[240px_minmax(0,1fr)_300px]">
      <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <HealthPanel project={project} />
        <section className="panel">
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <GitBranch className="size-4 text-cobalt" aria-hidden="true" />
            Relation key
          </p>
          <ul className="mt-2 space-y-1.5">
            {edgeLegend.map(([type, text]) => (
              <li key={type} className="text-[11px] leading-relaxed text-ink/60">
                <span className="font-mono font-semibold text-ink/80">{type.replaceAll("_", " ")}</span> — {text}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="chip">{project.nodes.length} nodes</span>
          <span className="chip">{project.edges.length} relations</span>
          <span className="chip">
            {project.nodes.filter((node) => node.origin === "client").length} with client wording
          </span>
          {project.sampleKey && <span className="chip border-unclear/25 text-unclear">Sample request</span>}
        </div>
        <GraphCanvas project={project} selectedId={active?.id ?? null} onSelect={setSelectedId} />
        <p className="text-[11px] leading-relaxed text-ink/45">
          Template items are generated from the BriefReady decision library. They are not client wording. Only an
          approved item with verified evidence counts as agreed scope.
        </p>
      </div>

      <div className="xl:sticky xl:top-20 xl:self-start">
        {active ? <NodeInspector key={active.id} node={active} /> : <p className="panel text-sm">No nodes yet.</p>}
      </div>
    </div>
  );
}
