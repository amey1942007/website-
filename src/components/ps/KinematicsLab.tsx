"use client";

import { useState } from "react";
import { problems } from "@/content/problem-statements";
import { PyEditor } from "@/components/editor/PyEditor";
import { ArmViz } from "@/components/ps/ArmViz";
import { saveProgress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { closeEnough, TOLERANCE, visibleCases } from "@/lib/kinematics.mjs";
import { useMyProgress } from "@/lib/useProgress";
import { usePythonWorker, type KinResult } from "@/lib/usePythonWorker";

const ps = problems["coding-kinematics"];
const visible = visibleCases();

type CaseResult = { x: number | null; y: number | null; pass: boolean; error: string | null };

export function KinematicsLab() {
  const { session } = useAuth();
  const { rows, loaded } = useMyProgress();
  const { run, stop } = usePythonWorker();
  const saved = rows.find((row) => row.psSlug === ps.slug);
  const [booted, setBooted] = useState(false);
  const [code, setCode] = useState<string>(ps.stub);
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visibleResults, setVisibleResults] = useState<(CaseResult | null)[]>([null, null]);
  const [summary, setSummary] = useState<string | null>(null);

  if (loaded && !booted) {
    setBooted(true);
    if (saved?.code) setCode(saved.code);
  }

  async function execute(cases: { lengths: number[]; angles: number[]; expected: { x: number; y: number } }[]) {
    const response = await run({ kind: "kinematics", code, cases });
    if (!response.ok && response.error) throw new Error(String(response.error));
    const results = (response.results as KinResult[]) || [];
    return results.map((result, index) => {
      const expected = cases[index].expected;
      const actual = result.ok && result.x != null && result.y != null ? { x: result.x, y: result.y } : null;
      return {
        x: result.x,
        y: result.y,
        error: result.error,
        pass: actual ? closeEnough(actual, expected) : false,
      };
    });
  }

  async function onRun() {
    setBusy("run");
    setError(null);
    setMessage("Loading Python…");
    try {
      const results = await execute(visible);
      setVisibleResults(results);
      setMessage(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Run failed");
      setMessage(null);
    } finally {
      setBusy(null);
    }
  }

  async function onSubmit() {
    if (!session) return;
    setBusy("submit");
    setError(null);
    setMessage("Running hidden checks…");
    try {
      const spec = await fetch("/api/grade/kinematics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "cases" }),
      }).then((response) => response.json() as Promise<{ cases?: { lengths: number[]; angles: number[] }[]; error?: string }>);
      if (!spec.cases) throw new Error(spec.error || "Could not load hidden checks");
      const response = await run({ kind: "kinematics", code, cases: spec.cases });
      if (!response.ok && response.error) throw new Error(String(response.error));
      const raw = (response.results as KinResult[]) || [];
      const grade = await fetch("/api/grade/kinematics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "grade",
          results: raw.map((item) => ({ x: item.x, y: item.y })),
        }),
      }).then((res) => res.json() as Promise<{ passed: number; total: number }>);
      const visibleResultsNow = await execute(visible);
      setVisibleResults(visibleResultsNow);
      const completed = grade.passed === grade.total && grade.total > 0;
      await saveProgress(session.token, {
        psSlug: ps.slug,
        status: completed ? "completed" : "submitted",
        score: grade.passed,
        testsPassed: grade.passed,
        testsTotal: grade.total,
        code,
        attempt: true,
        payload: { tolerance: TOLERANCE, hidden: true },
      });
      setSummary(`${grade.passed}/${grade.total} hidden checks passed. Saved.`);
      setMessage(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
      setMessage(null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <h1>{ps.title}</h1>
      <p className="lead">{ps.body}</p>
      <div className="toolbar">
        <label className="btn secondary">
          Upload .py
          <input
            className="sr-only"
            type="file"
            accept=".py,text/x-python,text/plain"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setCode(await file.text());
              event.target.value = "";
            }}
          />
        </label>
        <button type="button" className="btn is-green" onClick={() => { setMessage("Loading Python…"); onRun(); }} disabled={busy !== null}>
          {busy === "run" ? "Running…" : "Run"}
        </button>
        <button type="button" className="btn is-amber" onClick={onSubmit} disabled={busy !== null}>
          {busy === "submit" ? "Submitting…" : "Submit"}
        </button>
        <button type="button" className="btn is-red" onClick={stop} disabled={busy === null}>Stop</button>
      </div>
      {message && <p className="lead">{message}</p>}
      {error && <p className="form-error">{error}</p>}
      {summary && <p className="form-ok">{summary}</p>}
      <div className="split">
        <PyEditor value={code} onChange={setCode} label="Python editor" />
        <div className="arm-grid">
          {visible.map((test, index) => {
            const result = visibleResults[index];
            return (
              <article className="arm-card" key={index}>
                <header>
                  <strong>Test {index + 1}</strong>
                  {result && <span className={result.pass ? "pass" : "fail"}>{result.pass ? "Pass" : "Fail"}</span>}
                </header>
                <ArmViz
                  lengths={test.lengths}
                  angles={test.angles}
                  expected={test.expected}
                  actual={result && result.x != null && result.y != null ? { x: result.x, y: result.y } : null}
                  passed={result ? result.pass : null}
                />
                <p className="muted">
                  lengths [{test.lengths.join(", ")}] · angles [{test.angles.join(", ")}]
                  <br />
                  expected ({test.expected.x.toFixed(3)}, {test.expected.y.toFixed(3)})
                  {result?.error ? ` · ${result.error}` : ""}
                  {result && result.x != null && result.y != null ? ` · yours (${result.x.toFixed(3)}, ${result.y.toFixed(3)})` : ""}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
