"use client";

import { Suspense, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Clone, OrbitControls, useGLTF, useTexture } from "@react-three/drei";
import { SkeletonUtils } from "three-stdlib";
import {
  Box3,
  Color,
  CircleGeometry,
  DoubleSide,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Group,
  type InstancedMesh,
  type Object3D as Obj3,
  type Points,
} from "three";
import type { DroneFrame } from "@/lib/usePythonWorker";

type Tile = DroneFrame["grid"][number][number];

const swayShaders: { uniforms: { uTime: { value: number } } }[] = [];

function attachSway(material: MeshLambertMaterial, strength = 0.16) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uStrength = { value: strength };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uStrength;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float tip = smoothstep(0.02, 0.9, transformed.y);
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
  return material;
}

function SwayClock() {
  useFrame((_, dt) => {
    swayShaders.forEach((shader) => {
      shader.uniforms.uTime.value += dt;
    });
  });
  return null;
}

const NEED: Record<string, number> = {
  Grass: 200,
  Bush: 1600,
  Tree: 2800,
  Carrot: 2400,
  Pumpkin: 800,
  Sunflower: 2000,
  Cactus: 400,
};

function stageOf(tile: Tile) {
  const need = NEED[tile.entity || ""] || 1;
  const t = tile.growth / need;
  if (t > 0.66) return 2;
  if (t > 0.28) return 1;
  return 0;
}

function Model({
  url,
  height,
  position,
  yaw = 0,
  tint,
  scaleXZ = 1,
  minWidth = 0,
  gold = false,
}: {
  url: string;
  height: number;
  position: [number, number, number];
  yaw?: number;
  tint?: string;
  scaleXZ?: number;
  minWidth?: number;
  gold?: boolean;
}) {
  const gltf = useGLTF(url);
  const spec = useMemo(() => {
    const box = new Box3().setFromObject(gltf.scene);
    const size = box.getSize(new Vector3());
    const upright = size.z > size.y * 1.35;
    const h = Math.max(upright ? size.z : size.y, 1e-4);
    const s = height / h;
    const width = (upright ? size.y : size.x) * s;
    const widen = minWidth > 0 && width < minWidth ? minWidth / Math.max(width, 1e-4) : 1;
    const clone = SkeletonUtils.clone(gltf.scene) as Object3D;
    clone.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const source = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as MeshLambertMaterial;
      const color = source?.color ? source.color.clone() : new Color("#d8d2c4");
      if (url.includes("Chest")) color.set("#f2c14b");
      else if (color.r + color.g + color.b < 0.45) color.multiplyScalar(2.6);
      if (gold) color.lerp(new Color("#e2b34a"), 0.72);
      if (tint) color.multiply(new Color(tint));
      mesh.material = attachSway(new MeshLambertMaterial({ color }), gold ? 0.22 : 0.1);
    });
    return { rotX: upright ? -Math.PI / 2 : 0, scale: s, widen, clone };
  }, [gltf, height, minWidth, gold, tint, url]);
  const grow = useRef<Group>(null);
  const grown = useRef(0.35);
  useFrame((state, dt) => {
    grown.current += (1 - grown.current) * Math.min(1, dt * 3.2);
    if (grow.current) {
      grow.current.scale.setScalar(grown.current);
      if (url.includes("flower")) grow.current.rotation.y = yaw + Math.sin(state.clock.elapsedTime * 0.6 + position[0]) * 0.45;
    }
  });
  return (
    <group ref={grow} position={position} rotation={[0, url.includes("flower") ? 0 : yaw, 0]} scale={[scaleXZ * spec.widen, 1, scaleXZ * spec.widen]}>
      <group rotation={[spec.rotX, 0, 0]} scale={spec.scale}>
        <Clone object={spec.clone} />
      </group>
    </group>
  );
}

function Sway({ children, seed, amount = 0.045 }: { children: ReactNode; seed: number; amount?: number }) {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.5 + seed) * amount;
  });
  return <group ref={ref}>{children}</group>;
}

