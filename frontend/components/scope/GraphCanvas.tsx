"use client";

import "@xyflow/react/dist/style.css";
import { useEffect, useMemo, useRef } from "react";
import dagre from "@dagrejs/dagre";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { typeLabels } from "@/components/scope/ScopeBadges";
import type { Project, ScopeNode } from "@/lib/scope/model";

type ScopeFlowNode = Node<{ scope: ScopeNode }, "scope">;

const nodeWidth = 240;
const nodeHeight = 108;

const tones: Record<ScopeNode["status"], string> = {
  stated: "border-confirmed/50 bg-confirmed/5",
  open: "border-unclear/50 bg-unclear/5",
  proposed: "border-cobalt/40 bg-cobalt/5",
  approved: "border-confirmed bg-white",
  excluded: "border-ink/20 bg-ink/5 opacity-70",
  deferred: "border-unclear/30 bg-white",
  conflicted: "border-missing/60 bg-missing/5",
};

function ScopeFlowNode({ data, selected }: NodeProps<ScopeFlowNode>) {
  const node = data.scope;
  return (
    <div
      className={`w-[240px] rounded-xl border-2 px-3 py-2.5 text-left shadow-sm transition ${
        tones[node.status]
      } ${selected ? "ring-2 ring-cobalt ring-offset-1" : ""}`}
    >
      <Handle type="target" position={Position.Left} className="!size-2 !border-0 !bg-ink/30" />
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/70">
        {typeLabels[node.type]}
        {node.origin === "template" ? " · template" : node.origin === "inferred" ? " · inferred" : ""}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[14px] font-bold leading-tight">{node.title}</p>
      <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink/70">
        <span className={`size-1.5 rounded-full ${node.status === "approved" ? "bg-confirmed" : node.status === "open" ? "bg-unclear" : "bg-ink/30"}`} />
        {node.status}
      </p>
      <Handle type="source" position={Position.Right} className="!size-2 !border-0 !bg-ink/30" />
    </div>
  );
}

const nodeTypes = { scope: ScopeFlowNode };

function Canvas({
  project,
  selectedId,
  focusId,
  visibleIds,
  onSelect,
}: {
  project: Project;
  selectedId: string | null;
  focusId: string | null;
  visibleIds: Set<string> | null;
  onSelect: (id: string) => void;
}) {
  const { fitView } = useReactFlow();
  const lastFocus = useRef<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    const visible = project.nodes.filter((node) => !visibleIds || visibleIds.has(node.id));
    const visibleSet = new Set(visible.map((node) => node.id));
    const graph = new dagre.graphlib.Graph();
    graph.setGraph({ rankdir: "LR", nodesep: 30, ranksep: 96 });
    graph.setDefaultEdgeLabel(() => ({}));
    for (const node of visible) {
      graph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
    }
    for (const edge of project.edges) {
      if (visibleSet.has(edge.from) && visibleSet.has(edge.to)) graph.setEdge(edge.from, edge.to);
    }
    dagre.layout(graph);

    const flowNodes: ScopeFlowNode[] = visible.map((node) => {
      const position = graph.node(node.id) as { x: number; y: number } | undefined;
      return {
        id: node.id,
        type: "scope",
        position: { x: (position?.x ?? 0) - nodeWidth / 2, y: (position?.y ?? 0) - nodeHeight / 2 },
        data: { scope: node },
        selected: node.id === selectedId,
      };
    });

    const flowEdges: Edge[] = project.edges
      .filter((edge) => visibleSet.has(edge.from) && visibleSet.has(edge.to))
      .map((edge) => ({
        id: edge.id,
        source: edge.from,
        target: edge.to,
        label: edge.type.replaceAll("_", " "),
        animated: edge.type === "blocks",
        style: {
          stroke: edge.type === "depends_on" ? "#8a5200" : edge.type === "produces" ? "#2b45d4" : "#94a0b8",
          strokeWidth: edge.type === "depends_on" ? 2 : 1.4,
          strokeDasharray: edge.type === "requires_test" ? "5 4" : undefined,
        },
        labelStyle: { fontSize: 11, fill: "#44506a", fontWeight: 600 },
      }));

    return { nodes: flowNodes, edges: flowEdges };
  }, [project, selectedId, visibleIds]);

  useEffect(() => {
    void fitView({ padding: 0.16, duration: 250 });
  }, [fitView, visibleIds]);

  useEffect(() => {
    if (!focusId || lastFocus.current === focusId) return;
    lastFocus.current = focusId;
    void fitView({ nodes: [{ id: focusId }], padding: 2.4, duration: 300 });
  }, [fitView, focusId]);

  return (
    <div className="h-[600px] overflow-hidden rounded-2xl border border-ink/10 bg-white">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => onSelect(node.id)}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        minZoom={0.15}
        maxZoom={1.8}
        nodesDraggable={false}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
        aria-label="Scope DNA graph"
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#d8deec" />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          nodeColor={(node) => {
            const scope = (node.data as { scope?: ScopeNode }).scope;
            if (scope?.status === "approved") return "#116b49";
            if (scope?.status === "open") return "#8a5200";
            if (scope?.origin === "template") return "#c7cfdf";
            return "#2b45d4";
          }}
          maskColor="rgba(233,237,247,0.7)"
        />
      </ReactFlow>
    </div>
  );
}

export function GraphCanvas(props: {
  project: Project;
  selectedId: string | null;
  focusId?: string | null;
  visibleIds?: Set<string> | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ReactFlowProvider>
      <Canvas
        project={props.project}
        selectedId={props.selectedId}
        focusId={props.focusId ?? null}
        visibleIds={props.visibleIds ?? null}
        onSelect={props.onSelect}
      />
    </ReactFlowProvider>
  );
}
