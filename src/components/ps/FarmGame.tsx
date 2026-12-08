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
import { LEVELS, METHODS, PREVIEW_DIR } from "@/lib/drone/levels.mjs";

const FarmWorld = dynamic(() => import("./farm/FarmScene").then((mod) => mod.FarmWorld), { ssr: false });
const FreeFarm = dynamic(() => import("./FreeFarm").then((mod) => mod.FreeFarm), { ssr: false });

const ps = problems["coding-drone-farm"];

const LAST = LEVELS.length;
const ENGINE = "drone-levels-1";
const starterFor = (id: number) => (LEVELS[id - 1] ?? LEVELS[0]).starter;
/** The item each level is about, always shown in the counters. */
const LEVEL_ITEM = ["Hay", "Hay", "Hay", "Carrot", "Wood", "Carrot", "Power", "Pumpkin", "Cactus", "Gold"];

function friendlyFarmError(raw: string) {
  const text = raw.toLowerCase();
  if (text.includes("syntaxerror") || text.includes("indentationerror")) {
    return "Python could not read that program. Check the indentation and the colons.";
  }
  return raw.split("\n")[0].slice(0, 220);
}

type Win = { id: string; name: string; code: string; x: number; y: number; w: number; h: number; min: boolean; dock?: "left" | "right" | null };

function clampWindow(win: Win): Win {
  if (typeof window === "undefined") return win;
  const w = Math.max(280, Math.min(win.w, window.innerWidth - 32));
  const h = Math.max(160, Math.min(win.h, window.innerHeight - 96));
  return { ...win, w, h, x: Math.max(8, Math.min(win.x, window.innerWidth - w - 8)), y: Math.max(72, Math.min(win.y, window.innerHeight - h - 8)) };
}

const WORDS = [
  ...Object.keys(METHODS).map((label) => ({ label, type: "method" })),
  ...["Drone", "left", "right", "up", "down", "grass", "soil", "carrot", "tree", "bush", "pumpkin", "dead_pumpkin", "sunflower", "cactus", "treasure"].map((label) => ({ label, type: "constant" })),
  ...["while", "for", "in", "if", "elif", "else", "def", "return", "True", "False", "None", "break", "continue", "range", "len", "max", "min", "print", "not", "and", "or"].map((label) => ({ label, type: "keyword" })),
];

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

