"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ALL_SLUGS, MAX_MARKS, SHORT_LABELS, TOTAL_MARKS, compileParticipant } from "@/lib/scoring";
import type { AdminUser, ManualGrade } from "@/lib/types";
import { gradeKey } from "@/components/admin/useAdminData";
import { csvEscape } from "@/lib/adminFormat";
import { ParticipantTags } from "@/components/admin/ParticipantTags";
import { INTERVIEW_SHORTLIST_TAG, topCompiledIds } from "@/lib/participantTags";

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Compiled results: every participant's marks per PS (each /100) and total /600. */
export function CompileResults({
  users,
  gradeMap,
  tagMap,
  onGrade,
  onShortlist,
  shortlistBusy,
  shortlistError,
  shortlistReady,
}: {
  users: AdminUser[];
  gradeMap: Map<string, ManualGrade>;
  tagMap: Map<string, Set<string>>;
  onGrade: () => void;
  onShortlist: (userIds: string[], count: number) => Promise<void>;
  shortlistBusy: boolean;
  shortlistError: string | null;
  shortlistReady: boolean;
}) {
  const [ascending, setAscending] = useState(true);
  const [countText, setCountText] = useState("");
  const [askOpen, setAskOpen] = useState(false);

  const rows = useMemo(() => {
    const list = users
      .filter((user) => !user.isAdmin)
      .map((user) => ({ user, ...compileParticipant(user.progress, (slug) => gradeMap.get(gradeKey(user.id, slug))) }));
    list.sort((a, b) => (ascending ? a.total - b.total : b.total - a.total) || a.user.name.localeCompare(b.user.name));
    return list;
  }, [users, gradeMap, ascending]);

  const ungraded = rows.reduce((n, r) => n + r.ungraded, 0);
  const shortlisted = rows.filter((row) => tagMap.get(row.user.id)?.has(INTERVIEW_SHORTLIST_TAG)).length;

  function downloadCsv() {
    const headers = ["rank", "name", "entry", "hostel", "tags", ...ALL_SLUGS.map((slug) => SHORT_LABELS[slug] + " /" + MAX_MARKS), "total /" + TOTAL_MARKS, "ungraded manual PS"];
    const lines = [headers.join(",")];
    rows.forEach((r, i) => {
      const tags = [...(tagMap.get(r.user.id) ?? [])].join(" ");
      lines.push([i + 1, r.user.name, r.user.entryNumber, r.user.hostel, tags, ...ALL_SLUGS.map((slug) => r.perPs[slug] ?? 0), r.total, r.ungraded].map(csvEscape).join(","));
    });
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "recruitment-compiled-results-" + (ascending ? "asc" : "desc") + ".csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function applyShortlist() {
    const count = Number(countText);
    if (!Number.isInteger(count) || count < 0) return;
    const ids = topCompiledIds(users, (userId, slug) => gradeMap.get(gradeKey(userId, slug)), count);
    try {
      await onShortlist(ids, count);
      setAskOpen(false);
    } catch {
      // The parent stores the error message for this form.
    }
  }

  return (
    <section className="compile" aria-label="Compiled results">
      <header className="compile-head">
        <h2>
          Compiled results <small>· {rows.length} participants · total /{TOTAL_MARKS}</small>
        </h2>
        <div className="compile-tools">
          <button
            type="button"
            className="btn secondary"
            onClick={() => setAscending((value) => !value)}
            aria-label={ascending ? "Sorted ascending, switch to descending" : "Sorted descending, switch to ascending"}
          >
            {ascending ? "Ascending ↑" : "Descending ↓"}
          </button>
          <button type="button" className="btn" onClick={downloadCsv}>Download Compiled CSV</button>
          <button type="button" className="btn" onClick={() => setAskOpen(true)}>
            Shortlist for interview
          </button>
        </div>
      </header>
      <p className="muted compile-shortlist-note">
        {shortlisted ? `${shortlisted} tagged Interview shortlist.` : "No interview shortlist yet."}
        {" "}Shortlist uses the compiled total, highest first. Running it again replaces the previous shortlist.
      </p>
      {askOpen ? (
        <form
          className="compile-shortlist"
          onSubmit={(event) => {
            event.preventDefault();
            void applyShortlist();
          }}
        >
          <label>
            How many candidates should go to the interview round?
            <input
              type="number"
              min={0}
              max={rows.length}
              step={1}
              value={countText}
              onChange={(event) => setCountText(event.target.value)}
              aria-label="Number of candidates to shortlist for interview"
              required
            />
          </label>
          <button type="submit" className="btn" disabled={shortlistBusy || !shortlistReady}>
            {shortlistBusy ? "Saving…" : "Tag top candidates"}
          </button>
          <button type="button" className="btn secondary" onClick={() => setAskOpen(false)}>Cancel</button>
          {!shortlistReady ? <p className="form-error">Interview shortlist tags need the tags migration before they can be saved.</p> : null}
          {shortlistError ? <p className="form-error">{shortlistError}</p> : null}
        </form>
      ) : null}
      {ungraded > 0 ? (
        <p className="grade-warn" role="alert">
          {ungraded} submitted {ungraded === 1 ? "entry is" : "entries are"} still ungraded (Disc Thrower / CAD Design / Electrical Easy) and count as 0 below.{" "}
          <Link href="/admin/grade" onClick={(event) => { event.preventDefault(); onGrade(); }}>Grade them now →</Link>
        </p>
      ) : (
        <p className="form-ok">All submitted manual entries are graded.</p>
      )}
      <div className="table-wrap table-scroll compile-table" tabIndex={0} role="region" aria-label="Compiled marks">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Entry</th>
              {ALL_SLUGS.map((slug) => (
                <th key={slug}>{SHORT_LABELS[slug]} <small>/{MAX_MARKS}</small></th>
              ))}
              <th>Total <small>/{TOTAL_MARKS}</small></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.user.id}>
                <td>{index + 1}</td>
                <td title={row.user.name}>
                  {row.user.name}
                  <ParticipantTags tags={tagMap.get(row.user.id)} />
                  {row.ungraded ? <span className="admin-pill is-submitted compile-flag" title="Has ungraded submissions">{row.ungraded} ungraded</span> : null}
                </td>
                <td>{row.user.entryNumber}</td>
                {ALL_SLUGS.map((slug) => <td key={slug}>{fmt(row.perPs[slug] ?? 0)}</td>)}
                <td><strong className="admin-total">{fmt(row.total)}/{TOTAL_MARKS}</strong></td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr><td colSpan={ALL_SLUGS.length + 4} className="muted">No participants yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
