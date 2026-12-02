"use client";

import { SystemMap } from "@/components/space/SystemMap";
import { RequireUser } from "@/lib/auth";

export default function HomePage() {
  return (
    <RequireUser>
      <SystemMap />
    </RequireUser>
  );
}
