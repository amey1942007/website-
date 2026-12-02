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

export const TOLERANCE = 1e-6;

export function visibleCases() {
  return [
    roundCase([2, 2], [0, 90]),
    roundCase([3, 2, 2], [180, 90, 0]),
    roundCase([4], [0]),
    roundCase([2, 0], [-90, 30]),
  ];
}

export function closeEnough(actual, expected) {
  if (!actual || !Number.isFinite(actual.x) || !Number.isFinite(actual.y)) return false;
  return Math.hypot(actual.x - expected.x, actual.y - expected.y) <= TOLERANCE;
}
