/** Server-only hidden drone-farm fields. Seeds, sizes and start tiles never reach the client bundle. */

export const FARM_HIDDEN = {
  1: [
    { seed: 101, size: 3, startX: 1, startY: 2 },
    { seed: 102, size: 4, startX: 3, startY: 0 },
    { seed: 103, size: 5, startX: 2, startY: 2 },
  ],
  2: [
    { seed: 201, size: 8, startX: 5, startY: 1 },
    { seed: 202, size: 10, startX: 0, startY: 9 },
    { seed: 203, size: 12, startX: 7, startY: 4 },
  ],
  3: [
    { seed: 301, size: 4, startX: 2, startY: 1 },
    { seed: 302, size: 5, startX: 4, startY: 4 },
    { seed: 303, size: 6, startX: 1, startY: 0 },
  ],
  4: [
    { seed: 401, size: 3, startX: 1, startY: 1 },
    { seed: 402, size: 4, startX: 2, startY: 3 },
    { seed: 403, size: 5, startX: 0, startY: 4 },
  ],
  5: [
    { seed: 501, size: 5, startX: 1, startY: 0 },
    { seed: 502, size: 6, startX: 3, startY: 2 },
    { seed: 503, size: 7, startX: 6, startY: 2 },
  ],
  6: [
    { seed: 601, size: 3, startX: 0, startY: 2 },
    { seed: 602, size: 4, startX: 1, startY: 1 },
    { seed: 603, size: 5, startX: 4, startY: 0 },
  ],
  7: [
    { seed: 701, size: 5, startX: 0, startY: 0 },
    { seed: 702, size: 7, startX: 3, startY: 5 },
    { seed: 703, size: 8, startX: 6, startY: 1 },
  ],
  8: [
    { seed: 801, size: 3, startX: 2, startY: 0 },
    { seed: 802, size: 4, startX: 1, startY: 3 },
    { seed: 803, size: 5, startX: 0, startY: 0 },
  ],
  9: [
    { seed: 901, size: 5, startX: 0, startY: 0 },
    { seed: 902, size: 7, startX: 0, startY: 0 },
    { seed: 903, size: 8, startX: 0, startY: 0 },
  ],
  10: [
    { seed: 1001, size: 6, startX: 0, startY: 0 },
    { seed: 1002, size: 7, startX: 0, startY: 0 },
    { seed: 1003, size: 8, startX: 0, startY: 0 },
  ],
};

export const FARM_LEVELS = Object.keys(FARM_HIDDEN).length;

export function hiddenFarmCases(level) {
  return (FARM_HIDDEN[level] || []).map((item, index) => ({ id: index + 1, ...item }));
}

/** A hidden check passes when the drone met the goal on that field. The engine enforces the time budget. */
export function gradeFarmOutcomes(level, outcomes) {
  const cases = hiddenFarmCases(level);
  const rows = Array.isArray(outcomes) ? outcomes : [];
  let passed = 0;
  cases.forEach((_, index) => {
    if (rows[index] && rows[index].won === true) passed += 1;
  });
  return { passed, total: cases.length };
}
