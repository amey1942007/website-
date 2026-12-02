"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { problemBySlug, verticals } from "@/content/problem-statements";
import { KinematicsLab } from "@/components/ps/KinematicsLab";
import { FarmGame } from "@/components/ps/FarmGame";
import { FilterLab } from "@/components/ps/FilterLab";
import { SubmissionForm } from "@/components/ps/SubmissionForm";
import { useAuth } from "@/lib/auth";
import { themeStyle } from "@/lib/themes";

export function PsWorkbench({ slug }: { slug: string }) {
  const problem = problemBySlug(slug);
  const router = useRouter();
  const { logout } = useAuth();
  if (!problem) {
    return <p className="gate-status">That problem does not exist.</p>;
  }
  const vertical = verticals[problem.vertical];
  const world = problem.vertical === "coding" ? "earth" : problem.vertical === "mechanical" ? "mars" : "neptune";
  if (problem.slug === "coding-drone-farm") return <FarmGame />;
  return (
    <div className="theme-root px-work" data-accent={problem.vertical} style={themeStyle(problem.vertical)}>
      <header className="chrome">
        <Link href={`/planet/${world}`}>{vertical.name}</Link>
        <button
          type="button"
          className="text-btn"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
        >
          Sign out
        </button>
      </header>
      <div className="page-wrap">
        <section className="workbench">
          {problem.slug === "coding-kinematics" && <KinematicsLab />}
          {problem.slug === "elec-filter" && <FilterLab />}
          {problem.slug === "mech-basketball" && (
            <>
              <h1>{problem.title}</h1>
              <p className="lead">{problem.body}</p>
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
              <p className="lead">{problem.body}</p>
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
      </div>
    </div>
  );
}
