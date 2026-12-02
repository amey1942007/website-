"use client";

import { useRouter } from "next/navigation";
import { verticals, type VerticalId } from "@/content/problem-statements";
import { ThemeCanvas } from "@/components/three/ThemeCanvas";

const order: VerticalId[] = ["coding", "mechanical", "electronics"];

export function HeroStage() {
  const router = useRouter();
  return (
    <main className="hero-shell">
      <div className="hero-machine">
        <ThemeCanvas vertical="coding" loop />
      </div>
      <div className="hero-actions">
        {order.map((id) => (
          <button key={id} type="button" className="hero-btn" onClick={() => router.push(`/vertical/${id}`)}>
            <span className="hero-label">{verticals[id].name}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
