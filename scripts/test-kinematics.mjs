import assert from "node:assert/strict";
import { closeEnough, forwardTip, visibleCases } from "../src/lib/kinematics.mjs";
import { hiddenCases } from "../src/lib/grade/kinematics-secret.mjs";

const visible = visibleCases();
assert.equal(visible.length, 4);
assert.equal("hiddenCases" in (await import("../src/lib/kinematics.mjs")), false);
assert.ok(Math.abs(visible[0].expected.x - 2) < 1e-9);
assert.ok(Math.abs(visible[0].expected.y - 2) < 1e-9);
assert.ok(Math.abs(visible[1].expected.x - -1) < 1e-9);
assert.ok(Math.abs(visible[1].expected.y - 2) < 1e-9);

const hidden = hiddenCases();
assert.equal(hidden.length, 24);
assert.deepEqual(hidden, hiddenCases());
assert.ok(hidden.some((item) => item.lengths.length === 1));
assert.ok(hidden.some((item) => item.lengths.length === 10));
assert.ok(hidden.some((item) => item.angles.some((angle) => angle < 0)));
assert.ok(hidden.some((item) => item.angles.some((angle) => angle > 360)));
for (const item of hidden) {
  const again = forwardTip(item.lengths, item.angles);
  assert.ok(closeEnough(again, item.expected));
}

console.log("kinematics ok");
