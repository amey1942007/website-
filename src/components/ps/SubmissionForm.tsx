"use client";

import { useState } from "react";
import { saveProgress, uploadSubmissionFile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useMyProgress } from "@/lib/useProgress";
import type { StoredFile } from "@/lib/types";

type Slot = {
  key: string;
  label: string;
  accept?: string;
  kind: "pdf" | "video" | "any";
  multiple?: boolean;
  required?: boolean;
};

function matches(file: File, kind: Slot["kind"]) {
  const name = file.name.toLowerCase();
  if (kind === "any") return true;
  if (kind === "pdf") return file.type === "application/pdf" || name.endsWith(".pdf");
  return file.type.startsWith("video/") || name.endsWith(".mp4") || name.endsWith(".webm") || name.endsWith(".mov");
}

export function SubmissionForm({
  slug,
  slots,
  textLabel,
  allowLink = false,
}: {
  slug: string;
  slots: Slot[];
  textLabel: string;
  allowLink?: boolean;
}) {
  const { session } = useAuth();
  const { rows, loaded } = useMyProgress();
  const saved = rows.find((row) => row.psSlug === slug);
  const [booted, setBooted] = useState(false);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (loaded && !booted) {
    setBooted(true);
    if (saved?.textAnswer) setText(saved.textAnswer);
    if (Array.isArray(saved?.links) && saved.links[0]) setLink(String(saved.links[0]));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    setError(null);
    setNote(null);
    if (!text.trim()) {
      setError("Add a short explanation.");
      return;
    }
    for (const slot of slots) {
      const chosen = files[slot.key] ?? [];
      if (slot.required && chosen.length === 0 && !(allowLink && link.trim())) {
        setError(`${slot.label} is required.`);
        return;
      }
      for (const file of chosen) {
        if (!matches(file, slot.kind)) {
          setError(`${file.name} is not a valid ${slot.kind === "pdf" ? "PDF" : slot.kind === "video" ? "video" : "file"}.`);
          return;
        }
        if (file.size > 50 * 1024 * 1024) {
          setError(`${file.name} is larger than 50 MB.`);
          return;
        }
      }
    }
    if (allowLink && link.trim() && !/^https?:\/\//i.test(link.trim())) {
      setError("The link should start with http:// or https://");
      return;
    }
    if (allowLink && !link.trim() && slots.every((slot) => (files[slot.key] ?? []).length === 0)) {
      setError("Add a file or a Tinkercad link.");
      return;
    }
    setBusy(true);
    try {
      const uploaded: StoredFile[] = [];
      for (const slot of slots) {
        for (const file of files[slot.key] ?? []) {
          uploaded.push(await uploadSubmissionFile(session.user.id, slug, file));
        }
      }
      const previous = saved?.files ?? [];
      await saveProgress(session.token, {
        psSlug: slug,
        status: "submitted",
        text: text.trim(),
        links: link.trim() ? [link.trim()] : [],
        files: [...previous, ...uploaded],
        attempt: true,
      });
      setFiles({});
      setNote("Submitted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      {slots.map((slot) => (
        <label key={slot.key} className="field">
          <span>{slot.label}</span>
          <input
            type="file"
            accept={slot.accept}
            multiple={slot.multiple}
            onChange={(event) => {
              const list = Array.from(event.target.files ?? []);
              setFiles((current) => ({ ...current, [slot.key]: list }));
            }}
          />
        </label>
      ))}
      {allowLink && (
        <label className="field">
          <span>Tinkercad share link</span>
          <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" inputMode="url" />
        </label>
      )}
      <label className="field">
        <span>{textLabel}</span>
        <textarea value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {saved?.files?.length ? <p className="muted">{saved.files.length} file(s) already stored. A new submit adds more.</p> : null}
      {error && <p className="form-error">{error}</p>}
      {note && <p className="form-ok">{note}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit"}</button>
    </form>
  );
}