function assemble(entryId: string, list: Win[]) {
  const entry = list.find((win) => win.id === entryId) ?? list.find((win) => win.id === "main") ?? list[0];
  const map: { id: string; start: number }[] = [];
  if (!entry) return { code: "", map };
  const libs = list.filter((win) => win.id !== entry.id);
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
  const [mode, setMode] = useState<"menu" | "levels" | "play" | "free">("menu");
  const [level, setLevel] = useState(1);
  const [cleared, setCleared] = useState(0);
  const [wins, setWins] = useState<Win[]>([
    { id: "main", name: "main.py", code: starterFor(1), x: 24, y: 320, w: 540, h: 420, min: false, dock: "left" },
  ]);
  const [codeByLevel, setCodeByLevel] = useState<Record<string, string>>({});
  const [frame, setFrame] = useState<DroneFrame | null>(null);
  const [log, setLog] = useState<DroneFrame[]>([]);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [budget, setBudget] = useState(0);
  const [printed, setPrinted] = useState<string[]>([]);
  const [ranId, setRanId] = useState("main");
  const [methodsOpen, setMethodsOpen] = useState(false);
  const [itemTip, setItemTip] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [viewYaw, setViewYaw] = useState(-Math.PI / 4);
  const [hiddenNote, setHiddenNote] = useState<string | null>(null);
  const seq = useRef(1);
  const spec = LEVELS[level - 1] ?? LEVELS[0];

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    fetchMyProgress(session.token)
      .then((rows) => {
        if (cancelled) return;
        const row = rows.find((item) => item.psSlug === ps.slug);
        if (!row) return;
        const payload = (row.payload ?? {}) as { engine?: string; windows?: Win[]; levelCode?: Record<string, string> };
        // Progress saved by the earlier farm game used another API; start those players fresh.
        if (payload.engine !== ENGINE) return;
        setCleared(Math.max(0, Math.min(LAST, row.currentLevel || 0)));
        const saved = payload.levelCode ?? {};
        setCodeByLevel(saved);
        const extra = Array.isArray(payload.windows) ? payload.windows.filter((win) => win.id !== "main") : [];
        setWins((current) => [
          ...current.map((win) => (win.id === "main" ? { ...win, code: saved["1"] ?? win.code } : win)),
          ...extra,
        ]);
        seq.current = 1 + extra.length;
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
      setPrinted([]);
      const meta = response.meta as { maxTicks?: number } | undefined;
      setBudget(meta?.maxTicks ?? 0);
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

  function savedPayload(extra: Record<string, unknown> = {}) {
    const main = wins.find((win) => win.id === "main");
    return {
      engine: ENGINE,
      levelCode: { ...codeByLevel, [String(level)]: main?.code ?? "" },
      windows: wins.filter((win) => win.id !== "main"),
      ...extra,
    };
  }

  async function onRun(entryId = "main") {
    setRanId(entryId);
    if (!session) {
      setError("Log in before running your code.");
      return;
    }
    setBusy(true);
    setError(null);
    setDone(false);
    setPlaying(false);
    setMethodsOpen(false);
    try {
      const code = assemble(entryId, wins).code;
      const response = await run({ kind: "drone", levelId: level, code });
      const nextLog = (response.log as DroneFrame[]) || [];
      setLog(nextLog);
      setCursor(0);
      if (nextLog[0]) setFrame(nextLog[0]);
      setPlaying(nextLog.length > 0);
      setPrinted(((response.out as string[]) || []).slice(-6));
      const won = Boolean(response.won);
      if (!won) setError(response.error ? String(response.error) : "The program stopped.");
      if (won) setCleared((current) => Math.max(current, level));
      try {
        await saveProgress(session.token, {
          psSlug: ps.slug,
          status: won && level === LAST ? "completed" : "in_progress",
          score: won ? level : null,
          level: won ? level : null,
          code,
          payload: savedPayload(),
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
      const checks = await fetch("/api/grade/farm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "cases", level }),
      }).then((response) => response.json() as Promise<{ cases?: { seed: number; size: number; startX: number; startY: number }[]; error?: string }>);
      if (!checks.cases?.length) throw new Error(checks.error || "Could not load hidden checks");
      const code = assemble("main", wins).code;
      const outcomes: { won: boolean }[] = [];
      for (const item of checks.cases) {
        const response = await run({ kind: "drone", levelId: level, code, seed: item.seed, size: item.size, startX: item.startX, startY: item.startY });
        outcomes.push({ won: Boolean(response.won) });
      }
      const grade = await fetch("/api/grade/farm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "grade", level, outcomes }),
      }).then((response) => response.json() as Promise<{ passed: number; total: number }>);
      const completed = grade.passed === grade.total && grade.total > 0;
      setHiddenNote(`${grade.passed}/${grade.total} hidden fields passed`);
      if (completed) setCleared((current) => Math.max(current, level));
      await saveProgress(session.token, {
        psSlug: ps.slug,
        status: completed && level === LAST ? "completed" : "in_progress",
        score: grade.passed,
        testsPassed: grade.passed,
        testsTotal: grade.total,
        level: completed ? level : null,
        code,
        payload: savedPayload({ hidden: true }),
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
      clampWindow({ id: name, name: `${name}.py`, code: "def step():\n    Drone.move(right)\n", x: 140 + current.length * 24, y: 180 + current.length * 24, w: 380, h: 260, min: false, dock: null }),
    ]);
  }

  useEffect(() => {
    if (mode !== "play") return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        document.querySelector<HTMLButtonElement>("button[aria-label='Run'], button[aria-label='Stop']")?.click();
      } else if (event.key === "Escape") {
        if (methodsOpen) setMethodsOpen(false);
        else document.querySelector<HTMLButtonElement>("button[aria-label='Stop']")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, methodsOpen]);

  function startLevel(next: number, showMethods = false) {
    const main = wins.find((win) => win.id === "main");
    const store = { ...codeByLevel, ...(mode === "play" && main ? { [String(level)]: main.code } : {}) };
    setCodeByLevel(store);
    setLevel(next);
    setMethodsOpen(showMethods);
    setError(null);
    setHiddenNote(null);
    setWins((current) => current.map((win) => (win.id === "main" ? { ...win, code: store[String(next)] ?? starterFor(next) } : win)));
    setMode("play");
  }

  function updateWindow(id: string, update: (win: Win) => Win) {
    setWins((current) => current.map((win) => (win.id === id ? clampWindow(update(win)) : win)));
  }

  function resetLayout() {
    setWins((current) => [{
      ...current.find((win) => win.id === "main")!,
      x: 24,
      y: 320,
      w: Math.min(540, window.innerWidth * 0.37),
      h: Math.max(300, window.innerHeight - 350),
      min: false,
      dock: "left",
    }, ...current.filter((win) => win.id !== "main")]);
  }

  const nextSpec = LEVELS[level] ?? null;
  const items = Array.from(new Set([LEVEL_ITEM[level - 1] ?? "Hay", ...Object.keys(shown.inventory || {}).filter((name) => (shown.inventory?.[name] ?? 0) > 0)]));
  const rules = [
    spec.lineLimit ? `At most ${spec.lineLimit} lines of code.` : null,
    spec.requireFunction ? `Define ${spec.requireFunction}() and call it on every tile.` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="gw-root" data-screen={mode} data-level={level} data-ticks={shown.ticks ?? 0} data-won={shown.won ? "yes" : "no"} data-drone={`${shown.drone.x},${shown.drone.y}`}>
      {mode === "free" ? <FreeFarm /> : (
        <div className={error ? "gw-stage is-shake" : "gw-stage"}>
          <div className="gw-earth" aria-hidden />
          <FarmWorld frame={shown} menu={mode !== "play"} yaw={viewYaw} alarm={Boolean(error)} running={playing || busy} />
        </div>
      )}
      <SpaceNav
        floating
        crumbs={[
          { label: "Destinations", href: "/home" },
          { label: "Simulation and Coding", href: "/planet/earth" },
          { label: "Drone farm", href: "/ps/coding-drone-farm" },
          ...(mode === "levels" ? [{ label: "Graded missions" }] : mode === "free" ? [{ label: "Free farm" }] : []),
        ]}
      />
      {mode === "menu" ? (
        <div className="gw-menu">
          <span className="gw-menu-label">Drone farm</span>
          <button type="button" className="is-green" onClick={() => startLevel(Math.min(LAST, cleared + 1), cleared === 0)}>Continue missions</button>
          <button type="button" onClick={() => setMode("levels")}>Graded missions</button>
          <button type="button" onClick={() => setMode("free")}>Free farm</button>
        </div>
      ) : null}
      {mode === "levels" ? (
        <div className="gw-menu gw-levels">
          {LEVELS.map((item) => {
            const open = item.id <= cleared + 1;
            return (
              <button key={item.id} type="button" disabled={!open} className={item.id <= cleared ? "is-done" : undefined} onClick={() => startLevel(item.id, item.id === cleared + 1)}>
                {item.id}. {item.title}
                {!open ? <span className="sr-only"> (locked: clear level {item.id - 1} first)</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
      {mode === "play" ? (
        <div className="gw-hud">
          <div className="gw-items">
            {items.map((name) => {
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
          </div>
          <div className="gw-top">
            <button type="button" className="gw-olive is-icon" aria-label="Rotate view left" onClick={() => setViewYaw((value) => value - Math.PI / 2)}><PixelIcon name="rotl" /></button>
            <button type="button" className="gw-olive is-icon" aria-label="Rotate view right" onClick={() => setViewYaw((value) => value + Math.PI / 2)}><PixelIcon name="rotr" /></button>
            <button type="button" className="gw-olive is-icon" onClick={addWindow} aria-label="New code window"><PixelIcon name="plus" size={14} /></button>
            <button type="button" className="gw-olive" onClick={resetLayout}>Reset layout</button>
            <button type="button" className={methodsOpen ? "gw-olive is-blue is-on" : "gw-olive is-blue"} aria-expanded={methodsOpen} aria-controls="gw-methods" onClick={() => setMethodsOpen((value) => !value)}>
              Methods{spec.newMethods.length ? <span className="gw-new-dot" aria-label={`${spec.newMethods.length} new`}>{spec.newMethods.length}</span> : null}
            </button>
          </div>
          <aside className="gw-objective">
            <h2>{level}. {spec.title}</h2>
            <p>{spec.goal}</p>
            {rules.map((rule) => <p key={rule} className="gw-rule">{rule}</p>)}
            <p className="gw-ticks">{shown.ticks ?? 0} / {budget || "…"} ticks</p>
            <details className="gw-hint">
              <summary>Hint</summary>
              <p>{spec.hint}</p>
            </details>
            {printed.length ? <pre className="gw-out" aria-label="Printed output">{printed.join("\n")}</pre> : null}
            {hiddenNote ? <p>{hiddenNote}</p> : null}
            <label className="gw-speed">
              Speed
              <input type="range" min={1} max={12} value={speed} onChange={(event) => setSpeed(Number(event.target.value))} />
            </label>
            <button type="button" className="gw-olive is-amber" onClick={() => void onSubmitHidden()} disabled={busy}>Submit</button>
          </aside>
          {wins.map((win) => (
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
              onMove={(x, y) => updateWindow(win.id, (item) => ({ ...item, x, y, dock: null }))}
              onResize={(w, h) => updateWindow(win.id, (item) => ({ ...item, w, h, dock: null }))}
              onDock={(dock) => updateWindow(win.id, (item) => dock === "left" ? { ...item, dock, x: 24, y: 320, w: Math.min(540, window.innerWidth * 0.37), h: Math.max(300, window.innerHeight - 350), min: false } : { ...item, dock, x: window.innerWidth * 0.6, y: 190, w: window.innerWidth * 0.36, h: window.innerHeight - 240, min: false })}
              onMin={() => updateWindow(win.id, (item) => ({ ...item, min: !item.min }))}
              onClose={() => setWins((current) => (win.id === "main" ? current : current.filter((item) => item.id !== win.id)))}
            />
          ))}
          {error ? (
            <div className="gw-error is-shake" role="alert">
              <b>ERROR</b>
              <p>{friendlyFarmError(error)}</p>
              {friendlyFarmError(error) !== error ? (
                <details>
                  <summary>Details</summary>
                  <pre>{error}</pre>
                </details>
              ) : null}
            </div>
          ) : null}
          {methodsOpen ? (
            <section className="gw-doc gw-methods" id="gw-methods" aria-label={`Methods for level ${level}`}>
              <header>
                <h2>Methods</h2>
                <button type="button" className="gw-olive is-slate is-icon" aria-label="Close methods" onClick={() => setMethodsOpen(false)}><PixelIcon name="close" size={14} /></button>
              </header>
              <p className="gw-methods-note">This level uses only these. Constants: left, right, up, down{spec.methods.includes("plant") || spec.methods.includes("ground") || spec.methods.includes("crop") ? ", and crop names like carrot" : ""}.</p>
              {spec.methods.map((name) => (
                <MethodCard key={name} name={name} fresh={spec.newMethods.includes(name)} />
              ))}
            </section>
          ) : null}
          {done ? (
            <div className="gw-doc gw-clear" role="status">
              <h2>Level {level} clear</h2>
              {nextSpec ? (
                nextSpec.newMethods.length ? (
                  <>
                    <p>Level {nextSpec.id}, {nextSpec.title}, adds {nextSpec.newMethods.length === 1 ? "a new method" : `${nextSpec.newMethods.length} new methods`}.</p>
                    {nextSpec.newMethods.map((name) => <MethodCard key={name} name={name} fresh />)}
                  </>
                ) : (
                  <p>Level {nextSpec.id}, {nextSpec.title}, uses the same methods: {nextSpec.concept.toLowerCase()} this time.</p>
                )
              ) : (
                <p>All {LAST} levels are clear. Submit each one to run the hidden fields.</p>
              )}
              <button type="button" className="gw-olive is-amber" onClick={() => (nextSpec ? startLevel(nextSpec.id) : setDone(false))}>
                {nextSpec ? `Next: level ${nextSpec.id}` : "Close"}
              </button>
            </div>
          ) : null}
          <button type="button" className="gw-back" onClick={() => { setPlaying(false); setMode("menu"); }}><PixelIcon name="left" size={14} />Menu</button>
        </div>
      ) : null}
    </div>
  );
}

function MethodCard({ name, fresh }: { name: string; fresh: boolean }) {
  const doc = METHODS[name];
  if (!doc) return null;
  return (
    <article className={fresh ? "gw-method is-new" : "gw-method"}>
      <h3>
        <code>{doc.sig}</code>
        {fresh ? <span className="gw-new">New</span> : null}
      </h3>
      <p>{doc.does} <span className="gw-returns">Returns {doc.returns}.</span></p>
      <figure className="gw-preview">
        <video
          className="gw-preview-anim"
          width={480}
          height={360}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={`${PREVIEW_DIR}/${name}-poster.webp`}
        >
          <source src={`${PREVIEW_DIR}/${name}.webm`} type="video/webm" />
          <source src={`${PREVIEW_DIR}/${name}.mp4`} type="video/mp4" />
        </video>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="gw-preview-still" src={`${PREVIEW_DIR}/${name}-poster.webp`} alt="" width={480} height={360} loading="lazy" decoding="async" />
        <figcaption>{doc.steps}</figcaption>
      </figure>
      <pre>{doc.example}</pre>
    </article>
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
  onDock,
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
  onDock: (dock: "left" | "right") => void;
  onMin: () => void;
  onClose: () => void;
}) {
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  return (
    <section className={`${win.id === "main" ? "gw-win is-main" : "gw-win"}${win.dock ? " is-docked" : ""}`} style={{ left: win.x, top: win.y, width: win.w, height: win.min ? 72 : win.h }} aria-label={`${win.name} editor window`}>
      <header
        className="gw-bar"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          drag.current = { x: event.clientX, y: event.clientY, left: win.x, top: win.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start) return;
          onMove(start.left + event.clientX - start.x, start.top + event.clientY - start.y);
        }}
        onPointerUp={(event) => {
          if (drag.current && event.clientX > window.innerWidth * 0.57) onDock("right");
          else if (drag.current && event.clientX < window.innerWidth * 0.4) onDock("left");
          drag.current = null;
        }}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={(event) => {
          const step = event.shiftKey ? 48 : 16;
          if (event.key === "ArrowLeft") { event.preventDefault(); onMove(win.x - step, win.y); }
          if (event.key === "ArrowRight") { event.preventDefault(); onMove(win.x + step, win.y); }
          if (event.key === "ArrowUp") { event.preventDefault(); onMove(win.x, win.y - step); }
          if (event.key === "ArrowDown") { event.preventDefault(); onMove(win.x, win.y + step); }
        }}
        tabIndex={0}
        aria-label="Move editor. Use arrow keys; dock left or right with the adjacent buttons."
      >
        <button type="button" className={running || busy ? "is-stop" : "is-play"} onPointerDown={(event) => event.stopPropagation()} onClick={running ? onStop : onRun} aria-label={running ? "Stop" : "Run"}>
          <PixelIcon name={running || busy ? "stop" : "run"} />
        </button>
        {running ? <button type="button" className="is-step" onPointerDown={(event) => event.stopPropagation()} onClick={onStep} aria-label="Step"><PixelIcon name="step" /></button> : null}
        <span>{win.name}</span>
        <button type="button" className="is-slate" onPointerDown={(event) => event.stopPropagation()} onClick={() => onDock(win.dock === "left" ? "right" : "left")} aria-label={win.dock === "left" ? "Dock editor right" : "Dock editor left"}><PixelIcon name={win.dock === "left" ? "rotr" : "rotl"} size={14} /></button>
        <button type="button" className="is-slate" onPointerDown={(event) => event.stopPropagation()} onClick={onMin} aria-label={win.min ? "Expand editor" : "Minimise editor"}><PixelIcon name="min" size={14} /></button>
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
          onPointerCancel={() => { drag.current = null; }}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") { event.preventDefault(); onResize(win.w + 24, win.h); }
            if (event.key === "ArrowLeft") { event.preventDefault(); onResize(win.w - 24, win.h); }
            if (event.key === "ArrowDown") { event.preventDefault(); onResize(win.w, win.h + 24); }
            if (event.key === "ArrowUp") { event.preventDefault(); onResize(win.w, win.h - 24); }
          }}
        >
          <PixelIcon name="grip" />
        </button>
      )}
    </section>
  );
}
