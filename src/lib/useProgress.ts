"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchMyProgress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { ProgressRow } from "@/lib/types";

export function useMyProgress() {
  const { session, ready } = useAuth();
  const [rows, setRows] = useState<ProgressRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    if (!session) return [];
    const data = await fetchMyProgress(session.token);
    setRows(data);
    setLoaded(true);
    return data;
  }, [session]);

  useEffect(() => {
    if (!ready) return;
    if (!session) return;
    let cancelled = false;
    fetchMyProgress(session.token)
      .then((data) => {
        if (cancelled) return;
        setRows(data);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, session]);

  return { rows, loaded, refresh };
}
