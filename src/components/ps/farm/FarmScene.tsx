"use client";

import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import {
  CanvasTexture,
  InstancedMesh,
  NearestFilter,
  NoToneMapping,
  Object3D,
  SRGBColorSpace,
  type Group,
  type Mesh,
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
          const h = stage === 0 ? 0.78 : stage === 1 ? 1.05 : 1.3;
          lists[`w${stage}`].push({ x, z: y, h, w: h * (80 / 96) });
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
  const span = size + 0.28;
  const soilH = 0.35;
  const pebbles = useMemo(() => {
    const list: { x: number; y: number; z: number; r: number; color: string }[] = [];
    const count = Math.max(8, size * 4);
    for (let i = 0; i < count; i += 1) {
      const along = -span / 2 + ((i + 0.5) / count) * span;
      const r = 0.03 + (i % 3) * 0.008;
      list.push({
        x: mid + along,
        y: -soilH * 0.5,
        z: mid + span / 2 - r * 0.15,
        r,
        color: PEBBLES[i % PEBBLES.length],
      });
    }
    return list;
  }, [mid, size, span]);
  return (
    <group>
      <mesh position={[mid, -soilH / 2, mid]}>
        <boxGeometry args={[span, soilH, span]} />
        <meshLambertMaterial color="#9a6840" />
      </mesh>
      <mesh position={[mid, 0.01, mid]}>
        <boxGeometry args={[size - 0.02, 0.06, size - 0.02]} />
        <meshLambertMaterial color="#1a4014" />
      </mesh>
      {frame.grid.map((row, y) =>
        row.map((tile, x) => {
          const soil = tile.ground === "Soil";
          const tint = TINTS[(x * 3 + y) % TINTS.length];
          return (
            <group key={`${x}-${y}`}>
              <mesh position={[x, 0.1, y]}>
                <boxGeometry args={[0.86, 0.16, 0.86]} />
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

const BODY_R = 0.25;
const ROTOR_D = BODY_R * 2 * 0.3;
const ARM_REACH = 0.3;

function Rotor({ position }: { position: [number, number, number] }) {
  const spin = useRef<Group>(null);
  useFrame((_, dt) => {
    if (spin.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) spin.current.rotation.y += dt * 34;
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[ROTOR_D / 2, 14]} />
        <meshBasicMaterial color="#1a1612" />
      </mesh>
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 0.02, 8]} />
        <meshLambertMaterial color="#c9963c" />
      </mesh>
      <group ref={spin} position={[0, 0.03, 0]}>
        <mesh>
          <boxGeometry args={[ROTOR_D, 0.012, 0.026]} />
          <meshLambertMaterial color="#16120e" />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[ROTOR_D, 0.012, 0.026]} />
          <meshLambertMaterial color="#2a241c" />
        </mesh>
      </group>
    </group>
  );
}

function cropHeight(tile: Tile | undefined) {
  if (!tile) return 1;
  const stage = stageOf(tile);
  const entity = tile.entity;
  if (!entity || entity === "Grass") return stage === 0 ? 0.78 : stage === 1 ? 1.05 : 1.3;
  if (entity === "Bush") return 0.62 + stage * 0.1;
  if (entity === "Tree") return 0.85 + stage * 0.35;
  if (entity === "Pumpkin" || entity === "Dead_Pumpkin") return 0.55;
  if (entity === "Carrot") return 0.7;
  if (entity === "Cactus") return 0.85;
  if (entity === "Sunflower") return 1.05;
  if (entity === "Hedge") return 1.1;
  return 0.8;
}

function hoverHeight(grid: DroneFrame["grid"], x: number, y: number) {
  const size = grid.length;
  const tx = Math.max(0, Math.min(size - 1, Math.round(x)));
  const ty = Math.max(0, Math.min(size - 1, Math.round(y)));
  // Sit the dome on the ears: most of the body and the arms clear the sprite.
  const h = cropHeight(grid[ty]?.[tx]);
  const earTop = h + 0.1;
  return earTop + BODY_R * 0.55;
}

function softShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, "rgba(18, 22, 14, 0.72)");
  grad.addColorStop(0.42, "rgba(18, 22, 14, 0.34)");
  grad.addColorStop(1, "rgba(18, 22, 14, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function Drone({ x, y, hover, action, hat, size }: { x: number; y: number; hover: number; action: string; hat?: string; size: number }) {
  const rig = useRef<Group>(null);
  const face = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const flip = useRef(0);
  const shade = useMemo(() => softShadow(), []);
  useLayoutEffect(() => {
    const head = face.current;
    if (!head) return;
    head.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      mesh.renderOrder = 8;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = -3;
        mat.polygonOffsetUnits = -3;
        mat.needsUpdate = true;
      });
    });
  }, []);
  useFrame((state, dt) => {
    const group = rig.current;
    const head = face.current;
    if (!group || !head) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bob = calm ? 0 : Math.sin(state.clock.elapsedTime * 3.2) * 0.02;
    const cam = state.camera.position;
    const towardX = cam.x - x;
    const towardZ = cam.z - y;
    const span = Math.hypot(towardX, towardZ) || 1;
    // The wheat is a camera-facing plane through the tile. Sit the body
    // just in front of that plane so the dome, arms and rotors stay visible
    // over the tile instead of sinking into the sheaf or the sky behind it.
    const pull = 0.46;
    const edge = size - 1 + 0.06;
    const goalX = Math.min(edge, Math.max(-0.06, x + (towardX / span) * pull));
    const goalZ = Math.min(edge, Math.max(-0.06, y + (towardZ / span) * pull));
    const step = Math.min(1, dt * 22);
    group.position.x += (goalX - group.position.x) * step;
    group.position.z += (goalZ - group.position.z) * step;
    group.position.y += (hover + bob - group.position.y) * step;
    if (action === "flip") flip.current = Math.min(Math.PI * 2, flip.current + dt * 10);
    else flip.current *= 0.82;
    const lean = Math.max(-0.12, Math.min(0.12, (goalZ - group.position.z) * 0.4));
    head.rotation.order = "YXZ";
    head.rotation.set(
      -0.18 + lean,
      Math.atan2(cam.x - group.position.x, cam.z - group.position.z) + flip.current,
      Math.max(-0.14, Math.min(0.14, (group.position.x - goalX) * 0.6)),
    );
    const blot = shadow.current;
    if (blot) {
      const shade = 0.16;
      blot.position.set(
        x + (towardX / span) * shade - group.position.x,
        0.21 - group.position.y,
        y + (towardZ / span) * shade - group.position.z,
      );
      blot.rotation.set(-Math.PI / 2, 0, 0);
    }
  });
  return (
    <group ref={rig} position={[x, hover, y]}>
      <mesh ref={shadow} position={[0, 0.205 - hover, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[0.5, 24]} />
        <meshBasicMaterial map={shade ?? undefined} transparent depthWrite={false} color={shade ? "#ffffff" : "#2a2e28"} opacity={shade ? 1 : 0.35} />
      </mesh>
      <group ref={face} scale={1.25}>
        <mesh>
          <sphereGeometry args={[BODY_R, 24, 18]} />
          <meshLambertMaterial color="#e6c15a" />
        </mesh>
        <mesh position={[0, 0.08, 0]} scale={[0.78, 0.55, 0.78]}>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshLambertMaterial color="#f4e2a0" />
        </mesh>
        <mesh position={[0, -0.02, BODY_R * 0.78]}>
          <boxGeometry args={[0.18, 0.12, 0.07]} />
          <meshLambertMaterial color="#14110e" />
        </mesh>
        <mesh position={[0, -0.02, BODY_R * 0.96]}>
          <boxGeometry args={[0.11, 0.07, 0.02]} />
          <meshBasicMaterial color="#1c2830" />
        </mesh>
        {[
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ].map(([sx, sz]) => (
          <mesh key={`${sx}-${sz}`} position={[(sx * ARM_REACH) / 2, 0.03, (sz * ARM_REACH) / 2]} rotation={[0, Math.atan2(sx, sz), 0]}>
            <boxGeometry args={[0.05, 0.032, Math.hypot(ARM_REACH, ARM_REACH)]} />
            <meshLambertMaterial color="#d7a44a" />
          </mesh>
        ))}
        {hat === "Dinosaur_Hat" ? (
          <mesh position={[0, 0.16, 0.02]}>
            <boxGeometry args={[0.12, 0.07, 0.09]} />
            <meshLambertMaterial color="#6aaa44" />
          </mesh>
        ) : null}
        <Rotor position={[ARM_REACH, 0.04, ARM_REACH]} />
        <Rotor position={[-ARM_REACH, 0.04, ARM_REACH]} />
        <Rotor position={[ARM_REACH, 0.04, -ARM_REACH]} />
        <Rotor position={[-ARM_REACH, 0.04, -ARM_REACH]} />
      </group>
    </group>
  );
}

