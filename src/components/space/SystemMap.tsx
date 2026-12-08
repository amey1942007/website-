"use client";

import type { MouseEvent } from "react";
import { planets, type PlanetId } from "./planets";
import { useFlight } from "./Flight";
import { SpaceNav } from "./SpaceNav";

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
  const flight = useFlight();

  function pick(id: PlanetId, event: MouseEvent<HTMLButtonElement>) {
    if (flight.busy) return;
    const img = event.currentTarget.querySelector("img");
    const rect = img?.getBoundingClientRect();
    if (!rect) return;
    flight.depart(id, { left: rect.left, top: rect.top, width: rect.width, height: rect.height });
  }

  return (
    <main className="px-sky">
      {order.map((id) => (
        <link key={id} rel="preload" as="image" href={`/frames3/${id}/lg.webp`} />
      ))}
      <SpaceNav crumbs={[{ label: "Planets" }]} floating />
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
      <header className="px-hero-head">
        <h1 className="px-brand">
          <span>Robotics Club</span>
          <em>Recruitment 2027</em>
        </h1>
        <div className="px-ruleline">
          <span />
          <h2>Select a destination</h2>
          <span />
        </div>
      </header>
      <div className="px-orbit">
        {order.map((id) => (
          <button key={id} type="button" data-planet={id} data-world={id} className="px-world" onClick={(event) => pick(id, event)}>
            <img src={`/space/planet-${id}.webp`} alt="" width={460} height={460} />
            <b><span className="pf-letters">{planets[id].name}</span></b>
          </button>
        ))}
      </div>
      <div className="px-footer-rule" aria-hidden>
        <span />
        <i className="px-spark is-mark" />
        <span />
      </div>
    </main>
  );
}
