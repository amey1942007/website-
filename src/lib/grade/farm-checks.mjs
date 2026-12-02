/** Server-only hidden farm scenarios. Seeds and limits are not shown in the UI. */

export const FARM_HIDDEN = {
  1: [
    { seed: 3, startX: 0, startY: 0, size: 3, maxTicks: 40000 },
    { seed: 17, startX: 2, startY: 1, size: 4, maxTicks: 80000 },
    { seed: 42, startX: 1, startY: 2, size: 3, maxTicks: 40000 },
  ],
  2: [
    { seed: 2, startX: 0, startY: 0, size: 4, maxTicks: 400000 },
    { seed: 9, startX: 3, startY: 1, size: 4, maxTicks: 400000 },
    { seed: 21, startX: 1, startY: 3, size: 5, maxTicks: 500000 },
  ],
  3: [
    { seed: 5, startX: 0, startY: 0, size: 6, maxTicks: 500000 },
    { seed: 11, startX: 4, startY: 2, size: 5, maxTicks: 500000 },
    { seed: 19, startX: 2, startY: 4, size: 4, maxTicks: 500000 },
  ],
  4: [
    { seed: 4, startX: 0, startY: 0, size: 5, maxTicks: 200000 },
    { seed: 13, startX: 3, startY: 1, size: 5, maxTicks: 200000 },
    { seed: 28, startX: 1, startY: 4, size: 5, maxTicks: 200000 },
  ],
  5: [
    { seed: 5, startX: 0, startY: 0, size: 5, maxTicks: 120000 },
    { seed: 12, startX: 3, startY: 2, size: 5, maxTicks: 120000 },
    { seed: 33, startX: 4, startY: 4, size: 5, maxTicks: 120000 },
  ],
};

export function hiddenFarmCases(level) {
  return (FARM_HIDDEN[level] || []).map((item, index) => ({ id: index + 1, ...item }));
}

export function gradeFarmOutcomes(level, outcomes) {
  const cases = hiddenFarmCases(level);
  const rows = Array.isArray(outcomes) ? outcomes : [];
  let passed = 0;
  cases.forEach((item, index) => {
    const row = rows[index];
    if (!row || row.won !== true) return;
    const ticks = Number(row.ticks);
    if (!Number.isFinite(ticks) || ticks > item.maxTicks) return;
    passed += 1;
  });
  return { passed, total: cases.length };
}
