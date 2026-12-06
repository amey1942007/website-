import type { DroneFrame } from "@/lib/usePythonWorker";

export type MethodDoc = { sig: string; does: string; example: string; returns: string; steps: string };
export type LevelSpec = {
  id: number;
  title: string;
  concept: string;
  goal: string;
  methods: string[];
  newMethods: string[];
  size: number;
  start: [number, number];
  seed: number;
  maxTicks?: number;
  lineLimit?: number;
  requireFunction?: string;
  hint: string;
  starter: string;
};
export const METHODS: Record<string, MethodDoc>;
export const LEVELS: LevelSpec[];
export const PREVIEW_DIR: string;
export const DIRS: Record<string, [number, number]>;
export function ticksFor(levelId: number, n: number): number;
export function createLevel(levelId: number, opts?: { seed?: number; size?: number; start?: [number, number]; maxTicks?: number }): {
  level: LevelSpec;
  n: number;
  maxTicks: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  api: Record<string, (...args: any[]) => any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: any;
  initial(): DroneFrame;
  readonly log: DroneFrame[];
  readonly won: boolean;
  progress(): string;
};
export const PRELUDE: string;
export function runProgram(py: unknown, levelId: number, code: string, opts?: object): Promise<{ won: boolean; error: string | null; log: DroneFrame[]; ticks: number; maxTicks: number; out: string[] }>;
export function cleanError(raw: string): string;
export class LevelError extends Error {}
