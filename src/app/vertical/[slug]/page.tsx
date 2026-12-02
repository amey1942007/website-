"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { problemList, verticals, type VerticalId } from "@/content/problem-statements";
import { ThemeCanvas } from "@/components/three/ThemeCanvas";
import { VideoSlot } from "@/components/theme/VideoSlot";
import { RequireUser, useAuth } from "@/lib/auth";
import { sheetNumbers, themeStyle } from "@/lib/themes";
import { useMyProgress } from "@/lib/useProgress";
import type { ProgressRow } from "@/lib/types";

function isVertical(value: string): value is VerticalId {
  return value === "coding" || value === "mechanical" || value === "electronics";
}

function statusFor(row: ProgressRow | undefined, slug: string) {
  if (!row) return "Not started";
  if (slug === "coding-kinematics" && row.testsTotal) return `${row.bestScore ?? 0}/${row.testsTotal} tests`;
  if (slug === "coding-drone-farm" || slug === "elec-filter") return `Level ${row.currentLevel} of 5`;
  return row.status === "submitted" ? "Submitted" : row.status === "completed" ? "Completed" : "In progress";
}

function VerticalBody({ slug }: { slug: string }) {
  const router = useRouter();
  const { logout } = useAuth();
  const { rows } = useMyProgress();
  if (!isVertical(slug)) return <p className="gate-status">Unknown section.</p>;
  const vertical = verticals[slug];
  const cards = problemList.filter((problem) => problem.vertical === slug);
  return (
    <div className="theme-root" data-accent={slug} style={themeStyle(slug)}>
      <header className="chrome">
        <Link href="/home">Sections</Link>
        <button type="button" className="text-btn" onClick={async () => { await logout(); router.push("/"); }}>
          Sign out
        </button>
      </header>
      <div className="page-wrap">
        <div className="section-head">
          <h1>{vertical.name}</h1>
          <span>{sheetNumbers[slug]}</span>
        </div>
        <VideoSlot vertical={slug} />
        <div className="scene-band" aria-hidden>
          <ThemeCanvas vertical={slug} loop={false} />
        </div>
        <div className="ps-grid">
          {cards.map((problem) => {
            const row = rows.find((item) => item.psSlug === problem.slug);
            return (
              <Link key={problem.slug} href={`/ps/${problem.slug}`} className="ps-card">
                <div>
                  <span className="pill">{problem.difficulty}</span>
                  <h2>{problem.title}</h2>
                  <p>{problem.lead}</p>
                </div>
                <small>{statusFor(row, problem.slug)}</small>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function VerticalRoute() {
  const params = useParams<{ slug: string }>();
  return (
    <RequireUser>
      <VerticalBody slug={String(params.slug)} />
    </RequireUser>
  );
}

export default function VerticalPage() {
  return (
    <Suspense fallback={<p className="gate-status">Opening…</p>}>
      <VerticalRoute />
    </Suspense>
  );
}
