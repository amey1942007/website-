"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { PsWorkbench } from "@/components/ps/PsWorkbench";
import { RequireUser } from "@/lib/auth";

function ProblemBody() {
  const params = useParams<{ slug: string }>();
  return (
    <RequireUser>
      <PsWorkbench slug={String(params.slug)} />
    </RequireUser>
  );
}

export default function ProblemPage() {
  return (
    <Suspense fallback={<p className="gate-status">Opening…</p>}>
      <ProblemBody />
    </Suspense>
  );
}