function HarvestDust({ frame }: { frame: DroneFrame }) {
  const group = useRef<Group>(null);
  const burst = useRef<{ x: number; z: number; y: number; start: number } | null>(null);
  const seen = useRef(-1);
  const specks = useMemo(
    () =>
      Array.from({ length: 32 }, (_, index) => ({
        ang: (index / 32) * Math.PI * 2 + (index % 3) * 0.2,
        speed: 1.35 + (index % 7) * 0.18,
        spread: 0.12 + (index % 5) * 0.07,
        color: ["#fff4b0", "#ffe07a", "#f6c43a", "#ffd35a", "#e8a018"][index % 5],
        size: index % 4 === 0 ? 0.07 : 0.048,
      })),
    [],
  );
  useFrame((state) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (group.current) group.current.visible = false;
      return;
    }
    if (frame.action === "harvest" && (frame.ticks ?? 0) !== seen.current) {
      const top = hoverHeight(frame.grid, frame.drone.x, frame.drone.y);
      burst.current = { x: frame.drone.x, z: frame.drone.y, y: top + 0.05, start: state.clock.elapsedTime };
      seen.current = frame.ticks ?? 0;
    }
    const node = group.current;
    if (!node || !burst.current) return;
    const age = state.clock.elapsedTime - burst.current.start;
    node.visible = age >= 0 && age < 1.05;
    node.position.set(burst.current.x, burst.current.y, burst.current.z);
    node.children.forEach((child, index) => {
      const speck = specks[index];
      const u = Math.min(1, age / 1.05);
      const drift = Math.sin(u * Math.PI) * speck.spread;
      child.position.set(Math.cos(speck.ang) * drift, u * speck.speed, Math.sin(speck.ang) * drift);
      const scale = u < 0.08 ? u / 0.08 : Math.max(0, 1 - (u - 0.12) / 0.88);
      child.scale.setScalar(scale);
    });
  });
  return (
    <group ref={group} visible={false}>
      {specks.map((speck, index) => (
        <mesh key={index} renderOrder={3}>
          <sphereGeometry args={[speck.size, 6, 6]} />
          <meshBasicMaterial color={speck.color} depthWrite={false} />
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
    const shift = menu || aspect < 1.05 ? 0 : (slab / share) * 0.16;
    const lookY = aspect < 1.05 ? 1.0 : 0.72;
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
      <Drone x={frame.drone.x} y={frame.drone.y} hover={hoverHeight(frame.grid, frame.drone.x, frame.drone.y)} action={frame.action} hat={frame.hat} size={frame.grid.length} />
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
