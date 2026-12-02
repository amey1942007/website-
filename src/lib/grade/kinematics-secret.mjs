/** Server-only hidden kinematics cases. Do not import this from a client component. */

import { forwardTip } from "../kinematics.mjs";

function roundCase(lengths, angles) {
  const roundedLengths = lengths.map((n) => Math.round(n * 1000) / 1000);
  const roundedAngles = angles.map((n) => Math.round(n * 1000) / 1000);
  return {
    lengths: roundedLengths,
    angles: roundedAngles,
    expected: forwardTip(roundedLengths, roundedAngles),
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EXPLICIT = [
  roundCase([1], [0]),
  roundCase([2], [-90]),
  roundCase([1.5], [360]),
  roundCase([1.5], [720]),
  roundCase([3, 0, 2], [0, 45, 90]),
  roundCase([0], [180]),
  roundCase([1000, 250], [0, 90]),
  roundCase([1, 1, 1, 1], [0, 0, 0, 0]),
  roundCase([0.001, 5], [-360, 45]),
];

/** Deterministic hidden set. Expected coordinates stay in this module. */
export function hiddenCases() {
  const rand = mulberry32(2026);
  const cases = [...EXPLICIT];
  while (cases.length < 24) {
    const links = 1 + (cases.length % 10);
    const lengths = [];
    const angles = [];
    for (let k = 0; k < links; k += 1) {
      lengths.push(0.2 + rand() * 4.8);
      const span = rand();
      const angle = span < 0.7 ? rand() * 360 : span < 0.85 ? -rand() * 720 : rand() * 720;
      angles.push(angle);
    }
    cases.push(roundCase(lengths, angles));
  }
  return cases;
}

export function publicHiddenInputs() {
  return hiddenCases().map((item) => ({ lengths: item.lengths, angles: item.angles }));
}
