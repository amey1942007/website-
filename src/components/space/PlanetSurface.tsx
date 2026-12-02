"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { planets, type PlanetId } from "./planets";
import { useMyProgress } from "@/lib/useProgress";
import { useAuth } from "@/lib/auth";

export function PlanetSurface({ id }: { id: PlanetId }) {
  const planet = planets[id];
  const router = useRouter();
  const { logout } = useAuth();
  const { rows } = useMyProgress();
  const sites = [
    { kind: "EASY", slug: planet.easy, name: planet.easyName, side: "left" },
    { kind: "HARD", slug: planet.hard, name: planet.hardName, side: "right" },
  ];

  return (
    <main className="px-surface" style={{ backgroundImage: `url(/space/0${id === "earth" ? "4-earth" : id === "mars" ? "5-mars" : "6-neptune"}-surface.webp)` }}>
      <button type="button" className="px-back" onClick={() => router.push("/home")}>Back</button>
      <header className="px-name">
        <h1>{planet.name}</h1>
        <p>{planet.title}</p>
      </header>
      {sites.map((site) => {
        const row = rows.find((item) => item.psSlug === site.slug);
        const mark = !row ? "Open" : row.status === "completed" || row.status === "submitted" ? "Cleared" : "In progress";
        return (
          <Link key={site.slug} href={`/ps/${site.slug}`} className={`px-beacon ${site.side} ${mark === "Cleared" ? "done" : ""}`}>
            <b>{site.kind}</b>
            <span>{site.name}</span>
            <em>{mark}</em>
          </Link>
        );
      })}
      <button type="button" className="px-out" onClick={async () => { await logout(); router.push("/"); }}>Sign out</button>
    </main>
  );
}
