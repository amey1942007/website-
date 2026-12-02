"use client";

import { Suspense, createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { PlanetId } from "./planets";

type Box = { left: number; top: number; width: number; height: number };
type Mode = "in" | "out";
type View = { planet: PlanetId; box: Box; jump: boolean; opacity: number; mode: Mode; veil: "solid" | "dim" | "clear" };

type FlightApi = {
  busy: boolean;
  depart: (planet: PlanetId, from: Box) => void;
  returning: (planet: PlanetId) => void;
};

const FlightContext = createContext<FlightApi | null>(null);

function RouteWatch({ onChange }: { onChange: (pathname: string) => void }) {
  const pathname = usePathname();
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });
  useLayoutEffect(() => {
    onChangeRef.current(pathname);
  }, [pathname]);
  return null;
}

export function useFlight() {
  const value = useContext(FlightContext);
  if (!value) throw new Error("useFlight must be used inside FlightProvider");
  return value;
}

const MOVE = 680;

function reduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function coverBox(): Box {
  const size = Math.max(window.innerWidth, window.innerHeight) * 2.4;
  return {
    left: (window.innerWidth - size) / 2,
    top: (window.innerHeight - size) / 2,
    width: size,
    height: size,
  };
}

function slotBox(planet: PlanetId): Box | null {
  const button = document.querySelector(`[data-planet="${planet}"]`);
  const img = button?.querySelector("img");
  if (!button || !img) return null;
  document.documentElement.classList.remove("px-flight-on");
  const rect = button.getBoundingClientRect();
  if (rect.top < 24 || rect.bottom > window.innerHeight - 8) {
    button.scrollIntoView({ block: "center", inline: "nearest" });
  }
  document.documentElement.classList.add("px-flight-on");
  const next = img.getBoundingClientRect();
  if (next.width < 8) return null;
  return { left: next.left, top: next.top, width: next.width, height: next.height };
}

function mark(planet: PlanetId | null) {
  const root = document.documentElement;
  if (planet) {
    root.dataset.flight = planet;
    root.classList.add("px-flight-on");
  } else {
    delete root.dataset.flight;
    root.classList.remove("px-flight-on");
  }
}

export function FlightProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [view, setView] = useState<View | null>(null);
  const viewRef = useRef<View | null>(null);
  const busy = useRef(false);
  const prev = useRef<string | null>(null);
  const timers = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  }, []);

  const finish = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    busy.current = false;
    viewRef.current = null;
    mark(null);
    setView(null);
  }, []);

  const show = useCallback((next: View) => {
    viewRef.current = next;
    mark(next.planet);
    setView(next);
  }, []);

  const glide = useCallback((box: Box) => {
    const current = viewRef.current;
    if (!current) return;
    show({ ...current, jump: false, box: current.box });
    later(() => {
      const live = viewRef.current;
      if (!live) return;
      show({ ...live, jump: false, box });
    }, 30);
  }, [later, show]);

  const depart = useCallback((planet: PlanetId, from: Box) => {
    if (busy.current) return;
    if (reduced()) {
      router.push(`/planet/${planet}`);
      return;
    }
    busy.current = true;
    show({ planet, box: from, jump: true, opacity: 1, mode: "in", veil: "dim" });
    later(() => glide(coverBox()), 40);
    later(() => {
      window.scrollTo(0, 0);
      router.push(`/planet/${planet}`, { scroll: false });
    }, MOVE + 90);
  }, [glide, later, router, show]);

  const returning = useCallback((planet: PlanetId) => {
    if (busy.current) return;
    if (reduced()) {
      router.push("/home", { scroll: false });
      return;
    }
    busy.current = true;
    show({ planet, box: coverBox(), jump: true, opacity: 1, mode: "out", veil: "solid" });
    later(() => {
      router.push("/home", { scroll: false });
    }, 50);
  }, [later, router, show]);

  const land = useCallback((planet: PlanetId) => {
    let tries = 0;
    const seek = () => {
      const slot = slotBox(planet);
      if (!slot && tries < 20) {
        tries += 1;
        later(seek, 40);
        return;
      }
      if (!slot) {
        finish();
        return;
      }
      const current = viewRef.current;
      if (!current) {
        show({ planet, box: coverBox(), jump: true, opacity: 1, mode: "out", veil: "solid" });
      }
      later(() => {
        const live = viewRef.current;
        if (live) show({ ...live, veil: "clear" });
        glide(slot);
        later(() => finish(), MOVE + 80);
      }, 200);
    };
    seek();
  }, [finish, glide, later, show]);

  const syncPath = useCallback((pathname: string) => {
    if (prev.current === null) {
      prev.current = pathname;
      return;
    }
    if (prev.current === pathname) return;
    const before = prev.current;
    prev.current = pathname;
    const current = viewRef.current;
    const left = before.match(/^\/planet\/(earth|mars|neptune)$/);

    if (current && pathname === `/planet/${current.planet}`) {
      window.scrollTo(0, 0);
      show({ ...current, opacity: 0, jump: false, veil: "clear" });
      later(() => finish(), 320);
      return;
    }

    if (pathname === "/home" && (current?.mode === "out" || (!current && left))) {
      const planet = (current?.planet ?? left?.[1]) as PlanetId;
      if (!current) {
        busy.current = true;
        show({ planet, box: coverBox(), jump: true, opacity: 1, mode: "out", veil: "solid" });
      }
      later(() => land(planet), 40);
      return;
    }

    if (current && pathname !== "/home" && !pathname.startsWith("/planet/")) finish();
  }, [finish, land, later, show]);

  return (
    <FlightContext.Provider value={{ busy: view !== null, depart, returning }}>
      <Suspense fallback={null}>
        <RouteWatch onChange={syncPath} />
      </Suspense>
      {children}
      {view ? (
        <>
          <div className={`px-flight-veil ${view.veil === "solid" ? "is-solid" : ""} ${view.veil === "dim" ? "is-dim" : ""}`} />
          <img
            className={`px-flight-sprite ${view.jump ? "is-jump" : "is-move"}`}
            src={`/space/planet-${view.planet}.webp`}
            alt=""
            style={{
              left: view.box.left,
              top: view.box.top,
              width: view.box.width,
              height: view.box.height,
              opacity: view.opacity,
            }}
          />
        </>
      ) : null}
    </FlightContext.Provider>
  );
}
