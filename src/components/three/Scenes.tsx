"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import type { Mesh, Quaternion } from "three";
import { Quaternion as Q, Vector3 } from "three";

const up = new Vector3(0, 1, 0);
const dir = new Vector3();
const quat = new Q();

function placeLink(mesh: Mesh | null, a: number[], b: number[]) {
  if (!mesh) return;
  dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = dir.length();
  if (length < 0.001) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  mesh.quaternion.copy(quat.setFromUnitVectors(up, dir.normalize()) as Quaternion);
  mesh.scale.set(1, length, 1);
}

function points(progress: number) {
  const spec = [
    { length: 1.15, angle: 18 },
    { length: 0.9, angle: 56 },
    { length: 0.64, angle: 104 },
  ];
  const pts: number[][] = [[0, 0, 0]];
  let x = 0;
  let y = 0;
  spec.forEach((link, index) => {
    const grow = Math.min(1, Math.max(0, progress * spec.length - index));
    const rad = (link.angle * Math.PI) / 180;
    x += link.length * grow * Math.cos(rad);
    y += link.length * grow * Math.sin(rad);
    pts.push([x, y, 0]);
  });
  return pts;
}

function LineArm({ live }: { live: boolean }) {
  const links = useRef<(Mesh | null)[]>([]);
  const joints = useRef<(Mesh | null)[]>([]);
  useFrame((state) => {
    const progress = live ? Math.min(1, state.clock.elapsedTime / 1.6) : 1;
    const pts = points(progress);
    for (let i = 0; i < 3; i += 1) placeLink(links.current[i] ?? null, pts[i], pts[i + 1]);
    pts.forEach((point, index) => joints.current[index]?.position.set(point[0], point[1], point[2]));
  });
  return (
    <group position={[-0.2, -0.35, 0]}>
      {[0, 1, 2].map((index) => (
        <mesh key={index} ref={(node) => { links.current[index] = node; }}>
          <cylinderGeometry args={[0.018, 0.018, 1, 6]} />
          <meshBasicMaterial color="#1a4f86" />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((index) => (
        <mesh key={`j${index}`} ref={(node) => { joints.current[index] = node; }}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshBasicMaterial color="#10283f" />
        </mesh>
      ))}
    </group>
  );
}

export function ThemeScene({ loop }: { vertical?: string; loop: boolean }) {
  const reduce = useReducedMotion();
  const live = Boolean(loop) && !reduce;
  return (
    <Canvas
      camera={{ position: [0.15, 0.85, 3.4], fov: 40 }}
      dpr={1}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      frameloop={live ? "always" : "demand"}
    >
      <LineArm live={live} />
    </Canvas>
  );
}
