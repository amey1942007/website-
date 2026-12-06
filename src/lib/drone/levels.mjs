// Drone farm levels: one deterministic engine shared by the Pyodide worker, the page and the tests.
// Coordinates: x grows to the right, y grows up. Every action costs 10 ticks, every sensor 1 tick.

export const DIRS = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };
const WALL_DIR = { left: "West", right: "East", up: "North", down: "South" };
const BACK = { left: "right", right: "left", up: "down", down: "up" };
const ENTITY = {
  grass: "Grass", carrot: "Carrot", tree: "Tree", bush: "Bush", pumpkin: "Pumpkin",
  dead_pumpkin: "Dead_Pumpkin", sunflower: "Sunflower", cactus: "Cactus", treasure: "Treasure",
};
const ITEM = { grass: "Hay", carrot: "Carrot", tree: "Wood", bush: "Wood", pumpkin: "Pumpkin", sunflower: "Power", cactus: "Cactus", treasure: "Gold" };
const NEED = { Grass: 200, Bush: 1600, Tree: 2800, Carrot: 2400, Pumpkin: 800, Sunflower: 2000, Cactus: 400 };
const ACTION = 10;
const SENSOR = 1;

export const METHODS = {
  move: { steps: "right, right, up, left, left, down: one tile each call.", sig: "Drone.move(direction)", does: "Moves one tile: left, right, up or down. The field wraps at the edges.", example: "Drone.move(right)", returns: "True if it moved" },
  harvest: { steps: "Harvest a ripe tile, move right, harvest the next one.", sig: "Drone.harvest()", does: "Cuts whatever grows on this tile and adds it to the inventory.", example: "Drone.harvest()", returns: "True if something was harvested" },
  can_harvest: { steps: "Ask can_harvest(). Harvest only when it says True, then move on.", sig: "Drone.can_harvest()", does: "Checks if the plant under the drone is ripe.", example: "if Drone.can_harvest():\n    Drone.harvest()", returns: "True or False" },
  flip: { steps: "Flip grass into soil, move, flip again. Flipping soil turns it back into grass.", sig: "Drone.flip()", does: "Turns grass ground into soil, or soil back into grass. Clears the tile.", example: "Drone.flip()", returns: "None" },
  ground: { steps: "ground() reads grass, the drone flips, ground() now reads soil.", sig: "Drone.ground()", does: "Reads the ground under the drone.", example: "if Drone.ground() == grass:\n    Drone.flip()", returns: "soil or grass" },
  plant: { steps: "Plant a tree, move right, plant a bush, move right, plant a tree.", sig: "Drone.plant(crop)", does: "Plants a seed here. Carrots and pumpkins need soil.", example: "Drone.plant(carrot)", returns: "True if planted" },
  size: { steps: "size() reads the field width, then the drone walks that many tiles and is back at the start.", sig: "Drone.size()", does: "The width of the square field.", example: "n = Drone.size()", returns: "an int" },
  x: { steps: "x() reads the column; it goes up by one after each move(right).", sig: "Drone.x()", does: "The drone's column, from 0 on the left.", example: "col = Drone.x()", returns: "an int" },
  y: { steps: "y() reads the row; it goes up by one after each move(up).", sig: "Drone.y()", does: "The drone's row, from 0 at the bottom.", example: "row = Drone.y()", returns: "an int" },
  water: { steps: "Plant a carrot, water it: the soil darkens and the carrot grows 6x faster.", sig: "Drone.water()", does: "Waters this tile. Watered plants grow 6× faster until harvested.", example: "Drone.water()", returns: "None" },
  measure: { steps: "measure() reads the petals on each sunflower. Bigger flowers have more.", sig: "Drone.measure()", does: "Petals on a sunflower, or the height of a cactus.", example: "petals = Drone.measure()", returns: "an int, or None" },
  crop: { steps: "crop() names the plant: pumpkin, then dead_pumpkin, then None on bare soil.", sig: "Drone.crop()", does: "Names what grows on this tile.", example: "if Drone.crop() == dead_pumpkin:\n    Drone.plant(pumpkin)", returns: "a crop name, or None" },
  swap: { steps: "swap(right) trades this cactus with the one to its right.", sig: "Drone.swap(direction)", does: "Swaps this tile's plant with its neighbour's.", example: "Drone.swap(right)", returns: "True if swapped" },
  can_move: { steps: "can_move() checks each side for a hedge wall before the drone moves.", sig: "Drone.can_move(direction)", does: "Checks for a wall in that direction.", example: "if Drone.can_move(up):\n    Drone.move(up)", returns: "True or False" },
};

