"use client";

import { useMemo, useState } from "react";
import dagre from "@dagrejs/dagre";
import { Background, Handle, Position, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { PixelIcon } from "@/components/ui/PixelIcon";

type Unlock = { id: string; tone: "green" | "brown" | "grey"; label: string; cost: string; blurb: string };

function Badge({ data }: { data: Unlock & { icon: string } }) {
  const locked = data.tone === "grey" && data.label === "Locked";
  return (
    <div className={`gw-badge ${data.tone}`} title={data.blurb}>
      <Handle type="target" position={Position.Top} />
      <PixelIcon name={data.icon} size={18} />
      <strong>{data.id}</strong>
      <em>{locked ? "Locked" : data.label}</em>
      <span>{locked ? <PixelIcon name="lock" size={10} /> : null}{data.cost}</span>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = { badge: Badge };

export function UnlockBoard({
  nodes: source,
  links,
  onClose,
}: {
  nodes: Unlock[];
  links: [string, string][];
  onClose: () => void;
}) {
  const [tip, setTip] = useState<string | null>(null);
  const laid = useMemo(() => {
    const graph = new dagre.graphlib.Graph();
    graph.setDefaultEdgeLabel(() => ({}));
    graph.setGraph({ rankdir: "TB", nodesep: 36, ranksep: 72 });
    source.forEach((node) => graph.setNode(node.id, { width: 150, height: 92 }));
    links.forEach(([from, to]) => graph.setEdge(from, to));
    dagre.layout(graph);
    const nodes: Node[] = source.map((node) => {
      const pos = graph.node(node.id);
      return {
        id: node.id,
        type: "badge",
        position: { x: pos.x - 75, y: pos.y - 46 },
        data: { ...node, icon: node.id.toLowerCase() },
        draggable: false,
      };
    });
    const edges: Edge[] = links.map(([from, to]) => {
      const target = source.find((node) => node.id === to);
      const live = target?.tone === "green" || target?.tone === "brown";
      return {
        id: `${from}-${to}`,
        source: from,
        target: to,
        type: "step",
        className: live ? "is-live" : "",
        style: { stroke: live ? "#ffb03a" : "#5b6b82", strokeWidth: 2 },
      };
    });
    return { nodes, edges };
  }, [source, links]);
  const active = source.find((node) => node.id === tip);

  return (
    <div className="gw-unlocks">
      <ReactFlow
        nodes={laid.nodes}
        edges={laid.edges}
        nodeTypes={nodeTypes}
        fitView
        minZoom={0.4}
        maxZoom={1.6}
        nodesDraggable={false}
        onNodeMouseEnter={(_, node) => setTip(node.id)}
        onNodeMouseLeave={() => setTip(null)}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#24324a" gap={22} />
      </ReactFlow>
      {active ? (
        <div className="gw-tip gw-tip-card">
          <h3>{active.id}</h3>
          <p>{active.blurb}</p>
          <p>Cost: {active.cost}</p>
        </div>
      ) : null}
      <div className="gw-top">
        <button type="button" className="gw-olive" onClick={onClose}><PixelIcon name="left" size={14} />Farm</button>
      </div>
    </div>
  );
}
