"use client";

import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import {
  InstancedMesh,
  NearestFilter,
  NoToneMapping,
  Object3D,
  SRGBColorSpace,
  type Group,
  type Texture,
} from "three";
import type { DroneFrame } from "@/lib/usePythonWorker";

type Tile = DroneFrame["grid"][number][number];
type Spot = { x: number; z: number; h: number; w: number };

const NEED: Record<string, number> = {
  Grass: 200,
  Bush: 1600,
  Tree: 2800,
  Carrot: 2400,
  Pumpkin: 800,
  Sunflower: 2000,
  Cactus: 400,
};

const TINTS = ["#ffffff", "#f7ffe8", "#fff8e4", "#f3fff6"];
const PEBBLES = ["#8d847c", "#b7b0a6", "#6e6760", "#d5cfc4", "#4e4944", "#9a9186"];

function crisp(texture: Texture) {
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
}

function stageOf(tile: Tile) {
  const need = NEED[tile.entity || ""] || 1;
  const t = tile.growth / need;
  if (t > 0.66) return 2;
  if (t > 0.28) return 1;
  return 0;
}

function mergedPumpkins(grid: Tile[][]) {
  const size = grid.length;
  const seen = new Set<string>();
  const groups: [number, number][][] = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (seen.has(`${x},${y}`) || grid[y][x].entity !== "Pumpkin" || stageOf(grid[y][x]) < 2) continue;
      const stack: [number, number][] = [[x, y]];
      const group: [number, number][] = [];
      while (stack.length) {
        const [cx, cy] = stack.pop() as [number, number];
        const id = `${cx},${cy}`;
        if (seen.has(id) || cx < 0 || cy < 0 || cx >= size || cy >= size) continue;
        if (grid[cy][cx].entity !== "Pumpkin" || stageOf(grid[cy][cx]) < 2) continue;
        seen.add(id);
        group.push([cx, cy]);
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      const xs = group.map((spot) => spot[0]);
      const ys = group.map((spot) => spot[1]);
      const width = Math.max(...xs) - Math.min(...xs) + 1;
      const height = Math.max(...ys) - Math.min(...ys) + 1;
      if (width >= 2 && width === height && group.length === width * height) groups.push(group);
    }
  }
  const giant = new Set<string>();
  groups.forEach((group) => group.forEach(([x, y]) => giant.add(`${x},${y}`)));
  return { giant, groups };
}

