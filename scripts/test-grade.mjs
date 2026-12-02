import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import { closeEnough, forwardTip } from "../src/lib/kinematics.mjs";
import { hiddenCases } from "../src/lib/grade/kinematics-secret.mjs";
import { gradeFarmOutcomes, hiddenFarmCases } from "../src/lib/grade/farm-checks.mjs";

const context = { self: {}, console, Math };
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL("../public/workers/farm-engine.js", import.meta.url), "utf8"), context);
const { createFarm, LEVELS } = context.self.FarmEngine;

function go(sim, x, y) {
  let guard = 0;
  while ((sim.posX() !== x || sim.posY() !== y) && guard < 100) {
    guard += 1;
    if (sim.posX() !== x) sim.move(sim.posX() < x ? "East" : "West");
    else sim.move(sim.posY() < y ? "North" : "South");
  }
}

function play(level, scenario, solve) {
  const sim = createFarm({ ...LEVELS[level], ...scenario });
  try {
    solve(sim);
  } catch {
    /* tick limit stops the run */
  }
  return { won: sim.won, ticks: sim.ticks() };
}

function solveHay(sim) {
  const n = sim.worldSize();
  let guard = 0;
  while (!sim.won && guard < 30) {
    guard += 1;
    for (let y = 0; y < n && !sim.won; y += 1) {
      for (let x = 0; x < n && !sim.won; x += 1) {
        go(sim, x, y);
        if (sim.canHarvest()) sim.harvest();
      }
    }
  }
}

function solveCrops(sim) {
  const n = sim.worldSize();
  const plantAt = (x, y) => {
    go(sim, x, y);
    if (sim.ground() !== "Soil") sim.till();
    if (!sim.entity() || sim.entity() === "Grass") sim.plant((x + y) % 2 === 0 ? "Carrot" : "Tree");
  };
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) plantAt(x, y);
  for (let i = 0; i < 40 && !sim.won; i += 1) {
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        go(sim, x, y);
        if (sim.canHarvest()) sim.harvest();
        else if (!sim.entity() || sim.entity() === "Grass") plantAt(x, y);
      }
    }
  }
}

function solvePumpkins(sim) {
  const plantAt = (x, y) => {
    go(sim, x, y);
    if (sim.ground() !== "Soil") sim.till();
    if (sim.entity() === "Dead_Pumpkin" || !sim.entity() || sim.entity() === "Grass") sim.plant("Pumpkin");
  };
  for (let i = 0; i < 80 && !sim.won; i += 1) {
    for (let y = 0; y < 3; y += 1) for (let x = 0; x < 3; x += 1) plantAt(x, y);
    let ready = true;
    for (let y = 0; y < 3 && ready; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        go(sim, x, y);
        if (!sim.canHarvest()) ready = false;
      }
    }
    if (ready) {
      go(sim, 0, 0);
      sim.harvest();
    }
  }
}

function solveCactus(sim) {
  go(sim, 0, 0);
  if (sim.ground() !== "Soil") sim.till();
  let guard = 0;
  while (!sim.won && guard < 40) {
    guard += 1;
    go(sim, 0, 0);
    if (sim.entity() !== "Cactus") sim.plant("Cactus");
    let wait = 0;
    while (!sim.canHarvest() && wait < 8) {
      wait += 1;
      sim.move("North");
      sim.move("South");
    }
    go(sim, 0, 0);
    if (sim.canHarvest()) sim.harvest();
  }
}

function solveMaze(sim) {
  const n = sim.worldSize();
  let planted = false;
  for (let y = 0; y < n && !planted; y += 1) {
    for (let x = 0; x < n && !planted; x += 1) {
      go(sim, x, y);
      if (!sim.entity() || sim.entity() === "Grass") planted = sim.plant("Bush");
    }
  }
  sim.useItem("Weird_Substance", n);
  const dirs = ["North", "East", "South", "West"];
  let facing = 0;
  for (let step = 0; step < 500 && sim.entity() !== "Treasure"; step += 1) {
    const attempts = [(facing + 1) % 4, facing, (facing + 3) % 4, (facing + 2) % 4];
    let moved = false;
    for (const idx of attempts) {
      if (sim.canMove(dirs[idx]) && sim.move(dirs[idx])) {
        facing = idx;
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  if (sim.entity() === "Treasure") sim.harvest();
}

const solvers = { 1: solveHay, 2: solveCrops, 3: solvePumpkins, 4: solveCactus, 5: solveMaze };

function wrong(sim) {
  sim.move("North");
}

const hidden = hiddenCases();
const reference = hidden.map((item) => forwardTip(item.lengths, item.angles));
assert.equal(reference.filter((point, index) => closeEnough(point, hidden[index].expected)).length, hidden.length);
const zeros = hidden.map(() => ({ x: 0, y: 0 }));
const zeroPasses = zeros.filter((point, index) => closeEnough(point, hidden[index].expected)).length;
assert.ok(zeroPasses < hidden.length, "a constant answer must fail hidden checks");
assert.equal(closeEnough(null, hidden[0].expected), false);
assert.equal(closeEnough({ x: Number.NaN, y: 1 }, hidden[0].expected), false);
assert.ok(hidden.some((item) => item.lengths.length === 1));
assert.ok(hidden.some((item) => item.lengths.some((length) => length === 0)));
assert.ok(hidden.some((item) => item.angles.some((angle) => angle < 0)));
assert.ok(hidden.some((item) => item.angles.some((angle) => angle > 360)));
assert.ok(hidden.some((item) => item.angles.every((angle) => angle === 0)));
assert.ok(hidden.some((item) => item.lengths.some((length) => length >= 100)));

for (const level of [1, 2, 3, 4, 5]) {
  const cases = hiddenFarmCases(level);
  assert.equal(cases.length, 3, `level ${level} hidden count`);
  const good = cases.map((item) => play(level, item, solvers[level]));
  const bad = cases.map((item) => play(level, item, wrong));
  const goodGrade = gradeFarmOutcomes(level, good);
  const badGrade = gradeFarmOutcomes(level, bad);
  assert.equal(goodGrade.passed, goodGrade.total, `level ${level} reference ${JSON.stringify(good)}`);
  assert.equal(badGrade.passed, 0, `level ${level} wrong solution`);
}

console.log("grade ok", {
  kinematics: { visible: 4, hidden: hidden.length },
  farm: Object.fromEntries([1, 2, 3, 4, 5].map((level) => [level, hiddenFarmCases(level).length])),
});
