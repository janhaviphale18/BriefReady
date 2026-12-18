"use client";

import "@xyflow/react/dist/style.css";
import { useEffect, useMemo, useRef } from "react";
import dagre from "@dagrejs/dagre";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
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
import { edgePalette, nodePalette } from "@/lib/scope/graphTheme";
import type { NodeType, Project, ScopeNode } from "@/lib/scope/model";

type ScopeFlowNode = Node<{ scope: ScopeNode }, "scope">;

const nodeWidth = 248;
const nodeHeight = 112;

const typeOrder: Record<NodeType, number> = {
  statement: 0,
  requirement: 1,
  question: 2,
  constraint: 3,
  exclusion: 4,
  decision: 5,
  assumption: 6,
  deliverable: 7,
  acceptance: 8,
};

function ScopeFlowNode({ data, selected }: NodeProps<ScopeFlowNode>) {
  const node = data.scope;
  const palette = nodePalette[node.status];
  return (
    <div
      style={{
        width: nodeWidth,
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.text,
      }}
      className={`rounded-xl border-2 px-3 py-2.5 text-left shadow-sm transition ${
        selected ? "ring-2 ring-cobalt ring-offset-1" : ""
      }`}
    >
      <Handle type="target" position={Position.Left} className="!size-2 !border-0" style={{ backgroundColor: palette.border }} />
      <p className="text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: palette.text }}>
        {typeLabels[node.type]}
        {node.origin === "template" ? " · template" : node.origin === "inferred" ? " · inferred" : ""}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[14px] font-bold leading-tight" style={{ color: palette.text }}>
        {node.title}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide" style={{ color: palette.text }}>
        <span className="size-2 rounded-full" style={{ backgroundColor: palette.border }} />
        {node.status === "approved" ? "Confirmed by you" : node.status}
      </p>
      <Handle type="source" position={Position.Right} className="!size-2 !border-0" style={{ backgroundColor: palette.border }} />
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
    const visible = project.nodes
      .filter((node) => !visibleIds || visibleIds.has(node.id))
      .slice()
      .sort((left, right) => typeOrder[left.type] - typeOrder[right.type] || left.title.localeCompare(right.title));
    const visibleSet = new Set(visible.map((node) => node.id));
    const graph = new dagre.graphlib.Graph();
    graph.setGraph({
      rankdir: "LR",
      nodesep: 28,
      ranksep: 110,
      edgesep: 24,
      marginx: 16,
      marginy: 16,
      ranker: "network-simplex",
      align: "UL",
    });
    graph.setDefaultEdgeLabel(() => ({}));
    for (const node of visible) {
      graph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
    }
    for (const edge of project.edges) {
      if (visibleSet.has(edge.from) && visibleSet.has(edge.to)) {
        graph.setEdge(edge.from, edge.to, { weight: edge.type === "depends_on" ? 3 : 1 });
      }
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
      .map((edge) => {
        const color = edgePalette[edge.type] ?? "#44506a";
        return {
          id: edge.id,
          source: edge.from,
          target: edge.to,
          label: edge.type.replaceAll("_", " "),
          animated: edge.type === "blocks",
          markerEnd: { type: MarkerType.ArrowClosed, color },
          style: {
            stroke: color,
            strokeWidth: edge.type === "depends_on" ? 2.2 : 1.6,
            strokeDasharray: edge.type === "requires_test" ? "5 4" : undefined,
          },
          labelStyle: { fontSize: 11, fill: "#14213d", fontWeight: 700 },
          labelBgStyle: { fill: "#ffffff", fillOpacity: 1 },
          labelBgPadding: [4, 2],
          labelBgBorderRadius: 4,
        };
      });

    return { nodes: flowNodes, edges: flowEdges };
  }, [project, selectedId, visibleIds]);

  useEffect(() => {
    void fitView({ padding: 0.16, duration: 250 });
  }, [fitView, visibleIds, project.id]);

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
        forceColorMode="light"
        style={{ backgroundColor: "#ffffff", color: "#14213d" }}
        className="scope-flow"
        aria-label="Scope DNA graph"
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#c8d0e0" bgColor="#ffffff" />
        <Controls showInteractive={false} className="scope-controls" />
        <MiniMap
          pannable
          zoomable
          bgColor="#f5f7fc"
          maskColor="rgba(233,237,247,0.72)"
          nodeStrokeColor="#14213d"
          nodeStrokeWidth={2}
          nodeColor={(node) => {
            const scope = (node.data as { scope?: ScopeNode }).scope;
            return scope ? nodePalette[scope.status].border : "#44506a";
          }}
          className="scope-minimap"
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
