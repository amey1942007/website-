"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Group, InstancedMesh } from "three";
import { Color, Object3D } from "three";
import type { DroneFrame } from "@/lib/usePythonWorker";

type Tile = DroneFrame["grid"][number][number];

function stageOf(growth: number) {
  if (growth > 1600) return 2;
  if (growth > 400) return 1;
  return 0;
}

function Ground({ grid }: { grid: Tile[][] }) {
  const grass = useRef<InstancedMesh>(null);
  const soil = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const size = grid.length;
  const max = size * size;

  useLayoutEffect(() => {
    const paint = (mesh: InstancedMesh | null, kind: "Soil" | "Grassland") => {
      if (!mesh) return;
      let i = 0;
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          if ((grid[y][x].ground === "Soil" ? "Soil" : "Grassland") !== kind) continue;
          dummy.position.set(x, 0, y);
          dummy.scale.set(1, 1, 1);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          const wet = grid[y][x].water ?? 0;
          const color = kind === "Soil"
            ? new Color(wet > 0.2 ? "#6d4a30" : "#8a5a32")
            : new Color(wet > 0.2 ? "#3f7a3a" : "#67a34a");
          mesh.setColorAt(i, color);
          i += 1;
        }
      }
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    paint(grass.current, "Grassland");
    paint(soil.current, "Soil");
  }, [grid, size, dummy]);

  return (
    <>
      <instancedMesh ref={grass} args={[undefined, undefined, max]} castShadow={false} receiveShadow>
        <boxGeometry args={[0.96, 0.18, 0.96]} />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={soil} args={[undefined, undefined, max]} receiveShadow>
        <boxGeometry args={[0.96, 0.18, 0.96]} />
        <meshLambertMaterial />
      </instancedMesh>
    </>
  );
}

