"use client";

import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  DepthTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshNormalMaterial,
  MeshToonMaterial,
  NoToneMapping,
  Object3D,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  NearestFilter,
  type Group,
  type Material,
  type Texture,
} from "three";
import type { DroneFrame } from "@/lib/usePythonWorker";

type Tile = DroneFrame["grid"][number][number];

const NEED: Record<string, number> = {
  Grass: 200,
  Bush: 1600,
  Tree: 2800,
  Carrot: 2400,
  Pumpkin: 800,
  Sunflower: 2000,
  Cactus: 400,
};

const swayShaders: { uniforms: { uTime: { value: number } } }[] = [];

const gradient = new DataTexture(new Uint8Array([48, 58, 72, 255, 118, 124, 138, 255, 196, 188, 170, 255, 255, 244, 220, 255]), 4, 1);
gradient.magFilter = NearestFilter;
gradient.minFilter = NearestFilter;
gradient.generateMipmaps = false;
gradient.needsUpdate = true;

const materials = new Map<string, MeshToonMaterial>();

function materialFor(color: string, sway = 0) {
  const key = `${color}:${sway}`;
  const cached = materials.get(key);
  if (cached) return cached;
  const material = new MeshToonMaterial({ color, gradientMap: gradient });
  if (sway > 0) {
    material.customProgramCacheKey = () => key;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uStrength = { value: sway };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uStrength;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float tip = smoothstep(0.05, 0.85, transformed.y);
          float phase = transformed.x * 2.0;
          #ifdef USE_INSTANCING
            phase += instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.1;
          #else
            phase += modelMatrix[3].x * 1.7 + modelMatrix[3].z * 2.1;
          #endif
          transformed.x += sin(uTime * 1.7 + phase) * tip * tip * uStrength;
          transformed.z += cos(uTime * 1.25 + phase) * tip * tip * uStrength * 0.45;`,
        );
      swayShaders.push(shader as unknown as { uniforms: { uTime: { value: number } } });
    };
  }
  materials.set(key, material);
  return material;
}

function pixelTexture(size: number, paint: (x: number, y: number) => string) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      ctx.fillStyle = paint(x, y);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function stageOf(tile: Tile) {
  const need = NEED[tile.entity || ""] || 1;
  const t = tile.growth / need;
  if (t > 0.66) return 2;
  if (t > 0.28) return 1;
  return 0;
}

function SwayClock() {
  useFrame((_, dt) => {
    swayShaders.forEach((shader) => {
      shader.uniforms.uTime.value += dt;
    });
  });
  return null;
}

function Vox({
  position,
  size,
  color,
  sway = 0,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  sway?: number;
}) {
  const material = useMemo(() => materialFor(color, sway), [color, sway]);
  return (
    <mesh position={position} material={material}>
      <boxGeometry args={size} />
    </mesh>
  );
}

function Pop({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  const life = useRef(0);
  useFrame((_, dt) => {
    life.current = Math.min(1, life.current + dt * 3.4);
    const overshoot = life.current < 1 ? 1 + Math.sin(life.current * Math.PI) * 0.28 : 1;
    ref.current?.scale.setScalar(0.25 + life.current * 0.75 * overshoot);
  });
  return <group ref={ref}>{children}</group>;
}

const TUFT = [
  [0, 0],
  [0.16, 0.08],
  [-0.14, 0.1],
  [0.08, -0.15],
  [-0.1, -0.12],
];

function WheatField({ grid, quality }: { grid: Tile[][]; quality: "full" | "low" }) {
  const stem = useMemo(() => {
    const box = new BoxGeometry(0.055, 1, 0.055);
    box.translate(0, 0.5, 0);
    return box;
  }, []);
  const head = useMemo(() => {
    const box = new BoxGeometry(0.13, 0.1, 0.08);
    box.translate(0, 0.045, 0);
    return box;
  }, []);
  const seed = useMemo(() => {
    const box = new BoxGeometry(0.16, 0.07, 0.16);
    box.translate(0, 0.035, 0);
    return box;
  }, []);
  const green = useMemo(() => materialFor("#5a9a48", 0.07), []);
  const gold = useMemo(() => materialFor("#e2b34a", 0.09), []);
  const grain = useMemo(() => materialFor("#ffe7a0", 0.05), []);
  const sprout = useMemo(() => materialFor("#6aaa44", 0.06), []);
  const count = quality === "full" ? 5 : 3;
  const buckets = useMemo(() => {
    const seeds: { x: number; z: number; yaw: number; s: number }[] = [];
    const stems: { x: number; z: number; yaw: number; s: number }[][] = [[], []];
    const heads: { x: number; z: number; yaw: number; s: number }[] = [];
    grid.forEach((row, y) => {
      row.forEach((tile, x) => {
        if (tile.ground === "Soil") return;
        if (tile.entity && tile.entity !== "Grass") return;
        const stage = stageOf({ ...tile, entity: "Grass" });
        if (stage === 0) {
          seeds.push({ x, z: y, yaw: 0, s: 1 });
          return;
        }
        TUFT.slice(0, count).forEach(([ox, oz], i) => {
          const yaw = ((x + i) % 5) * 0.15;
          if (stage === 1) stems[0].push({ x: x + ox, z: y + oz, yaw, s: 0.22 + (i % 2) * 0.04 });
          else {
            const height = 0.52 + (i % 3) * 0.06;
            stems[1].push({ x: x + ox, z: y + oz, yaw, s: height });
            heads.push({ x: x + ox, z: y + oz, yaw, s: height });
          }
        });
      });
    });
    return { seeds, stems, heads };
  }, [grid, count]);
  return (
    <>
      <WheatInstances geometry={seed} material={sprout} spots={buckets.seeds} />
      <WheatInstances geometry={stem} material={green} spots={buckets.stems[0]} />
      <WheatInstances geometry={stem} material={gold} spots={buckets.stems[1]} />
      <WheatInstances geometry={head} material={grain} spots={buckets.heads} head />
    </>
  );
}

function WheatInstances({
  geometry,
  material,
  spots,
  head = false,
}: {
  geometry: BufferGeometry;
  material: MeshToonMaterial;
  spots: { x: number; z: number; yaw: number; s: number }[];
  head?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const targets = useMemo(() => spots.map(() => new Matrix4()), [spots]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    spots.forEach((spot, index) => {
      dummy.position.set(spot.x, head ? 0.08 + spot.s : 0.1, spot.z);
      dummy.rotation.set(0, spot.yaw, 0);
      dummy.scale.set(1, head ? 1 : spot.s, 1);
      dummy.updateMatrix();
      targets[index].copy(dummy.matrix);
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.count = spots.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [spots, dummy, targets, head]);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh || spots.length === 0) return;
    const k = 1 - Math.exp(-dt * 5);
    const el = mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < spots.length; i += 1) {
      const base = i * 16;
      const goal = targets[i].elements;
      for (let n = 0; n < 16; n += 1) el[base + n] += (goal[n] - el[base + n]) * k;
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (!spots.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, Math.max(spots.length, 1)]} />;
}

function Pumpkin({ scale = 1, color = "#e07a1a" }: { scale?: number; color?: string }) {
  return (
    <group scale={scale}>
      <Vox position={[0, 0.24, 0]} size={[0.5, 0.4, 0.5]} color={color} />
      <Vox position={[0, 0.24, 0]} size={[0.56, 0.24, 0.34]} color={color === "#e07a1a" ? "#ffb03a" : color} />
      <Vox position={[0, 0.48, 0]} size={[0.1, 0.16, 0.1]} color="#3f7a34" />
      <Vox position={[0.08, 0.52, 0]} size={[0.16, 0.06, 0.1]} color="#6aaa44" sway={0.08} />
    </group>
  );
}

function Crop({ tile }: { tile: Tile }) {
  const stage = stageOf(tile);
  const entity = tile.entity;
  if (!entity || entity === "Grass" || entity === "Hedge") return null;
  const grow = 0.62 + stage * 0.22;
  if (entity === "Bush") {
    return (
      <Pop>
        <group scale={grow}>
          <Vox position={[0, 0.18, 0]} size={[0.42, 0.28, 0.42]} color="#2f6a32" sway={0.08} />
          <Vox position={[0.08, 0.32, 0.04]} size={[0.28, 0.22, 0.28]} color="#3f7a34" sway={0.1} />
          {stage > 1 ? <Vox position={[0.12, 0.28, 0.16]} size={[0.08, 0.08, 0.08]} color="#d4541c" /> : null}
        </group>
      </Pop>
    );
  }
  if (entity === "Tree") {
    return (
      <Pop>
        <group scale={0.75 + stage * 0.28}>
          <Vox position={[0, 0.28, 0]} size={[0.16, 0.5, 0.16]} color="#6b4224" />
          <Vox position={[0, 0.68, 0]} size={[0.58, 0.36, 0.58]} color="#2f6a32" sway={0.12} />
          <Vox position={[0.08, 0.9, 0.04]} size={[0.36, 0.26, 0.36]} color="#6aaa44" sway={0.16} />
        </group>
      </Pop>
    );
  }
  if (entity === "Carrot") {
    return (
      <Pop>
        <group scale={grow}>
          <Vox position={[0, 0.1, 0]} size={[0.16, 0.16, 0.16]} color="#e07a1a" />
          <Vox position={[0, 0.24, 0]} size={[0.12, 0.16, 0.12]} color="#ffb03a" />
          <Vox position={[0, 0.36, 0]} size={[0.16, 0.1, 0.12]} color="#3f7a34" sway={0.12} />
        </group>
      </Pop>
    );
  }
  if (entity === "Pumpkin") return <Pop><Pumpkin scale={0.7 + stage * 0.22} /></Pop>;
  if (entity === "Dead_Pumpkin") return <Pop><Pumpkin scale={0.9} color="#6d6a62" /></Pop>;
  if (entity === "Sunflower") {
    return (
      <Pop>
        <group scale={grow}>
          <Vox position={[0, 0.28, 0]} size={[0.08, 0.5, 0.08]} color="#3f7a34" sway={0.12} />
          <Vox position={[0, 0.58, 0]} size={[0.36, 0.12, 0.36]} color="#ffb03a" sway={0.16} />
          <Vox position={[0, 0.58, 0]} size={[0.14, 0.14, 0.14]} color="#6b4224" />
        </group>
      </Pop>
    );
  }
  if (entity === "Cactus") {
    const extra = tile.extra ?? 0;
    const h = 0.36 + Math.min(9, extra) * 0.05;
    return (
      <Pop>
        <group>
          <Vox position={[0, h / 2, 0]} size={[0.18, h, 0.18]} color="#3f8a44" />
          {extra > 2 ? <Vox position={[0.18, h * 0.55, 0]} size={[0.22, 0.1, 0.12]} color="#4e9a52" /> : null}
          {extra > 5 ? <Vox position={[-0.18, h * 0.72, 0]} size={[0.2, 0.1, 0.12]} color="#2f6a34" /> : null}
        </group>
      </Pop>
    );
  }
  if (entity === "Treasure") {
    return (
      <group position={[0, 0.16, 0]}>
        <Vox position={[0, 0.16, 0]} size={[0.62, 0.32, 0.42]} color="#8a5a32" />
        <Vox position={[0, 0.36, 0]} size={[0.68, 0.12, 0.48]} color="#6b4224" />
        <Vox position={[0, 0.36, 0]} size={[0.7, 0.04, 0.16]} color="#e2b34a" />
        <Vox position={[0, 0.22, 0.22]} size={[0.1, 0.1, 0.04]} color="#ffb03a" />
      </group>
    );
  }
  if (entity === "Apple") return <Apple />;
  return null;
}

function Apple() {
  return (
    <Pop>
      <group>
        <Vox position={[0, 0.16, 0]} size={[0.22, 0.2, 0.22]} color="#d4541c" />
        <Vox position={[0.04, 0.28, 0]} size={[0.1, 0.06, 0.08]} color="#3f7a34" />
      </group>
    </Pop>
  );
}

function Dino() {
  return (
    <group>
      <Vox position={[0, 0.22, 0]} size={[0.42, 0.22, 0.18]} color="#6aaa44" />
      <Vox position={[0.24, 0.36, 0]} size={[0.18, 0.16, 0.14]} color="#8fce6a" />
      <Vox position={[-0.28, 0.2, 0]} size={[0.22, 0.08, 0.08]} color="#3f7a34" />
      <Vox position={[0.08, 0.08, 0.08]} size={[0.08, 0.16, 0.08]} color="#2f6a32" />
      <Vox position={[-0.08, 0.08, 0.08]} size={[0.08, 0.16, 0.08]} color="#2f6a32" />
    </group>
  );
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

function Tiles({ grid, dirt, grass }: { grid: Tile[][]; dirt: Texture; grass: Texture }) {
  const soilMat = useMemo(() => new MeshToonMaterial({ map: dirt, color: "#d7b08a", gradientMap: gradient }), [dirt]);
  const grassMat = useMemo(() => new MeshToonMaterial({ map: grass, color: "#ffffff", gradientMap: gradient }), [grass]);
  const soil = useMemo(() => grid.flatMap((row, y) => row.map((tile, x) => ({ tile, x, y })).filter((spot) => spot.tile.ground === "Soil")), [grid]);
  const lawn = useMemo(() => grid.flatMap((row, y) => row.map((tile, x) => ({ tile, x, y })).filter((spot) => spot.tile.ground !== "Soil")), [grid]);
  return (
    <>
      <TileBatch spots={soil} material={soilMat} wet="#6e5844" dry="#d7b08a" />
      <TileBatch spots={lawn} material={grassMat} wet="#6e5844" dry="#ffffff" />
    </>
  );
}

function TileBatch({
  spots,
  material,
  wet,
  dry,
}: {
  spots: { tile: Tile; x: number; y: number }[];
  material: Material;
  wet: string;
  dry: string;
}) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const wetColor = new Color(wet);
    const dryColor = new Color(dry);
    spots.forEach((spot, index) => {
      dummy.position.set(spot.x, 0.06, spot.y);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, (spot.tile.water ?? 0) > 0.2 ? wetColor : dryColor);
    });
    mesh.count = spots.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [spots, dummy, wet, dry]);
  if (!spots.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, material, Math.max(spots.length, 1)]}>
      <boxGeometry args={[0.985, 0.1, 0.985]} />
    </instancedMesh>
  );
}

function Field({ frame, quality }: { frame: DroneFrame; quality: "full" | "low" }) {
  const maps = useMemo(
    () => ({
      dirt: pixelTexture(32, (x, y) => {
        const furrow = y % 8 < 2;
        const speck = (x * 5 + y * 3) % 17 === 0;
        if (furrow) return "#6e4524";
        if (speck) return "#c4894a";
        return "#a56b3a";
      }),
      grass: pixelTexture(16, (x, y) => {
        const n = (x * 3 + y * 5) % 5;
        if (n === 0) return "#2f6a32";
        if (n === 1) return "#8fce6a";
        return "#3f7a34";
      }),
    }),
    [],
  );
  const size = frame.grid.length;
  const mid = (size - 1) / 2;
  const { giant, groups } = useMemo(() => mergedPumpkins(frame.grid), [frame.grid]);
  const hedge = useMemo(() => materialFor("#2f6a32"), []);
  const hedgeTop = useMemo(() => materialFor("#6aaa44", 0.06), []);
  const water = useMemo(
    () =>
      new MeshBasicMaterial({
        color: "#3aa0d8",
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    [],
  );
  useFrame((state) => {
    // eslint-disable-next-line react-hooks/immutability -- shared water shimmer
    water.opacity = 0.28 + Math.sin(state.clock.elapsedTime * 3.1) * 0.14;
  });
  const span = size + 0.72;

  return (
    <group>
      <mesh position={[mid, -0.72, mid]} material={materialFor("#6a6258")}>
        <boxGeometry args={[span - 0.34, 0.24, span - 0.34]} />
      </mesh>
      <mesh position={[mid, -0.48, mid]} material={materialFor("#8d5a32")}>
        <boxGeometry args={[span - 0.12, 0.28, span - 0.12]} />
      </mesh>
      <mesh position={[mid, -0.28, mid]}>
        <boxGeometry args={[span + 0.08, 0.16, span + 0.08]} />
        <meshToonMaterial map={maps.grass} color="#ffffff" gradientMap={gradient} />
      </mesh>
      <mesh position={[mid, -0.16, mid]} material={materialFor("#7a4e2c")}>
        <boxGeometry args={[size - 0.04, 0.05, size - 0.04]} />
      </mesh>
      <Tiles grid={frame.grid} dirt={maps.dirt} grass={maps.dirt} />
      <WheatField grid={frame.grid} quality={quality} />
      {frame.grid.map((row, y) =>
        row.map((tile, x) => {
          const wet = (tile.water ?? 0) > 0.2;
          const hidePumpkin = giant.has(`${x},${y}`);
          return (
            <group key={`${x}-${y}-${tile.entity ?? "g"}-${stageOf(tile)}-${tile.extra ?? 0}`} position={[x, 0, y]}>
              {tile.entity === "Hedge" ? (
                <group position={[0, 0.16, 0]}>
                  <mesh position={[0, 0.55, 0]} material={hedge}>
                    <boxGeometry args={[0.92, 1.1, 0.92]} />
                  </mesh>
                  <mesh position={[0, 1.12, 0]} material={hedgeTop}>
                    <boxGeometry args={[0.84, 0.22, 0.84]} />
                  </mesh>
                </group>
              ) : null}
              {wet ? (
                <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} material={water}>
                  <planeGeometry args={[0.78, 0.78]} />
                </mesh>
              ) : null}
              {hidePumpkin ? null : <Crop tile={tile} />}
            </group>
          );
        }),
      )}
      {groups.map((group) => {
        const xs = group.map((spot) => spot[0]);
        const ys = group.map((spot) => spot[1]);
        const side = Math.max(...xs) - Math.min(...xs) + 1;
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        return (
          <group key={`giant-${cx}-${cy}`} position={[cx, 0, cy]}>
            <Pop>
              <Pumpkin scale={0.55 * side} />
            </Pop>
          </group>
        );
      })}
      {frame.apple ? (
        <group position={[frame.apple.x, 0, frame.apple.y]}>
          <Apple />
        </group>
      ) : null}
      {(frame.tail ?? []).map((part, index) => (
        <group key={`tail-${index}`} position={[part.x, 0, part.y]}>
          <Vox position={[0, 0.12, 0]} size={[0.16, 0.16, 0.16]} color="#6aaa44" />
        </group>
      ))}
      {frame.hat === "Dinosaur_Hat" ? (
        <group position={[frame.drone.x - 0.7, 0, frame.drone.y]}>
          <Dino />
        </group>
      ) : null}
    </group>
  );
}

function Rotor({ position }: { position: [number, number, number] }) {
  const spin = useRef<Group>(null);
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += dt * 24;
  });
  return (
    <group position={position}>
      <Vox position={[0, 0, 0]} size={[0.1, 0.08, 0.1]} color="#a56b3a" />
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.2, 14]} />
        <meshBasicMaterial color="#2c261f" transparent opacity={0.42} depthWrite={false} side={2} />
      </mesh>
      <group ref={spin} position={[0, 0.09, 0]}>
        <Vox position={[0, 0, 0]} size={[0.34, 0.02, 0.05]} color="#4a4038" />
      </group>
    </group>
  );
}

function Drone({ x, y, action, hat }: { x: number; y: number; action: string; hat?: string }) {
  const body = useRef<Group>(null);
  const dust = useRef<Group>(null);
  const puff = useRef(0);
  const travel = useRef(false);
  const flip = useRef(0);
  const squares = useMemo(() => Array.from({ length: 8 }, (_, i) => i), []);

  useFrame((state, dt) => {
    const group = body.current;
    if (!group) return;
    const bob = Math.sin(state.clock.elapsedTime * 3.2) * 0.04;
    const dx = x - group.position.x;
    const dz = y - group.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.22) travel.current = true;
    if (travel.current && dist < 0.045) {
      travel.current = false;
      puff.current = 0.5;
    }
    group.position.x += dx * Math.min(1, dt * 6);
    group.position.z += dz * Math.min(1, dt * 6);
    group.position.y = 1.05 + bob;
    group.rotation.z = Math.max(-0.38, Math.min(0.38, -dx * 1.5));
    group.rotation.x = Math.max(-0.38, Math.min(0.38, dz * 1.5));
    if (action === "flip") flip.current = Math.min(Math.PI * 2, flip.current + dt * 9);
    else flip.current *= 0.86;
    group.rotation.y = flip.current;
    if (dust.current) {
      puff.current = Math.max(0, puff.current - dt);
      dust.current.visible = puff.current > 0;
      dust.current.children.forEach((child, index) => {
        const rise = (0.5 - puff.current) * 0.9 + index * 0.02;
        child.position.y = rise;
        child.position.x = Math.cos(index) * (0.18 + rise);
        child.position.z = Math.sin(index * 1.7) * (0.18 + rise);
      });
    }
  });

  return (
    <group ref={body} position={[x, 1.05, y]}>
      <group scale={1.35}>
        <Vox position={[0, 0, 0]} size={[0.46, 0.2, 0.32]} color="#e2a04a" />
        <Vox position={[0.28, 0.02, 0]} size={[0.28, 0.08, 0.1]} color="#f0c36a" />
        <Vox position={[-0.28, 0.02, 0]} size={[0.28, 0.08, 0.1]} color="#f0c36a" />
        <Vox position={[0, 0.02, 0.28]} size={[0.1, 0.08, 0.28]} color="#d4923e" />
        <Vox position={[0, 0.02, -0.28]} size={[0.1, 0.08, 0.28]} color="#d4923e" />
        <Vox position={[0, -0.02, 0.2]} size={[0.16, 0.1, 0.08]} color="#2a241c" />
        <Vox position={[0, -0.02, 0.25]} size={[0.08, 0.06, 0.03]} color="#7ec8e3" />
        {hat === "Straw_Hat" || !hat ? (
          <group position={[0, 0.16, 0]}>
            <Vox position={[0, 0, 0]} size={[0.34, 0.04, 0.34]} color="#e2c27a" />
            <Vox position={[0, 0.07, 0]} size={[0.16, 0.1, 0.16]} color="#c9a15a" />
          </group>
        ) : null}
        <Rotor position={[0.46, 0.08, 0]} />
        <Rotor position={[-0.46, 0.08, 0]} />
        <Rotor position={[0, 0.08, 0.46]} />
        <Rotor position={[0, 0.08, -0.46]} />
      </group>
      <mesh position={[0, -0.86, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 16]} />
        <meshBasicMaterial color="#1a120c" transparent opacity={0.32} depthWrite={false} />
      </mesh>
      <group ref={dust} position={[0, -0.84, 0]} visible={false}>
        {squares.map((index) => (
          <mesh key={index}>
            <planeGeometry args={[0.1, 0.1]} />
            <meshBasicMaterial color={index % 2 ? "#c4a574" : "#8a6244"} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function HarvestDust({ frame }: { frame: DroneFrame }) {
  const ref = useRef<Group>(null);
  const active = frame.action === "harvest" || frame.action === "till" || frame.action === "plant" || frame.action === "use";
  const color = frame.action === "harvest" ? "#e6c36a" : frame.action === "use" ? "#7ec8e3" : "#c4a574";
  const squares = useMemo(() => Array.from({ length: 10 }, (_, i) => i), []);
  useFrame((state) => {
    const group = ref.current;
    if (!group) return;
    const t = state.clock.elapsedTime;
    group.children.forEach((child, index) => {
      const rise = ((t * 0.8 + index * 0.17) % 1) * 0.7;
      const ang = index * 0.9;
      child.position.set(Math.cos(ang) * (0.15 + rise * 0.4), rise, Math.sin(ang) * (0.15 + rise * 0.4));
      child.quaternion.copy(state.camera.quaternion);
    });
  });
  if (!active) return null;
  return (
    <group ref={ref} position={[frame.drone.x, 0.28, frame.drone.y]}>
      {squares.map((index) => (
        <mesh key={index}>
          <planeGeometry args={[index % 3 === 0 ? 0.12 : 0.08, index % 3 === 0 ? 0.12 : 0.08]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

function Sky() {
  const cloud = useMemo(
    () =>
      pixelTexture(16, (x, y) => {
        const dx = x - 8;
        const dy = y - 8;
        const puff = dx * dx + dy * dy < 28 || (dx - 4) * (dx - 4) + (dy + 1) * (dy + 1) < 14;
        return puff ? "#e7eef4" : "rgba(0,0,0,0)";
      }),
    [],
  );
  const puff = useRef<Group>(null);
  useLayoutEffect(() => {
    puff.current?.traverse((obj) => obj.layers.set(1));
  }, []);
  useFrame((state) => {
    const group = puff.current;
    if (!group) return;
    const t = state.clock.elapsedTime;
    group.children.forEach((child, index) => {
      child.position.x = (index - 2.5) * 3.2 + Math.sin(t * 0.15 + index) * 0.35;
      const mat = (child as Mesh).material as MeshBasicMaterial;
      if (index > 4) mat.opacity = 0.35 + Math.sin(t * 1.4 + index) * 0.25;
    });
  });
  return (
    <group ref={puff}>
      {Array.from({ length: 5 }, (_, index) => (
        <mesh key={`cloud-${index}`} position={[(index - 2) * 3, 3.2 + (index % 2), -4 - index]} rotation={[0, 0.2, 0]}>
          <planeGeometry args={[1.6, 0.7]} />
          <meshBasicMaterial map={cloud} transparent depthWrite={false} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, index) => (
        <mesh key={`star-${index}`} position={[((index * 3) % 7) - 3, 2.4 + (index % 3) * 0.4, -6]}>
          <planeGeometry args={[0.06, 0.06]} />
          <meshBasicMaterial color="#f4f7ff" transparent opacity={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function Rig({ size, menu }: { size: number; menu: boolean }) {
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    const mid = (size - 1) / 2;
    const dist = menu ? 4.2 : size * 1.85 + 3.1;
    if (menu) {
      camera.position.set(2.05, 1.72, 2.35);
      camera.lookAt(0.05, 0.9, 0);
    } else {
      camera.position.set(mid + dist * 0.15, dist * 0.72, mid + dist * 0.95);
      camera.lookAt(mid, 0.15, mid);
    }
    camera.updateProjectionMatrix();
  }, [camera, menu, size]);
  const mid = (size - 1) / 2;
  return (
    <OrbitControls
      makeDefault
      enablePan={!menu}
      enableRotate={!menu}
      minPolarAngle={0.55}
      maxPolarAngle={1.15}
      minDistance={menu ? 1.6 : 2.4}
      maxDistance={size * 4 + 6}
      target={menu ? [0.05, 0.9, 0] : [mid, 0.25, mid]}
    />
  );
}

const pixelShader = {
  uniforms: {
    tColor: { value: null as Texture | null },
    tNormal: { value: null as Texture | null },
    tDepth: { value: null as Texture | null },
    texel: { value: new Vector2(1 / 320, 1 / 180) },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tColor;
    uniform sampler2D tNormal;
    uniform sampler2D tDepth;
    uniform vec2 texel;
    void main() {
      vec3 color = texture2D(tColor, vUv).rgb;
      float d = texture2D(tDepth, vUv).r;
      float edgeD = 0.0;
      edgeD = max(edgeD, abs(d - texture2D(tDepth, vUv + vec2(texel.x, 0.0)).r));
      edgeD = max(edgeD, abs(d - texture2D(tDepth, vUv - vec2(texel.x, 0.0)).r));
      edgeD = max(edgeD, abs(d - texture2D(tDepth, vUv + vec2(0.0, texel.y)).r));
      edgeD = max(edgeD, abs(d - texture2D(tDepth, vUv - vec2(0.0, texel.y)).r));
      vec3 n = texture2D(tNormal, vUv).rgb;
      float edgeN = 0.0;
      edgeN += distance(n, texture2D(tNormal, vUv + vec2(texel.x, 0.0)).rgb);
      edgeN += distance(n, texture2D(tNormal, vUv + vec2(0.0, texel.y)).rgb);
      float sky = step(0.998, d);
      float edge = clamp(smoothstep(0.018, 0.05, edgeD) + smoothstep(0.62, 0.95, edgeN) * 0.55, 0.0, 1.0);
      edge *= 1.0 - sky;
      vec3 poster = floor(color * 8.0 + 0.5) / 8.0;
      gl_FragColor = vec4(mix(poster, vec3(0.05, 0.06, 0.08), edge * 0.7), 1.0);
    }
  `,
};

function makeTarget(width: number, height: number, depth: boolean) {
  const target = new WebGLRenderTarget(width, height);
  target.texture.minFilter = NearestFilter;
  target.texture.magFilter = NearestFilter;
  target.texture.generateMipmaps = false;
  if (depth) {
    const texture = new DepthTexture(width, height);
    texture.type = UnsignedIntType;
    texture.minFilter = NearestFilter;
    texture.magFilter = NearestFilter;
    target.depthTexture = texture;
  }
  return target;
}

function PixelPass() {
  const { gl, scene, camera, size } = useThree();
  const pass = useRef<{
    material: ShaderMaterial;
    quadScene: Scene;
    quadCamera: OrthographicCamera;
    normalMat: MeshNormalMaterial;
    color: WebGLRenderTarget | null;
    normal: WebGLRenderTarget | null;
  } | null>(null);
  if (pass.current == null) {
    const material = new ShaderMaterial({
      uniforms: {
        tColor: { value: null },
        tNormal: { value: null },
        tDepth: { value: null },
        texel: { value: new Vector2() },
      },
      vertexShader: pixelShader.vertexShader,
      fragmentShader: pixelShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const quadScene = new Scene();
    const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quadScene.add(new Mesh(new PlaneGeometry(2, 2), material));
    pass.current = {
      material,
      quadScene,
      quadCamera,
      normalMat: new MeshNormalMaterial(),
      color: null,
      normal: null,
    };
  }

  useLayoutEffect(() => {
    camera.layers.enable(1);
  }, [camera]);

  // eslint-disable-next-line react-hooks/immutability -- one-frame normal pass, restored before the callback returns
  useFrame(() => {
    const bag = pass.current;
    if (!bag) return;
    const scale = size.width < 800 ? 3 : 2.5;
    const width = Math.max(112, Math.floor(size.width / scale));
    const height = Math.max(84, Math.floor(size.height / scale));
    if (!bag.color || bag.color.width !== width || bag.color.height !== height) {
      bag.color?.dispose();
      bag.normal?.dispose();
      bag.color = makeTarget(width, height, true);
      bag.normal = makeTarget(width, height, false);
    }
    const colorTarget = bag.color;
    const normalTarget = bag.normal;
    if (!colorTarget || !normalTarget) return;
    const prevTarget = gl.getRenderTarget();
    const prevOverride = scene.overrideMaterial;
    const normalCamera = camera.clone();
    normalCamera.layers.disable(1);
    camera.layers.enable(1);
    gl.setRenderTarget(colorTarget);
    gl.render(scene, camera);
    // The normal pass borrows the scene material for one render, then puts it back.
    // eslint-disable-next-line react-hooks/immutability
    scene.overrideMaterial = bag.normalMat;
    gl.setRenderTarget(normalTarget);
    gl.clear();
    gl.render(scene, normalCamera);
    // eslint-disable-next-line react-hooks/immutability
    scene.overrideMaterial = prevOverride;
    bag.material.uniforms.tColor.value = colorTarget.texture;
    bag.material.uniforms.tNormal.value = normalTarget.texture;
    bag.material.uniforms.tDepth.value = colorTarget.depthTexture;
    bag.material.uniforms.texel.value.set(1 / width, 1 / height);
    gl.setRenderTarget(null);
    gl.render(bag.quadScene, bag.quadCamera);
    gl.setRenderTarget(prevTarget);
  }, 1);

  return null;
}

function World({ frame, quality, menu }: { frame: DroneFrame; quality: "full" | "low"; menu: boolean }) {
  return (
    <>
      <color attach="background" args={["#8aa0b0"]} />
      <Sky />
      <hemisphereLight args={["#d5e2ee", "#8a6244", 0.4]} />
      <ambientLight intensity={0.18} />
      <directionalLight position={[8, 12, 4]} intensity={1.45} color="#ffd7a8" />
      <directionalLight position={[-6, 5, -3]} intensity={0.55} color="#9eb4d4" />
      <SwayClock />
      <Field frame={frame} quality={quality} />
      <Drone x={frame.drone.x} y={frame.drone.y} action={frame.action} hat={frame.hat} />
      <HarvestDust frame={frame} />
      <Rig size={frame.grid.length} menu={menu} />
      <PixelPass />
    </>
  );
}

export function FarmWorld({ frame, menu = false }: { frame: DroneFrame; menu?: boolean }) {
  const quality = typeof window !== "undefined" && window.matchMedia("(max-width: 800px), (prefers-reduced-motion: reduce)").matches ? "low" : "full";
  return (
    <Canvas
      dpr={1}
      shadows={false}
      camera={{ fov: 34, near: 0.1, far: 90, position: [4, 4, 6] }}
      gl={{ antialias: false, powerPreference: "high-performance", toneMapping: NoToneMapping }}
    >
      <World frame={frame} quality={quality} menu={menu} />
    </Canvas>
  );
}