export const PREVIEW_DIR = "/farm/methods";

export const LEVELS = [
  {
    id: 1, title: "First cut", concept: "Calling methods", goal: "Harvest 3 hay.",
    methods: ["move", "harvest"], size: 3, start: [0, 0], seed: 11, maxTicks: 400,
    hint: "A harvested tile is empty. Move to a new tile before you harvest again.",
    starter: "# Harvest 3 hay.\nDrone.harvest()\nDrone.move(right)\n",
  },
  {
    id: 2, title: "Long row", concept: "for loops", goal: "Harvest 8 hay. Your code can be at most 4 lines.",
    methods: ["move", "harvest"], size: 8, start: [0, 3], seed: 12, maxTicks: 400, lineLimit: 4,
    hint: "for i in range(8): repeats the indented lines 8 times.",
    starter: "# Harvest 8 hay in at most 4 lines.\nfor i in range(2):\n    Drone.harvest()\n",
  },
  {
    id: 3, title: "Ripe only", concept: "while and if", goal: "Harvest 15 hay. Cutting unripe grass ends the run.",
    methods: ["move", "harvest", "can_harvest"], size: 5, start: [0, 2], seed: 13, maxTicks: 1600,
    hint: "Put the harvest inside if Drone.can_harvest(): and keep moving either way.",
    starter: "while True:\n    Drone.harvest()\n    Drone.move(right)\n",
  },
  {
    id: 4, title: "Break ground", concept: "Nested loops and sensing", goal: "Get a carrot on every tile. Carrots need soil.",
    methods: ["move", "flip", "plant", "ground", "size"], size: 4, start: [0, 0], seed: 14,
    hint: "flip() toggles. Flip only where Drone.ground() == grass, or you turn good soil back into grass.",
    starter: "n = Drone.size()\nfor row in range(n):\n    for col in range(n):\n        Drone.plant(carrot)\n        Drone.move(right)\n    Drone.move(up)\n",
  },
  {
    id: 5, title: "Checkerboard", concept: "Coordinates and %", goal: "Trees where x + y is even, bushes everywhere else. Trees can't touch trees.",
    methods: ["move", "plant", "x", "y", "size"], size: 6, start: [2, 3], seed: 15,
    hint: "(Drone.x() + Drone.y()) % 2 == 0 picks every other tile, wherever the drone starts.",
    starter: "n = Drone.size()\nfor row in range(n):\n    for col in range(n):\n        Drone.plant(tree)\n        Drone.move(right)\n    Drone.move(up)\n",
  },
  {
    id: 6, title: "Tend", concept: "Functions", goal: "Harvest 3 carrots per tile (48 on this field). Write a function tend() and call it on every tile.",
    methods: ["move", "harvest", "can_harvest", "plant", "water", "size"], size: 4, start: [0, 0], seed: 16,
    requireFunction: "tend",
    hint: "Dry carrots take 300 actions to grow. Watered ones take 50.",
    starter: "def tend():\n    if Drone.can_harvest():\n        Drone.harvest()\n        Drone.plant(carrot)\n\nn = Drone.size()\nwhile True:\n    for row in range(n):\n        for col in range(n):\n            tend()\n            Drone.move(right)\n        Drone.move(up)\n",
  },
  {
    id: 7, title: "Sunflowers", concept: "Lists and max()", goal: "Harvest every sunflower in the row, biggest first. Each flower can be measured once.",
    methods: ["move", "measure", "harvest", "size"], size: 6, start: [1, 2], seed: 17,
    hint: "Measure the whole row into a list first. petals.index(max(petals)) is how far right the biggest one is.",
    starter: "n = Drone.size()\npetals = []\nfor i in range(n):\n    petals.append(Drone.measure())\n    Drone.move(right)\n# The drone is back where it started.\n",
  },
  {
    id: 8, title: "Giant pumpkin", concept: "Flags and repeat-until", goal: "Grow one pumpkin over the whole field, then harvest it once. Some pumpkins die while ripening.",
    methods: ["move", "plant", "crop", "can_harvest", "harvest", "size"], size: 4, start: [0, 0], seed: 18,
    hint: "Sweep the field and set done = False whenever a tile is empty, dead or unripe. Stop when a sweep finds nothing to fix.",
    starter: "n = Drone.size()\nfor row in range(n):\n    for col in range(n):\n        Drone.plant(pumpkin)\n        Drone.move(right)\n    Drone.move(up)\n",
  },
  {
    id: 9, title: "Cactus sort", concept: "Sorting in place", goal: "Sort the cactus row from short (left) to tall (right), then harvest. Harvesting an unsorted row ends the run.",
    methods: ["move", "measure", "swap", "harvest", "size"], size: 6, start: [0, 0], seed: 19,
    hint: "Bubble sort: walk the row, and when a cactus is taller than the one to its right, swap(right). Repeat until a pass swaps nothing.",
    starter: "n = Drone.size()\n# The drone starts at x = 0.\nheights = []\nfor i in range(n):\n    heights.append(Drone.measure())\n    Drone.move(right)\nprint(heights)\n",
  },
  {
    id: 10, title: "Maze", concept: "Algorithms", goal: "Reach the treasure and harvest it. Harvesting anywhere else ends the run.",
    methods: ["move", "can_move", "crop", "harvest"], size: 7, start: [0, 0], seed: 20,
    hint: "Keep one hand on the wall: try the direction right of where you face, then straight, then left, then back.",
    starter: "turns = [up, right, down, left]\nfacing = 0\nwhile Drone.crop() != treasure:\n    # pick a direction, then move\n    Drone.move(turns[facing])\nDrone.harvest()\n",
  },
];

