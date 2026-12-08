// Runs every drone level in real Python (Pyodide in Node) through the same runProgram the worker uses.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";
import { LEVELS, METHODS, createLevel, runProgram } from "../src/lib/drone/levels.mjs";
import { FARM_HIDDEN, FARM_LEVELS, gradeFarmOutcomes, hiddenFarmCases } from "../src/lib/grade/farm-checks.mjs";
import { SOLUTIONS } from "./drone-solutions.mjs";

execFileSync(process.execPath, [fileURLToPath(new URL("./gen-drone-worker.mjs", import.meta.url)), "--check"], { stdio: "inherit" });

assert.equal(LEVELS.length, 10);
assert.equal(FARM_LEVELS, 10);
for (const level of LEVELS) {
  // nothing secret ships with the client copy of the levels
  assert.ok(!("solution" in level) && !("hidden" in level) && !("naive" in level), `L${level.id} leaks test data`);
  for (const m of level.methods) assert.ok(METHODS[m], `L${level.id}: unknown method ${m}`);
  assert.equal(FARM_HIDDEN[level.id].length, 3);
}
assert.deepEqual(LEVELS[0].newMethods, ["move", "harvest"]);
assert.deepEqual(LEVELS[1].newMethods, []);
assert.deepEqual(LEVELS[9].newMethods, ["can_move"]);
assert.deepEqual(gradeFarmOutcomes(3, [{ won: true }, { won: false }, { won: true }]), { passed: 2, total: 3 });

// determinism: same seed, same field
const a = createLevel(10, { seed: 5, size: 6 }).initial();
const b = createLevel(10, { seed: 5, size: 6 }).initial();
assert.deepEqual(a, b);

const py = await loadPyodide();
const fields = (id) => [{ name: "public" }, ...hiddenFarmCases(id).map((c) => ({ name: `hidden ${c.id}`, seed: c.seed, size: c.size, start: [c.startX, c.startY] }))];

for (const level of LEVELS) {
  const { solution, naive } = SOLUTIONS[level.id];
  const outcomes = [];
  for (const field of fields(level.id)) {
    const opts = { seed: field.seed, size: field.size, start: field.start };
    const good = await runProgram(py, level.id, solution, opts);
    assert.ok(good.won, `L${level.id} ${field.name}: reference failed: ${good.error}`);
    assert.ok(good.ticks <= good.maxTicks);
    if (field.name !== "public") outcomes.push({ won: good.won });
    const bad = await runProgram(py, level.id, naive, opts);
    assert.ok(!bad.won && bad.error, `L${level.id} ${field.name}: naive solution should fail`);
    const starter = await runProgram(py, level.id, level.starter, opts);
    assert.ok(!starter.won, `L${level.id} ${field.name}: starter should not already win`);
  }
  assert.deepEqual(gradeFarmOutcomes(level.id, outcomes), { passed: 3, total: 3 });
  console.log(`L${level.id} ${level.title}: reference passes 4 fields, naive fails`);
}

// level rules
const gated = await runProgram(py, 1, "Drone.flip()\n");
assert.match(gated.error, /Drone\.flip\(\) isn't available in this level\. This level uses: Drone\.move\(\), Drone\.harvest\(\)/);
const unrolled = await runProgram(py, 2, "Drone.harvest()\nDrone.move(right)\n".repeat(8));
assert.match(unrolled.error, /16 lines\. This level allows 4/);
const noTend = await runProgram(py, 6, "while True:\n    if Drone.can_harvest():\n        Drone.harvest()\n        Drone.plant(carrot)\n        Drone.water()\n    Drone.move(right)\n");
assert.match(noTend.error, /function called tend\(\)/);
const twice = await runProgram(py, 7, "a = Drone.measure()\nb = Drone.measure()\n");
assert.match(twice.error, /Already measured/);
const loop = await runProgram(py, 1, "while True:\n    pass\n");
assert.match(loop.error, /ran too long/);
const syntax = await runProgram(py, 1, "Drone.move(right\n");
assert.ok(!syntax.won && syntax.error);
const printed = await runProgram(py, 9, "print(Drone.measure(), Drone.size())\n");
assert.equal(printed.out.length, 1);
console.log("drone level rules ok");
