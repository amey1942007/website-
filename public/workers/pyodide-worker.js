/* global importScripts, loadPyodide, DroneEngine */
importScripts("/workers/drone-engine.js");

const PYODIDE_BASE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
let pyodidePromise = null;

function loadPython() {
  if (!pyodidePromise) {
    importScripts(PYODIDE_BASE + "pyodide.js");
    pyodidePromise = loadPyodide({ indexURL: PYODIDE_BASE });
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

const DRONE = `
import sys

class Direction:
    def __init__(self, name):
        self.name = name
    def __str__(self):
        return self.name
    def __repr__(self):
        return self.name

North = Direction("North")
South = Direction("South")
East = Direction("East")
West = Direction("West")

class Entities:
    Grass = "Grass"
    Bush = "Bush"
    Carrot = "Carrot"
    Pumpkin = "Pumpkin"

class Items:
    Grass = "Grass"
    Bush = "Bush"
    Carrot = "Carrot"
    Pumpkin = "Pumpkin"
    Water = "Water"
    Carrot_Seed = "Carrot_Seed"
    Pumpkin_Seed = "Pumpkin_Seed"
    MegaPumpkin = "MegaPumpkin"

class Grounds:
    Grassland = "Grassland"
    Soil = "Soil"

def _name(value):
    if hasattr(value, "name"):
        return value.name
    return str(value)

def _call(fn, *args):
    try:
        return fn(*args)
    except Exception as exc:
        raise RuntimeError(str(exc))

def move(direction):
    return bool(_call(_api.move, _name(direction)))

def till():
    return bool(_call(_api.till))

def plant(entity):
    return bool(_call(_api.plant, _name(entity)))

def harvest():
    return bool(_call(_api.harvest))

def can_harvest():
    return bool(_api.can_harvest())

def get_pos_x():
    return int(_api.get_pos_x())

def get_pos_y():
    return int(_api.get_pos_y())

def get_world_size():
    return int(_api.get_world_size())

def get_entity_type():
    value = _api.get_entity_type()
    if value is None:
        return None
    return str(value)

def get_ground_type():
    return str(_api.get_ground_type())

def measure():
    value = _api.measure()
    if value is None:
        return None
    return float(value)

def use_item(item):
    return bool(_call(_api.use_item, _name(item)))

def do_a_flip():
    return bool(_call(_api.do_a_flip))

def num_items(item):
    return int(_api.num_items(_name(item)))

steps = 0
def trace(frame, event, arg):
    global steps
    if event == "line":
        steps += 1
        if steps > 250000:
            raise RuntimeError("Program took too many steps. Check for an infinite loop.")
    return trace

sys.settrace(trace)
try:
    exec(user_code, globals())
finally:
    sys.settrace(None)
`;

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
      const sim = DroneEngine.createSimulation(msg.levelId);
      self.postMessage({ id, ok: true, initial: sim.snapshot(), meta: sim.meta });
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
      const sim = DroneEngine.createSimulation(msg.levelId);
      py.globals.set("_api", {
        move: (dir) => sim.move(String(dir)),
        till: () => sim.till(),
        plant: (entity) => sim.plant(String(entity)),
        harvest: () => sim.harvest(),
        can_harvest: () => sim.canHarvest(),
        get_pos_x: () => sim.posX(),
        get_pos_y: () => sim.posY(),
        get_world_size: () => sim.worldSize(),
        get_entity_type: () => sim.entityType(),
        get_ground_type: () => sim.groundType(),
        measure: () => sim.measure(),
        use_item: (item) => sim.useItem(String(item)),
        do_a_flip: () => sim.flip(),
        num_items: (item) => sim.numItems(String(item)),
      });
      py.globals.set("user_code", String(msg.code || ""));
      let error = null;
      try {
        await py.runPythonAsync(DRONE);
      } catch (err) {
        error = String(err && err.message ? err.message : err);
      }
      self.postMessage({
        id,
        ok: Boolean(sim.won) || !error,
        won: sim.won,
        error: sim.won ? null : error || sim.error,
        log: sim.log,
        actions: sim.actions,
        meta: sim.meta,
      });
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