// Methods each level adds over the levels before it.
LEVELS.forEach((level, i) => {
  const before = new Set(LEVELS.slice(0, i).flatMap((l) => l.methods));
  level.newMethods = level.methods.filter((m) => !before.has(m));
});

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const GROW = { grass: 50, carrot: 3000, tree: 400, bush: 300, pumpkin: 200, sunflower: 400, cactus: 100 };

export class LevelError extends Error {}

export function createLevel(levelId, opts = {}) {
  const level = LEVELS[levelId - 1];
  if (!level) throw new Error(`No level ${levelId}`);
  const n = opts.size || level.size;
  const seed = opts.seed || level.seed;
  const rand = rng(seed * 7919 + levelId);
  const start = opts.start || level.start;
  const maxTicks = opts.maxTicks || ticksFor(levelId, n);
  const state = {
    n, x: start[0] % n, y: start[1] % n, ticks: 0, actions: 0, inv: {}, won: false, error: null,
    line: 0, log: [], tiles: [], maze: null, measured: new Set(), harvested: 0, calls: 0,
  };
  const blank = () => ({ ground: "grass", crop: null, age: 0, wet: false, value: 0, dies: false, plantings: 0 });
  for (let y = 0; y < n; y += 1) state.tiles.push(Array.from({ length: n }, blank));
  const at = (x, y) => state.tiles[y][x];
  const ripeGrass = (t) => { t.crop = "grass"; t.age = GROW.grass; };

  // ---- level layouts ----
  if (levelId === 1) {
    each((t) => ripeGrass(t));
  } else if (levelId === 2) {
    for (let x = 0; x < n; x += 1) ripeGrass(at(x, state.y));
  } else if (levelId === 3) {
    each((t) => { t.crop = "grass"; t.age = rand() < 0.4 ? GROW.grass : Math.floor(rand() * GROW.grass * 0.8); });
    at((state.x + 1) % n, state.y).age = 0;
  } else if (levelId === 4) {
    const cells = shuffle(allCells(), rand);
    const soil = Math.max(1, Math.round(cells.length * (0.35 + rand() * 0.2)));
    cells.forEach(([x, y], i) => { const t = at(x, y); if (i < soil) t.ground = "soil"; else ripeGrass(t); });
  } else if (levelId === 5) {
    each((t) => { t.crop = "grass"; t.age = Math.floor(rand() * GROW.grass); });
  } else if (levelId === 6) {
    each((t) => { t.ground = "soil"; t.crop = "carrot"; t.age = GROW.carrot; });
  } else if (levelId === 7) {
    const petals = shuffle(Array.from({ length: Math.max(n, 9) }, (_, i) => 7 + i), rand).slice(0, n);
    for (let x = 0; x < n; x += 1) Object.assign(at(x, state.y), { ground: "soil", crop: "sunflower", age: GROW.sunflower, value: petals[x] });
  } else if (levelId === 8) {
    each((t) => { t.ground = "soil"; });
  } else if (levelId === 9) {
    let heights;
    do heights = Array.from({ length: n }, () => Math.floor(rand() * 10));
    while (heights.every((h, i) => i === 0 || heights[i - 1] <= h));
    for (let x = 0; x < n; x += 1) Object.assign(at(x, state.y), { ground: "soil", crop: "cactus", age: GROW.cactus, value: heights[x] });
  } else if (levelId === 10) {
    makeMaze();
  }

  function each(fn) { for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) fn(at(x, y), x, y); }
  function allCells() { const out = []; each((_, x, y) => out.push([x, y])); return out; }

  function makeMaze() {
    const walls = {};
    const block = (x, y, d) => {
      walls[`${x},${y},${WALL_DIR[d]}`] = true;
      const nx = x + DIRS[d][0];
      const ny = y + DIRS[d][1];
      if (nx >= 0 && ny >= 0 && nx < n && ny < n) walls[`${nx},${ny},${WALL_DIR[BACK[d]]}`] = true;
    };
    each((_, x, y) => { for (const d of Object.keys(DIRS)) block(x, y, d); });
    const seen = new Set(["0,0"]);
    const stack = [[0, 0]];
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const options = Object.keys(DIRS).filter((d) => {
        const nx = x + DIRS[d][0];
        const ny = y + DIRS[d][1];
        return nx >= 0 && ny >= 0 && nx < n && ny < n && !seen.has(`${nx},${ny}`);
      });
      if (!options.length) { stack.pop(); continue; }
      const d = options[Math.floor(rand() * options.length)];
      const nx = x + DIRS[d][0];
      const ny = y + DIRS[d][1];
      delete walls[`${x},${y},${WALL_DIR[d]}`];
      delete walls[`${nx},${ny},${WALL_DIR[BACK[d]]}`];
      seen.add(`${nx},${ny}`);
      stack.push([nx, ny]);
    }
    let tx = 0;
    let ty = 0;
    while (tx + ty < n - 1) { tx = Math.floor(rand() * n); ty = Math.floor(rand() * n); }
    state.maze = { walls, treasure: { x: tx, y: ty } };
    each((t, x, y) => { t.crop = x === tx && y === ty ? "treasure" : null; });
  }

  // ---- time ----
  function tick(cost) {
    if (state.won) throw new LevelError("__won__");
    state.ticks += cost;
    each((t, x, y) => {
      if (!t.crop || t.crop === "treasure" || t.crop === "dead_pumpkin") return;
      const before = t.age;
      t.age += cost * (t.wet ? 6 : 1);
      if (t.crop === "pumpkin" && t.dies && before < GROW.pumpkin && t.age >= GROW.pumpkin) {
        t.crop = "dead_pumpkin";
        t.dies = false;
      }
      void x; void y;
    });
    if (state.ticks > maxTicks) fail(`Out of time: ${maxTicks} ticks used.`);
  }
  function fail(message) { state.error = message; throw new LevelError(message); }
  const here = () => at(state.x, state.y);
  const ripe = (t) => Boolean(t.crop) && t.crop !== "dead_pumpkin" && (t.crop === "treasure" || t.age >= GROW[t.crop]);
  function action(name, detail, work) {
    tick(ACTION);
    state.actions += 1;
    const ok = work();
    snap(name, detail, ok !== false);
    checkWin();
    return ok;
  }
  function sense(name, value) {
    tick(SENSOR);
    state.lastSense = { name, value };
    return value;
  }
  function add(item, k) { state.inv[item] = (state.inv[item] || 0) + k; }

  function checkWin() {
    const inv = state.inv;
    const all = (fn) => { let ok = true; each((t, x, y) => { if (!fn(t, x, y)) ok = false; }); return ok; };
    let won = false;
    if (levelId === 1) won = (inv.Hay || 0) >= 3;
    else if (levelId === 2) won = (inv.Hay || 0) >= 8;
    else if (levelId === 3) won = (inv.Hay || 0) >= 15;
    else if (levelId === 4) won = all((t) => t.crop === "carrot");
    else if (levelId === 5) won = all((t, x, y) => t.crop === ((x + y) % 2 === 0 ? "tree" : "bush"));
    else if (levelId === 6) won = (inv.Carrot || 0) >= 3 * n * n;
    else if (levelId === 7) won = state.harvested === n;
    else if (levelId === 8) won = (inv.Pumpkin || 0) > 0;
    else if (levelId === 9) won = (inv.Cactus || 0) > 0;
    else if (levelId === 10) won = (inv.Gold || 0) > 0;
    if (won) { state.won = true; if (state.log.length) state.log[state.log.length - 1].won = true; }
  }

  function progress() {
    const inv = state.inv;
    let count = 0;
    if (levelId <= 3) return `${inv.Hay || 0} of ${[3, 8, 15][levelId - 1]} hay`;
    if (levelId === 4) { each((t) => { if (t.crop === "carrot") count += 1; }); return `${count} of ${n * n} tiles have carrots`; }
    if (levelId === 5) { each((t, x, y) => { if (t.crop === ((x + y) % 2 === 0 ? "tree" : "bush")) count += 1; }); return `${count} of ${n * n} tiles are right`; }
    if (levelId === 6) return `${inv.Carrot || 0} of ${3 * n * n} carrots`;
    if (levelId === 7) return `${state.harvested} of ${n} sunflowers`;
    if (levelId === 8) return "the pumpkin wasn't harvested";
    if (levelId === 9) return "the row wasn't harvested";
    return "the treasure wasn't harvested";
  }

  // ---- frames for the renderer ----
  function frameGrid() {
    return state.tiles.map((row) => row.map((t) => {
      const entity = t.crop ? ENTITY[t.crop] : null;
      const need = entity ? NEED[entity] || 1 : 1;
      const k = t.crop === "treasure" ? 1 : t.crop ? Math.min(1, t.age / (GROW[t.crop] || 1)) : 0;
      return {
        ground: t.ground === "soil" ? "Soil" : "Grassland",
        entity: state.maze && !t.crop ? "Hedge" : entity,
        growth: state.maze && !t.crop ? NEED.Bush : Math.round(k * need),
        water: t.wet ? 1 : 0,
        extra: t.value || 0,
      };
    }));
  }
  function frame(name, detail, ok) {
    return {
      action: name, detail: detail || "", ok, drone: { x: state.x, y: state.y }, grid: frameGrid(),
      inventory: { ...state.inv }, actions: state.actions, ticks: state.ticks, won: state.won, line: state.line,
      hat: "Straw_Hat", tail: [], apple: null, maze: state.maze ? { treasure: state.maze.treasure, walls: state.maze.walls } : null,
      sense: state.lastSense || null,
    };
  }
  function snap(name, detail, ok) {
    state.log.push(frame(name, detail, ok));
    if (state.log.length > 900) state.log.splice(1, 1);
    state.lastSense = null;
  }

  function dir(d) {
    if (!DIRS[d]) fail(`${d} isn't a direction. Use left, right, up or down.`);
    return d;
  }
  function wallAt(x, y, d) {
    if (!state.maze) return false;
    return Boolean(state.maze.walls[`${x},${y},${WALL_DIR[d]}`]);
  }

  const api = {
    move(d) {
      dir(d);
      return action("move", d, () => {
        if (wallAt(state.x, state.y, d)) return false;
        state.x = (state.x + DIRS[d][0] + n) % n;
        state.y = (state.y + DIRS[d][1] + n) % n;
        return true;
      });
    },
    harvest() {
      return action("harvest", "", () => {
        const t = here();
        if (levelId === 10) {
          if (t.crop !== "treasure") fail(`No treasure at (${state.x}, ${state.y}). Harvesting a hedge tile ends the maze.`);
          t.crop = null; add("Gold", n * n); return true;
        }
        if (!t.crop || t.crop === "dead_pumpkin") return false;
        if (!ripe(t)) {
          if (levelId === 3) fail(`Cut unripe grass at (${state.x}, ${state.y}). Check Drone.can_harvest() first.`);
          if (levelId !== 6) return false;
          t.crop = null; t.wet = false; return false;
        }
        if (levelId === 7) {
          let best = 0;
          each((o) => { if (o.crop === "sunflower") best = Math.max(best, o.value); });
          if (t.value < best) fail(`This flower has ${t.value} petals. One with ${best} is still standing.`);
          state.harvested += 1;
        }
        if (levelId === 8) {
          let good = 0;
          each((o) => { if (o.crop === "pumpkin" && ripe(o)) good += 1; });
          if (good < n * n) fail(`Only ${good} of ${n * n} tiles were ripe pumpkins. The pumpkin split.`);
          add("Pumpkin", n * n * n); each((o) => { o.crop = null; o.age = 0; }); return true;
        }
        if (levelId === 9) {
          for (let x = 0; x + 1 < n; x += 1) {
            const a = at(x, state.y).value;
            const b = at(x + 1, state.y).value;
            if (a > b) fail(`The row isn't sorted: x=${x} is ${a} tall, x=${x + 1} is ${b}.`);
          }
          add("Cactus", n * n); for (let x = 0; x < n; x += 1) at(x, state.y).crop = null; return true;
        }
        add(ITEM[t.crop], 1);
        t.crop = levelId <= 3 ? (levelId === 3 ? "grass" : null) : null;
        t.age = 0; t.wet = false;
        return true;
      });
    },
    can_harvest() { return sense("can_harvest", ripe(here())); },
    flip() {
      return action("flip", "", () => {
        const t = here();
        if (t.ground === "soil") { t.ground = "grass"; t.crop = "grass"; t.age = 0; } else { t.ground = "soil"; t.crop = null; t.age = 0; }
        t.wet = false;
        return null;
      });
    },
    ground() { return sense("ground", here().ground); },
    plant(crop) {
      if (!ENTITY[crop] || ["grass", "dead_pumpkin", "treasure"].includes(crop)) fail(`Can't plant ${crop}.`);
      return action("plant", crop, () => {
        const t = here();
        const needsSoil = crop === "carrot" || crop === "pumpkin" || crop === "sunflower" || crop === "cactus";
        if (needsSoil && t.ground !== "soil") return false;
        if (t.crop && t.crop !== "grass" && t.crop !== "dead_pumpkin") return false;
        if (levelId === 5 && crop === "tree") {
          for (const d of Object.values(DIRS)) {
            const nx = state.x + d[0];
            const ny = state.y + d[1];
            if (nx >= 0 && ny >= 0 && nx < n && ny < n && at(nx, ny).crop === "tree") fail(`Trees can't touch: (${state.x}, ${state.y}) is next to the tree at (${nx}, ${ny}).`);
          }
        }
        t.crop = crop; t.age = 0; t.wet = false;
        if (crop === "pumpkin") { t.plantings += 1; t.dies = t.plantings <= 2 && rand() < 0.25; }
        return true;
      });
    },
    size() { return sense("size", n); },
    x() { return sense("x", state.x); },
    y() { return sense("y", state.y); },
    water() { return action("water", "", () => { here().wet = true; return null; }); },
    measure() {
      const t = here();
      if (levelId === 7 && t.crop === "sunflower") {
        const key = `${state.x},${state.y}`;
        if (state.measured.has(key)) fail(`Already measured the flower at (${state.x}, ${state.y}). Keep the number in a list.`);
        state.measured.add(key);
      }
      return sense("measure", t.crop === "sunflower" || t.crop === "cactus" ? t.value : null);
    },
    crop() { return sense("crop", here().crop); },
    swap(d) {
      dir(d);
      return action("swap", d, () => {
        const nx = state.x + DIRS[d][0];
        const ny = state.y + DIRS[d][1];
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) return false;
        const a = here();
        const b = at(nx, ny);
        for (const k of ["crop", "age", "value"]) [a[k], b[k]] = [b[k], a[k]];
        return true;
      });
    },
    can_move(d) { dir(d); return sense("can_move", !wallAt(state.x, state.y, d)); },
  };

  return {
    level, n, api, state, maxTicks,
    setLine(k) { state.line = k || 0; },
    countCall() { state.calls += 1; },
    initial() { return frame("idle", "", true); },
    snapshot: () => frame("idle", "", true),
    progress,
    get won() { return state.won; },
    get log() { return state.log; },
  };
}

