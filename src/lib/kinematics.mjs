/** Absolute-angle planar arm. angles are degrees from +x, not joint-relative. */

export function forwardTip(lengths, angles) {
  let x = 0;
  let y = 0;
  const n = Math.min(lengths.length, angles.length);
  for (let i = 0; i < n; i += 1) {
    const rad = (angles[i] * Math.PI) / 180;
    x += lengths[i] * Math.cos(rad);
    y += lengths[i] * Math.sin(rad);
  }
  return { x, y };
}

export function jointsOf(lengths, angles) {
  const points = [{ x: 0, y: 0 }];
  let x = 0;
  let y = 0;
  const n = Math.min(lengths.length, angles.length);
  for (let i = 0; i < n; i += 1) {
    const rad = (angles[i] * Math.PI) / 180;
    x += lengths[i] * Math.cos(rad);
    y += lengths[i] * Math.sin(rad);
    points.push({ x, y });
  }
  return points;
}

function roundCase(lengths, angles) {
  const roundedLengths = lengths.map((n) => Math.round(n * 1000) / 1000);
  const roundedAngles = angles.map((n) => Math.round(n * 1000) / 1000);
  return {
    lengths: roundedLengths,
    angles: roundedAngles,
    expected: forwardTip(roundedLengths, roundedAngles),
  };
}

export const TOLERANCE = 1e-3;

export function visibleCases() {
  return [
    roundCase([2, 2], [0, 90]),
    roundCase([3, 2, 2], [180, 90, 0]),
  ];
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

/** 50 hidden cases, deterministic. Link counts run from 1 through 10. */
export function hiddenCases() {
  const rand = mulberry32(2026);
  const cases = [];
  for (let i = 0; i < 50; i += 1) {
    const links = 1 + (i % 10);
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

export function closeEnough(actual, expected) {
  if (!actual || !Number.isFinite(actual.x) || !Number.isFinite(actual.y)) return false;
  return Math.hypot(actual.x - expected.x, actual.y - expected.y) <= TOLERANCE;
}
