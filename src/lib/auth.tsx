"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchMe, loginAccount, logoutAccount, registerAccount } from "@/lib/api";
import type { Session, SessionUser } from "@/lib/types";

const STORAGE_KEY = "recruit.session.v1";

type AuthContextValue = {
  ready: boolean;
  session: Session | null;
  login: (entryNumber: string, password: string) => Promise<SessionUser>;
  register: (input: {
    name: string;
    mobile: string;
    entryNumber: string;
    hostel: string;
    password: string;
  }) => Promise<SessionUser>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readStored(): Session | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Session;
    if (!parsed?.token || !parsed.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let cancelled = false;
    const stored = readStored();
    if (!stored) {
      queueMicrotask(() => {
        if (!cancelled) setReady(true);
      });
      return () => {
        cancelled = true;
      };
    }
    queueMicrotask(() => {
      if (cancelled) return;
      setSession(stored);
      setReady(true);
    });
    fetchMe(stored.token)
      .then((user) => {
        if (cancelled) return;
        const next = { token: stored.token, user };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setSession(next);
        setReady(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "";
        if (!/not signed in/i.test(message)) return;
        window.localStorage.removeItem(STORAGE_KEY);
        window.sessionStorage.setItem("recruit.session.ended", "1");
        setSession(null);
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: Session) => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const login = useCallback(
    async (entryNumber: string, password: string) => {
      const next = await loginAccount(entryNumber, password);
      persist(next);
      return next.user;
    },
    [persist],
  );

  const register = useCallback(
    async (input: {
      name: string;
      mobile: string;
      entryNumber: string;
      hostel: string;
      password: string;
    }) => {
      const next = await registerAccount(input);
      persist(next);
      return next.user;
    },
    [persist],
  );

  const logout = useCallback(async () => {
    const token = session?.token;
    setSession(null);
    window.localStorage.removeItem(STORAGE_KEY);
    if (token) {
      try {
        await logoutAccount(token);
      } catch {
        /* the local session is already gone */
      }
    }
  }, [session]);

  const value = useMemo(
    () => ({ ready, session, login, register, logout }),
    [ready, session, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

export function RequireUser({
  admin = false,
  children,
}: {
  admin?: boolean;
  children: React.ReactNode;
}) {
  const { ready, session } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      router.replace("/");
      return;
    }
    if (admin && !session.user.isAdmin) router.replace("/home");
    if (!admin && session.user.isAdmin) router.replace("/admin");
  }, [ready, session, admin, router]);

  if (!ready || !session) {
    return <p className="gate-status">Checking session…</p>;
  }
  if (admin && !session.user.isAdmin) return null;
  if (!admin && session.user.isAdmin) return null;
  return children;
}