export function ticksFor(levelId, n) {
  return [400, 400, 1600, 30 * n * n, 30 * n * n, 260 * n * n, 80 * n * n, 200 * n * n, 40 * n * n, 30 * n * n][levelId - 1];
}

// Python side. Globals set by the host: _api (engine api), _allowed (list), user_code, _rules (dict).
export const PRELUDE = String.raw`
import sys, ast

left, right, up, down = "left", "right", "up", "down"
grass, soil = "grass", "soil"
carrot, tree, bush, pumpkin, dead_pumpkin = "carrot", "tree", "bush", "pumpkin", "dead_pumpkin"
sunflower, cactus, treasure = "sunflower", "cactus", "treasure"

class _Won(BaseException):
    pass

_ALL = ["move", "harvest", "can_harvest", "flip", "ground", "plant", "size", "x", "y",
        "water", "measure", "crop", "swap", "can_move"]
_allowed_set = set(_allowed)

def _wrap(name):
    fn = getattr(_api, name)
    def method(*args):
        try:
            value = fn(*args)
        except Exception as exc:
            text = str(exc)
            if "__won__" in text:
                raise _Won()
            raise RuntimeError(text.split("Error: ")[-1]) from None
        if _api_won():
            raise _Won()
        return value
    method.__name__ = name
    return method

class _Drone:
    def __getattr__(self, name):
        if name in _ALL:
            raise AttributeError("Drone.%s() isn't available in this level. This level uses: %s" % (
                name, ", ".join("Drone.%s()" % m for m in _allowed)))
        raise AttributeError("Drone has no method %s()" % name)
    def __repr__(self):
        return "Drone"

for _name in _allowed:
    setattr(_Drone, _name, staticmethod(_wrap(_name)))
Drone = _Drone()

def print(*args):
    _api_print(" ".join(str(a) for a in args))

_tree = ast.parse(user_code)
_lines = [l for l in user_code.splitlines() if l.strip() and not l.strip().startswith("#")]
if _rules.get("lineLimit") and len(_lines) > _rules["lineLimit"]:
    raise RuntimeError("Your code has %d lines. This level allows %d." % (len(_lines), _rules["lineLimit"]))
_need = _rules.get("requireFunction")
if _need and not any(isinstance(n, ast.FunctionDef) and n.name == _need for n in ast.walk(_tree)):
    raise RuntimeError("Define a function called %s() and call it." % _need)

_steps = 0
_calls = 0
_user = compile(_tree, "<user>", "exec")
def _trace(frame, event, arg):
    global _steps, _calls
    if event == "call" and _need and frame.f_code.co_name == _need and frame.f_code.co_filename == "<user>":
        _calls += 1
    if event == "line":
        _steps += 1
        if _steps > 400000:
            raise RuntimeError("Your program ran too long. Look for a loop that never ends.")
        if frame.f_code.co_filename == "<user>":
            _api_line(frame.f_lineno)
    return _trace

_scope = {"__name__": "__main__"}
for _k in ["Drone", "print", "left", "right", "up", "down", "grass", "soil", "carrot", "tree", "bush",
           "pumpkin", "dead_pumpkin", "sunflower", "cactus", "treasure"]:
    _scope[_k] = globals()[_k]
_result = "ended"
sys.settrace(_trace)
try:
    exec(_user, _scope)
except _Won:
    _result = "won"
finally:
    sys.settrace(None)
if _need and _result == "won" and _calls < _rules.get("minCalls", 1):
    raise RuntimeError("tend() ran %d times. Call it on every tile." % _calls)
_result
`;

