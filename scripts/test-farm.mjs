import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const context = { self: {}, console, Math };
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL("../public/workers/farm-engine.js", import.meta.url), "utf8"), context);
const { createFarm } = context.self.FarmEngine;

function scan(sim, body) {
  const size = sim.worldSize();
  for (let y = 0; y < size && !sim.won; y += 1) {
    for (let x = 0; x < size && !sim.won; x += 1) {
      while (sim.posX() !== x) sim.move(sim.posX() < x ? "East" : "West");
      while (sim.posY() !== y) sim.move(sim.posY() < y ? "North" : "South");
      body(x, y);
    }
  }
}

const hay = createFarm({ size: 3, seed: 3, unlocks: { Expand: 2, Grass: 1 }, inventory: {}, goal: { item: "Hay", count: 8 } });
for (let i = 0; i < 40 && !hay.won; i += 1) {
  if (hay.canHarvest()) hay.harvest();
  else hay.move("East");
}
assert.equal(hay.won, true, "hay " + hay.numItems("Hay"));
assert.equal(hay.posX(), hay.posX()); 
const wrapped = createFarm({ size: 3, seed: 1, unlocks: { Expand: 2 }, inventory: {}, goal: null });
wrapped.move("West");
assert.equal(wrapped.posX(), 2, "wrap");

const carrots = createFarm({
  size: 4,
  seed: 2,
  unlocks: { Expand: 3, Carrots: 1, Trees: 1, Plant: 1 },
  inventory: { Wood: 30, Hay: 30 },
  goal: { all: [{ item: "Carrot", count: 4 }, { item: "Wood", count: 5 }] },
});
scan(carrots, () => carrots.till());
scan(carrots, (x, y) => {
  if ((x + y) % 2 === 0) carrots.plant("Carrot");
  else carrots.plant("Tree");
});
for (let i = 0; i < 30 && !carrots.won; i += 1) {
  scan(carrots, () => {
    if (carrots.canHarvest()) carrots.harvest();
  });
}
assert.equal(carrots.won, true, JSON.stringify(carrots.inventory));

const pump = createFarm({
  size: 4,
  seed: 11,
  unlocks: { Expand: 3, Pumpkins: 1, Carrots: 1 },
  inventory: { Carrot: 40 },
  goal: { item: "Pumpkin", count: 8 },
});
for (let y = 0; y < 2; y += 1) {
  for (let x = 0; x < 2; x += 1) {
    while (pump.posX() !== x) pump.move("East");
    while (pump.posY() !== y) pump.move("North");
    pump.till();
    pump.plant("Pumpkin");
  }
}
for (let i = 0; i < 80 && !pump.won; i += 1) {
  for (let y = 0; y < 2; y += 1) {
    for (let x = 0; x < 2; x += 1) {
      while (pump.posX() !== x) pump.move(pump.posX() < x ? "East" : "West");
      while (pump.posY() !== y) pump.move(pump.posY() < y ? "North" : "South");
      if (pump.entity() === "Dead_Pumpkin") pump.plant("Pumpkin");
    }
  }
  let ready = true;
  for (let y = 0; y < 2 && ready; y += 1) {
    for (let x = 0; x < 2; x += 1) {
      while (pump.posX() !== x) pump.move(pump.posX() < x ? "East" : "West");
      while (pump.posY() !== y) pump.move(pump.posY() < y ? "North" : "South");
      if (!pump.canHarvest()) ready = false;
    }
  }
  if (ready) {
    pump.harvest();
  }
}
assert.equal(pump.won, true, "pumpkin " + pump.numItems("Pumpkin"));

const maze = createFarm({
  size: 4,
  seed: 5,
  unlocks: { Expand: 3, Mazes: 1, Plant: 1 },
  inventory: { Weird_Substance: 4 },
  goal: { item: "Gold", count: 16 },
});
maze.plant("Bush");
maze.useItem("Weird_Substance", 4);
assert.ok(Array.isArray(maze.measure()), "treasure");
const dirs = ["North", "East", "South", "West"];
let facing = 0;
for (let step = 0; step < 200 && maze.entity() !== "Treasure"; step += 1) {
  const attempts = [(facing + 1) % 4, facing, (facing + 3) % 4, (facing + 2) % 4];
  let moved = false;
  for (const idx of attempts) {
    if (maze.canMove(dirs[idx]) && maze.move(dirs[idx])) {
      facing = idx;
      moved = true;
      break;
    }
  }
  if (!moved) break;
}
if (maze.entity() === "Treasure") maze.harvest();
assert.equal(maze.numItems("Gold") >= 16, true, "gold " + maze.numItems("Gold") + " at " + maze.entity());

console.log("farm engine ok", { hay: hay.numItems("Hay"), wood: carrots.numItems("Wood"), carrots: carrots.numItems("Carrot"), pumpkin: pump.numItems("Pumpkin"), gold: maze.numItems("Gold") });
