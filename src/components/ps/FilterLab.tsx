"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  ConnectionMode,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { problems } from "@/content/problem-statements";
import { saveProgress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { applyCircuit, spectrumPairs } from "@/lib/filter/engine.mjs";
import { levelById } from "@/lib/filter/levels.mjs";
import { useMyProgress } from "@/lib/useProgress";

const ps = problems["elec-filter"];

type Kind = "R" | "C" | "L" | "OPAMP" | "VIN" | "VOUT" | "GND";
type BlockData = { kind: Kind; value: number };
type BlockNode = Node<BlockData, "block">;

const labels: Record<Kind, string> = {
  R: "Resistor",
  C: "Capacitor",
  L: "Inductor",
  OPAMP: "Op-amp",
  VIN: "Input",
  VOUT: "Probe",
  GND: "Ground",
};

function defaults(kind: Kind) {
  if (kind === "R") return 10000;
  if (kind === "C") return 1e-7;
  if (kind === "L") return 0.02;
  if (kind === "OPAMP") return 100000;
  return 0;
}

function valueText(data: BlockData) {
  if (data.kind === "R") return `${data.value} Ω`;
  if (data.kind === "C") return `${+(data.value * 1e6).toPrecision(3)} µF`;
  if (data.kind === "L") return `${+(data.value * 1e3).toPrecision(3)} mH`;
  if (data.kind === "OPAMP") return `gain ${data.value}`;
  return "";
}

function BlockView({ data, selected }: NodeProps<BlockNode>) {
  return (
    <div className={`block-node ${selected ? "is-selected" : ""}`}>
      {data.kind === "OPAMP" ? (
        <>
          <Handle id="inp" type="source" position={Position.Left} style={{ top: 14 }} />
          <Handle id="inn" type="source" position={Position.Left} style={{ top: 36 }} />
          <Handle id="out" type="source" position={Position.Right} />
        </>
      ) : data.kind === "GND" ? (
        <Handle id="gnd" type="source" position={Position.Top} />
      ) : data.kind === "VIN" ? (
        <Handle id="hot" type="source" position={Position.Right} />
      ) : data.kind === "VOUT" ? (
        <Handle id="probe" type="source" position={Position.Left} />
      ) : (
        <>
          <Handle id="a" type="source" position={Position.Left} />
          <Handle id="b" type="source" position={Position.Right} />
        </>
      )}
      <strong>{labels[data.kind]}</strong>
      <span>{valueText(data)}</span>
    </div>
  );
}

const nodeTypes = { block: BlockView };

function starter(): BlockNode[] {
  return [
    { id: "vin", type: "block", position: { x: 30, y: 150 }, data: { kind: "VIN", value: 0 } },
    { id: "vout", type: "block", position: { x: 460, y: 150 }, data: { kind: "VOUT", value: 0 } },
    { id: "gnd", type: "block", position: { x: 250, y: 320 }, data: { kind: "GND", value: 0 } },
  ];
}

function Plots({ input, output, sampleRate }: { input: number[]; output: number[]; sampleRate: number }) {
  const inputSpec = useMemo(() => spectrumPairs(input, sampleRate, 64), [input, sampleRate]);
  const outputSpec = useMemo(() => spectrumPairs(output, sampleRate, 64), [output, sampleRate]);
  const wave = (samples: number[], color: string, ctx: CanvasRenderingContext2D, w: number, h: number, peak: number) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    const step = Math.max(1, Math.floor(samples.length / w));
    for (let x = 0; x < w; x += 1) {
      const y = h / 2 - ((samples[x * step] || 0) / peak) * (h * 0.42);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  const paint = (canvas: HTMLCanvasElement | null, mode: "wave" | "spec") => {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#080f1d";
    ctx.fillRect(0, 0, w, h);
    if (mode === "wave") {
      const peak = Math.max(1e-6, ...input.map(Math.abs), ...output.map(Math.abs));
      ctx.strokeStyle = "#d5dde6";
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      wave(input, "#607086", ctx, w, h, peak);
      wave(output, "#0f7a4a", ctx, w, h, peak);
      return;
    }
    const max = Math.max(1e-6, ...inputSpec.map((p) => p.mag), ...outputSpec.map((p) => p.mag));
    inputSpec.forEach((point, index) => {
      if (point.freq > 3500) return;
      const x = (point.freq / 3500) * (w - 8);
      ctx.fillStyle = "rgba(96,112,134,0.35)";
      ctx.fillRect(x, h - (point.mag / max) * (h - 12), 3, (point.mag / max) * (h - 12));
      const out = outputSpec[index];
      ctx.fillStyle = "#0f7a4a";
      ctx.fillRect(x + 3, h - (out.mag / max) * (h - 12), 3, (out.mag / max) * (h - 12));
    });
  };
  return (
    <div className="stack">
      <canvas className="wave" width={640} height={120} ref={(node) => paint(node, "wave")} role="img" aria-label="Input and output waveform. Grey is input; green is filtered output." />
      <canvas className="wave" width={640} height={100} ref={(node) => paint(node, "spec")} role="img" aria-label="Input and output spectrum. Grey is input; green is filtered output." />
      <p className="muted">Grey is the input, green is your filter. Top: waveform. Bottom: spectrum.</p>
    </div>
  );
}

function play(samples: number[], sampleRate: number) {
  const audio = new AudioContext();
  const buffer = audio.createBuffer(1, samples.length, sampleRate);
  const channel = buffer.getChannelData(0);
  let peak = 1e-6;
  samples.forEach((sample) => { peak = Math.max(peak, Math.abs(sample)); });
  samples.forEach((sample, index) => { channel[index] = (sample / peak) * 0.8; });
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.onended = () => void audio.close();
  source.start();
}

export function FilterLab() {
  const { session } = useAuth();
  const { rows, loaded } = useMyProgress();
  const saved = rows.find((row) => row.psSlug === ps.slug);
  const [booted, setBooted] = useState(false);
  const [level, setLevel] = useState(1);
  const [cleared, setCleared] = useState(0);
  const [nodes, setNodes, onNodesChange] = useNodesState<BlockNode>(starter());
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [drafts, setDrafts] = useState<Record<string, { nodes: BlockNode[]; edges: Edge[] }>>({});
  const [serial, setSerial] = useState(1);
  const [result, setResult] = useState<ReturnType<typeof applyCircuit> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (loaded && !booted) {
    setBooted(true);
    const circuits = ((saved?.payload as { circuits?: Record<string, { nodes: BlockNode[]; edges: Edge[] }> })?.circuits) ?? {};
    setDrafts(circuits);
    setCleared(saved?.currentLevel ?? 0);
    const open = saved?.currentLevel ? Math.min(5, saved.currentLevel >= 5 ? 5 : saved.currentLevel + 1) : 1;
    setLevel(open);
    const draft = circuits[String(open)];
    if (draft?.nodes?.length) {
      setNodes(draft.nodes.map((node) => ({ ...node, type: "block" })));
      setEdges(draft.edges ?? []);
    }
  }

  const spec = levelById(level);
  const brief = ps.levels.find((item) => item.id === level)?.brief;
  const selected = nodes.find((node) => node.selected);

  const onConnect = useCallback((connection: Connection) => {
    setEdges((current) => addEdge({ ...connection, id: crypto.randomUUID() }, current));
  }, [setEdges]);

  function remember(currentLevel: number, currentNodes: BlockNode[], currentEdges: Edge[]) {
    const next = {
      ...drafts,
      [String(currentLevel)]: {
        nodes: currentNodes.map((node) => ({
          id: node.id,
          type: "block" as const,
          position: node.position,
          data: node.data,
        })),
        edges: currentEdges.map((edge) => ({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle ?? null,
          targetHandle: edge.targetHandle ?? null,
        })),
      },
    };
    setDrafts(next);
    return next;
  }

  function switchLevel(nextLevel: number) {
    const stored = remember(level, nodes, edges);
    setLevel(nextLevel);
    setResult(null);
    setError(null);
    const draft = stored[String(nextLevel)];
    setNodes(draft?.nodes?.length ? draft.nodes.map((node) => ({ ...node, type: "block" as const })) : starter());
    setEdges(draft?.edges ?? []);
  }

  function addBlock(kind: Kind) {
    const id = `${kind.toLowerCase()}-${serial}`;
    setSerial((n) => n + 1);
    setNodes((current) => [
      ...current,
      {
        id,
        type: "block",
        position: { x: 80 + (current.length % 5) * 28, y: 70 + (current.length % 4) * 24 },
        data: { kind, value: defaults(kind) },
      },
    ]);
  }

  function removeSelected() {
    const ids = new Set(nodes.filter((node) => node.selected).map((node) => node.id));
    if (ids.size === 0) return;
    setNodes((current) => current.filter((node) => !ids.has(node.id)));
    setEdges((current) => current.filter((edge) => !ids.has(edge.source) && !ids.has(edge.target)));
  }

  async function simulate() {
    if (!session) return;
    setError(null);
    const circuit = {
      nodes: nodes.map((node) => ({ id: node.id, kind: node.data.kind, value: node.data.value })),
      edges: edges
        .filter((edge) => edge.sourceHandle && edge.targetHandle)
        .map((edge) => ({
          source: edge.source,
          sourceHandle: String(edge.sourceHandle),
          target: edge.target,
          targetHandle: String(edge.targetHandle),
        })),
    };
    const graded = applyCircuit(circuit, spec);
    setResult(graded);
    if (graded.error) {
      setError(graded.error);
      setNote(null);
    } else {
      setNote(graded.pass ? "Target met." : (graded.notes ?? []).join(". "));
    }
    const stored = remember(level, nodes, edges);
    try {
      const row = await saveProgress(session.token, {
        psSlug: ps.slug,
        status: graded.pass && level === 5 ? "completed" : "in_progress",
        score: graded.pass ? level : null,
        level: graded.pass ? level : null,
        payload: { circuits: stored },
        attempt: true,
      });
      if (graded.pass) setCleared(row.currentLevel);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    }
  }

  const sampleRate = spec.sampleRate;

  return (
    <div className="filter-lab">
      <h1>{ps.title}</h1>
      <p className="lead">{ps.body}</p>
      <ol className="filter-instructions">
        <li>Add a component from the palette.</li>
        <li>Drag between its connection points to wire the circuit.</li>
        <li>Select a component to set its value, then simulate.</li>
      </ol>
      <div className="toolbar">
        <div className="level-tabs">
          {ps.levels.map((item) => (
            <button
              key={item.id}
              type="button"
              className="btn secondary"
              aria-pressed={item.id === level}
              disabled={item.id > cleared + 1}
              title={item.id > cleared + 1 ? `Clear level ${item.id - 1} first` : undefined}
              onClick={() => switchLevel(item.id)}
            >
              {item.id}. {item.title}
              {item.id > cleared + 1 ? <span className="sr-only"> (locked: clear level {item.id - 1} first)</span> : null}
            </button>
          ))}
        </div>
      </div>
      <p className="lead">{brief}</p>
      <h2 className="filter-section-title">Component palette</h2>
      <div className="palette">
        {(["R", "C", "L", "OPAMP", "VIN", "VOUT", "GND"] as Kind[]).map((kind) => (
          <button key={kind} type="button" className="btn secondary" onClick={() => addBlock(kind)}>Add {labels[kind]}</button>
        ))}
        <button type="button" className="btn secondary" onClick={removeSelected} disabled={!selected}>Remove selected</button>
        <button type="button" className="btn is-green" onClick={simulate}>Simulate circuit</button>
      </div>
      {selected && ["R", "C", "L", "OPAMP"].includes(selected.data.kind) && (
        <label className="field">
          <span>
            {selected.data.kind === "C" ? "Capacitance (µF)" : selected.data.kind === "L" ? "Inductance (mH)" : selected.data.kind === "OPAMP" ? "Gain" : "Resistance (Ω)"}
          </span>
          <input
            type="number"
            min={0}
            step="any"
            value={
              selected.data.kind === "C"
                ? selected.data.value * 1e6
                : selected.data.kind === "L"
                  ? selected.data.value * 1e3
                  : selected.data.value
            }
            onChange={(event) => {
              const raw = Number(event.target.value);
              const value = selected.data.kind === "C" ? raw * 1e-6 : selected.data.kind === "L" ? raw * 1e-3 : raw;
              setNodes((current) => current.map((node) => node.id === selected.id ? { ...node, data: { ...node.data, value } } : node));
            }}
          />
        </label>
      )}
      <h2 className="filter-section-title">Circuit board</h2>
      <div className="flow-wrap">
        <ReactFlow
          key={`${level}-${booted ? "saved" : "starter"}`}
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          connectionMode={ConnectionMode.Loose}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          deleteKeyCode={["Backspace", "Delete"]}
          isValidConnection={(connection) => !(connection.source === connection.target && connection.sourceHandle === connection.targetHandle)}
        >
          <Background variant={BackgroundVariant.Lines} color="#1f2d45" gap={24} />
          <Controls />
        </ReactFlow>
      </div>
      <div aria-live="polite">
        {note && <p className={result?.pass ? "form-ok" : "lead"}>{note}</p>}
        {error && <p className="form-error">{error}</p>}
      </div>
      {result && !result.error && result.input && result.output && (
        <>
          <h2 className="filter-section-title">Signal analysis</h2>
          <Plots input={result.input} output={result.output} sampleRate={sampleRate} />
          <div className="toolbar">
            <button type="button" className="btn secondary" onClick={() => play(result.input as number[], sampleRate)}>Play input</button>
            <button type="button" className="btn secondary" onClick={() => play(result.output as number[], sampleRate)}>Play output</button>
          </div>
          <ul>
            {result.checks?.map((check) => (
              <li key={check.freq}>{check.freq} Hz kept at {(check.ratio * 100).toFixed(1)}%</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