function CropField({ frame }: { frame: DroneFrame }) {
  const textures = useTexture({
    w0: "/farm/wheat-0.png",
    w1: "/farm/wheat-1.png",
    w2: "/farm/wheat-2.png",
    bush: "/farm/bush.png",
    pumpkin: "/farm/pumpkin.png",
    carrot: "/farm/carrot.png",
    tree: "/farm/tree.png",
    cactus: "/farm/cactus.png",
    sunflower: "/farm/sunflower.png",
  });
  useLayoutEffect(() => {
    Object.values(textures).forEach((texture) => crisp(texture));
  }, [textures]);
  const { spots, giants } = useMemo(() => {
    const lists: Record<string, Spot[]> = {
      w0: [], w1: [], w2: [], bush: [], pumpkin: [], dead: [], carrot: [], tree: [], cactus: [], sunflower: [],
    };
    const merged = mergedPumpkins(frame.grid);
    frame.grid.forEach((row, y) => {
      row.forEach((tile, x) => {
        const stage = stageOf(tile);
        const entity = tile.entity;
        if (merged.giant.has(`${x},${y}`)) return;
        if (!entity || entity === "Grass") {
          const h = stage === 0 ? 0.92 : stage === 1 ? 1.12 : 1.28;
          lists[`w${stage}`].push({ x, z: y, h, w: 1.16 });
          return;
        }
        if (entity === "Bush") lists.bush.push({ x, z: y, h: 0.62 + stage * 0.1, w: 0.78 + stage * 0.08 });
        if (entity === "Pumpkin") lists.pumpkin.push({ x, z: y, h: 0.48 + stage * 0.16, w: 0.55 + stage * 0.16 });
        if (entity === "Dead_Pumpkin") lists.dead.push({ x, z: y, h: 0.5, w: 0.58 });
        if (entity === "Carrot") lists.carrot.push({ x, z: y, h: 0.55 + stage * 0.2, w: 0.38 });
        if (entity === "Tree") lists.tree.push({ x, z: y, h: 0.85 + stage * 0.35, w: 0.7 + stage * 0.2 });
        if (entity === "Cactus") lists.cactus.push({ x, z: y, h: 0.7 + Math.min(8, tile.extra ?? 0) * 0.06, w: 0.42 });
        if (entity === "Sunflower") lists.sunflower.push({ x, z: y, h: 1.05, w: 0.72 });
      });
    });
    const big = merged.groups.map((group) => {
      const xs = group.map((spot) => spot[0]);
      const ys = group.map((spot) => spot[1]);
      const side = Math.max(...xs) - Math.min(...xs) + 1;
      return {
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        z: (Math.min(...ys) + Math.max(...ys)) / 2,
        h: 0.7 * side,
        w: 0.78 * side,
      };
    });
    return { spots: lists, giants: big };
  }, [frame.grid]);
  return (
    <>
      <Billboards texture={textures.w0} spots={spots.w0} />
      <Billboards texture={textures.w1} spots={spots.w1} />
      <Billboards texture={textures.w2} spots={spots.w2} />
      <Billboards texture={textures.bush} spots={spots.bush} />
      <Billboards texture={textures.pumpkin} spots={spots.pumpkin} />
      <Billboards texture={textures.pumpkin} spots={spots.dead} tint="#8a8a86" />
      <Billboards texture={textures.carrot} spots={spots.carrot} />
      <Billboards texture={textures.tree} spots={spots.tree} />
      <Billboards texture={textures.cactus} spots={spots.cactus} />
      <Billboards texture={textures.sunflower} spots={spots.sunflower} />
      <Billboards texture={textures.pumpkin} spots={giants} />
    </>
  );
}

