/* global importScripts, loadPyodide, DroneLevels */
importScripts("/workers/drone-levels.js");

// Same-origin copy first (scripts/copy-pyodide.mjs puts it there at build time), CDN only as a fallback.
const PYODIDE_LOCAL = "/pyodide/";
const PYODIDE_CDN = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
let pyodidePromise = null;

function loadFrom(base) {
  importScripts(base + "pyodide.js");
  return loadPyodide({ indexURL: base });
}

function loadPython() {
  if (!pyodidePromise) {
    let local;
    try {
      local = loadFrom(PYODIDE_LOCAL);
    } catch {
      local = Promise.reject(new Error("no local pyodide"));
    }
    pyodidePromise = local.catch(() => loadFrom(PYODIDE_CDN));
  }
  return pyodidePromise;
}

const KINEMATICS = `
import json, sys
cases = json.loads(cases_json)
namespace = {}
exec(user_code, namespace, namespace)
if "forward_kinematics" not in namespace:
    raise RuntimeError("Define forward_kinematics(lengths, angles)")
steps = 0
def trace(frame, event, arg):
    global steps
    if event == "line":
        steps += 1
        if steps > 200000:
            raise RuntimeError("Execution limit exceeded")
    return trace
sys.settrace(trace)
out = []
try:
    for case in cases:
        try:
            lengths = [float(v) for v in case["lengths"]]
            angles = [float(v) for v in case["angles"]]
            result = namespace["forward_kinematics"](lengths, angles)
            out.append({"ok": True, "x": float(result[0]), "y": float(result[1]), "error": None})
        except Exception as exc:
            out.append({"ok": False, "x": None, "y": None, "error": str(exc)})
finally:
    sys.settrace(None)
json.dumps(out)
`;

function levelOptions(msg) {
  const options = {};
  if (msg.seed) options.seed = msg.seed;
  if (msg.size) options.size = msg.size;
  if (msg.startX != null && msg.startY != null) options.start = [msg.startX, msg.startY];
  return options;
}

function plainResults(jsonText) {
  const rows = JSON.parse(jsonText);
  return rows.map((row) => ({
    ok: Boolean(row.ok),
    x: row.x == null ? null : Number(row.x),
    y: row.y == null ? null : Number(row.y),
    error: row.error ? String(row.error) : null,
  }));
}

self.onmessage = async (event) => {
  const msg = event.data || {};
  const id = msg.id;
  try {
    if (msg.kind === "preview") {
      const sim = DroneLevels.createLevel(msg.levelId, levelOptions(msg));
      self.postMessage({ id, ok: true, initial: sim.initial(), meta: { maxTicks: sim.maxTicks, size: sim.n } });
      return;
    }
    const py = await loadPython();
    if (msg.kind === "kinematics") {
      py.globals.set("cases_json", JSON.stringify(msg.cases || []));
      py.globals.set("user_code", String(msg.code || ""));
      const encoded = await py.runPythonAsync(KINEMATICS);
      self.postMessage({ id, ok: true, results: plainResults(String(encoded)) });
      return;
    }
    if (msg.kind === "drone") {
      const result = await DroneLevels.runProgram(py, msg.levelId, String(msg.code || ""), levelOptions(msg));
      self.postMessage({ id, ok: result.won, won: result.won, error: result.error, log: result.log, ticks: result.ticks, maxTicks: result.maxTicks, out: result.out });
      return;
    }
    self.postMessage({ id, ok: false, error: "Unknown job" });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: String(err && err.message ? err.message : err),
    });
  }
};
