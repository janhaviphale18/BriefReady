"use client";

import { useMemo, useState } from "react";
import { Crosshair, GitBranch, List, Search, ShieldCheck } from "lucide-react";
import { GraphCanvas } from "@/components/scope/GraphCanvas";
import { HealthPanel } from "@/components/scope/HealthPanel";
import { NodeInspector } from "@/components/scope/NodeInspector";
import { CountChips } from "@/components/scope/CountChips";
import { edgePalette } from "@/lib/scope/graphTheme";
import { searchNodes, type GraphFilter } from "@/lib/scope/search";
import { useScopeStore } from "@/lib/scope/store";

const edgeLegend: Array<[keyof typeof edgePalette, string]> = [
  ["produces", "Decision creates a deliverable"],
  ["requires_test", "Deliverable needs this acceptance test"],
  ["depends_on", "Decision waits on another decision"],
  ["blocks", "Open question blocks a decision"],
  ["supported_by", "Item is supported by its evidence"],
];

type Filter = GraphFilter;

const filters: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "open", label: "Open / deferred" },
  { id: "approved", label: "Confirmed" },
  { id: "excluded", label: "Excluded" },
  { id: "template", label: "Template" },
];

export function GraphStage() {
  const project = useScopeStore((state) => state.project);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [evidenceMode, setEvidenceMode] = useState(false);

  const visible = useMemo(
    () => (project ? searchNodes(project.nodes, query, filter, evidenceMode) : []),
    [project, query, filter, evidenceMode],
  );

  if (!project) return null;
  const active =
    project.nodes.find((node) => node.id === selectedId) ??
    project.nodes.find((node) => node.type === "decision") ??
    project.nodes[0];
  const filtering = query.trim().length > 0 || filter !== "all" || evidenceMode;
  const visibleIds = filtering ? new Set(visible.map((node) => node.id)) : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[250px_minmax(0,1fr)_310px]">
      <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <HealthPanel project={project} />
        <section className="panel bg-white" aria-label="Relation legend">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
            <GitBranch className="size-4 text-cobalt" aria-hidden="true" />
            Relation key
          </p>
          <ul className="mt-2 space-y-1.5">
            {edgeLegend.map(([type, text]) => (
              <li key={type} className="flex items-start gap-2 text-[11px] leading-relaxed text-ink/80">
                <span
                  className="mt-1 size-2.5 shrink-0 rounded-full border border-ink/20"
                  style={{ backgroundColor: edgePalette[type] }}
                  aria-hidden="true"
                />
                <span>
                  <span className="font-mono font-bold text-ink">{type.replaceAll("_", " ")}</span> — {text}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="min-w-0 space-y-2.5">
        <CountChips project={project} />

        <div className="panel space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-w-44 flex-1 items-center gap-1.5">
              <Search className="size-4 shrink-0 text-ink/60" aria-hidden="true" />
              <span className="sr-only">Find a node</span>
              <input
                className="field-sm"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find a node by name"
                aria-label="Find a node"
                maxLength={80}
              />
            </label>
            <div className="flex flex-wrap gap-1">
              {filters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={filter === item.id}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                    filter === item.id
                      ? "border-ink bg-ink text-white"
                      : "border-ink/15 bg-white text-ink/70 hover:border-ink/35 hover:text-ink"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEvidenceMode((value) => !value)}
              aria-pressed={evidenceMode}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                evidenceMode
                  ? "border-confirmed bg-confirmed/10 text-confirmed"
                  : "border-ink/15 bg-white text-ink/70 hover:border-confirmed/40 hover:text-confirmed"
              }`}
            >
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Evidence mode
            </button>
            <span className="chip">{visible.length} shown</span>
          </div>
          {evidenceMode && (
            <p className="rounded-lg border border-confirmed/25 bg-confirmed/5 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-confirmed">
              Evidence mode shows only nodes with a quote found in a stored message. Unquoted assumptions and
              unverified quotes are hidden from the canvas and list.
            </p>
          )}
          <div className="max-h-40 overflow-auto rounded-lg border border-ink/10 bg-fog">
            <ul className="divide-y divide-ink/10">
              {visible.slice(0, 80).map((node) => (
                <li key={node.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    className="min-w-0 flex-1 truncate text-left text-[11px] font-semibold hover:text-cobalt"
                  >
                    <span className="mr-1.5 font-mono text-[10px] uppercase text-ink/70">{node.type}</span>
                    {node.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(node.id);
                      setFocusId(node.id);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ink/15 bg-white px-2 py-0.5 text-[10px] font-bold text-ink/70 hover:border-cobalt/40 hover:text-cobalt"
                    aria-label={`Focus ${node.title}`}
                  >
                    <Crosshair className="size-3" aria-hidden="true" />
                    Focus
                  </button>
                </li>
              ))}
              {visible.length === 0 && (
                <li className="px-2.5 py-2 text-[11px] text-ink/70">No node matches this search and filter.</li>
              )}
            </ul>
          </div>
          <p className="flex items-center gap-1.5 text-[11px] leading-relaxed text-ink/70">
            <List className="size-3.5 text-cobalt" aria-hidden="true" />
            Click a node to inspect it, or Focus to centre the canvas on it. The layout is layered by type and
            dependency, and refits when the filter changes.
          </p>
        </div>

        <GraphCanvas
          project={project}
          selectedId={active?.id ?? null}
          focusId={focusId}
          visibleIds={visibleIds}
          onSelect={setSelectedId}
        />
        <p className="text-[11px] leading-relaxed text-ink/70">
          Template suggestions stay outside this graph. Only client-backed items with a found quote, or items you
          explicitly confirm, count as agreed scope.
        </p>
      </div>

      <div className="xl:sticky xl:top-20 xl:self-start">
        {active ? <NodeInspector key={active.id} node={active} /> : <p className="panel text-sm">No nodes yet.</p>}
      </div>
    </div>
  );
}
