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
    { kind: "EASY", slug: planet.easy, name: planet.easyName },
    { kind: "HARD", slug: planet.hard, name: planet.hardName },
  ];

  return (
    <main className="px-sky px-ground" data-planet={id}>
      <header className="px-bar">
        <button type="button" className="px-pin small" onClick={() => router.push("/home")}>System</button>
        <p className="px-kicker">{planet.name}</p>
        <button type="button" className="px-pin small" onClick={async () => { await logout(); router.push("/"); }}>Sign out</button>
      </header>
      <h1 className="px-title">{planet.title}</h1>
      <p className="px-caption">{planet.caption}</p>
      <div className="px-sites">
        {sites.map((site) => {
          const row = rows.find((item) => item.psSlug === site.slug);
          const mark = !row ? "open" : row.status === "completed" || row.status === "submitted" ? "done" : "work";
          return (
            <Link key={site.slug} href={`/ps/${site.slug}`} className={`px-site ${mark}`}>
              <span className="px-flag">{site.kind}</span>
              <strong>{site.name}</strong>
              <em>{mark === "done" ? "Cleared" : mark === "work" ? "In progress" : "Not started"}</em>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
