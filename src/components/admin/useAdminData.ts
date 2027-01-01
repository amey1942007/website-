"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  GradesUnavailableError,
  TagsUnavailableError,
  fetchAdminGrades,
  fetchAdminOverview,
  fetchAdminTags,
  syncTraineeTags,
} from "@/lib/api";
import { matchTrainees, TRAINEE_TAG } from "@/lib/participantTags";
import type { AdminUser, ManualGrade, ParticipantTag } from "@/lib/types";

export function gradeKey(userId: string, slug: string) {
  return `${userId}:${slug}`;
}

/** Applicants, manual grades, and participant tags for the admin views. */
export function useAdminData(token: string | null) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [grades, setGrades] = useState<ManualGrade[]>([]);
  const [tags, setTags] = useState<ParticipantTag[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [gradesError, setGradesError] = useState<string | null>(null);
  const [tagsError, setTagsError] = useState<string | null>(null);
  const [tagsReady, setTagsReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.allSettled([fetchAdminOverview(token), fetchAdminGrades(token), fetchAdminTags(token)]).then(async ([overview, gradeResult, tagResult]) => {
      if (cancelled) return;
      if (overview.status === "fulfilled") {
        setUsers(overview.value);
        setError(null);
      } else {
        setError(overview.reason instanceof Error ? overview.reason.message : "Could not load");
      }
      if (gradeResult.status === "fulfilled") {
        setGrades(gradeResult.value);
        setGradesError(null);
      } else {
        setGradesError(gradeResult.reason instanceof GradesUnavailableError || gradeResult.reason instanceof Error ? gradeResult.reason.message : "Could not load grades");
      }
      if (tagResult.status === "fulfilled") {
        setTags(tagResult.value);
        setTagsError(null);
        setTagsReady(true);
      } else if (tagResult.reason instanceof TagsUnavailableError) {
        setTags([]);
        setTagsError(null);
        setTagsReady(false);
      } else {
        setTagsError(tagResult.reason instanceof Error ? tagResult.reason.message : "Could not load tags");
        setTagsReady(false);
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [token, nonce]);

  useEffect(() => {
    if (!token || !tagsReady) return;
    let cancelled = false;
    syncTraineeTags(token)
      .then(() => fetchAdminTags(token))
      .then((rows) => {
        if (!cancelled) setTags(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) setTagsError(err instanceof Error ? err.message : "Could not tag trainees");
      });
    return () => {
      cancelled = true;
    };
  }, [token, tagsReady]);

  const gradeMap = useMemo(() => {
    const map = new Map<string, ManualGrade>();
    for (const grade of grades) map.set(gradeKey(grade.userId, grade.psSlug), grade);
    return map;
  }, [grades]);

  const tagMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const add = (userId: string, tag: string) => {
      const current = map.get(userId) ?? new Set<string>();
      current.add(tag);
      map.set(userId, current);
    };
    if (tagsReady) {
      for (const row of tags) add(row.userId, row.tag);
    } else {
      for (const match of matchTrainees(users)) {
        if (match.status === "matched" && match.userId) add(match.userId, TRAINEE_TAG);
      }
    }
    for (const row of tags) {
      if (row.tag !== TRAINEE_TAG) add(row.userId, row.tag);
    }
    return map;
  }, [tags, tagsReady, users]);

  const traineeReport = useMemo(() => matchTrainees(users), [users]);

  return { users, grades, gradeMap, tagMap, tagsReady, traineeReport, error, gradesError, tagsError, loaded, reload, setTags };
}
