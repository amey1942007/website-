"use client";

import { useCallback, useEffect, useRef } from "react";

export type KinResult = { ok: boolean; x: number | null; y: number | null; error: string | null };

export type DroneFrame = {
  action: string;
  detail: string;
  ok: boolean;
  drone: { x: number; y: number };
  grid: { ground: string; entity: string | null; growth: number; extra?: number; water?: number }[][];
  inventory: Record<string, number>;
  actions: number;
  ticks?: number;
  won: boolean;
  line?: number;
  hat?: string;
  tail?: { x: number; y: number }[];
  apple?: { x: number; y: number } | null;
  maze?: { treasure: { x: number; y: number }; walls: Record<string, boolean> } | null;
  sense?: { name: string; value: unknown } | null;
};

type Job = {
  kind: "kinematics" | "drone" | "preview";
  code?: string;
  cases?: unknown[];
  levelId?: number;
  seed?: number;
  size?: number;
  startX?: number;
  startY?: number;
};

export function usePythonWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<string, (value: Record<string, unknown>) => void>());

  const ensure = useCallback(() => {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker("/workers/pyodide-worker.js");
    worker.onmessage = (event: MessageEvent<Record<string, unknown>>) => {
      const id = String(event.data.id ?? "");
      const resolve = pending.current.get(id);
      if (!resolve) return;
      pending.current.delete(id);
      resolve(event.data);
    };
    worker.onerror = () => {
      pending.current.forEach((resolve) => resolve({ ok: false, error: "Python worker crashed" }));
      pending.current.clear();
      workerRef.current = null;
    };
    workerRef.current = worker;
    return worker;
  }, []);

  const run = useCallback(
    (job: Job) => {
      const id = crypto.randomUUID();
      const worker = ensure();
      return new Promise<Record<string, unknown>>((resolve) => {
        pending.current.set(id, resolve);
        worker.postMessage({ ...job, id });
      });
    },
    [ensure],
  );

  const stop = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    pending.current.forEach((resolve) => resolve({ ok: false, error: "Stopped" }));
    pending.current.clear();
  }, []);

  useEffect(() => () => workerRef.current?.terminate(), []);

  return { run, stop };
}