/**
 * Runs one program against one level. Same code path in the browser worker and in Node tests.
 * py is a loaded Pyodide instance.
 */
export async function runProgram(py, levelId, code, opts = {}) {
  const sim = createLevel(levelId, opts);
  const L = sim.level;
  const out = [];
  const api = {};
  for (const m of L.methods) api[m] = (...args) => sim.api[m](...args);
  py.globals.set("_api", api);
  py.globals.set("_api_won", () => sim.won);
  py.globals.set("_api_print", (text) => { if (out.length < 200) out.push(String(text)); });
  py.globals.set("_api_line", (k) => sim.setLine(Number(k) || 0));
  py.globals.set("_allowed", py.toPy(L.methods));
  py.globals.set("_rules", py.toPy({
    lineLimit: L.lineLimit || 0,
    requireFunction: L.requireFunction || "",
    minCalls: L.requireFunction ? sim.n * sim.n : 0,
  }));
  py.globals.set("user_code", String(code || ""));
  let error = null;
  try {
    await py.runPythonAsync(PRELUDE);
  } catch (err) {
    error = cleanError(String(err && err.message ? err.message : err));
  }
  if (!sim.won && !error) error = `The program ended before the goal: ${sim.progress()}.`;
  const log = sim.log.length ? sim.log : [sim.initial()];
  return { won: sim.won, error: sim.won ? null : error, log, ticks: sim.state.ticks, maxTicks: sim.maxTicks, out };
}

export function cleanError(raw) {
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  const last = lines[lines.length - 1] || "The program stopped.";
  const where = [...lines].reverse().find((l) => /File "<user>", line \d+/.test(l));
  const lineNo = where ? where.match(/line (\d+)/)[1] : null;
  const text = last.replace(/^(RuntimeError|AttributeError|PythonError|LevelError|Error):\s*/, "");
  return lineNo ? `Line ${lineNo}: ${text}` : text;
}
