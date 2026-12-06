"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { autocompletion, completeFromList } from "@codemirror/autocomplete";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { python } from "@codemirror/lang-python";
import { SpaceNav } from "@/components/space/SpaceNav";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { problems } from "@/content/problem-statements";
import { Sprite } from "@/components/ps/sprites";
import { fetchMyProgress, saveProgress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePythonWorker, type DroneFrame } from "@/lib/usePythonWorker";

const FarmWorld = dynamic(() => import("./farm/FarmScene").then((mod) => mod.FarmWorld), { ssr: false });
const UnlockBoard = dynamic(() => import("./farm/UnlockBoard").then((mod) => mod.UnlockBoard), { ssr: false });

const ps = problems["coding-drone-farm"];

const STARTERS: Record<number, string> = {
  1: "for step in range(get_world_size() * get_world_size()):\n    if can_harvest():\n        harvest()\n    move(North)\n    if num_items(Items.Hay) >= 8:\n        break\n",
  2: "for step in range(20):\n    if get_ground_type() != Grounds.Soil:\n        till()\n    plant(Entities.Carrot)\n    if can_harvest():\n        harvest()\n    if get_entity_type() == None:\n        plant(Entities.Tree)\n    move(North)\n",
  3: "for step in range(get_world_size() * get_world_size()):\n    if can_harvest():\n        harvest()\n    plant(Entities.Pumpkin)\n    move(North)\n    move(East)\n",
  4: "for step in range(get_world_size() * get_world_size()):\n    if can_harvest():\n        harvest()\n    plant(Entities.Cactus)\n    move(North)\n",
  5: "for step in range(get_world_size()):\n    if can_harvest():\n        harvest()\n    plant(Entities.Bush)\n    move(North)\n",
};

function friendlyFarmError(raw: string) {
  const text = raw.toLowerCase();
  if (text.includes("action budget") || text.includes("tick limit")) {
    return "Your program used all its actions before reaching the target. Add a stop condition, or check that you are on the right crop.";
  }
  if (text.includes("syntax") || text.includes("indentation")) {
    return "Python could not read that program. Check the indentation and the colons.";
  }
  const line = raw.split("\n").map((part) => part.trim()).filter(Boolean).pop() ?? "The program stopped.";
  return line.replace(/^.*Error:\s*/, "").slice(0, 180);
}

type Win = { id: string; name: string; code: string; x: number; y: number; w: number; h: number; min: boolean };

const WORDS = [
  "move", "harvest", "can_harvest", "plant", "till", "do_a_flip", "swap", "can_move", "measure",
  "use_item", "num_items", "get_water", "get_pos_x", "get_pos_y", "get_world_size", "get_entity_type",
  "get_ground_type", "clear", "change_hat", "unlock", "while", "for", "if", "else", "def", "return",
  "True", "False", "None", "North", "South", "East", "West", "Entities", "Items", "Grounds", "Hats",
  "break", "continue", "range",
].map((label) => ({ label, type: "function" }));

const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: "#ffb03a" },
  { tag: tags.controlKeyword, color: "#ffb03a" },
  { tag: tags.function(tags.variableName), color: "#f0d080" },
  { tag: tags.standard(tags.name), color: "#8fc1ff" },
  { tag: tags.className, color: "#8fc1ff" },
  { tag: tags.propertyName, color: "#b5d8ff" },
  { tag: tags.string, color: "#b7d37a" },
  { tag: tags.number, color: "#f0a36a" },
  { tag: tags.bool, color: "#9fe07a" },
  { tag: tags.comment, color: "#a9b8cc", fontStyle: "italic" },
  { tag: tags.operator, color: "#d7dde6" },
]);

