"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { planets, type PlanetId } from "./planets";

const order: PlanetId[] = ["earth", "mars", "neptune"];

export function SystemMap() {
  const router = useRouter();
  const [fly, setFly] = useState<PlanetId | null>(null);
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pick(id: PlanetId) {
    if (reduce) {
      router.push(`/planet/${id}`);
      return;
    }
    setFly(id);
    window.setTimeout(() => router.push(`/planet/${id}`), 720);
  }

  return (
    <main className="px-sky">
      <p className="px-kicker">1 of 3</p>
      <h1 className="px-title">Select a destination</h1>
      <div className="px-orbit">
        {order.map((id) => (
          <button key={id} type="button" className={`px-world ${fly === id ? "is-zooming" : ""}`} onClick={() => pick(id)}>
            <img src={`/space/planet-${id}.webp`} alt="" width={280} height={280} />
            <b>{planets[id].name}</b>
            <small>{planets[id].title}</small>
          </button>
        ))}
      </div>
      {fly ? <div className="px-fly" style={{ backgroundImage: "url(/space/03-fly-in-earth.webp)" }} /> : null}
    </main>
  );
}