function Crop({ tile, x, y, giant }: { tile: Tile; x: number; y: number; giant?: boolean }) {
  if (!tile.entity) return null;
  const s = stageOf(tile.growth);
    const h = 0.18 + s * 0.12;
  const pos: [number, number, number] = [x, 0.2, y];
  if (tile.entity === "Grass") {
    return (
      <mesh position={[x, 0.15 + h / 2, y]}>
        <coneGeometry args={[0.08 + s * 0.04, h, 5]} />
        <meshLambertMaterial color="#7dbe4a" />
      </mesh>
    );
  }
  if (tile.entity === "Bush") {
    return (
      <mesh position={[x, 0.28 + s * 0.08, y]}>
        <sphereGeometry args={[0.18 + s * 0.08, 8, 6]} />
        <meshLambertMaterial color="#2f7d32" />
      </mesh>
    );
  }
  if (tile.entity === "Tree") {
    return (
      <group position={pos}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.06, 0.08, 0.4, 6]} />
          <meshLambertMaterial color="#6b4630" />
        </mesh>
        <mesh position={[0, 0.55 + s * 0.1, 0]}>
          <coneGeometry args={[0.28, 0.45 + s * 0.15, 7]} />
          <meshLambertMaterial color="#1f7a3a" />
        </mesh>
      </group>
    );
  }
  if (tile.entity === "Carrot") {
    return (
      <group position={[x, 0.2, y]}>
        <mesh position={[0, 0.12 + s * 0.05, 0]}>
          <coneGeometry args={[0.08, 0.28 + s * 0.1, 6]} />
          <meshLambertMaterial color="#e26a1a" />
        </mesh>
        <mesh position={[0, 0.32 + s * 0.06, 0]}>
          <coneGeometry args={[0.1, 0.16, 5]} />
          <meshLambertMaterial color="#3d8f3a" />
        </mesh>
      </group>
    );
  }
  if (tile.entity === "Pumpkin") {
    const merged = Boolean(giant);
    const r = (0.16 + s * 0.1) * (merged ? 1.35 : 1);
    return (
      <mesh position={[x, 0.2 + r, y]}>
        <sphereGeometry args={[r, 10, 8]} />
        <meshLambertMaterial color={merged ? "#f08a16" : "#e07a12"} />
      </mesh>
    );
  }
  if (tile.entity === "Dead_Pumpkin") {
    return (
      <mesh position={[x, 0.28, y]} scale={[1, 0.55, 1]}>
        <sphereGeometry args={[0.2, 8, 6]} />
        <meshLambertMaterial color="#8d8f86" />
      </mesh>
    );
  }
  if (tile.entity === "Sunflower") {
    const petals = Math.max(7, Math.min(15, tile.extra ?? 7));
    return (
      <group position={[x, 0.2, y]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.03, 0.04, 0.4, 5]} />
          <meshLambertMaterial color="#3d8f3a" />
        </mesh>
        <mesh position={[0, 0.5, 0]}>
          <sphereGeometry args={[0.08, 8, 6]} />
          <meshLambertMaterial color="#c47a12" />
        </mesh>
        {Array.from({ length: petals }, (_, i) => {
          const a = (i / petals) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.14, 0.5, Math.sin(a) * 0.14]}>
              <sphereGeometry args={[0.05, 6, 5]} />
              <meshLambertMaterial color="#f2c200" />
            </mesh>
          );
        })}
      </group>
    );
  }
  if (tile.entity === "Cactus") {
    const height = 0.25 + Math.min(9, tile.extra ?? 0) * 0.06;
    return (
      <mesh position={[x, 0.15 + height / 2, y]}>
        <boxGeometry args={[0.12, height, 0.12]} />
        <meshLambertMaterial color="#2f8f4e" />
      </mesh>
    );
  }
  if (tile.entity === "Hedge") {
    return (
      <mesh position={[x, 0.45, y]}>
        <boxGeometry args={[0.92, 0.7, 0.92]} />
        <meshLambertMaterial color="#1d6b32" />
      </mesh>
    );
  }
  if (tile.entity === "Treasure") {
    return (
      <mesh position={[x, 0.28, y]}>
        <boxGeometry args={[0.36, 0.28, 0.28]} />
        <meshLambertMaterial color="#e6b325" />
      </mesh>
    );
  }
  if (tile.entity === "Apple") {
    return (
      <mesh position={[x, 0.28, y]}>
        <sphereGeometry args={[0.12, 8, 6]} />
        <meshLambertMaterial color="#d84a3a" />
      </mesh>
    );
  }
  return null;
}