const editorTheme = EditorView.theme(
  {
    "&": { height: "100%", background: "transparent", color: "#eef2f7", fontSize: "15px" },
    ".cm-scroller": { fontFamily: "var(--font-mono), 'IBM Plex Mono', ui-monospace, monospace", lineHeight: "1.5" },
    ".cm-content": { padding: "8px 12px", caretColor: "#ffb03a" },
    ".cm-cursor": { borderLeftColor: "#ffb03a", borderLeftWidth: "2px" },
    ".cm-gutters": { background: "transparent", color: "#8796ab", border: "none" },
    ".cm-activeLine": { background: "rgba(143,193,255,0.08)" },
    ".cm-activeLineGutter": { background: "transparent" },
    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { background: "rgba(255,176,58,0.28) !important" },
    "&.cm-focused": { outline: "none" },
    ".cm-tooltip": { background: "#0c1424", color: "#eef2f7", border: "2px solid #3b4d68", borderRadius: "0" },
    ".cm-tooltip-autocomplete ul li[aria-selected]": { background: "#ffb03a", color: "#14181f" },
  },
  { dark: true },
);

function editorExtensions(onChange: (value: string) => void): Extension[] {
  return [
    python(),
    syntaxHighlighting(highlight),
    keymap.of([...defaultKeymap, indentWithTab]),
    autocompletion({ override: [completeFromList(WORDS)] }),
    editorTheme,
    EditorView.contentAttributes.of({ "aria-label": "Python code" }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) onChange(update.state.doc.toString());
    }),
  ];
}

function CodeSurface({ value, onChange, runningLine }: { value: string; onChange: (value: string) => void; runningLine: number | null }) {
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: editorExtensions((next) => onChangeRef.current(next)),
      }),
      parent,
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; later value syncs in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || !runningLine) return;
    const lineNo = Math.max(1, Math.min(runningLine, view.state.doc.lines));
    const line = view.state.doc.line(lineNo);
    view.dispatch({ selection: { anchor: line.from }, scrollIntoView: true });
  }, [runningLine]);

  return <div className="gw-code" ref={host} />;
}

const UNLOCKS: { id: string; x: number; y: number; tone: "green" | "brown" | "grey"; label: string; cost: string; blurb: string }[] = [
  { id: "Speed", x: 38, y: 6, tone: "brown", label: "Upgrade", cost: "Hay", blurb: "The drone acts faster." },
  { id: "Grass", x: 54, y: 6, tone: "grey", label: "Max level", cost: "Hay", blurb: "Grass yields more hay." },
  { id: "Plant", x: 16, y: 22, tone: "grey", label: "Unlocked", cost: "Hay", blurb: "Plant entities on a tile." },
  { id: "Expand", x: 70, y: 22, tone: "brown", label: "Upgrade", cost: "Hay", blurb: "Expands the farm. This also clears the farm." },
  { id: "Senses", x: 16, y: 38, tone: "grey", label: "Unlocked", cost: "Hay", blurb: "Read the tile under the drone." },
  { id: "Operators", x: 70, y: 38, tone: "grey", label: "Unlocked", cost: "Hay", blurb: "Comparisons and arithmetic." },
  { id: "Debug", x: 4, y: 54, tone: "green", label: "Unlock", cost: "Hay", blurb: "Step through a program." },
  { id: "Carrots", x: 28, y: 54, tone: "brown", label: "Upgrade", cost: "Wood", blurb: "Plant carrots on soil." },
  { id: "Variables", x: 62, y: 54, tone: "grey", label: "Unlocked", cost: "Hay", blurb: "Store values in names." },
  { id: "Trees", x: 22, y: 70, tone: "brown", label: "Upgrade", cost: "Carrot", blurb: "Trees take longer beside other trees and pay more wood." },
  { id: "Watering", x: 40, y: 70, tone: "grey", label: "Unlocked", cost: "Wood", blurb: "Water speeds growth." },
  { id: "Functions", x: 70, y: 70, tone: "grey", label: "Unlocked", cost: "Hay", blurb: "Name a block of code." },
  { id: "Sunflowers", x: 18, y: 86, tone: "brown", label: "Upgrade", cost: "Carrot", blurb: "Petals from 7 to 15. The fullest one pays more." },
  { id: "Pumpkins", x: 48, y: 86, tone: "brown", label: "Upgrade", cost: "Carrot", blurb: "A full square of pumpkins merges." },
  { id: "Cactus", x: 66, y: 86, tone: "grey", label: "Locked", cost: "Pumpkin", blurb: "Sort cacti, then harvest." },
  { id: "Mazes", x: 34, y: 98, tone: "grey", label: "Locked", cost: "Weird substance", blurb: "A bush and weird substance grow a maze." },
  { id: "Dinosaurs", x: 78, y: 98, tone: "grey", label: "Locked", cost: "Cactus", blurb: "The dinosaur hat grows a tail and eats apples." },
];

