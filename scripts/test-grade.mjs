import assert from "node:assert/strict";
import { closeEnough, forwardTip } from "../src/lib/kinematics.mjs";
import { hiddenCases } from "../src/lib/grade/kinematics-secret.mjs";
import { gradeFarmOutcomes, hiddenFarmCases } from "../src/lib/grade/farm-checks.mjs";

// Drone-farm references run in real Python in scripts/test-levels.mjs; here only the grading contract.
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

for (let level = 1; level <= 10; level += 1) {
  const cases = hiddenFarmCases(level);
  assert.equal(cases.length, 3, `level ${level} hidden count`);
  assert.deepEqual(gradeFarmOutcomes(level, cases.map(() => ({ won: true }))), { passed: 3, total: 3 });
  assert.equal(gradeFarmOutcomes(level, cases.map(() => ({ won: false }))).passed, 0);
  assert.equal(gradeFarmOutcomes(level, []).passed, 0);
  assert.equal(gradeFarmOutcomes(level, [{ won: "true" }]).passed, 0);
}
assert.equal(hiddenFarmCases(11).length, 0);

console.log("grade ok", {
  kinematics: { visible: 4, hidden: hidden.length },
  farm: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, hiddenFarmCases(i + 1).length])),
});
