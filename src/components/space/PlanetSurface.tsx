"use client";

import Link from "next/link";
import { planets, type PlanetId } from "./planets";
import { useMyProgress } from "@/lib/useProgress";
import { useFlight } from "./Flight";
import { SpaceNav } from "./SpaceNav";

type Place = "beside" | "above";

const pins: Record<PlanetId, { easy: { x: number; y: number; place: Place }; hard: { x: number; y: number; place: Place } }> = {
  earth: {
    easy: { x: 21.7, y: 39.2, place: "beside" },
    hard: { x: 73.3, y: 44.6, place: "beside" },
  },
  mars: {
    easy: { x: 26.6, y: 51.9, place: "above" },
    hard: { x: 73.6, y: 51.9, place: "above" },
  },
  neptune: {
    easy: { x: 29.0, y: 56.4, place: "above" },
    hard: { x: 67.6, y: 56.4, place: "above" },
  },
};

const art: Record<PlanetId, string> = {
  earth: "/space/04-earth-surface.webp",
  mars: "/space/05-mars-surface.webp",
  neptune: "/space/06-neptune-surface.webp",
};

export function PlanetSurface({ id }: { id: PlanetId }) {
  const planet = planets[id];
  const flight = useFlight();
  const { rows } = useMyProgress();
  const sites = [
    { kind: "EASY", slug: planet.easy, name: planet.easyName, pin: pins[id].easy },
    { kind: "HARD", slug: planet.hard, name: planet.hardName, pin: pins[id].hard },
  ];

  return (
    <main className="px-surface" data-world={id}>
      <div className="px-art">
        <img src={art[id]} alt="" />
        {sites.map((site) => {
          const row = rows.find((item) => item.psSlug === site.slug);
          const mark = !row ? "Open" : row.status === "completed" || row.status === "submitted" ? "Cleared" : "In progress";
          const tone = mark === "Cleared" ? "done" : mark === "In progress" ? "work" : "open";
          return (
            <Link
              key={site.slug}
              href={`/ps/${site.slug}`}
              className={`px-beacon ${site.pin.place} ${tone}`}
              style={{ left: `${site.pin.x}%`, top: `${site.pin.y}%` }}
            >
              <b>{site.kind}</b>
              <span className="px-ps">{site.name}</span>
              {mark === "Open" ? null : <em>{mark}</em>}
            </Link>
          );
        })}
      </div>
      <SpaceNav crumbs={[{ label: "Planets", onClick: () => flight.returning(id) }, { label: planet.name }]} floating />
      <header className="px-name">
        <h1><span className="pf-letters">{planet.name}</span></h1>
        <p>{planet.title}</p>
      </header>
      <nav className="px-sheet" aria-label="Problems on this planet">
        {sites.map((site) => {
          const row = rows.find((item) => item.psSlug === site.slug);
          const mark = !row ? "Open" : row.status === "completed" || row.status === "submitted" ? "Cleared" : "In progress";
          return (
            <Link key={site.slug} href={`/ps/${site.slug}`}>
              <b>{site.kind}</b>
              <span>{site.name}</span>
              <em>{mark}</em>
            </Link>
          );
        })}
      </nav>
    </main>
  );
}
