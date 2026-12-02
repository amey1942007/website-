"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { droneExample, droneTutorial, problems } from "@/content/problem-statements";
import { CodePane } from "@/components/editor/CodePane";
import { saveProgress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useMyProgress } from "@/lib/useProgress";
import { usePythonWorker, type DroneFrame } from "@/lib/usePythonWorker";

const ps = problems["coding-drone-farm"];
const levels = ps.levels;

const groundColor: Record<string, string> = {
  Grassland: "#d5e6c8",
  Soil: "#b88862",
};
const cropColor: Record<string, string> = {
  Grass: "#2f8a45",
  Bush: "#1c6b38",
  Carrot: "#e07a2f",
  Pumpkin: "#e39b12",
  MegaPumpkin: "#c2410c",
};

export function DroneFarm() {
  const reduce = useReducedMotion();
  const { session } = useAuth();
  const { rows, loaded } = useMyProgress();
  const { run, stop } = usePythonWorker();
  const saved = rows.find((row) => row.psSlug === ps.slug);
  const [booted, setBooted] = useState(false);
  const [level, setLevel] = useState(1);
  const [codes, setCodes] = useState<Record<number, string>>({ 1: "", 2: "", 3: "", 4: "", 5: "" });
  const [frame, setFrame] = useState<DroneFrame | null>(null);
  const [log, setLog] = useState<DroneFrame[]>([]);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(reduce ? 10 : 3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [tutorial, setTutorial] = useState(false);
  const [step, setStep] = useState(0);
  const tutorialRef = useRef<HTMLDivElement>(null);
  const [budget, setBudget] = useState(80);
  const [cleared, setCleared] = useState(0);

  if (loaded && !booted) {
    setBooted(true);
    const payload = (saved?.payload ?? {}) as { levelCode?: Record<string, string> };
    const nextCodes: Record<number, string> = { 1: "", 2: "", 3: "", 4: "", 5: "" };
    for (let id = 1; id <= 5; id += 1) {
      nextCodes[id] = payload.levelCode?.[String(id)] || (id === 1 ? saved?.code || "" : "");
    }
    setCodes(nextCodes);
    const open = saved?.currentLevel ? Math.min(5, saved.currentLevel >= 5 ? 5 : saved.currentLevel + 1) : 1;
    setLevel(open);
    setCleared(saved?.currentLevel ?? 0);
    if (typeof window !== "undefined" && window.localStorage.getItem("recruit.drone.tutorial") !== "seen") {
      setTutorial(true);
    }
  }

  useEffect(() => {
    let cancelled = false;
    run({ kind: "preview", levelId: level }).then((response) => {
      if (cancelled || !response.ok) return;
      setFrame(response.initial as DroneFrame);
      setLog([]);
      setCursor(0);
      setPlaying(false);
      const meta = response.meta as { budget?: number } | undefined;
      if (meta?.budget) setBudget(meta.budget);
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
    }, Math.round(520 / speed));
    return () => window.clearTimeout(timer);
  }, [playing, cursor, log.length, speed]);

  const shown = log[cursor] ?? frame;
  const brief = levels.find((item) => item.id === level)?.brief ?? "";
  const size = shown?.grid.length ?? 3;

  function closeTutorial() {
    setTutorial(false);
    window.localStorage.setItem("recruit.drone.tutorial", "seen");
  }

  useEffect(() => {
    if (!tutorial) return;
    const node = tutorialRef.current;
    const previously = document.activeElement as HTMLElement | null;
    node?.querySelector<HTMLElement>("button")?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeTutorial();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previously?.focus();
    };
  }, [tutorial]);

  async function onRun() {
    if (!session) return;
    setBusy(true);
    setError(null);
    setNote("Loading Python…");
    setPlaying(false);
    try {
      const response = await run({ kind: "drone", levelId: level, code: codes[level] ?? "" });
      const nextLog = (response.log as DroneFrame[]) || [];
      setLog(nextLog);
      setCursor(0);
      if (nextLog[0]) setFrame(nextLog[0]);
      setPlaying(nextLog.length > 0);
      const won = Boolean(response.won);
      const levelCode = { ...codes, [level]: codes[level] ?? "" };
      const payload = { levelCode: Object.fromEntries(Object.entries(levelCode).map(([k, v]) => [k, v])) };
      if (won) {
        setCleared((current) => Math.max(current, level));
        setNote(level === 5 ? "Field cleared." : `Level ${level} cleared.`);
      } else {
        setNote(response.error ? String(response.error) : "Not cleared yet.");
      }
      try {
        await saveProgress(session.token, {
          psSlug: ps.slug,
          status: won && level === 5 ? "completed" : "in_progress",
          score: won ? level : null,
          level: won ? level : null,
          code: codes[level] ?? "",
          payload,
          attempt: true,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Run failed");
      setNote(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>{ps.title}</h1>
      <p className="lead">{ps.body}</p>
      <div className="toolbar">
        <div className="level-tabs">
          {levels.map((item) => (
            <button
              key={item.id}
              type="button"
              className="btn secondary"
              aria-pressed={item.id === level}
              disabled={item.id > cleared + 1}
              onClick={() => setLevel(item.id)}
            >
              {item.id}. {item.title}
            </button>
          ))}
        </div>
        <button type="button" className="btn secondary" onClick={() => { setStep(0); setTutorial(true); }}>
          Tutorial
        </button>
      </div>
      <div className="split">
        <div>
          <div className="hud">
            <span>{brief}</span>
            <span>{shown?.actions ?? 0}/{budget}</span>
          </div>
          <div className="farm" style={{ aspectRatio: "1" }}>
            <div className="farm-grid" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
              {Array.from({ length: size }, (_, row) => size - 1 - row).map((y) =>
                Array.from({ length: size }, (_, x) => {
                  const tile = shown?.grid?.[y]?.[x];
                  const entity = tile?.entity;
                  return (
                    <div key={`${x}-${y}`} className="tile" style={{ background: groundColor[tile?.ground || "Grassland"] }}>
                      {entity && <span className="crop" style={{ background: cropColor[entity] || "#333" }} />}
                      {entity && entity !== "MegaPumpkin" && (
                        <span className="growth"><span style={{ width: `${Math.min(100, ((tile?.growth || 0) / 10) * 100)}%` }} /></span>
                      )}
                    </div>
                  );
                }),
              )}
            </div>
            {shown && (
              <svg className="drone" viewBox="0 0 64 64" style={{ left: `${((shown.drone.x + 0.5) / size) * 100}%`, top: `${((size - shown.drone.y - 0.5) / size) * 100}%` }} aria-hidden>
                <circle cx="32" cy="32" r="7" fill="#122033" />
                <rect x="6" y="29" width="52" height="4" rx="2" fill="#122033" />
                <circle cx="10" cy="31" r="8" fill="none" stroke="#1d4e89" strokeWidth="3" />
                <circle cx="54" cy="31" r="8" fill="none" stroke="#1d4e89" strokeWidth="3" />
              </svg>
            )}
          </div>
          <p className="muted">
            {Object.entries(shown?.inventory || {}).filter(([, count]) => count > 0).map(([name, count]) => `${name} ${count}`).join(" · ") || "Inventory empty"}
            {shown?.won ? " · cleared" : ""}
          </p>
          <div className="toolbar">
            <button type="button" className="btn" onClick={onRun} disabled={busy}>Run</button>
            <button type="button" className="btn secondary" onClick={() => { setPlaying(false); if (busy) stop(); setBusy(false); }}>Stop</button>
            <button type="button" className="btn secondary" onClick={() => { setPlaying(false); setLog([]); setCursor(0); run({ kind: "preview", levelId: level }).then((response) => setFrame(response.initial as DroneFrame)); }}>Reset</button>
            <label className="muted">
              Speed
              <input type="range" min={1} max={12} value={speed} onChange={(event) => setSpeed(Number(event.target.value))} />
            </label>
          </div>
          {note && <p className={note.includes("cleared") ? "form-ok" : "lead"}>{note}</p>}
          {error && <p className="form-error">{error}</p>}
        </div>
        <CodePane value={codes[level] ?? ""} onChange={(value) => setCodes((current) => ({ ...current, [level]: value }))} label="Drone program" />
      </div>
      {tutorial && (
        <div className="modal-back" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="tutorial-title" ref={tutorialRef}>
            <h2 id="tutorial-title">{droneTutorial[step].title}</h2>
            <p>{droneTutorial[step].body}</p>
            <div className="inline-actions">
              <button type="button" className="btn secondary" onClick={() => setStep((n) => Math.max(0, n - 1))} disabled={step === 0}>Back</button>
              {step < droneTutorial.length - 1 ? (
                <button type="button" className="btn" onClick={() => setStep((n) => n + 1)}>Next</button>
              ) : (
                <button type="button" className="btn" onClick={() => { setCodes((current) => ({ ...current, [level]: droneExample })); closeTutorial(); }}>
                  Put example in the editor
                </button>
              )}
              <button type="button" className="btn secondary" onClick={closeTutorial}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
