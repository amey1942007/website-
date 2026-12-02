import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const context = { self: {}, console, Math };
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL("../public/workers/drone-engine.js", import.meta.url), "utf8"), context);
const { createSimulation } = context.self.DroneEngine;

function scan(sim, body) {
  const size = sim.worldSize();
  for (let y = 0; y < size && !sim.won; y += 1) {
    for (let x = 0; x < size && !sim.won; x += 1) {
      while (sim.posX() < x) sim.move("East");
      while (sim.posX() > x) sim.move("West");
      while (sim.posY() < y) sim.move("North");
      while (sim.posY() > y) sim.move("South");
      body();
      if (sim.won) return;
    }
  }
}

function run(sim, rounds, body) {
  try {
    for (let i = 0; i < rounds && !sim.won; i += 1) scan(sim, body);
  } catch (error) {
    return error;
  }
  return null;
}

const level1 = createSimulation(1);
run(level1, 8, () => {
  if (level1.canHarvest()) level1.harvest();
});
assert.equal(level1.won, true, `level 1 actions ${level1.actions} harvested ${JSON.stringify(level1.harvested)}`);

const level2 = createSimulation(2);
run(level2, 1, () => level2.till());
run(level2, 12, () => {
  if (level2.canHarvest() && level2.entityType() === "Carrot") level2.harvest();
  else if (!level2.entityType() && level2.groundType() === "Soil" && level2.numItems("Carrot_Seed") > 0) {
    level2.plant("Carrot");
  } else if (level2.entityType() === "Carrot" && level2.measure() < 8 && level2.numItems("Water") > 0) {
    level2.useItem("Water");
  }
});
assert.equal(level2.won, true, `level 2 actions ${level2.actions} harvested ${JSON.stringify(level2.harvested)} err ${level2.error}`);

const level3 = createSimulation(3);
run(level3, 10, () => {
  if (level3.canHarvest()) level3.harvest();
});
assert.equal(level3.won, true, `level 3 actions ${level3.actions} harvested ${JSON.stringify(level3.harvested)} err ${level3.error}`);

const level4 = createSimulation(4);
run(level4, 1, () => level4.till());
run(level4, 20, () => {
  const entity = level4.entityType();
  if (entity === "Carrot" && level4.canHarvest()) level4.harvest();
  else if (!entity && level4.groundType() === "Soil" && level4.numItems("Carrot_Seed") > 0) level4.plant("Carrot");
  else if (entity === "Carrot" && level4.measure() < 8 && level4.numItems("Water") > 0) level4.useItem("Water");
});
assert.equal(level4.won, true, `level 4 actions ${level4.actions} inv ${JSON.stringify(level4.inventory)} err ${level4.error}`);

const level5 = createSimulation(5);
run(level5, 1, () => {
  if (level5.posX() < 3 && level5.posY() < 3) level5.till();
});
run(level5, 2, () => {
  if (level5.posX() < 3 && level5.posY() < 3 && !level5.entityType()) level5.plant("Pumpkin");
});
run(level5, 30, () => {
  if (level5.entityType() === "MegaPumpkin") level5.harvest();
  else if (level5.entityType() === "Pumpkin" && (level5.measure() ?? 0) < 10 && level5.numItems("Water") > 0) {
    level5.useItem("Water");
  }
});
assert.equal(level5.won, true, `level 5 actions ${level5.actions} harvested ${JSON.stringify(level5.harvested)} err ${level5.error}`);

console.log("drone ok", {
  l1: level1.actions,
  l2: level2.actions,
  l3: level3.actions,
  l4: level4.actions,
  l5: level5.actions,
});