const LINKS: [string, string][] = [
  ["Speed", "Expand"],
  ["Grass", "Expand"],
  ["Plant", "Carrots"],
  ["Carrots", "Trees"],
  ["Carrots", "Pumpkins"],
  ["Pumpkins", "Sunflowers"],
  ["Pumpkins", "Cactus"],
  ["Cactus", "Dinosaurs"],
  ["Expand", "Variables"],
  ["Senses", "Watering"],
];

function assemble(entryId: string, list: Win[]) {
  const entry = list.find((win) => win.id === entryId) ?? list.find((win) => win.id === "main") ?? list[0];
  const map: { id: string; start: number }[] = [];
  if (!entry) return { code: "", map };
  const soloClear = (win: Win) => /^clear\(\)\s*$/.test(win.code.trim());
  if (soloClear(entry)) return { code: entry.code, map: [{ id: entry.id, start: 1 }] };
  const libs = list.filter((win) => win.id !== entry.id && !soloClear(win));
  let line = 1;
  const chunks: string[] = [];
  [...libs, entry].forEach((win) => {
    map.push({ id: win.id, start: line });
    chunks.push(win.code);
    line += win.code.split("\n").length;
  });
  return { code: chunks.join("\n"), map };
}

function menuFrame(): DroneFrame {
  return {
    action: "idle",
    detail: "",
    ok: true,
    drone: { x: 0, y: 0 },
    grid: [[{ ground: "Grassland", entity: "Grass", growth: 400 }]],
    inventory: {},
    actions: 0,
    ticks: 0,
    won: false,
    hat: "Straw_Hat",
  };
}