function WheatField({ grid, quality }: { grid: Tile[][]; quality: "full" | "low" }) {
  const short = useGLTF("/models/q/Wheat_1.glb");
  const mid = useGLTF("/models/q/Wheat_2.glb");
  const tall = useGLTF("/models/q/Wheat_4.glb");
  const geos = [short, mid, tall].map((gltf) => {
    let found: Mesh | null = null;
    gltf.scene.traverse((obj) => {
      if (!found && (obj as Mesh).isMesh) found = obj as Mesh;
    });
    return (found as Mesh | null)?.geometry;
  });
  const material = useMemo(() => attachSway(new MeshLambertMaterial({ color: "#e2b34a" }), 0.28), []);
  const count = quality === "full" ? 20 : 8;
  const buckets = useMemo(() => {
    const lists: { x: number; z: number; yaw: number; s: number }[][] = [[], [], []];
    grid.forEach((row, y) => {
      row.forEach((tile, x) => {
        if (tile.entity && tile.entity !== "Grass") return;
        const stage = stageOf({ ...tile, entity: "Grass" });
        const side = Math.ceil(Math.sqrt(count));
        for (let i = 0; i < count; i += 1) {
          const col = i % side;
          const rowi = Math.floor(i / side);
          const ox = (col / Math.max(1, side - 1) - 0.5) * 0.82;
          const oz = (rowi / Math.max(1, side - 1) - 0.5) * 0.82;
          const grow = Math.min(1, tile.growth / 200);
          lists[stage].push({ x: x + ox, z: y + oz, yaw: ((x * 5 + y + i) % 12) * 0.45, s: 0.45 + grow * 0.7 });
        }
      });
    });
    return lists;
  }, [grid, count]);
  return (
    <>
      {geos.map((geometry, stage) =>
        geometry ? <WheatInstances key={stage} geometry={geometry} material={material} spots={buckets[stage]} /> : null,
      )}
    </>
  );
}

