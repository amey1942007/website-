/* global importScripts, loadPyodide, DroneEngine */
importScripts("/workers/farm-engine.js");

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

function guardLanguage(code, unlocks) {
  const has = (name) => (unlocks[name] || 0) > 0;
  if (/\bwhile\b/.test(code) && !has("Loops")) throw new Error("while is locked. Unlock Loops.");
  if (/\bfor\b/.test(code) && (unlocks.Expand || 0) < 2) throw new Error("for is locked until the farm expands.");
  if (/\bdef\b/.test(code) && !has("Functions")) throw new Error("def is locked. Unlock Functions.");
  if (/\bif\b/.test(code) && !has("Operators") && !has("Senses")) throw new Error("if is locked. Unlock Operators.");
  if (/\[/.test(code) && !has("Lists")) throw new Error("lists are locked. Unlock Lists.");
}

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
    Tree = "Tree"
    Carrot = "Carrot"
    Pumpkin = "Pumpkin"
    Dead_Pumpkin = "Dead_Pumpkin"
    Sunflower = "Sunflower"
    Cactus = "Cactus"
    Hedge = "Hedge"
    Treasure = "Treasure"
    Apple = "Apple"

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

def measure(direction=None):
    value = _api.measure(None if direction is None else _name(direction))
    if value is None:
        return None
    try:
        return tuple(int(part) for part in value)
    except Exception:
        return value

def use_item(item, n=1):
    return bool(_call(_api.use_item, _name(item), int(n)))

def do_a_flip():
    return bool(_call(_api.do_a_flip))

def num_items(item):
    return float(_api.num_items(_name(item)))

def can_move(direction):
    return bool(_api.can_move(_name(direction)))

def swap(direction):
    return bool(_call(_api.swap, _name(direction)))

def get_water():
    return float(_api.get_water())

def get_tick_count():
    return int(_api.get_tick_count())

def get_time():
    return float(_api.get_time())

def clear():
    return _call(_api.clear)

def change_hat(hat):
    return _call(_api.change_hat, _name(hat))

def unlock(name):
    return bool(_call(_api.unlock, _name(name)))

def num_unlocked(name):
    return int(_api.num_unlocked(_name(name)))

def get_cost(thing, level=None):
    raw = _api.get_cost(_name(thing))
    if not raw:
        return None
    import json
    return json.loads(raw)

def print(*args):
    _api.print(" ".join(str(arg) for arg in args))

def quick_print(*args):
    _api.quick_print(" ".join(str(arg) for arg in args))

class Items:
    Hay = "Hay"
    Wood = "Wood"
    Carrot = "Carrot"
    Pumpkin = "Pumpkin"
    Power = "Power"
    Cactus = "Cactus"
    Gold = "Gold"
    Bone = "Bone"
    Water = "Water"
    Fertilizer = "Fertilizer"
    Weird_Substance = "Weird_Substance"

class Grounds:
    Grassland = "Grassland"
    Soil = "Soil"

class Unlocks:
    Loops = "Loops"
    Expand = "Expand"
    Plant = "Plant"
    Senses = "Senses"
    Operators = "Operators"
    Carrots = "Carrots"
    Trees = "Trees"
    Pumpkins = "Pumpkins"
    Sunflowers = "Sunflowers"
    Cactus = "Cactus"
    Mazes = "Mazes"
    Dinosaurs = "Dinosaurs"
    Watering = "Watering"
    Fertilizer = "Fertilizer"
    Functions = "Functions"
    Lists = "Lists"
    Variables = "Variables"

class Hats:
    Straw_Hat = "Straw_Hat"
    Dinosaur_Hat = "Dinosaur_Hat"

steps = 0
user_obj = compile(user_code, "<user>", "exec")
def trace(frame, event, arg):
    global steps
    if event == "line":
        steps += 1
        if steps > 250000:
            raise RuntimeError("Program took too many steps. Check for an infinite loop.")
        if frame.f_code is user_obj:
            _api.set_line(frame.f_lineno)
    return trace

sys.settrace(trace)
try:
    exec(user_obj, globals())
finally:
    sys.settrace(None)
`;

function farmOptions(msg, preset) {
  const options = Object.assign({}, preset, { seed: msg.seed || preset.seed || 1 });
  if (msg.size) options.size = msg.size;
  if (msg.startX != null) options.startX = msg.startX;
  if (msg.startY != null) options.startY = msg.startY;
  if (msg.maxTicks) options.maxTicks = msg.maxTicks;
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
      const preset = FarmEngine.LEVELS[msg.levelId];
      const sim = FarmEngine.createFarm(farmOptions(msg, preset));
      self.postMessage({ id, ok: true, initial: sim.snapshot(), meta: { ...sim.meta, title: preset.title, brief: preset.brief } });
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
      const preset = FarmEngine.LEVELS[msg.levelId];
      const sim = FarmEngine.createFarm(farmOptions(msg, preset));
      guardLanguage(String(msg.code || ""), sim.unlocks);
      py.globals.set("_api", {
        move: (dir) => sim.move(String(dir)),
        till: () => sim.till(),
        plant: (entity) => sim.plant(String(entity)),
        harvest: () => sim.harvest(),
        can_harvest: () => sim.canHarvest(),
        can_move: (dir) => sim.canMove(String(dir)),
        swap: (dir) => sim.swap(String(dir)),
        get_pos_x: () => sim.posX(),
        get_pos_y: () => sim.posY(),
        get_world_size: () => sim.worldSize(),
        get_entity_type: () => sim.entity(),
        get_ground_type: () => sim.ground(),
        measure: (dir) => sim.measure(dir ? String(dir) : null),
        use_item: (item, n) => sim.useItem(String(item), Number(n) || 1),
        do_a_flip: () => sim.flip(),
        num_items: (item) => sim.numItems(String(item)),
        get_water: () => sim.water(),
        get_tick_count: () => sim.ticks(),
        get_time: () => sim.time(),
        clear: () => sim.clearFarm(),
        change_hat: (hat) => sim.changeHat(String(hat)),
        unlock: (name) => sim.unlock(String(name)),
        num_unlocked: (name) => sim.unlocked(String(name)),
        get_cost: (name) => {
          const cost = sim.nextCost(String(name));
          return cost ? JSON.stringify(cost) : "";
        },
        print: (text) => sim.print(text),
        quick_print: (text) => sim.quickPrint(text),
        set_line: (n) => sim.setLine(Number(n) || 0),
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
