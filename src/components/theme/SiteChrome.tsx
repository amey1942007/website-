"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FlightProvider } from "@/components/space/Flight";

gsap.registerPlugin(ScrollTrigger);

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduce) return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const node = dot.current;
    const move = (event: PointerEvent) => {
      if (!node || !fine) return;
      node.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    };
    if (fine) window.addEventListener("pointermove", move);
    const lenis = new Lenis({ duration: 0.9, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const ticker = (time: number) => { lenis.raf(time * 1000); };
    gsap.ticker.add(ticker);
    gsap.ticker.lagSmoothing(0);
    return () => {
      window.removeEventListener("pointermove", move);
      gsap.ticker.remove(ticker);
      lenis.destroy();
    };
  }, [reduce]);

  return (
    <FlightProvider>
      {children}
      {reduce ? null : <div ref={dot} className="cursor-dot" aria-hidden />}
    </FlightProvider>
  );
}
