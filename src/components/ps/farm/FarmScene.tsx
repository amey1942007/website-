"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  InstancedMesh,
  NoToneMapping,
  Object3D,
  PCFSoftShadowMap,
  type Group,
  type Mesh,
  type OrthographicCamera,
} from "three";
import type { DroneFrame } from "@/lib/usePythonWorker";
import {
  DRONE,
  R,
  bush,
  cactus,
  carrot,
  chest,
  giantPumpkin,
  hay,
  hedgeWall,
  pumpkin,
  sunflower,
  tile,
  tree,
} from "./recipes.mjs";

type Tile = DroneFrame["grid"][number][number];
type Box = [number, number, number, number, number, number, string];
type Inst = { x: number; y: number; z: number; sx: number; sy: number; sz: number; color: string };

const U = 1 / 16;
const NEED: Record<string, number> = {
  Grass: 200, Bush: 1600, Tree: 2800, Carrot: 2400, Pumpkin: 800, Sunflower: 2000, Cactus: 400,
};

function calm() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function stageOf(tile: Tile) {
  const need = NEED[tile.entity || "Grass"] || 1;
  const t = tile.growth / need;
  if (t > 0.66) return 2;
  if (t > 0.28) return 1;
  return 0;
}

function pushBoxes(out: Inst[], boxes: Box[], ox: number, oy: number, oz: number, along: "x" | "z" = "x") {
  boxes.forEach((box) => {
    const [x, y, z, w, h, d, color] = box;
    if (along === "x") {
      out.push({
        x: ox + (x + w / 2) * U,
        y: oy + (y + h / 2) * U,
        z: oz + (z + d / 2) * U,
        sx: Math.max(w, 0.2) * U,
        sy: Math.max(h, 0.2) * U,
        sz: Math.max(d, 0.2) * U,
        color,
      });
    } else {
      out.push({
        x: ox + (z + d / 2) * U,
        y: oy + (y + h / 2) * U,
        z: oz + (x + w / 2) * U,
        sx: Math.max(d, 0.2) * U,
        sy: Math.max(h, 0.2) * U,
        sz: Math.max(w, 0.2) * U,
        color,
      });
    }
  });
}

function northZ(y: number, size: number) {
  return size - 1 - y;
}

function islandBody(size: number): Inst[] {
  const out: Inst[] = [];
  const mid = (size - 1) / 2;
  const bands: [number, number, string][] = [
    [0.42, size + 0.7, R.soil[2]],
    [0.55, size + 0.35, R.soil[0]],
    [0.48, size * 0.82, R.clay[1]],
    [0.55, size * 0.66, R.rock[5]],
    [0.6, size * 0.5, R.rock[4]],
    [0.7, size * 0.34, R.rock[2]],
  ];
  let y = 0;
  bands.forEach(([depth, span, color]) => {
    y -= depth;
    out.push({ x: mid, y: y + depth / 2, z: mid, sx: span, sy: depth, sz: span, color });
  });
  for (let i = 0; i < 5; i += 1) {
    const ang = (i / 5) * Math.PI * 2;
    const r = size * 0.55;
    out.push({
      x: mid + Math.cos(ang) * r,
      y: -1.6 - (i % 3) * 0.25,
      z: mid + Math.sin(ang) * r,
      sx: 0.18,
      sy: 0.12,
      sz: 0.16,
      color: R.rock[4],
    });
  }
  const nx = mid;
  const nz = -0.28;
  const stone = "#d7e7c8";
  [[0, 0], [0.08, 0], [0.16, 0], [0.08, 0.08], [0.08, 0.16]].forEach(([x, z]) => {
    out.push({ x: nx - 0.12 + x, y: 0.04, z: nz + z, sx: 0.06, sy: 0.05, sz: 0.06, color: stone });
  });
  out.push({ x: nx + 0.18, y: 0.04, z: nz + 0.16, sx: 0.05, sy: 0.05, sz: 0.14, color: stone });
  return out;
}

function cropBoxes(tile: Tile, x: number, y: number): Box[] {
  const stage = stageOf(tile);
  const seed = x * 17 + y * 3 + 1;
  const entity = tile.entity;
  if (!entity || entity === "Grass") return hay(stage, seed) as Box[];
  if (entity === "Bush") return bush(stage, seed) as Box[];
  if (entity === "Tree") return tree(stage, seed) as Box[];
  if (entity === "Carrot") return carrot(stage, seed) as Box[];
  if (entity === "Pumpkin") return pumpkin(stage, seed, false) as Box[];
  if (entity === "Dead_Pumpkin") return pumpkin(2, seed, true) as Box[];
  if (entity === "Cactus") return cactus(tile.extra ?? 0, seed) as Box[];
  if (entity === "Sunflower") return sunflower(stage, seed) as Box[];
  if (entity === "Treasure") return chest() as Box[];
  return [];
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
  return { giant: seen, groups };
}

