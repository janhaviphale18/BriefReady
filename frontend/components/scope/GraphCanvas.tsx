"use client";

import { useMemo } from "react";
import dagre from "@dagrejs/dagre";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { typeLabels } from "@/components/scope/ScopeBadges";
import type { Project, ScopeNode } from "@/lib/scope/model";

type ScopeFlowNode = Node<{ scope: ScopeNode }, "scope">;

const nodeWidth = 236;
const nodeHeight = 102;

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
      className={`w-[236px] rounded-xl border-2 px-3 py-2.5 text-left shadow-sm transition ${
        tones[node.status]
      } ${selected ? "ring-2 ring-cobalt ring-offset-1" : ""}`}
    >
      <Handle type="target" position={Position.Left} className="!size-2 !border-0 !bg-ink/30" />
      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink/45">
        {typeLabels[node.type]}
        {node.origin === "template" ? " · template" : node.origin === "inferred" ? " · inferred" : ""}
      </p>
      <p className="mt-0.5 truncate text-[13px] font-bold leading-tight">{node.title}</p>
      <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ink/50">
        <span className={`size-1.5 rounded-full ${node.status === "approved" ? "bg-confirmed" : node.status === "open" ? "bg-unclear" : "bg-ink/30"}`} />
        {node.status}
      </p>
      <Handle type="source" position={Position.Right} className="!size-2 !border-0 !bg-ink/30" />
    </div>
  );
}

const nodeTypes = { scope: ScopeFlowNode };

export function GraphCanvas({
  project,
  selectedId,
  onSelect,
}: {
  project: Project;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { nodes, edges } = useMemo(() => {
    const graph = new dagre.graphlib.Graph();
    graph.setGraph({ rankdir: "LR", nodesep: 26, ranksep: 90 });
    graph.setDefaultEdgeLabel(() => ({}));
    for (const node of project.nodes) {
      graph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
    }
    for (const edge of project.edges) {
      if (graph.hasNode(edge.from) && graph.hasNode(edge.to)) graph.setEdge(edge.from, edge.to);
    }
    dagre.layout(graph);

    const flowNodes: ScopeFlowNode[] = project.nodes.map((node) => {
      const position = graph.node(node.id) as { x: number; y: number } | undefined;
      return {
        id: node.id,
        type: "scope",
        position: { x: (position?.x ?? 0) - nodeWidth / 2, y: (position?.y ?? 0) - nodeHeight / 2 },
        data: { scope: node },
        selected: node.id === selectedId,
      };
    });

    const flowEdges: Edge[] = project.edges.map((edge) => ({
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
      labelStyle: { fontSize: 9, fill: "#5b6780", fontWeight: 600 },
    }));

    return { nodes: flowNodes, edges: flowEdges };
  }, [project, selectedId]);

  return (
    <div className="h-[560px] overflow-hidden rounded-2xl border border-ink/10 bg-white">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => onSelect(node.id)}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.2}
        maxZoom={1.6}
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
