"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Canvas, useFrame } from "@react-three/fiber";
import { CanvasTexture, NearestFilter, SRGBColorSpace, type Mesh } from "three";
import { planets, type PlanetId } from "./planets";

function textureFor(colors: readonly string[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 24;
  canvas.height = 12;
  const pen = canvas.getContext("2d");
  if (!pen) return new CanvasTexture(canvas);
  for (let y = 0; y < 12; y += 1) {
    for (let x = 0; x < 24; x += 1) {
      pen.fillStyle = colors[(x * 3 + y * 5) % colors.length];
      pen.fillRect(x, y, 1, 1);
    }
  }
  const map = new CanvasTexture(canvas);
  map.magFilter = NearestFilter;
  map.minFilter = NearestFilter;
  map.colorSpace = SRGBColorSpace;
  return map;
}

function Body({ id, index, onPick }: { id: PlanetId; index: number; onPick: (id: PlanetId) => void }) {
  const ref = useRef<Mesh>(null);
  const map = useMemo(() => textureFor(planets[id].colors), [id]);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.25 + index;
  });
  const x = (index - 1) * 2.4;
  return (
    <mesh ref={ref} position={[x, Math.sin(index) * 0.15, 0]} onClick={() => onPick(id)}>
      <sphereGeometry args={[0.72, 18, 14]} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  );
}

function Rig({ focus }: { focus: PlanetId | null }) {
  useFrame((state, dt) => {
    if (!focus) return;
    const index = Object.keys(planets).indexOf(focus);
    const goal = (index - 1) * 2.4;
    const nextX = state.camera.position.x + (goal - state.camera.position.x) * Math.min(1, dt * 3);
    const nextZ = state.camera.position.z + (2.4 - state.camera.position.z) * Math.min(1, dt * 3);
    state.camera.position.set(nextX, state.camera.position.y, nextZ);
    state.camera.lookAt(goal, 0, 0);
  });
  return null;
}

export function SystemMap() {
  const router = useRouter();
  const [focus, setFocus] = useState<PlanetId | null>(null);
  const order: PlanetId[] = ["earth", "mars", "neptune"];
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pick(id: PlanetId) {
    if (reduce) {
      router.push(`/planet/${id}`);
      return;
    }
    setFocus(id);
    window.setTimeout(() => router.push(`/planet/${id}`), 700);
  }

  return (
    <main className="px-sky">
      <p className="px-kicker">1 of 3</p>
      <h1 className="px-title">Select a destination</h1>
      <p className="px-caption">{focus ? planets[focus].caption : "Three worlds. Two sites each."}</p>
      <div className="px-stage">
        <Canvas camera={{ position: [0, 0.4, 6.2], fov: 35 }} dpr={0.7} gl={{ antialias: false }}>
          <color attach="background" args={["#070b16"]} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[4, 6, 3]} intensity={1.4} />
          {order.map((id, index) => (
            <Body key={id} id={id} index={index} onPick={pick} />
          ))}
          <Rig focus={focus} />
        </Canvas>
      </div>
      <div className="px-picks">
        {order.map((id, index) => (
          <button key={id} type="button" className="px-pin" onClick={() => pick(id)}>
            <i style={{ background: planets[id].colors[0] }} />
            <b>{index + 1}</b>
            <span>{planets[id].name}</span>
            <small>{planets[id].title}</small>
          </button>
        ))}
      </div>
    </main>
  );
}
