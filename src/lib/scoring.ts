/**
 * Shared scoring: every problem statement is marked out of 100.
 * Used by the admin overview and Compile Results.
 * Self-contained so node scripts can load it with --experimental-strip-types.
 */

export const MAX_MARKS = 100;

/** Drone farm L1–L15: escalating difficulty, sums to 100. */
export const DRONE_LEVEL_MARKS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9, 11, 12, 15] as const;

/** Electrical hard (Noisy Signal to Clean Output) L1–L5: sums to 100. */
export const FILTER_LEVEL_MARKS = [10, 15, 20, 25, 30] as const;

/** Problem statements graded by hand in Admin → Grade Submissions. */
export const MANUAL_GRADED = ["mech-basketball", "mech-cad", "elec-power-board"] as const;
export type ManualSlug = (typeof MANUAL_GRADED)[number];

export const MANUAL_LABELS: Record<ManualSlug, { label: string; sub: string }> = {
  "mech-basketball": { label: "Disc Thrower", sub: "Three-Roller Ball Launcher" },
  "mech-cad": { label: "CAD Design", sub: "Servo-Based Gripper CAD Design" },
  "elec-power-board": { label: "Electrical Easy", sub: "Robot Power Management Challenge" },
};

export const ALL_SLUGS = [
  "coding-kinematics",
  "coding-drone-farm",
  "elec-filter",
  "mech-basketball",
  "mech-cad",
  "elec-power-board",
] as const;

export const SHORT_LABELS: Record<(typeof ALL_SLUGS)[number], string> = {
  "coding-kinematics": "Arm",
  "coding-drone-farm": "Drone Farm",
  "elec-filter": "Elec Hard",
  "mech-basketball": "Disc Thrower",
  "mech-cad": "CAD Design",
  "elec-power-board": "Elec Easy",
};

export const TOTAL_MARKS = MAX_MARKS * ALL_SLUGS.length;

export type ScoreProgress = {
  psSlug: string;
  status?: string;
  bestScore?: number | null;
  testsPassed?: number | null;
  testsTotal?: number | null;
  currentLevel?: number | null;
  payload?: Record<string, unknown> | null;
};

export type ManualGradeLike = { score: number } | null | undefined;

export type CellState = {
  kind: "none" | "progress" | "submitted" | "graded";
  text: string;
  score?: number;
};

export function isManualSlug(slug: string): slug is ManualSlug {
  return (MANUAL_GRADED as readonly string[]).includes(slug);
}

function sumMarks(marks: readonly number[], levels: number[]): number {
  const seen = new Set<number>();
  let total = 0;
  for (const raw of levels) {
    const level = Math.trunc(Number(raw));
    if (level >= 1 && level <= marks.length && !seen.has(level)) {
      seen.add(level);
      total += marks[level - 1];
    }
  }
  return total;
}

/** Levels that count toward auto marks. Hidden farm clears and filter passes win over a bare currentLevel. */
export function clearedLevels(row: ScoreProgress | null | undefined): number[] {
  if (!row) return [];
  const current = Number(row.currentLevel) || 0;
  if (row.psSlug === "coding-drone-farm") {
    const payload = row.payload && typeof row.payload === "object" ? row.payload : {};
    const cleared = new Set<number>();
    if (Array.isArray(payload.hiddenCleared)) {
      for (const item of payload.hiddenCleared) {
        const level = Math.trunc(Number(item));
        if (level >= 1 && level <= DRONE_LEVEL_MARKS.length) cleared.add(level);
      }
    }
    return [...cleared].sort((a, b) => a - b);
  }
  if (row.psSlug === "elec-filter") {
    const passed = row.payload && typeof row.payload === "object" ? row.payload.passedLevels : undefined;
    if (Array.isArray(passed)) {
      const levels = new Set<number>();
      for (const item of passed) {
        const level = Math.trunc(Number(item));
        if (level >= 1 && level <= FILTER_LEVEL_MARKS.length) levels.add(level);
      }
      return [...levels].sort((a, b) => a - b);
    }
  }
  return Array.from({ length: Math.max(0, Math.trunc(current)) }, (_, index) => index + 1);
}

export function autoScore(row: ScoreProgress | null | undefined): number | null {
  if (!row) return null;
  if (row.psSlug === "coding-kinematics") {
    const total = Number(row.testsTotal) || 0;
    const passed = Number(row.bestScore ?? row.testsPassed ?? 0) || 0;
    return total ? Math.round((Math.min(passed, total) / total) * 100 * 10) / 10 : null;
  }
  if (row.psSlug === "coding-drone-farm") return sumMarks(DRONE_LEVEL_MARKS, clearedLevels(row));
  if (row.psSlug === "elec-filter") return sumMarks(FILTER_LEVEL_MARKS, clearedLevels(row));
  return null;
}

export function formatMarks(score: number): string {
  const rounded = Math.round(10 * score) / 10;
  return `${Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)}/100`;
}

export function cellState(slug: string, row: ScoreProgress | null | undefined, grade: ManualGradeLike): CellState {
  if (isManualSlug(slug)) {
    if (grade && Number.isFinite(grade.score)) {
      return { kind: "graded", text: formatMarks(grade.score), score: grade.score };
    }
    if (row && (row.status === "submitted" || row.status === "completed")) {
      return { kind: "submitted", text: "Submitted" };
    }
    return { kind: "none", text: "Not submitted" };
  }
  if (!row) return { kind: "none", text: "Not submitted" };
  const score = autoScore(row);
  if (score == null) {
    return row.status === "in_progress"
      ? { kind: "progress", text: "In progress" }
      : { kind: "submitted", text: "Submitted" };
  }
  return { kind: "graded", text: formatMarks(score), score };
}

export function compileParticipant(
  progress: ScoreProgress[],
  gradeFor: (slug: string) => ManualGradeLike,
): { perPs: Record<string, number>; total: number; ungraded: number } {
  const perPs: Record<string, number> = {};
  let total = 0;
  let ungraded = 0;
  for (const slug of ALL_SLUGS) {
    const row = progress.find((item) => item?.psSlug === slug) ?? null;
    const cell = cellState(slug, row, gradeFor(slug));
    const marks = cell.kind === "graded" && cell.score != null ? cell.score : 0;
    if (cell.kind === "submitted" && isManualSlug(slug)) ungraded += 1;
    perPs[slug] = marks;
    total += marks;
  }
  return { perPs, total: Math.round(10 * total) / 10, ungraded };
}
