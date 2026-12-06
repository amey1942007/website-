"use client";

import { useEffect, useRef } from "react";
import type { DroneFrame } from "@/lib/usePythonWorker";
import { IslandRenderer } from "./islandRenderer";

function reduced() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Fly a copy of the counter icon from the drone's tile to its counter (DESIGN §8.6). */
function flyToCounter(item: string, from: { x: number; y: number }) {
  if (reduced()) return;
  const root = document.querySelector(".gw-root");
  if (!root) return;
  const target = root.querySelector<HTMLElement>(`.gw-item[data-item="${item}"]`) ?? root.querySelector<HTMLElement>(".gw-items");
  if (!target) return;
  const icon = target.querySelector("img, svg");
  const to = target.getBoundingClientRect();
  const fly = document.createElement("div");
  fly.className = "gw-fly";
  fly.setAttribute("aria-hidden", "true");
  if (icon) fly.appendChild(icon.cloneNode(true));
  else fly.textContent = "+";
  root.appendChild(fly);
  const tx = to.left + 16;
  const ty = to.top + to.height / 2;
  const anim = fly.animate(
    [
      { transform: `translate(${from.x - 14}px, ${from.y - 14}px) scale(0.6)`, opacity: 0 },
      { transform: `translate(${(from.x + tx) / 2 - 14}px, ${Math.min(from.y, ty) - 90}px) scale(1.1)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${tx - 14}px, ${ty - 14}px) scale(0.8)`, opacity: 1 },
    ],
    { duration: 520, easing: "cubic-bezier(.4,0,.2,1)" },
  );
  anim.onfinish = () => {
    fly.remove();
    target.animate([{ transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 180, easing: "ease-out" });
  };
}

export function FarmWorld({
  frame,
  menu = false,
  yaw = -Math.PI / 4,
  alarm = false,
  running = false,
}: {
  frame: DroneFrame;
  menu?: boolean;
  yaw?: number;
  alarm?: boolean;
  running?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<IslandRenderer | null>(null);
  const latest = useRef({ frame, menu, yaw, alarm, running });
  useEffect(() => {
    latest.current = { frame, menu, yaw, alarm, running };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const r = new IslandRenderer({ host: el });
    r.setFlyHandler(flyToCounter);
    const now = latest.current;
    r.setYaw(now.yaw);
    r.setMenu(now.menu);
    r.setAlarm(now.alarm);
    r.setRunning(now.running);
    r.setFrame(now.frame);
    engine.current = r;
    const w = window as unknown as { __farmStats?: () => { calls: number; instances: number }; __farmSetPace?: (seconds: number) => void };
    w.__farmStats = () => r.stats();
    w.__farmSetPace = (seconds: number) => r.setPace(seconds);
    return () => {
      r.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    engine.current?.setFrame(frame);
  }, [frame]);
  useEffect(() => {
    engine.current?.setYaw(yaw);
  }, [yaw]);
  useEffect(() => {
    engine.current?.setAlarm(alarm);
  }, [alarm]);
  useEffect(() => {
    engine.current?.setMenu(menu);
  }, [menu]);
  useEffect(() => {
    engine.current?.setRunning(running);
  }, [running]);

  return <div ref={host} className="gw-scene" />;
}
