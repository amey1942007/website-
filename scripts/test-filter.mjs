import assert from "node:assert/strict";
import { applyCircuit, responseAt } from "../src/lib/filter/engine.mjs";
import { FILTER_LEVELS } from "../src/lib/filter/levels.mjs";

function rcLowpass(rOhms, cFarads) {
  return {
    nodes: [
      { id: "vin", kind: "VIN" },
      { id: "vout", kind: "VOUT" },
      { id: "gnd", kind: "GND" },
      { id: "r", kind: "R", value: rOhms },
      { id: "c", kind: "C", value: cFarads },
    ],
    edges: [
      { source: "vin", sourceHandle: "hot", target: "r", targetHandle: "a" },
      { source: "r", sourceHandle: "b", target: "vout", targetHandle: "probe" },
      { source: "vout", sourceHandle: "probe", target: "c", targetHandle: "a" },
      { source: "c", sourceHandle: "b", target: "gnd", targetHandle: "gnd" },
    ],
  };
}

const r = 10000;
const c = 1e-7;
const circuit = rcLowpass(r, c);
for (const freq of [40, 159, 800, 2400]) {
  const h = responseAt(circuit, freq);
  assert.ok(!h.error, h.error);
  const w = 2 * Math.PI * freq;
  const expected = 1 / Math.hypot(1, w * r * c);
  const got = Math.hypot(h.re, h.im);
  assert.ok(Math.abs(got - expected) < 0.02, `${freq} Hz got ${got} expected ${expected}`);
}

const level1 = applyCircuit(circuit, FILTER_LEVELS[0]);
assert.equal(level1.pass, true, level1.notes?.join("; "));

const wire = {
  nodes: [
    { id: "vin", kind: "VIN" },
    { id: "vout", kind: "VOUT" },
    { id: "gnd", kind: "GND" },
  ],
  edges: [{ source: "vin", sourceHandle: "hot", target: "vout", targetHandle: "probe" }],
};
const wired = applyCircuit(wire, FILTER_LEVELS[0]);
assert.equal(wired.pass, false);

function rcHighpass(rOhms, cFarads) {
  return {
    nodes: [
      { id: "vin", kind: "VIN" },
      { id: "vout", kind: "VOUT" },
      { id: "gnd", kind: "GND" },
      { id: "c", kind: "C", value: cFarads },
      { id: "r", kind: "R", value: rOhms },
    ],
    edges: [
      { source: "vin", sourceHandle: "hot", target: "c", targetHandle: "a" },
      { source: "c", sourceHandle: "b", target: "vout", targetHandle: "probe" },
      { source: "vout", sourceHandle: "probe", target: "r", targetHandle: "a" },
      { source: "r", sourceHandle: "b", target: "gnd", targetHandle: "gnd" },
    ],
  };
}

const hp = applyCircuit(rcHighpass(5000, 1e-7), FILTER_LEVELS[1]);
assert.equal(hp.pass, true, hp.notes?.join("; "));

const w0 = 2 * Math.PI * 700;
const L = 0.02;
const Cb = 1 / (w0 * w0 * L);
const band = {
  nodes: [
    { id: "vin", kind: "VIN" },
    { id: "vout", kind: "VOUT" },
    { id: "gnd", kind: "GND" },
    { id: "c", kind: "C", value: Cb },
    { id: "l", kind: "L", value: L },
    { id: "r", kind: "R", value: 40 },
  ],
  edges: [
    { source: "vin", sourceHandle: "hot", target: "c", targetHandle: "a" },
    { source: "c", sourceHandle: "b", target: "l", targetHandle: "a" },
    { source: "l", sourceHandle: "b", target: "r", targetHandle: "a" },
    { source: "r", sourceHandle: "b", target: "gnd", targetHandle: "gnd" },
    { source: "r", sourceHandle: "a", target: "vout", targetHandle: "probe" },
  ],
};
const bp = applyCircuit(band, FILTER_LEVELS[2]);
assert.equal(bp.pass, true, bp.notes?.join("; "));

console.log("filter ok");