function Billboards({ texture, spots, tint = "#ffffff" }: { texture: Texture; spots: Spot[]; tint?: string }) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const count = Math.max(spots.length, 1);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.count = spots.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [spots]);
  useFrame((state) => {
    const mesh = ref.current;
    if (!mesh || spots.length === 0) return;
    const t = state.clock.elapsedTime;
    spots.forEach((spot, index) => {
      const sway = Math.sin(t * 1.15 + spot.x * 1.7 + spot.z * 0.8) * 0.045;
      dummy.position.set(spot.x, spot.h * 0.5 + 0.16, spot.z);
      dummy.scale.set(spot.w, spot.h, 1);
      dummy.lookAt(state.camera.position);
      dummy.rotateZ(sway);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.count = spots.length;
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (!spots.length) return null;
  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} color={tint} transparent alphaTest={0.35} />
    </instancedMesh>
  );
}

function Island({ frame }: { frame: DroneFrame }) {
  const grass = useTexture("/farm/grass.png");
  useLayoutEffect(() => {
    crisp(grass);
  }, [grass]);
  const size = frame.grid.length;
  const mid = (size - 1) / 2;
  const span = size + 0.55;
  const pebbles = useMemo(() => {
    const list: { x: number; y: number; z: number; r: number; color: string }[] = [];
    const count = Math.max(10, size * 6);
    for (let i = 0; i < count; i += 1) {
      const along = -span / 2 + ((i + 0.35) / count) * span;
      const y = -0.12 - (i % 3) * 0.13;
      const r = 0.07 + (i % 4) * 0.028;
      list.push({ x: mid + along, y, z: mid + span / 2 - r * 0.15, r, color: PEBBLES[i % PEBBLES.length] });
    }
    return list;
  }, [mid, size, span]);
  return (
    <group>
      <mesh position={[mid, -0.34, mid]}>
        <boxGeometry args={[span, 0.68, span]} />
        <meshLambertMaterial color="#9a6840" />
      </mesh>
      <mesh position={[mid, 0.015, mid]}>
        <boxGeometry args={[size - 0.02, 0.08, size - 0.02]} />
        <meshLambertMaterial color="#2a5c1c" />
      </mesh>
      {frame.grid.map((row, y) =>
        row.map((tile, x) => {
          const soil = tile.ground === "Soil";
          const tint = TINTS[(x * 3 + y) % TINTS.length];
          return (
            <group key={`${x}-${y}`}>
              <mesh position={[x, 0.1, y]}>
                <boxGeometry args={[0.84, 0.2, 0.84]} />
                <meshLambertMaterial attach="material-0" color={soil ? "#b08958" : "#4f8a34"} />
                <meshLambertMaterial attach="material-1" color={soil ? "#b08958" : "#4f8a34"} />
                <meshLambertMaterial attach="material-2" map={soil ? undefined : grass} color={soil ? "#d7b27a" : tint} />
                <meshLambertMaterial attach="material-3" color={soil ? "#8d6844" : "#3c7428"} />
                <meshLambertMaterial attach="material-4" color={soil ? "#b08958" : "#4f8a34"} />
                <meshLambertMaterial attach="material-5" color={soil ? "#b08958" : "#4f8a34"} />
              </mesh>
              {(tile.water ?? 0) > 0.2 ? (
                <mesh position={[x, 0.2, y]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.72, 0.72]} />
                  <meshBasicMaterial color="#3aa0d8" transparent opacity={0.35} depthWrite={false} />
                </mesh>
              ) : null}
              {tile.entity === "Hedge" ? (
                <mesh position={[x, 0.7, y]}>
                  <boxGeometry args={[0.9, 1.1, 0.9]} />
                  <meshLambertMaterial color="#2f7a32" />
                </mesh>
              ) : null}
              {tile.entity === "Treasure" ? (
                <group position={[x, 0.28, y]}>
                  <mesh position={[0, 0.12, 0]}>
                    <boxGeometry args={[0.62, 0.28, 0.42]} />
                    <meshLambertMaterial color="#8a5a32" />
                  </mesh>
                  <mesh position={[0, 0.3, 0]}>
                    <boxGeometry args={[0.68, 0.1, 0.48]} />
                    <meshLambertMaterial color="#e2b34a" />
                  </mesh>
                </group>
              ) : null}
            </group>
          );
        }),
      )}
      {pebbles.map((stone, index) => (
        <mesh key={`p-${index}`} position={[stone.x, stone.y, stone.z]}>
          <sphereGeometry args={[stone.r, 10, 8]} />
          <meshLambertMaterial color={stone.color} />
        </mesh>
      ))}
      {frame.apple ? (
        <mesh position={[frame.apple.x, 0.28, frame.apple.y]}>
          <sphereGeometry args={[0.16, 12, 10]} />
          <meshLambertMaterial color="#d4541c" />
        </mesh>
      ) : null}
      {(frame.tail ?? []).map((part, index) => (
        <mesh key={`tail-${index}`} position={[part.x, 0.16, part.y]}>
          <boxGeometry args={[0.46, 0.16, 0.28]} />
          <meshLambertMaterial color={index % 2 ? "#6aaa44" : "#3f7a34"} />
        </mesh>
      ))}
    </group>
  );
}

function Rotor({ position }: { position: [number, number, number] }) {
  const spin = useRef<Group>(null);
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += dt * 28;
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.05, 8]} />
        <meshLambertMaterial color="#d7a84a" />
      </mesh>
      <mesh position={[0, 0.045, 0]}>
        <cylinderGeometry args={[0.15, 0.15, 0.02, 14]} />
        <meshLambertMaterial color="#e2b45a" />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 16]} />
        <meshBasicMaterial color="#2a241c" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <group ref={spin} position={[0, 0.07, 0]}>
        <mesh>
          <boxGeometry args={[0.3, 0.018, 0.045]} />
          <meshLambertMaterial color="#3a3228" />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[0.3, 0.018, 0.045]} />
          <meshLambertMaterial color="#2a241c" />
        </mesh>
      </group>
    </group>
  );
}