function WheatInstances({
  geometry,
  material,
  spots,
}: {
  geometry: Mesh["geometry"];
  material: MeshLambertMaterial;
  spots: { x: number; z: number; yaw: number; s: number }[];
}) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const targets = useMemo(() => spots.map(() => new Matrix4()), [spots]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    spots.forEach((spot, index) => {
      dummy.position.set(spot.x, 0.06, spot.z);
      dummy.rotation.set(0, spot.yaw, 0);
      dummy.scale.set(0.42, spot.s, 0.42);
      dummy.updateMatrix();
      targets[index].copy(dummy.matrix);
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.count = spots.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [spots, dummy, targets]);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const k = 1 - Math.exp(-dt * 4);
    for (let i = 0; i < spots.length; i += 1) {
      const el = mesh.instanceMatrix.array as Float32Array;
      const base = i * 16;
      const goal = targets[i].elements;
      for (let n = 0; n < 16; n += 1) el[base + n] += (goal[n] - el[base + n]) * k;
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (!spots.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, Math.max(spots.length, 1)]} castShadow />;
}

function cropSpec(tile: Tile, giant: boolean): { url: string; height: number; yaw?: number; tint?: string; scaleXZ?: number } | null {
  const stage = stageOf(tile);
  const entity = tile.entity;
  if (!entity || entity === "Grass") return null;
  if (entity === "Bush") {
    const url = stage === 0 ? "/models/q/Bush_1.glb" : stage === 1 ? "/models/q/Bush_2.glb" : "/models/q/BushBerries_4.glb";
    return { url, height: 0.28 + stage * 0.12 };
  }
  if (entity === "Tree") {
    return {
      url: stage < 2 ? "/models/q/CommonTree_3.glb" : "/models/q/CommonTree_5.glb",
      height: 0.48 + stage * 0.32,
    };
  }
  if (entity === "Carrot") {
    const url = ["/models/q/Carrot_1.glb", "/models/q/Carrot_2.glb", "/models/q/Carrot_4.glb"][stage];
    return { url, height: 0.22 + stage * 0.1 };
  }
  if (entity === "Pumpkin") {
    if (giant) return null;
    const url = ["/models/q/Pumpkin_1.glb", "/models/q/Pumpkin_2.glb", "/models/q/Pumpkin_4.glb"][stage];
    return { url, height: 0.2 + stage * 0.12 };
  }
  if (entity === "Dead_Pumpkin") return { url: "/models/q/Pumpkin_4.glb", height: 0.28, tint: "#6d6a62" };
  if (entity === "Sunflower") return { url: "/models/kenney/flower_yellowC.glb", height: 0.34 + stage * 0.08 };
  if (entity === "Cactus") {
    const extra = tile.extra ?? 0;
    const url = extra < 3 ? "/models/q/Cactus_1.glb" : extra < 6 ? "/models/q/Cactus_2.glb" : "/models/q/Cactus_4.glb";
    return { url, height: 0.28 + Math.min(9, extra) * 0.045 };
  }
  if (entity === "Hedge") return null;
  if (entity === "Treasure") return { url: "/models/q/Chest_Closed.glb", height: 0.7 };
  if (entity === "Apple") return { url: "/models/kenney/apple.glb", height: 0.16 };
  return null;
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

function Field({ frame, quality }: { frame: DroneFrame; quality: "full" | "low" }) {
  const dirt = useTexture("/textures/dirt.jpg");
  const grass = useTexture("/textures/grass.jpg");
  useLayoutEffect(() => {
    [dirt, grass].forEach((map) => {
      map.wrapS = RepeatWrapping;
      map.wrapT = RepeatWrapping;
      map.colorSpace = SRGBColorSpace;
      map.needsUpdate = true;
    });
    dirt.repeat.set(1.6, 1.2);
    grass.repeat.set(2, 2);
  }, [dirt, grass]);

  const size = frame.grid.length;
  const mid = (size - 1) / 2;
  const { giant, groups } = useMemo(() => mergedPumpkins(frame.grid), [frame.grid]);
  const hedgeSide = useMemo(() => new MeshStandardMaterial({ map: grass, color: "#1e5a30", roughness: 1 }), [grass]);
  const hedgeTop = useMemo(() => new MeshStandardMaterial({ map: grass, color: "#8fce6a", roughness: 1 }), [grass]);

  return (
    <group>
      <mesh position={[mid, -0.36, mid]} receiveShadow castShadow>
        <boxGeometry args={[size + 0.92, 0.74, size + 0.92]} />
        <meshStandardMaterial map={dirt} roughness={1} metalness={0} color="#e0b07a" />
      </mesh>
      <WheatField grid={frame.grid} quality={quality} />
      {frame.grid.map((row, y) =>
        row.map((tile, x) => {
          const wet = (tile.water ?? 0) > 0.2;
          const soil = tile.ground === "Soil";
          const spec = cropSpec(tile, giant.has(`${x},${y}`));
          return (
            <group key={`${x}-${y}-${tile.entity ?? "g"}-${stageOf(tile)}`}>
              <mesh position={[x, 0.02, y]} receiveShadow>
                <boxGeometry args={[0.94, 0.08, 0.94]} />
                <meshStandardMaterial
                  map={soil ? dirt : grass}
                  color={wet ? "#6e5844" : soil ? "#d7b08a" : "#ffffff"}
                  roughness={1}
                  metalness={0}
                />
              </mesh>
              {tile.entity === "Hedge" ? (
                <mesh position={[x, 0.81, y]} castShadow receiveShadow material={[hedgeSide, hedgeSide, hedgeTop, hedgeSide, hedgeSide, hedgeSide]}>
                  <boxGeometry args={[0.98, 1.5, 0.98]} />
                </mesh>
              ) : null}
              {spec ? (
                <Sway seed={x + y * 5} amount={tile.entity === "Hedge" || tile.entity === "Tree" ? 0.015 : 0.04}>
                  <Model url={spec.url} height={spec.height} position={[x, tile.entity === "Treasure" ? 0.45 : 0.06, y]} yaw={(x * 5 + y) * 0.4} tint={spec.tint} scaleXZ={spec.scaleXZ} />
                </Sway>
              ) : null}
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
        return <Model key={`giant-${cx}-${cy}`} url="/models/q/Pumpkin_4.glb" height={0.42 * side} position={[cx, 0.08, cy]} />;
      })}
      {Array.from({ length: Math.max(4, size) }, (_, i) => {
        const t = (i / Math.max(3, size - 1)) * (size - 1);
        const edge = size / 2 + 0.28;
        return [
          [mid - edge, t],
          [mid + edge, t],
          [t, mid - edge],
          [t, mid + edge],
        ].map((spot, side) => (
          <Model key={`rock-${i}-${side}`} url="/models/kenney/rock_smallA.glb" height={0.16} position={[spot[0], -0.02, spot[1]]} yaw={i + side} />
        ));
      })}
      {frame.apple ? <Model url="/models/kenney/apple.glb" height={0.16} position={[frame.apple.x, 0.08, frame.apple.y]} /> : null}
      {(frame.tail ?? []).map((part, index) => (
        <Model key={`tail-${index}`} url="/models/q/Cactus_1.glb" height={0.12} position={[part.x, 0.06, part.y]} tint="#6aa15a" />
      ))}
      {frame.hat === "Dinosaur_Hat" ? (
        <Model url="/models/q/Velociraptor.glb" height={0.42} position={[frame.drone.x - 0.35, 0.06, frame.drone.y]} yaw={0.6} />
      ) : null}
    </group>
  );
}

function Drone({ x, y, action }: { x: number; y: number; action: string }) {
  const gltf = useGLTF("/models/drone/quadcopter.glb");
  const body = useRef<Group>(null);
  const craft = useRef<Group>(null);
  const craftModel = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const rotor = mesh.name.startsWith("rotor") || Boolean(mesh.parent?.name.startsWith("rotor"));
      mesh.material = new MeshLambertMaterial({ color: rotor ? "#241f1c" : "#c4893a" });
    });
    return clone;
  }, [gltf]);
  const rotors = useRef<Object3D[]>([]);
  useLayoutEffect(() => {
    const found: Obj3[] = [];
    craft.current?.traverse((obj) => {
      if (!obj.name.startsWith("rotor") || obj.userData.blur) return;
      found.push(obj);
      const disc = new Mesh(
        new CircleGeometry(0.42, 16),
        new MeshBasicMaterial({ color: "#1c1a18", transparent: true, opacity: 0.35, depthWrite: false, side: DoubleSide }),
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.04;
      obj.add(disc);
      obj.userData.blur = true;
    });
    rotors.current = found;
  }, [craftModel]);
  const flip = useRef(0);

  useFrame((state, dt) => {
    const group = body.current;
    if (!group) return;
    const bob = Math.sin(state.clock.elapsedTime * 3.2) * 0.035;
    const dx = x - group.position.x;
    const dz = y - group.position.z;
    group.position.x += dx * Math.min(1, dt * 6);
    group.position.z += dz * Math.min(1, dt * 6);
    group.position.y = 0.62 + bob;
    group.rotation.z = Math.max(-0.35, Math.min(0.35, -dx * 1.4));
    group.rotation.x = Math.max(-0.35, Math.min(0.35, dz * 1.4));
    if (action === "flip") flip.current = Math.min(Math.PI * 2, flip.current + dt * 9);
    else flip.current *= 0.86;
    group.rotation.y = flip.current;
    rotors.current.forEach((rotor) => {
      rotor.rotation.y += dt * 28;
    });
  });

  return (
    <group ref={body} position={[x, 0.78, y]}>
      <group ref={craft} scale={0.4}>
        <primitive object={craftModel} />
      </group>
      <mesh position={[0, 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 0.04, 16]} />
        <meshLambertMaterial color="#e2c27a" />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.07, 0.06, 12]} />
        <meshLambertMaterial color="#c9a15a" />
      </mesh>
    </group>
  );
}

