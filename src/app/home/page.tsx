"use client";

import { HeroStage } from "@/components/hero/HeroStage";
import { RequireUser } from "@/lib/auth";

export default function HomePage() {
  return (
    <RequireUser>
      <HeroStage />
    </RequireUser>
  );
}
