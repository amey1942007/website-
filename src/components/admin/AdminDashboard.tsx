"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { problemList } from "@/content/problem-statements";
import { downloadSubmissionFile, setInterviewShortlist, TagsUnavailableError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { SpaceNav } from "@/components/space/SpaceNav";
import { CompileResults } from "@/components/admin/CompileResults";
import { ParticipantTags } from "@/components/admin/ParticipantTags";
import { gradeKey, useAdminData } from "@/components/admin/useAdminData";
import { csvEscape } from "@/lib/adminFormat";
import { cellState, compileParticipant, TOTAL_MARKS } from "@/lib/scoring";
import type { AdminUser } from "@/lib/types";

function cell(user: AdminUser, slug: string, gradeMap: Map<string, { score: number }>) {
  const row = user.progress.find((item) => item.psSlug === slug);
  return cellState(slug, row, gradeMap.get(gradeKey(user.id, slug))).text;
}

export function AdminDashboard() {
  const { session } = useAuth();
  const { users, gradeMap, tagMap, tagsReady, traineeReport, error, gradesError, tagsError, reload, setTags } = useAdminData(session?.token ?? null);
  const [query, setQuery] = useState("");
  const [hostel, setHostel] = useState("all");
  const [sort, setSort] = useState("newest");
  const [selected, setSelected] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [shortlistBusy, setShortlistBusy] = useState(false);
  const [shortlistError, setShortlistError] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const node = detailRef.current;
    if (!selected || !node) return;
    const box = node.getBoundingClientRect();
    if (box.top > window.innerHeight - 80) node.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);

  const hostels = useMemo(() => Array.from(new Set(users.map((user) => user.hostel))).sort(), [users]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = users.filter((user) => {
      if (user.isAdmin) return false;
      const hay = `${user.name} ${user.entryNumber} ${user.mobile} ${user.hostel} ${user.personalGmail ?? ""} ${user.clubsSocieties ?? ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (hostel !== "all" && user.hostel !== hostel) return false;
      return true;
    });
    const score = (user: AdminUser) => compileParticipant(user.progress, (slug) => gradeMap.get(gradeKey(user.id, slug))).total;
    rows.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "entry") return a.entryNumber.localeCompare(b.entryNumber);
      if (sort === "progress") return score(b) - score(a);
      return b.createdAt.localeCompare(a.createdAt);
    });
    return rows;
  }, [users, query, hostel, sort, gradeMap]);

  const active = users.find((user) => user.id === selected) ?? null;
  const unmatched = traineeReport.filter((row) => row.status !== "matched");

  function exportCsv() {
    const headers = ["name", "entry", "mobile", "hostel", "personalGmail", "dateOfBirth", "previousExperience", "clubsSocieties", "joinReason", "projectIdea", "hoursPerWeek", "registered", "admin", "tags"];
    for (const problem of problemList) {
      headers.push(`${problem.slug} status`, `${problem.slug} score`, `${problem.slug} level`, `${problem.slug} attempts`, `${problem.slug} text`, `${problem.slug} links`, `${problem.slug} files`, `${problem.slug} code`);
    }
    const lines = [headers.join(",")];
    for (const user of visible) {
      const tags = [...(tagMap.get(user.id) ?? [])].join(" ");
      const base: unknown[] = [user.name, user.entryNumber, user.mobile, user.hostel, user.personalGmail ?? "", user.dateOfBirth ?? "", user.previousExperience ?? "", user.clubsSocieties ?? "", user.joinReason ?? "", user.projectIdea ?? "", user.hoursPerWeek ?? "", user.createdAt, user.isAdmin, tags];
      for (const problem of problemList) {
        const row = user.progress.find((item) => item.psSlug === problem.slug);
        base.push(
          row?.status ?? "",
          row?.bestScore ?? "",
          row?.currentLevel ?? "",
          row?.attempts ?? "",
          row?.textAnswer ?? "",
          (row?.links ?? []).join(" "),
          (row?.files ?? []).map((file) => file.path).join(" "),
          row?.code ?? "",
        );
      }
      lines.push(base.map(csvEscape).join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "recruitment-submissions.csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function saveShortlist(userIds: string[]) {
    if (!session) return;
    setShortlistBusy(true);
    setShortlistError(null);
    try {
      const tags = await setInterviewShortlist(session.token, userIds);
      setTags(tags);
      reload();
    } catch (err) {
      const message = err instanceof TagsUnavailableError || err instanceof Error ? err.message : "Could not save the interview shortlist";
      setShortlistError(message);
      throw err;
    } finally {
      setShortlistBusy(false);
    }
  }

  return (
    <div className="admin-shell admin-glass">
    <SpaceNav crumbs={[{ label: "Admin" }]} />
    <main className="pixel-desk page-wrap" style={{ width: "min(1200px, calc(100% - 24px))" }}>
      <header className="ag-head">
        <div className="ag-head-left">
          <h1 className="ag-title">Admin Console</h1>
        </div>
        <div className="ag-actions">
          <button type="button" className={"ag-btn is-accent" + (showResults ? " is-on" : "")} aria-expanded={showResults} onClick={() => setShowResults((value) => !value)}>
            {showResults ? "Hide Results" : "Compile Results"}
          </button>
          <button type="button" className="btn" onClick={exportCsv}>Export CSV</button>
        </div>
      </header>
      <h2 className="admin-title">Applicants</h2>
      {unmatched.length > 0 && users.length > 0 ? (
        <p className="grade-warn" role="status">
          Trainee names with no unique registered participant: {unmatched.map((row) => row.requestedName + (row.status === "ambiguous" ? " (more than one account)" : " (not registered)")).join(", ")}.
        </p>
      ) : null}
      {showResults ? (
        <CompileResults
          users={users}
          gradeMap={gradeMap}
          tagMap={tagMap}
          onGrade={() => setShowResults(true)}
          shortlistBusy={shortlistBusy}
          shortlistError={shortlistError}
          shortlistReady={tagsReady}
          onShortlist={async (userIds) => { await saveShortlist(userIds); }}
        />
      ) : null}
      <div className="admin-tools">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, entry, mobile, hostel, gmail" aria-label="Search" />
        <select value={hostel} onChange={(event) => setHostel(event.target.value)} aria-label="Hostel">
          <option value="all">All hostels</option>
          {hostels.map((item) => <option key={item}>{item}</option>)}
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort">
          <option value="newest">Newest</option>
          <option value="name">Name</option>
          <option value="entry">Entry number</option>
          <option value="progress">Progress</option>
        </select>
      </div>
      {error && <p className="form-error">{error}</p>}
      {gradesError && <p className="muted">{gradesError}</p>}
      {tagsError && <p className="form-error">{tagsError}</p>}
      <div className={active ? "admin-split is-open" : "admin-split"}>
      <div className="table-wrap table-scroll" tabIndex={0} role="region" aria-label="Applicant progress">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Entry</th>
              <th>Mobile</th>
              <th>Hostel</th>
              <th>Gmail</th>
              <th>Hours/week</th>
              {problemList.map((problem) => <th key={problem.slug}>{problem.title}</th>)}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((user) => {
              const compiled = compileParticipant(user.progress, (slug) => gradeMap.get(gradeKey(user.id, slug)));
              return (
              <tr
                key={user.id}
                aria-selected={user.id === selected}
                tabIndex={0}
                onClick={() => setSelected(user.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelected(user.id);
                  }
                }}
              >
                <td>{user.name}{user.isAdmin ? " · admin" : ""}<ParticipantTags tags={tagMap.get(user.id)} /></td>
                <td>{user.entryNumber}</td>
                <td>{user.mobile}</td>
                <td>{user.hostel}</td>
                <td>{user.personalGmail || "—"}</td>
                <td>{user.hoursPerWeek ?? "—"}</td>
                {problemList.map((problem) => (
                  <td key={problem.slug}>{cell(user, problem.slug, gradeMap)}</td>
                ))}
                <td>{compiled.total}/{TOTAL_MARKS}</td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {active && (
        <section className="detail" ref={detailRef}>
          <h2>{active.name}</h2>
          <ParticipantTags tags={tagMap.get(active.id)} />
          <p>{active.entryNumber} · {active.mobile} · {active.hostel}</p>
          <p>Gmail: {active.personalGmail || "—"}</p>
          <p>Date of birth: {active.dateOfBirth || "—"}</p>
          <p>Hours per week: {active.hoursPerWeek ?? "—"}</p>
          <p>Clubs or societies: {active.clubsSocieties || "—"}</p>
          <p>Why they want to join: {active.joinReason || "—"}</p>
          {active.previousExperience ? <p>Previous experience: {active.previousExperience}</p> : null}
          {active.projectIdea ? <p>Project idea: {active.projectIdea}</p> : null}
          <p className="muted">Registered {new Date(active.createdAt).toLocaleString()}</p>
          {fileError && <p className="form-error">{fileError}</p>}
          {problemList.map((problem) => {
            const row = active.progress.find((item) => item.psSlug === problem.slug);
            if (!row) return <article key={problem.slug}><h3>{problem.title}</h3><p className="muted">No attempt</p></article>;
            return (
              <article key={problem.slug}>
                <h3>{problem.title}</h3>
                <p>
                  {row.status} · attempts {row.attempts}
                  {row.bestScore != null ? ` · score ${row.bestScore}` : ""}
                  {row.testsTotal ? ` · tests ${row.testsPassed ?? 0}/${row.testsTotal}` : ""}
                  {` · level ${row.currentLevel}`}
                </p>
                {row.textAnswer && <p>{row.textAnswer}</p>}
                {row.links?.map((link) => <p key={link}><a href={link} target="_blank" rel="noreferrer">{link}</a></p>)}
                {row.files?.map((file) => (
                  <p key={file.path}>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={async () => {
                        setFileError(null);
                        try {
                          await downloadSubmissionFile(file.path, file.name);
                        } catch (err) {
                          setFileError(err instanceof Error ? err.message : "Download failed");
                        }
                      }}
                    >
                      Download {file.name}
                    </button>
                  </p>
                ))}
                {row.code && <pre className="code-read">{row.code}</pre>}
                {row.payload && Object.keys(row.payload).length > 0 && (
                  <details>
                    <summary>Saved design / level data</summary>
                    <pre className="code-read">{JSON.stringify(row.payload, null, 2)}</pre>
                  </details>
                )}
              </article>
            );
          })}
        </section>
      )}
      </div>
    </main>
    </div>
  );
}
