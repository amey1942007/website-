"use client";

import dynamic from "next/dynamic";
import { problemBySlug } from "@/content/problem-statements";
import { SubmissionForm } from "@/components/ps/SubmissionForm";
import { SpaceNav } from "@/components/space/SpaceNav";
import { planets } from "@/components/space/planets";
import { themeStyle } from "@/lib/themes";

const KinematicsLab = dynamic(() => import("@/components/ps/KinematicsLab").then((mod) => mod.KinematicsLab), { ssr: false });
const FarmGame = dynamic(() => import("@/components/ps/FarmGame").then((mod) => mod.FarmGame), { ssr: false });
const FilterLab = dynamic(() => import("@/components/ps/FilterLab").then((mod) => mod.FilterLab), { ssr: false });

export function PsWorkbench({ slug }: { slug: string }) {
  const problem = problemBySlug(slug);
  if (!problem) {
    return (
      <div className="theme-root px-work">
        <SpaceNav crumbs={[{ label: "Planets", href: "/home" }, { label: "Not found" }]} />
        <main className="page-wrap">
          <section className="workbench">
            <h1>That problem isn&apos;t here</h1>
            <p className="lead">Pick a planet to see its two problems.</p>
          </section>
        </main>
      </div>
    );
  }
  const world = problem.vertical === "coding" ? "earth" : problem.vertical === "mechanical" ? "mars" : "neptune";
  if (problem.slug === "coding-drone-farm") return <FarmGame />;
  return (
    <div className="theme-root px-work" data-accent={problem.vertical} data-world={world} style={themeStyle(problem.vertical)}>
      <SpaceNav crumbs={[{ label: "Planets", href: "/home" }, { label: planets[world].name, href: `/planet/${world}` }, { label: problem.title }]} />
      <main className="page-wrap">
        <section className="workbench">
          {problem.slug === "coding-kinematics" && <KinematicsLab />}
          {problem.slug === "elec-filter" && <FilterLab />}
          {problem.slug === "mech-basketball" && (
            <>
              <h1>{problem.title}</h1>
              <p className={problem.body.startsWith("PLACEHOLDER") ? "lead coming-soon" : "lead"}>{problem.body}</p>
              <SubmissionForm
                slug={problem.slug}
                textLabel="Short explanation"
                slots={[
                  { key: "pdf", label: "Solution PDF", accept: "application/pdf,.pdf", kind: "pdf", required: true },
                  { key: "video", label: "Short video", accept: "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov", kind: "video", required: true },
                ]}
              />
            </>
          )}
          {problem.slug === "mech-cad" && (
            <>
              <h1>{problem.title}</h1>
              <p className={problem.body.startsWith("PLACEHOLDER") ? "lead coming-soon" : "lead"}>{problem.body}</p>
              <SubmissionForm
                slug={problem.slug}
                textLabel="Short note"
                slots={[{ key: "cad", label: "Design files", kind: "any", multiple: true, required: true }]}
              />
            </>
          )}
          {problem.slug === "elec-power-board" && (
            <>
              <h1>{problem.title}</h1>
              <p className="lead">{problem.body}</p>
              <SubmissionForm
                slug={problem.slug}
                textLabel="Short note"
                allowLink
                slots={[{ key: "file", label: "File, if you are not pasting a link", kind: "any" }]}
              />
            </>
          )}
        </section>
      </main>
    </div>
  );
}
