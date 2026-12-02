/** Numeric targets. The sentences students read are in src/content/problem-statements.ts. */

export const FILTER_LEVELS = [
  {
    id: 1,
    sampleRate: 8192,
    seconds: 0.5,
    tones: [
      { freq: 180, amp: 0.7 },
      { freq: 2400, amp: 0.35 },
    ],
    checks: [
      { freq: 180, minRatio: 0.5 },
      { freq: 2400, maxRatio: 0.1 },
    ],
  },
  {
    id: 2,
    sampleRate: 8192,
    seconds: 0.5,
    tones: [
      { freq: 8, amp: 0.7 },
      { freq: 600, amp: 0.45 },
    ],
    checks: [
      { freq: 8, maxRatio: 0.1 },
      { freq: 600, minRatio: 0.5 },
    ],
  },
  {
    id: 3,
    sampleRate: 8192,
    seconds: 0.5,
    tones: [
      { freq: 80, amp: 0.4 },
      { freq: 700, amp: 0.5 },
      { freq: 2500, amp: 0.35 },
    ],
    checks: [
      { freq: 80, maxRatio: 0.2 },
      { freq: 700, minRatio: 0.45 },
      { freq: 2500, maxRatio: 0.2 },
    ],
  },
  {
    id: 4,
    sampleRate: 8192,
    seconds: 0.5,
    tones: [
      { freq: 50, amp: 0.55 },
      { freq: 440, amp: 0.4 },
    ],
    checks: [
      { freq: 50, maxRatio: 0.056 },
      { freq: 440, minRatio: 0.5 },
    ],
  },
  {
    id: 5,
    sampleRate: 8192,
    seconds: 0.5,
    tones: [
      { freq: 100, amp: 0.6 },
      { freq: 280, amp: 0.45 },
    ],
    checks: [
      { freq: 100, minRatio: 0.5 },
      { freq: 280, maxRatioTo: { freq: 100, max: 0.126 } },
    ],
  },
];

export function levelById(id) {
  return FILTER_LEVELS.find((level) => level.id === id) ?? FILTER_LEVELS[0];
}