export function FarmGame() {
  const { session } = useAuth();
  const { run, stop } = usePythonWorker();
  const [mode, setMode] = useState<"menu" | "levels" | "play">("menu");
  const [level, setLevel] = useState(1);
  const [cleared, setCleared] = useState(0);
  const [wins, setWins] = useState<Win[]>([
    { id: "clear", name: "Clear", code: "clear()\n", x: 200, y: 56, w: 420, h: 132, min: false },
    { id: "main", name: "main", code: STARTERS[1], x: 24, y: 188, w: 540, h: 300, min: false },
  ]);
  const [frame, setFrame] = useState<DroneFrame | null>(null);
  const [log, setLog] = useState<DroneFrame[]>([]);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<string>(ps.levels[0].brief);
  const [ranId, setRanId] = useState("main");
  const [unlocks, setUnlocks] = useState(false);
  const [itemTip, setItemTip] = useState<string | null>(null);
  const [tutorial, setTutorial] = useState(false);
  const [done, setDone] = useState(false);
  const [viewYaw, setViewYaw] = useState(-Math.PI / 4);
  const [hiddenNote, setHiddenNote] = useState<string | null>(null);
  const seq = useRef(1);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    fetchMyProgress(session.token)
      .then((rows) => {
        if (cancelled) return;
        const row = rows.find((item) => item.psSlug === ps.slug);
        if (!row) return;
        setCleared(Math.max(0, row.currentLevel || 0));
        const payload = (row.payload ?? {}) as { windows?: Win[]; levelCode?: Record<string, string> };
        if (Array.isArray(payload.windows) && payload.windows.length > 0) {
          setWins(payload.windows.map((win) => {
            if (win.name === "main" || win.id === "main") return { ...win, x: 24, y: 188, w: Math.max(win.w, 540), h: 300 };
            if (win.name === "Clear" || win.id === "clear") return { ...win, x: 200, y: 56, w: Math.max(win.w, 420), h: Math.max(win.h, 132) };
            return win;
          }));
          seq.current = payload.windows.length;
          return;
        }
        const saved = payload.levelCode;
        if (saved && Object.keys(saved).length > 0) {
          setWins(
            Object.entries(saved).map(([name, code], index) => ({
              id: name,
              name,
              code,
              x: 72 + index * 28,
              y: 120 + index * 24,
              w: 440,
              h: 300,
              min: false,
            })),
          );
          return;
        }
        if (row.code) {
          setWins((current) => current.map((win) => (win.id === "main" ? { ...win, code: row.code as string } : win)));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    if (mode !== "play") return;
    let cancelled = false;
    run({ kind: "preview", levelId: level }).then((response) => {
      if (cancelled || !response.ok) return;
      setFrame(response.initial as DroneFrame);
      setLog([]);
      setCursor(0);
      setPlaying(false);
      setDone(false);
      const meta = response.meta as { brief?: string } | undefined;
      if (meta?.brief) setBrief(meta.brief);
    });
    return () => {
      cancelled = true;
    };
  }, [level, mode, run]);

  useEffect(() => {
    if (!playing || log.length === 0) return;
    const timer = window.setTimeout(() => {
      setCursor((current) => {
        if (current >= log.length - 1) {
          setPlaying(false);
          if (log[log.length - 1]?.won) setDone(true);
          return current;
        }
        return current + 1;
      });
    }, Math.round(220 / speed));
    return () => window.clearTimeout(timer);
  }, [playing, cursor, log, speed]);

  const shown = log[cursor] ?? frame ?? menuFrame();
  const script = useMemo(() => assemble(ranId, wins), [ranId, wins]);

  function localLine(fileId: string) {
    const global = shown.line;
    if (!playing || !global) return null;
    const index = script.map.findIndex((entry) => entry.id === fileId);
    if (index < 0) return null;
    const start = script.map[index].start;
    const end = script.map[index + 1]?.start ?? Number.POSITIVE_INFINITY;
    if (global < start || global >= end) return null;
    return global - start + 1;
  }

  async function onRun(entryId = "main") {
    setRanId(entryId);
    if (!session) {
      setError("Log in before running a sheet.");
      return;
    }
    setBusy(true);
    setError(null);
    setDone(false);
    setPlaying(false);
    try {
      const response = await run({ kind: "drone", levelId: level, code: assemble(entryId, wins).code });
      const nextLog = (response.log as DroneFrame[]) || [];
      setLog(nextLog);
      setCursor(0);
      if (nextLog[0]) setFrame(nextLog[0]);
      setPlaying(nextLog.length > 0);
      const won = Boolean(response.won);
      if (!won) setError(response.error ? String(response.error) : null);
      const clearedNow = Math.max(cleared, won ? level : 0);
      if (won) setCleared(clearedNow);
      try {
        await saveProgress(session.token, {
          psSlug: ps.slug,
          status: won && level === 5 ? "completed" : "in_progress",
          score: won ? level : null,
          level: won ? level : null,
        code: assemble(entryId, wins).code,
        payload: {
          levelCode: Object.fromEntries(wins.map((win) => [win.name, win.code])),
          windows: wins,
          engine: "farmer-1.0",
        },
          attempt: true,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Run failed");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmitHidden() {
    if (!session) {
      setError("Log in before submitting.");
      return;
    }
    setBusy(true);
    setError(null);
    setHiddenNote("Running hidden checks…");
    try {
      const spec = await fetch("/api/grade/farm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "cases", level }),
      }).then((response) => response.json() as Promise<{ cases?: { seed: number; size: number; startX: number; startY: number; maxTicks: number }[]; error?: string }>);
      if (!spec.cases?.length) throw new Error(spec.error || "Could not load hidden checks");
      const outcomes: { won: boolean; ticks: number }[] = [];
      for (const item of spec.cases) {
        const response = await run({
          kind: "drone",
          levelId: level,
          code: assemble("main", wins).code,
          seed: item.seed,
          size: item.size,
          startX: item.startX,
          startY: item.startY,
          maxTicks: item.maxTicks,
        });
        const log = (response.log as DroneFrame[]) || [];
        const last = log[log.length - 1];
        outcomes.push({ won: Boolean(response.won), ticks: last?.ticks ?? 0 });
      }
      const grade = await fetch("/api/grade/farm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "grade", level, outcomes }),
      }).then((response) => response.json() as Promise<{ passed: number; total: number }>);
      const completed = grade.passed === grade.total && grade.total > 0;
      setHiddenNote(`${grade.passed}/${grade.total} hidden checks passed`);
      if (completed) setCleared((current) => Math.max(current, level));
      await saveProgress(session.token, {
        psSlug: ps.slug,
        status: completed && level === 5 ? "completed" : "in_progress",
        score: grade.passed,
        testsPassed: grade.passed,
        testsTotal: grade.total,
        level: completed ? level : null,
        code: assemble("main", wins).code,
        payload: {
          levelCode: Object.fromEntries(wins.map((win) => [win.name, win.code])),
          windows: wins,
          engine: "farmer-1.0",
          hidden: true,
        },
        attempt: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hidden checks failed");
      setHiddenNote(null);
    } finally {
      setBusy(false);
    }
  }

  function addWindow() {
    seq.current += 1;
    const name = `f${seq.current}`;
    setWins((current) => [
      ...current,
      { id: name, name, code: "def step():\n    move(North)\n", x: 140 + current.length * 24, y: 80 + current.length * 24, w: 380, h: 240, min: false },
    ]);
  }

  useEffect(() => {
    if (mode !== "play") return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        document.querySelector<HTMLButtonElement>("button[aria-label='Run'], button[aria-label='Stop']")?.click();
      } else if (event.key === "Escape") {
        document.querySelector<HTMLButtonElement>("button[aria-label='Stop']")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  function startLevel(next: number, withTutorial = false) {
    setLevel(next);
    setTutorial(withTutorial);
    setUnlocks(false);
    setError(null);
    setWins((current) => current.map((win) => {
      if (win.id !== "main") return win;
      const known = win.code.startsWith("while True:") || Object.values(STARTERS).includes(win.code);
      return known ? { ...win, code: STARTERS[next] ?? STARTERS[1] } : win;
    }));
    setMode("play");
  }

  return (
    <div className="gw-root" data-screen={mode} data-level={level} data-ticks={shown.ticks ?? 0} data-won={shown.won ? "yes" : "no"} data-drone={`${shown.drone.x},${shown.drone.y}`}>
      <div className={error ? "gw-stage is-shake" : "gw-stage"}>
        <div className="gw-earth" aria-hidden />
        <FarmWorld frame={shown} menu={mode !== "play"} yaw={viewYaw} alarm={Boolean(error)} running={playing || busy} />
      </div>
      {mode !== "play" ? (
        <SpaceNav
          floating
          crumbs={[
            { label: "Planets", href: "/home" },
            { label: "Earth", href: "/planet/earth" },
            ...(mode === "levels" ? [{ label: "Drone farm", onClick: () => setMode("menu") }, { label: "Levels" }] : [{ label: "Drone farm" }]),
          ]}
        />
      ) : null}
      {mode === "menu" ? (
        <div className="gw-menu">
          <button type="button" className="is-green" onClick={() => startLevel(Math.max(1, cleared || 1))}>Play</button>
          <button type="button" className="is-blue" onClick={() => startLevel(1, true)}>Tutorial</button>
          <button type="button" onClick={() => setMode("levels")}>Levels</button>
        </div>
      ) : null}
      {mode === "levels" ? (
        <div className="gw-menu">
          {ps.levels.map((item) => (
            <button key={item.id} type="button" onClick={() => startLevel(item.id, item.id === 1)}>
              {item.id}. {item.title}
            </button>
          ))}
        </div>
      ) : null}
      {mode === "play" ? (
        <div className="gw-hud">
          {!unlocks ? <div className="gw-items">
            {(["Hay", "Wood", ...Object.keys(shown.inventory || {}).filter((name) => name !== "Hay" && name !== "Wood" && (shown.inventory?.[name] ?? 0) > 0)]).map((name) => {
              const count = shown.inventory?.[name] ?? 0;
              return (
                <button
                  key={name}
                  type="button"
                  className="gw-item"
                  data-item={name}
                  aria-label={`${name}, ${count}`}
                  onMouseEnter={() => setItemTip(`${name}: ${count}`)}
                  onMouseLeave={() => setItemTip(null)}
                >
                  {name === "Hay" || name === "Wood" ? <img src={name === "Hay" ? "/farm/icon-hay.png" : "/farm/icon-wood.png"} alt="" /> : <Sprite name={name === "Cactus" ? "CactusItem" : name} />}
                  <b>{count >= 1000 ? `${(count / 1000).toFixed(count >= 10000 ? 1 : 2)}k` : count}</b>
                </button>
              );
            })}
            {itemTip ? <div className="gw-tip">{itemTip}</div> : null}
          </div> : null}
          <div className="gw-top">
            <button type="button" className="gw-olive is-icon" aria-label="Rotate view left" onClick={() => setViewYaw((value) => value - Math.PI / 2)}><PixelIcon name="rotl" /></button>
            <button type="button" className="gw-olive is-icon" aria-label="Rotate view right" onClick={() => setViewYaw((value) => value + Math.PI / 2)}><PixelIcon name="rotr" /></button>
            <button type="button" className="gw-olive is-icon" onClick={addWindow} aria-label="New window"><PixelIcon name="plus" size={14} /></button>
            <button type="button" className="gw-olive" onClick={() => setUnlocks(true)}>Unlocks</button>
          </div>
          {!unlocks ? <aside className="gw-objective">
            <h2>{ps.levels[level - 1]?.title}</h2>
            <p>{brief}</p>
            <p>{shown.ticks ?? 0} ticks</p>
            {hiddenNote ? <p>{hiddenNote}</p> : null}
            <label className="gw-speed">
              Speed
              <input type="range" min={1} max={12} value={speed} onChange={(event) => setSpeed(Number(event.target.value))} />
            </label>
            <button type="button" className="gw-olive is-amber" onClick={() => void onSubmitHidden()} disabled={busy}>Submit</button>
          </aside> : null}
          {!unlocks && wins.map((win) => (
            <CodeWindow
              key={win.id}
              win={win}
              running={playing && ranId === win.id}
              busy={busy && ranId === win.id}
              runningLine={localLine(win.id)}
              onRun={() => onRun(win.id)}
              onStop={() => {
                setPlaying(false);
                if (busy) stop();
              }}
              onStep={() => {
                setPlaying(false);
                setCursor((current) => Math.min((log.length || 1) - 1, current + 1));
              }}
              onChange={(code) => setWins((current) => current.map((item) => (item.id === win.id ? { ...item, code } : item)))}
              onMove={(x, y) => setWins((current) => current.map((item) => (item.id === win.id ? { ...item, x, y } : item)))}
              onResize={(w, h) => setWins((current) => current.map((item) => (item.id === win.id ? { ...item, w, h } : item)))}
              onMin={() => setWins((current) => current.map((item) => (item.id === win.id ? { ...item, min: !item.min } : item)))}
              onClose={() => setWins((current) => (current.length === 1 ? current : current.filter((item) => item.id !== win.id)))}
            />
          ))}
          {error ? (
            <div className="gw-error is-shake" role="alert">
              <b>ERROR</b>
              <p>{friendlyFarmError(error)}</p>
              <details>
                <summary>Details</summary>
                <pre>{error}</pre>
              </details>
            </div>
          ) : null}
          {tutorial ? (
            <div className="gw-doc">
              <h2>Move Drone</h2>
              <p>move(North) walks one tile and wraps at the edge. can_harvest() then harvest() cuts grass into hay.</p>
              <pre>{`while True:\n    if can_harvest():\n        harvest()\n    move(North)`}</pre>
              <button type="button" className="gw-olive is-slate" onClick={() => setTutorial(false)}>Close</button>
            </div>
          ) : null}
          {done ? (
            <div className="gw-doc">
              <h2>Target met</h2>
              <p>{level === 5 ? "The treasure sheet is complete." : `Level ${level} is clear.`}</p>
              <button type="button" className="gw-olive is-amber" onClick={() => (level < 5 ? startLevel(level + 1) : setDone(false))}>
                {level < 5 ? "Next" : "Close"}
              </button>
            </div>
          ) : null}
          {unlocks ? <UnlockBoard nodes={UNLOCKS} links={LINKS} onClose={() => setUnlocks(false)} /> : null}
          <button type="button" className="gw-back" onClick={() => { setPlaying(false); setMode("menu"); }}><PixelIcon name="left" size={14} />Menu</button>
        </div>
      ) : null}
    </div>
  );
}

function CodeWindow({
  win,
  running,
  busy,
  runningLine,
  onRun,
  onStop,
  onStep,
  onChange,
  onMove,
  onResize,
  onMin,
  onClose,
}: {
  win: Win;
  running: boolean;
  busy: boolean;
  runningLine: number | null;
  onRun: () => void;
  onStop: () => void;
  onStep: () => void;
  onChange: (code: string) => void;
  onMove: (x: number, y: number) => void;
  onResize: (w: number, h: number) => void;
  onMin: () => void;
  onClose: () => void;
}) {
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  return (
    <section className="gw-win" style={{ left: win.x, top: win.y, width: win.w, height: win.min ? 72 : win.h }}>
      <header
        className="gw-bar"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, left: win.x, top: win.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start) return;
          onMove(start.left + event.clientX - start.x, start.top + event.clientY - start.y);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <button type="button" className={running || busy ? "is-stop" : "is-play"} onPointerDown={(event) => event.stopPropagation()} onClick={running ? onStop : onRun} aria-label={running ? "Stop" : "Run"}>
          <PixelIcon name={running || busy ? "stop" : "run"} />
        </button>
        {running ? <button type="button" className="is-step" onPointerDown={(event) => event.stopPropagation()} onClick={onStep} aria-label="Step"><PixelIcon name="step" /></button> : null}
        <span>{win.name}</span>
        <button type="button" className="is-slate" onPointerDown={(event) => event.stopPropagation()} onClick={onMin} aria-label="Minimise"><PixelIcon name="min" size={14} /></button>
        <button type="button" className="is-slate" onPointerDown={(event) => event.stopPropagation()} onClick={onClose} aria-label="Close"><PixelIcon name="close" size={14} /></button>
      </header>
      {win.min ? null : <CodeSurface value={win.code} onChange={onChange} runningLine={runningLine} />}
      {win.min ? null : (
        <button
          type="button"
          className="gw-resize"
          aria-label="Resize"
          onPointerDown={(event) => {
            drag.current = { x: event.clientX, y: event.clientY, left: win.w, top: win.h };
            event.currentTarget.setPointerCapture(event.pointerId);
            event.stopPropagation();
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (!start) return;
            onResize(Math.max(260, start.left + event.clientX - start.x), Math.max(120, start.top + event.clientY - start.y));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
        >
          <PixelIcon name="grip" />
        </button>
      )}
    </section>
  );
}