function hoverHeight(grid: DroneFrame["grid"], x: number, y: number) {
  const size = grid.length;
  const tx = Math.max(0, Math.min(size - 1, Math.round(x)));
  const ty = Math.max(0, Math.min(size - 1, Math.round(y)));
  const tile = grid[ty]?.[tx];
  const stage = tile ? stageOf(tile) : 2;
  const entity = tile?.entity;
  const h = !entity || entity === "Grass" ? (stage === 0 ? 0.92 : stage === 1 ? 1.12 : 1.28) : 1.05;
  return h * 0.62 + 0.28;
}

function Drone({ x, y, hover, action, hat }: { x: number; y: number; hover: number; action: string; hat?: string }) {
  const body = useRef<Group>(null);
  const flip = useRef(0);
  useFrame((state, dt) => {
    const group = body.current;
    if (!group) return;
    const bob = Math.sin(state.clock.elapsedTime * 3) * 0.03;
    const dx = x - group.position.x;
    const dz = y - group.position.z;
    const step = Math.min(1, dt * 8);
    group.position.x += dx * step;
    group.position.z += dz * step;
    const dy = hover + bob - group.position.y;
    group.position.y += dy * Math.min(1, dt * 8);
    const cam = state.camera.position;
    if (action === "flip") flip.current = Math.min(Math.PI * 2, flip.current + dt * 10);
    else flip.current *= 0.82;
    group.rotation.order = "YXZ";
    group.rotation.set(
      Math.max(-0.12, Math.min(0.12, dz * 0.5)),
      Math.atan2(cam.x - group.position.x, cam.z - group.position.z) + flip.current,
      Math.max(-0.16, Math.min(0.16, -dx * 0.8)),
    );
  });
  return (
    <group ref={body} position={[x, hover, y]}>
      <mesh scale={[1.05, 0.82, 1.05]}>
        <sphereGeometry args={[0.2, 22, 16]} />
        <meshLambertMaterial color="#e7c56a" />
      </mesh>
      <mesh position={[0, 0.05, 0]} scale={[0.7, 0.32, 0.7]}>
        <sphereGeometry args={[0.2, 16, 12]} />
        <meshLambertMaterial color="#f6e09a" />
      </mesh>
      {[
        [0.2, 0.2, Math.PI / 4],
        [-0.2, 0.2, -Math.PI / 4],
        [0.2, -0.2, -Math.PI / 4],
        [-0.2, -0.2, Math.PI / 4],
      ].map(([ax, az, rot]) => (
        <mesh key={`${ax}-${az}`} position={[ax, 0.03, az]} rotation={[0, rot, 0]}>
          <boxGeometry args={[0.26, 0.045, 0.07]} />
          <meshLambertMaterial color="#d7a44a" />
        </mesh>
      ))}
      <mesh position={[0, -0.04, 0.2]}>
        <boxGeometry args={[0.16, 0.1, 0.05]} />
        <meshLambertMaterial color="#1c1612" />
      </mesh>
      <mesh position={[0, -0.04, 0.23]}>
        <boxGeometry args={[0.09, 0.055, 0.02]} />
        <meshBasicMaterial color="#7ec8e3" />
      </mesh>
      {hat === "Dinosaur_Hat" ? (
        <mesh position={[0, 0.18, 0.02]}>
          <boxGeometry args={[0.14, 0.08, 0.1]} />
          <meshLambertMaterial color="#6aaa44" />
        </mesh>
      ) : null}
      <Rotor position={[0.36, 0.08, 0.36]} />
      <Rotor position={[-0.36, 0.08, 0.36]} />
      <Rotor position={[0.36, 0.08, -0.36]} />
      <Rotor position={[-0.36, 0.08, -0.36]} />
    </group>
  );
}

