"use client";

import { Suspense } from "react";
import { notFound, useParams } from "next/navigation";
import { PlanetSurface } from "@/components/space/PlanetSurface";
import { planetById } from "@/components/space/planets";
import { RequireUser } from "@/lib/auth";

function Body() {
  const params = useParams<{ slug: string }>();
  const id = planetById(params.slug);
  if (!id) notFound();
  return <PlanetSurface id={id} />;
}

export default function PlanetPage() {
  return (
    <RequireUser>
      <Suspense fallback={<p className="gate-status">Opening the surface…</p>}>
        <Body />
      </Suspense>
    </RequireUser>
  );
}
