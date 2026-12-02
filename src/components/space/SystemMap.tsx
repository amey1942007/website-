"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { planets, type PlanetId } from "./planets";

const order: PlanetId[] = ["earth", "mars", "neptune"];

function makeStars(count: number) {
  let seed = 2027;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  return Array.from({ length: count }, (_, id) => ({
    id,
    x: rnd() * 100,
    y: rnd() * 100,
    spark: rnd() > 0.8,
    delay: (rnd() * 4.5).toFixed(2),
    duration: (1.8 + rnd() * 2.6).toFixed(2),
  }));
}

const stars = makeStars(58);

export function SystemMap() {
  const router = useRouter();
  const [fly, setFly] = useState<PlanetId | null>(null);

  function pick(id: PlanetId) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      router.push(`/planet/${id}`);
      return;
    }
    setFly(id);
    window.setTimeout(() => router.push(`/planet/${id}`), 720);
  }

  return (
    <main className="px-sky">
      <div className="px-stars" aria-hidden>
        {stars.map((star) => (
          <i
            key={star.id}
            className={star.spark ? "px-spark" : "px-star"}
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              ["--delay" as string]: `${star.delay}s`,
              ["--dur" as string]: `${star.duration}s`,
            }}
          />
        ))}
      </div>
      <p className="px-kicker">1 of 3</p>
      <header className="px-hero-head">
        <h1 className="px-brand">
          <span>Robotics Club</span>
          <span>
            Recruitment <em>2027</em>
          </span>
        </h1>
        <div className="px-ruleline">
          <span />
          <h2>Select a destination</h2>
          <span />
        </div>
      </header>
      <div className="px-orbit">
        {order.map((id) => (
          <button key={id} type="button" className={`px-world ${fly === id ? "is-zooming" : ""}`} onClick={() => pick(id)}>
            <img src={`/space/planet-${id}.webp`} alt="" width={460} height={460} />
            <b>{planets[id].name}</b>
            <small>{planets[id].title}</small>
          </button>
        ))}
      </div>
      <div className="px-footer-rule" aria-hidden>
        <span />
        <i className="px-spark is-mark" />
        <span />
      </div>
      {fly ? <div className="px-fly" style={{ backgroundImage: "url(/space/03-fly-in-earth.webp)" }} /> : null}
    </main>
  );
}
