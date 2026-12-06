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

  // Show the form straight away so the card never swaps size; a stored session redirects as soon as it is read.
  if (ready && session) {
    return (
      <main className="pixel-gate">
        <section className="gate-card" aria-busy="true">
          <h1>Login</h1>
          <p>Opening…</p>
        </section>
      </main>
    );
  }
  return <AuthScreen />;
}
