"use client";

import dynamic from "next/dynamic";
import type { VerticalId } from "@/content/problem-statements";

const ThemeScene = dynamic(() => import("./Scenes").then((mod) => mod.ThemeScene), {
  ssr: false,
});

export function ThemeCanvas({ vertical, loop }: { vertical: VerticalId; loop: boolean }) {
  return (
    <div className="theme-canvas" aria-hidden>
      <ThemeScene vertical={vertical} loop={loop} />
    </div>
  );
}