function HarvestDust({ frame }: { frame: DroneFrame }) {
  const group = useRef<Group>(null);
  const burst = useRef<{ x: number; z: number; start: number } | null>(null);
  const seen = useRef(-1);
  const specks = useMemo(
    () =>
      Array.from({ length: 36 }, (_, index) => ({
        ang: (index / 36) * Math.PI * 2 + (index % 5) * 0.15,
        speed: 0.7 + (index % 6) * 0.16,
        spread: 0.08 + (index % 4) * 0.07,
        color: ["#fff6c0", "#ffe08a", "#f6c84a", "#ffd56a", "#e8a020"][index % 5],
      })),
    [],
  );
  useFrame((state) => {
    const ageNow = burst.current ? state.clock.elapsedTime - burst.current.start : 9;
    if (frame.action === "harvest" && (frame.ticks ?? 0) !== seen.current && ageNow > 0.2) {
      burst.current = { x: frame.drone.x, z: frame.drone.y, start: state.clock.elapsedTime };
      seen.current = frame.ticks ?? 0;
    } else if (frame.action === "harvest") {
      seen.current = frame.ticks ?? 0;
    }
    const node = group.current;
    if (!node || !burst.current) return;
    const age = state.clock.elapsedTime - burst.current.start;
    node.visible = age >= 0 && age < 1.15;
    node.position.set(burst.current.x, 1.05, burst.current.z);
    node.children.forEach((child, index) => {
      const speck = specks[index];
      const u = Math.min(1, age / 1.15);
      child.position.set(Math.cos(speck.ang) * speck.spread * u * 1.8, u * speck.speed * 2.3, Math.sin(speck.ang) * speck.spread * u * 1.8);
      const scale = u < 0.12 ? u / 0.12 : Math.max(0.15, 1 - (u - 0.12) / 0.9);
      child.scale.setScalar(scale);
    });
  });
  return (
    <group ref={group} visible={false}>
      {specks.map((speck, index) => (
        <mesh key={index}>
          <sphereGeometry args={[index % 5 === 0 ? 0.055 : 0.035, 6, 6]} />
          <meshBasicMaterial color={speck.color} />
        </mesh>
      ))}
    </group>
  );
}

function Rig({ size, menu }: { size: number; menu: boolean }) {
  const camera = useThree((state) => state.camera);
  const view = useThree((state) => state.size);
  useLayoutEffect(() => {
    const mid = (size - 1) / 2;
    const aspect = view.width / Math.max(view.height, 1);
    const fov = 20 * (Math.PI / 180);
    const hFov = 2 * Math.atan(Math.tan(fov / 2) * aspect);
    const slab = size + 0.55;
    const share = menu ? 0.32 : aspect > 1.15 ? 0.4 : 0.78;
    const dist = slab / share / (2 * Math.tan(hFov / 2));
    const elev = 40 * (Math.PI / 180);
    camera.position.set(mid, Math.sin(elev) * dist, mid + Math.cos(elev) * dist);
    const shift = menu || aspect < 1.05 ? 0 : (slab / share) * 0.1;
    const lookY = aspect < 1.05 ? 1.35 : 0.12;
    camera.lookAt(mid - shift, lookY, mid);
    camera.updateProjectionMatrix();
  }, [camera, menu, size, view.height, view.width]);
  return null;
}

function World({ frame, menu }: { frame: DroneFrame; menu: boolean }) {
  return (
    <>
      <color attach="background" args={["#9aa7ae"]} />
      <hemisphereLight args={["#f7f8f6", "#d9c2a4", 0.95]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 10, 6]} intensity={0.85} color="#fff8ee" />
      <Island frame={frame} />
      <CropField frame={frame} />
      <Drone x={frame.drone.x} y={frame.drone.y} hover={hoverHeight(frame.grid, frame.drone.x, frame.drone.y)} action={frame.action} hat={frame.hat} />
      <HarvestDust frame={frame} />
      <Rig size={frame.grid.length} menu={menu} />
    </>
  );
}

export function FarmWorld({ frame, menu = false }: { frame: DroneFrame; menu?: boolean }) {
  return (
    <Canvas
      camera={{ fov: 20, near: 0.1, far: 200, position: [2, 8, 16] }}
      gl={{ antialias: true, toneMapping: NoToneMapping }}
      dpr={[1, 2]}
    >
      <Suspense fallback={null}>
        <World frame={frame} menu={menu} />
      </Suspense>
    </Canvas>
  );
}