function buildScene(frame: DroneFrame) {
  const grid = frame.grid;
  const size = grid.length;
  const maze = frame.maze;
  const terrain: Inst[] = islandBody(size);
  const crops: Inst[] = [];
  const merged = maze ? { giant: new Set<string>(), groups: [] as [number, number][][] } : mergedPumpkins(grid);
  const budget = 11000;
  grid.forEach((row, y) => {
    row.forEach((cell, x) => {
      const z = northZ(y, size);
      const kind = maze ? "path" : cell.entity === "Cactus" ? "sand" : (cell.water ?? 0) > 0.3 ? "wet" : cell.ground === "Soil" ? "soil" : "grass";
      const ground = tile(kind, x * 19 + y) as Box[];
      pushBoxes(terrain, ground, x, 0, z);
      if (merged.giant.has(`${x},${y}`)) return;
      if (maze && cell.entity === "Hedge") return;
      const boxes = cropBoxes(cell, x, y);
      const room = budget - crops.length;
      const used = boxes.length > room ? boxes.filter((box, index) => box[3] * box[4] * box[5] > 6 || index % 3 === 0) : boxes;
      pushBoxes(crops, used, x, 0, z);
    });
  });
  merged.groups.forEach((group) => {
    const xs = group.map((spot) => spot[0]);
    const ys = group.map((spot) => spot[1]);
    const side = Math.max(...xs) - Math.min(...xs) + 1;
    const ox = Math.min(...xs);
    const oz = northZ(Math.max(...ys), size);
    const boxes = giantPumpkin(side > 4 ? 4 : side) as Box[];
    const room = budget - crops.length;
    const used = boxes.length > room ? boxes.filter((_, index) => index % 2 === 0) : boxes;
    pushBoxes(crops, used, ox, 0, oz);
  });
  if (maze?.walls) {
    const drawn = new Set<string>();
    Object.keys(maze.walls).forEach((key) => {
      const [xs, ys, dir] = key.split(",");
      const x = Number(xs);
      const y = Number(ys);
      if (dir !== "North" && dir !== "East") return;
      const id = dir === "North" ? `${x},${y},N` : `${x},${y},E`;
      if (drawn.has(id)) return;
      drawn.add(id);
      const z = northZ(y, size);
      const boxes = hedgeWall(20, x * 13 + y * 7 + (dir === "East" ? 3 : 0)) as Box[];
      if (dir === "North") pushBoxes(crops, boxes, x - 2 * U, 0, z - 2 * U, "x");
      else pushBoxes(crops, boxes, x + 1 - 2 * U, 0, z - 2 * U, "z");
    });
    if (maze.treasure) {
      const tx = maze.treasure.x;
      const tz = northZ(maze.treasure.y, size);
      pushBoxes(crops, chest() as Box[], tx, 0, tz);
    }
  }
  return { terrain: terrain.slice(0, 12000), crops: crops.slice(0, 12000), size };
}

