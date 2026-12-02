"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { problems } from "@/content/problem-statements";
import { CodePane } from "@/components/editor/CodePane";
import { Sprite } from "@/components/ps/sprites";
import { saveProgress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePythonWorker, type DroneFrame } from "@/lib/usePythonWorker";

const FarmWorld = dynamic(() => import("./FarmWorld").then((mod) => mod.FarmWorld), { ssr: false });

const ps = problems["coding-drone-farm"];

export function FarmGame() {
  const { session } = useAuth();
  const { run, stop } = usePythonWorker();
  const [level, setLevel] = useState(1);
  const [cleared, setCleared] = useState(0);
  const [code, setCode] = useState<Record<number, string>>({ 1: "", 2: "", 3: "", 4: "", 5: "" });
  const [frame, setFrame] = useState<DroneFrame | null>(null);
  const [log, setLog] = useState<DroneFrame[]>([]);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<string>(ps.levels[0].brief);
  const [panel, setPanel] = useState<"items" | "research">("items");
  const [file, setFile] = useState<"main" | "notes">("main");
  const [notes, setNotes] = useState("");
  const [tutorial, setTutorial] = useState(true);

  useEffect(() => {
    let cancelled = false;
    run({ kind: "preview", levelId: level }).then((response) => {
      if (cancelled || !response.ok) return;
      setFrame(response.initial as DroneFrame);
      setLog([]);
      setCursor(0);
      setPlaying(false);
      const meta = response.meta as { brief?: string } | undefined;
      if (meta?.brief) setBrief(meta.brief);
    });
    return () => {
      cancelled = true;
    };
  }, [level, run]);

  useEffect(() => {
    if (!playing || log.length === 0) return;
    const timer = window.setTimeout(() => {
      setCursor((current) => {
        if (current >= log.length - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, Math.round(280 / speed));
    return () => window.clearTimeout(timer);
  }, [playing, cursor, log.length, speed]);

  const shown = log[cursor] ?? frame;

  async function onRun() {
    if (!session) return;
    setBusy(true);
    setError(null);
    setNote("Loading Python…");
    setPlaying(false);
    try {
      const program = `${notes}\n${code[level] ?? ""}`;
      const response = await run({ kind: "drone", levelId: level, code: program });
      const nextLog = (response.log as DroneFrame[]) || [];
      setLog(nextLog);
      setCursor(0);
      if (nextLog[0]) setFrame(nextLog[0]);
      setPlaying(nextLog.length > 0);
      const won = Boolean(response.won);
      if (won) {
        setCleared((current) => Math.max(current, level));
        setNote(level === 5 ? "Treasure sheet complete." : `Level ${level} cleared.`);
      } else {
        setNote(response.error ? String(response.error) : "Target not met.");
      }
      try {
        await saveProgress(session.token, {
          psSlug: ps.slug,
          status: won && level === 5 ? "completed" : "in_progress",
          score: won ? level : null,
          level: won ? level : null,
          code: code[level] ?? "",
          payload: { levelCode: code, engine: "farmer-1.0" },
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

  return (
    <div className="farm-app">
      <h1>{ps.title}</h1>
      <p className="lead">{brief}</p>
      <div className="toolbar">
        <div className="level-tabs">
          {ps.levels.map((item) => (
            <button key={item.id} type="button" className="btn secondary" aria-pressed={item.id === level} disabled={item.id > cleared + 1} onClick={() => setLevel(item.id)}>
              {item.id}. {item.title}
            </button>
          ))}
        </div>
      </div>
      <div className="farm-layout">
        <div>
          <div className="hud">
            <span>{shown?.ticks ?? 0} ticks</span>
            <span>{shown?.won ? "Target met" : "Running sheet"}</span>
          </div>
          <div className="farm-world-wrap">
            {shown ? <FarmWorld frame={shown} /> : <p className="lead">Loading the field…</p>}
          </div>
          <div className="toolbar">
            <button type="button" className="btn" onClick={onRun} disabled={busy}>Run</button>
            <button type="button" className="btn secondary" onClick={() => { setPlaying(false); if (busy) stop(); }}>Stop</button>
            <label className="muted">Speed <input type="range" min={1} max={12} value={speed} onChange={(event) => setSpeed(Number(event.target.value))} /></label>
          </div>
          {note ? <p className={note.includes("cleared") || note.includes("complete") ? "form-ok" : "lead"}>{note}</p> : null}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
        </div>
        <div className="farm-side">
          <div className="level-tabs">
            <button type="button" className="btn secondary" aria-pressed={panel === "items"} onClick={() => setPanel("items")}>Items</button>
            <button type="button" className="btn secondary" aria-pressed={panel === "research"} onClick={() => setPanel("research")}>Research</button>
          </div>
          {panel === "items" ? (
            <ul className="item-list">
              {Object.entries(shown?.inventory || {}).filter(([, count]) => count > 0).map(([name, count]) => (
                <li key={name}><Sprite name={name === "Cactus" ? "CactusItem" : name} /><span>{name}</span><b>{count}</b></li>
              ))}
              {Object.values(shown?.inventory || {}).every((count) => !count) ? <li>Empty</li> : null}
            </ul>
          ) : (
            <ul className="item-list research">
              {[
                ["Loops", "5 Hay"],
                ["Expand", "30 Hay"],
                ["Plant", "50 Hay"],
                ["Senses", "100 Hay"],
                ["Carrots", "50 Wood"],
                ["Trees", "70 Carrot"],
                ["Pumpkins", "200 Carrot"],
                ["Sunflowers", "500 Carrot"],
                ["Cactus", "5000 Pumpkin"],
                ["Mazes", "1000 Weird substance"],
                ["Dinosaurs", "2000 Cactus"],
              ].map(([name, cost]) => (
                <li key={name}><span>{name}</span><b>{cost}</b></li>
              ))}
            </ul>
          )}
          <div className="level-tabs">
            <button type="button" className="btn secondary" aria-pressed={file === "main"} onClick={() => setFile("main")}>main.py</button>
            <button type="button" className="btn secondary" aria-pressed={file === "notes"} onClick={() => setFile("notes")}>notes.py</button>
          </div>
          {file === "main" ? (
            <CodePane value={code[level] ?? ""} onChange={(value) => setCode((current) => ({ ...current, [level]: value }))} label="main.py" />
          ) : (
            <CodePane value={notes} onChange={setNotes} label="notes.py" />
          )}
        </div>
      </div>
      {tutorial && level === 1 ? (
        <div className="modal-back">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="farm-tutorial">
            <h2 id="farm-tutorial">First sheet</h2>
            <p>move(North) walks one tile and wraps at the edge. can_harvest() then harvest() cuts grass into hay. A loop that walks and cuts will clear this sheet.</p>
            <button type="button" className="btn" onClick={() => setTutorial(false)}>Start</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
