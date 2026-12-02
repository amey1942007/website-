"use client";

import { useRouter } from "next/navigation";
import { verticals, type VerticalId } from "@/content/problem-statements";
import { ThemeCanvas } from "@/components/three/ThemeCanvas";
import { sheetNumbers, themeStyle } from "@/lib/themes";

const order: VerticalId[] = ["coding", "mechanical", "electronics"];

export function HeroStage() {
  const router = useRouter();
  return (
    <main className="hero-grid">
      {order.map((id) => (
        <button
          key={id}
          type="button"
          className="hero-btn"
          data-accent={id}
          style={themeStyle(id)}
          onClick={() => router.push(`/vertical/${id}`)}
        >
          <span className="hero-scene">
            <ThemeCanvas vertical={id} loop />
          </span>
          <span className="hero-label">
            {verticals[id].name}
            <small>{sheetNumbers[id]}</small>
          </span>
        </button>
      ))}
    </main>
  );
}