function Cloud({ items, shadow }: { items: Inst[]; shadow?: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  const count = Math.max(items.length, 1);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new Object3D();
    const color = new Color();
    items.forEach((item, index) => {
      dummy.position.set(item.x, item.y, item.z);
      dummy.scale.set(item.sx, item.sy, item.sz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, color.set(item.color));
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} castShadow={shadow} receiveShadow={shadow} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function hoverFor(tile: Tile | undefined, maze: boolean) {
  if (maze) return 1.3;
  if (!tile || !tile.entity || tile.entity === "Grass") {
    const stage = tile ? stageOf(tile) : 0;
    return stage === 0 ? 0.8 : stage === 1 ? 1.05 : 1.42;
  }
  if (tile.entity === "Tree") {
    const stage = stageOf(tile);
    return stage === 0 ? 0.9 : stage === 1 ? 1.35 : 1.75;
  }
  if (tile.entity === "Pumpkin" || tile.entity === "Dead_Pumpkin") return 1.05;
  if (tile.entity === "Cactus") return 0.75 + (6 + 1.3 * (tile.extra ?? 0)) / 16;
  return 1;
}

function DroneRig({ x, z, hover, moving, alarm, won }: { x: number; z: number; hover: number; moving: boolean; alarm: boolean; won: boolean }) {
  const body = useRef<Group>(null);
  const spin = useRef(0);
  const blades = useRef<InstancedMesh>(null);
  const home = useRef({ x, z, y: hover });
  const locals = useMemo(() => {
    const list: { x: number; y: number; z: number; sx: number; sy: number; sz: number; spin: number }[] = [];
    DRONE.motors.forEach((motor, index) => {
      const mx = Number(motor[0]);
      const my = Number(motor[1]);
      const mz = Number(motor[2]);
      list.push({ x: mx * U, y: (my + 1.1) * U, z: mz * U, sx: DRONE.rotorR * 2 * U, sy: 0.015, sz: 0.04, spin: index % 2 ? -1 : 1 });
      list.push({ x: mx * U, y: (my + 1.1) * U, z: mz * U, sx: 0.04, sy: 0.015, sz: DRONE.rotorR * 2 * U, spin: index % 2 ? -1 : 1 });
    });
    return list;
  }, []);
  useFrame((state, dt) => {
    const group = body.current;
    if (!group) return;
    const reduced = calm();
    const bob = reduced ? 0 : Math.sin(state.clock.elapsedTime * 2.4) * 0.025;
    const step = Math.min(1, dt * 8);
    home.current.x += (x - home.current.x) * step;
    home.current.z += (z - home.current.z) * step;
    home.current.y += (hover + bob - home.current.y) * step;
    group.position.set(home.current.x, home.current.y, home.current.z);
    const lean = reduced ? 0 : Math.max(-0.26, Math.min(0.26, (x - home.current.x) * 1.4));
    const pitch = reduced ? 0 : Math.max(-0.26, Math.min(0.26, (z - home.current.z) * 1.4));
    const shake = alarm && !reduced ? Math.sin(state.clock.elapsedTime * 40) * 0.02 : 0;
    group.rotation.set(pitch, Math.PI / 2 + shake, lean);
    if (!reduced) spin.current += dt * (moving ? 42 : 20);
    const mesh = blades.current;
    if (!mesh) return;
    const dummy = new Object3D();
    locals.forEach((item, index) => {
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, spin.current * item.spin, 0);
      dummy.scale.set(item.sx, item.sy, item.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  const solid = useMemo(() => {
    const out: Inst[] = [];
    pushBoxes(out, DRONE.solid as Box[], 0, 0, 0);
    DRONE.arms.forEach(([ax, ay, az]) => {
      out.push({ x: ax * U, y: ay * U, z: az * U, sx: 0.5 * U, sy: 1.2 * U, sz: 8 * U, color: DRONE.armColor });
    });
    return out;
  }, []);
  const unlit = useMemo(() => {
    const out: Inst[] = [];
    pushBoxes(out, DRONE.unlit as Box[], 0, 0, 0);
    return out;
  }, []);
  return (
    <group ref={body} position={[x, hover, z]}>
      <Cloud items={solid} />
      <Cloud items={unlit} />
      <instancedMesh ref={blades} args={[undefined, undefined, Math.max(locals.length, 1)]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#e8eef5" transparent opacity={0.55} />
      </instancedMesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -hover + 0.06, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#070910" transparent opacity={won ? 0.25 : 0.4} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Reticle({ x, z, alarm }: { x: number; z: number; alarm: boolean }) {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (!ref.current || calm()) return;
    const pulse = 0.65 + Math.sin(state.clock.elapsedTime * 7.5) * 0.35;
    ref.current.traverse((obj) => {
      const mesh = obj as Mesh;
      if (mesh.material && "opacity" in mesh.material) mesh.material.opacity = pulse;
    });
  });
  const color = alarm ? "#d4541c" : "#7dce4a";
  const arm = 0.16;
  const spots = [
    [x + 0.08, z + 0.08],
    [x + 0.92, z + 0.08],
    [x + 0.08, z + 0.92],
    [x + 0.92, z + 0.92],
  ];
  return (
    <group ref={ref}>
      {spots.map(([sx, sz]) => (
        <mesh key={`${sx}-${sz}`} position={[sx, 0.05, sz]}>
          <boxGeometry args={[arm, 0.02, arm]} />
          <meshBasicMaterial color={color} transparent opacity={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Particles({ frame }: { frame: DroneFrame }) {
  const mesh = useRef<InstancedMesh>(null);
  const born = useRef(-1);
  const specks = useMemo(() => Array.from({ length: 24 }, (_, index) => ({
    ang: (index / 24) * Math.PI * 2,
    up: 1.8 + (index % 5) * 0.15,
    out: 0.4 + (index % 4) * 0.15,
  })), []);
  useFrame((state) => {
    const node = mesh.current;
    if (!node) return;
    if (calm()) {
      node.visible = false;
      return;
    }
    if (frame.action === "harvest" && frame.ok && frame.ticks !== born.current) born.current = frame.ticks ?? 0;
    const age = frame.action === "harvest" ? ((state.clock.elapsedTime * 15) % 8) / 15 : 2;
    node.visible = frame.action === "harvest" && age < 0.55;
    const z = northZ(frame.drone.y, frame.grid.length);
    const dummy = new Object3D();
    specks.forEach((speck, index) => {
      const u = Math.min(1, age / 0.55);
      dummy.position.set(frame.drone.x + 0.5 + Math.cos(speck.ang) * speck.out * u, 0.4 + speck.up * u - 4 * u * u, z + 0.5 + Math.sin(speck.ang) * speck.out * u);
      const s = 0.06 * (1 - u);
      dummy.scale.setScalar(Math.max(s, 0.001));
      dummy.updateMatrix();
      node.setMatrixAt(index, dummy.matrix);
    });
    node.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 24]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#e6c15a" />
    </instancedMesh>
  );
}

function Rig({ size, yaw }: { size: number; yaw: number }) {
  const cam = useRef<OrthographicCamera>(null);
  const view = useThree((state) => state.size);
  const phone = view.width < 800;
  const fit = (size + 2.4) / Math.min(view.width, view.height);
  const zoom = phone ? 0.82 / fit : 0.62 / fit;
  useLayoutEffect(() => {
    const camera = cam.current;
    if (!camera) return;
    const mid = (size - 1) / 2;
    const elev = (phone ? 35 : 32) * (Math.PI / 180);
    const dist = 40;
    const shift = phone ? 0 : size * 0.42;
    const lookX = mid - shift;
    const lookY = 0.15;
    const lookZ = mid;
    camera.position.set(
      lookX + Math.cos(elev) * Math.sin(yaw) * dist,
      lookY + Math.sin(elev) * dist,
      lookZ + Math.cos(elev) * Math.cos(yaw) * dist,
    );
    camera.lookAt(lookX, lookY, lookZ);
    camera.updateProjectionMatrix();
  }, [phone, size, yaw]);
  return <orthographicCamera ref={cam} makeDefault zoom={zoom} near={0.1} far={200} position={[8, 12, 8]} />;
}

function World({ frame, yaw, alarm }: { frame: DroneFrame; yaw: number; alarm: boolean }) {
  const grid = frame.grid;
  const maze = frame.maze;
  const scene = useMemo(() => buildScene({ ...frame, grid, maze: maze ?? null }), [frame, grid, maze]);
  const tile = frame.grid[frame.drone.y]?.[frame.drone.x];
  const hover = hoverFor(tile, Boolean(frame.maze));
  const z = northZ(frame.drone.y, frame.grid.length);
  const bob = useRef<Group>(null);
  useFrame((state) => {
    if (bob.current) bob.current.position.y = calm() ? 0 : Math.sin(state.clock.elapsedTime * 1.57) * 0.04;
    const root = state.gl.domElement.parentElement;
    if (root) {
      root.setAttribute("data-draws", String(state.gl.info.render.calls));
      root.setAttribute("data-instances", String(scene.terrain.length + scene.crops.length));
    }
  });
  return (
    <>
      <hemisphereLight args={["#cfe0ff", "#2a2418", 1.15]} />
      <directionalLight
        position={[scene.size / 2 - 7, 9.5, scene.size / 2 - 2.5]}
        intensity={2.7}
        color="#fff0d8"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[scene.size / 2 + 6, 2, scene.size / 2 + 7]} intensity={0.55} color="#5fb8ff" />
      <group ref={bob}>
        <Cloud items={scene.terrain} shadow />
        <Cloud items={scene.crops} shadow />
      </group>
      <DroneRig x={frame.drone.x + 0.5} z={z + 0.5} hover={hover} moving={frame.action === "move"} alarm={alarm || frame.ok === false} won={frame.won} />
      <Reticle x={frame.drone.x} z={z} alarm={alarm || frame.ok === false} />
      <Particles frame={frame} />
      <Rig size={scene.size} yaw={yaw} />
    </>
  );
}

export function FarmWorld({ frame, yaw = -Math.PI / 4, alarm = false }: { frame: DroneFrame; menu?: boolean; yaw?: number; alarm?: boolean }) {
  return (
    <Canvas
      orthographic
      className="gw-canvas"
      camera={{ position: [8, 10, 8], zoom: 48, near: 0.1, far: 200 }}
      gl={{ antialias: false, alpha: true, toneMapping: NoToneMapping }}
      dpr={typeof window !== "undefined" && window.innerWidth >= 1100 ? 0.5 : 0.67}
      shadows
      onCreated={({ gl }) => {
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = PCFSoftShadowMap;
        gl.setClearColor(0x000000, 0);
      }}
    >
      <World frame={frame} yaw={yaw} alarm={alarm} />
    </Canvas>
  );
}
