"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { useAuth } from "@/lib/auth";

export default function EntryPage() {
  const { ready, session } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!ready || !session) return;
    router.replace(session.user.isAdmin ? "/admin" : "/home");
  }, [ready, session, router]);

  if (!ready || session) return <p className="gate-status">Opening…</p>;
  return <AuthScreen />;
}