function Drone({ x, y, action, hat }: { x: number; y: number; action: string; hat?: string }) {
  const body = useRef<Group>(null);
  const rotors = useRef<Group>(null);
  const flip = useRef(0);

  useFrame((state, dt) => {
    const group = body.current;
    const spin = rotors.current;
    if (!group) return;
    const bob = Math.sin(state.clock.elapsedTime * 4) * 0.04;
    group.position.x += (x - group.position.x) * Math.min(1, dt * 8);
    group.position.z += (y - group.position.z) * Math.min(1, dt * 8);
    group.position.y = 0.72 + bob;
    if (action === "flip") flip.current = Math.min(Math.PI * 2, flip.current + dt * 8);
    else flip.current *= 0.9;
    group.rotation.z = flip.current;
    if (spin) spin.rotation.y += dt * 18;
    const squash = action === "harvest" || action === "plant" || action === "till" ? 0.82 : 1;
    group.scale.y += (squash - group.scale.y) * 0.2;
  });

  return (
    <group ref={body} position={[x, 0.72, y]}>
      <mesh>
        <boxGeometry args={[0.28, 0.1, 0.28]} />
        <meshLambertMaterial color="#f4f6f8" />
      </mesh>
      {hat === "Dinosaur_Hat" ? (
        <mesh position={[0.1, 0.1, 0]}>
          <coneGeometry args={[0.06, 0.16, 4]} />
          <meshLambertMaterial color="#3d8f4a" />
        </mesh>
      ) : null}
      <group ref={rotors}>
        {[[-0.22, 0, 0], [0.22, 0, 0], [0, 0, -0.22], [0, 0, 0.22]].map((pos) => (
          <mesh key={pos.join()} position={pos as [number, number, number]}>
            <boxGeometry args={[0.22, 0.02, 0.06]} />
            <meshLambertMaterial color="#ff4d1c" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function mergedPumpkins(grid: Tile[][]) {
  const size = grid.length;
  const seen = new Set<string>();
  const giant = new Set<string>();
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (seen.has(`${x},${y}`) || grid[y][x].entity !== "Pumpkin" || stageOf(grid[y][x].growth) < 2) continue;
      const stack: [number, number][] = [[x, y]];
      const group: [number, number][] = [];
      while (stack.length) {
        const [cx, cy] = stack.pop() as [number, number];
        const id = `${cx},${cy}`;
        if (seen.has(id) || cy < 0 || cx < 0 || cy >= size || cx >= size) continue;
        if (grid[cy][cx].entity !== "Pumpkin" || stageOf(grid[cy][cx].growth) < 2) continue;
        seen.add(id);
        group.push([cx, cy]);
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      const xs = group.map((spot) => spot[0]);
      const ys = group.map((spot) => spot[1]);
      const width = Math.max(...xs) - Math.min(...xs) + 1;
      const height = Math.max(...ys) - Math.min(...ys) + 1;
      if (width === height && width >= 2 && group.length === width * height) {
        group.forEach(([gx, gy]) => giant.add(`${gx},${gy}`));
      }
    }
  }
  return giant;
}

function FrameCamera({ size }: { size: number }) {
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    const mid = (size - 1) / 2;
    camera.position.set(mid + size * 0.2, Math.max(4.2, size * 1.45), mid + size * 1.25);
    camera.lookAt(mid, 0, mid);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

function Scene({ frame, quality }: { frame: DroneFrame; quality: "full" | "low" }) {
  const size = frame.grid.length;
  const mid = (size - 1) / 2;
  const giant = useMemo(() => mergedPumpkins(frame.grid), [frame.grid]);
  return (
    <>
      <FrameCamera size={size} />
      <color attach="background" args={["#1a2430"]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[6, 10, 4]} intensity={1.1} />
      <Ground grid={frame.grid} />
      {frame.grid.map((row, y) =>
        row.map((tile, x) => (
          <Crop key={`${x}-${y}-${tile.entity ?? "e"}-${tile.growth}`} tile={tile} x={x} y={y} giant={giant.has(`${x},${y}`)} />
        )),
      )}
      {(frame.tail ?? []).map((part, index) => (
        <mesh key={`tail-${index}`} position={[part.x, 0.22, part.y]}>
          <boxGeometry args={[0.28, 0.16, 0.28]} />
          <meshLambertMaterial color="#3d8f4a" />
        </mesh>
      ))}
      {frame.apple ? (
        <mesh position={[frame.apple.x, 0.28, frame.apple.y]}>
          <sphereGeometry args={[0.12, 8, 6]} />
          <meshLambertMaterial color="#d84a3a" />
        </mesh>
      ) : null}
      <Drone x={frame.drone.x} y={frame.drone.y} action={frame.action} hat={frame.hat} />
      <OrbitControls
        makeDefault
        enableDamping
        target={[mid, 0, mid]}
        minDistance={quality === "low" ? 4 : 3}
        maxDistance={size * 3}
        maxPolarAngle={1.2}
      />
    </>
  );
}

export function FarmWorld({ frame }: { frame: DroneFrame }) {
  const quality = typeof window !== "undefined" && window.matchMedia("(max-width: 800px)").matches ? "low" : "full";
  const size = frame.grid.length;
  return (
    <div className="farm-world">
      <Canvas
        camera={{ position: [size * 0.9, size * 0.85, size * 1.15], fov: 38 }}
        dpr={quality === "low" ? 1 : [1, 1.5]}
        gl={{ antialias: quality === "full", powerPreference: "high-performance" }}
      >
        <Scene frame={frame} quality={quality} />
      </Canvas>
    </div>
  );
}