function HarvestDust({ frame }: { frame: DroneFrame }) {
  const ref = useRef<Points>(null);
  const active = frame.action === "harvest" || frame.action === "till" || frame.action === "plant" || frame.action === "use";
  const color = frame.action === "harvest" ? "#e6c36a" : frame.action === "use" ? "#7ec8e3" : "#c4a574";
  const positions = useMemo(() => {
    const arr = new Float32Array(18 * 3);
    for (let i = 0; i < 18; i += 1) {
      const a = ((i * 37) % 100) / 100;
      const b = ((i * 53) % 100) / 100;
      arr[i * 3] = (a - 0.5) * 0.35;
      arr[i * 3 + 1] = b * 0.15;
      arr[i * 3 + 2] = (0.5 - a) * 0.35;
    }
    return arr;
  }, []);
  useFrame((_, dt) => {
    const points = ref.current;
    if (!points) return;
    const attr = points.geometry.getAttribute("position");
    for (let i = 0; i < attr.count; i += 1) attr.setY(i, attr.getY(i) + dt * 0.55);
    attr.needsUpdate = true;
  });
  if (!active) return null;
  return (
    <points ref={ref} position={[frame.drone.x, 0.35, frame.drone.y]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={frame.action === "harvest" ? 0.06 : 0.04} />
    </points>
  );
}

function Rig({ size, menu }: { size: number; menu: boolean }) {
  const camera = useThree((state) => state.camera);
  useLayoutEffect(() => {
    const mid = (size - 1) / 2;
    const dist = menu ? 5.4 : size * 1.85 + 3.1;
    if (menu) {
      camera.position.set(1.6, 2.15, 3.5);
      camera.lookAt(0.35, 0.25, 0);
    } else {
      camera.position.set(mid + dist * 0.15, dist * 0.72, mid + dist * 0.95);
      camera.lookAt(mid, 0.1, mid);
    }
    camera.updateProjectionMatrix();
  }, [camera, menu, size]);
  const mid = (size - 1) / 2;
  return (
    <OrbitControls
      makeDefault
      enablePan={!menu}
      enableRotate={!menu}
      minPolarAngle={0.62}
      maxPolarAngle={1.12}
      minDistance={menu ? 2.2 : 2.4}
      maxDistance={size * 4 + 6}
      target={menu ? [0.15, 0.15, 0] : [mid, 0.05, mid]}
    />
  );
}

function Scene({ frame, quality, menu }: { frame: DroneFrame; quality: "full" | "low"; menu: boolean }) {
  return (
    <>
      <color attach="background" args={["#8A9FAD"]} />
      <hemisphereLight args={["#d5e2ee", "#8a6244", 0.85]} />
      <SwayClock />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[6, 11, 4]}
        intensity={1.55}
        castShadow={quality === "full"}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
      />
      <Suspense fallback={null}>
        <Field frame={frame} quality={quality} />
      </Suspense>
      <Suspense fallback={null}>
        <Drone x={frame.drone.x} y={frame.drone.y} action={frame.action} />
      </Suspense>
      <HarvestDust frame={frame} />
      <Rig size={frame.grid.length} menu={menu} />
    </>
  );
}

const PRELOAD = [
  "/models/drone/quadcopter.glb",
  "/models/q/Wheat_1.glb",
  "/models/q/Wheat_2.glb",
  "/models/q/Wheat_4.glb",
  "/models/q/Pumpkin_4.glb",
  "/models/q/Bush_2.glb",
  "/models/q/CommonTree_5.glb",
  "/models/q/Chest_Closed.glb",
  "/models/kenney/flower_yellowC.glb",
  "/models/kenney/apple.glb",
  "/models/kenney/rock_smallA.glb",
];
PRELOAD.forEach((url) => useGLTF.preload(url));

export function FarmWorld({ frame, menu = false }: { frame: DroneFrame; menu?: boolean }) {
  const quality = typeof window !== "undefined" && window.matchMedia("(max-width: 800px), (prefers-reduced-motion: reduce)").matches ? "low" : "full";
  return (
    <Canvas
      shadows={quality === "full"}
      dpr={quality === "low" ? 1 : [1, 1.6]}
      camera={{ fov: 34, near: 0.1, far: 80, position: [4, 4, 6] }}
      gl={{ antialias: quality === "full", powerPreference: "high-performance" }}
    >
      <Scene frame={frame} quality={quality} menu={menu} />
    </Canvas>
  );
}
