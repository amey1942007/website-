// Imperative three.js renderer for the drone farm (DESIGN.md v2, §3.5–§6, §8).
// One orthographic camera, instanced voxels, real soft shadows, low internal resolution with pixelated upscale.
import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NoToneMapping,
  Object3D,
  OrthographicCamera,
  PCFSoftShadowMap,
  PlaneGeometry,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import type { DroneFrame } from "@/lib/usePythonWorker";
import {
  ACC,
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
  rnd,
  sunflower,
  tile as tileRecipe,
  tree,
} from "./recipes.mjs";

type Tile = DroneFrame["grid"][number][number];
/** recipe box in u: [x, y, z, w, h, d, colour, yaw?] */
type RBox = [number, number, number, number, number, number, string, number?];
/** world box: same layout in world units, origin = min corner */
type WBox = [number, number, number, number, number, number, string, number?];
type Rect = { x0: number; y0: number; x1: number; y1: number };

const U = 1 / 16;
const BUDGET = 12000; // DESIGN §9: at most 12k instances at once
const SOFT_BUDGET = 11000; // LOD kicks in above this
const NEED: Record<string, number> = { Grass: 200, Bush: 1600, Tree: 2800, Carrot: 2400, Pumpkin: 800, Sunflower: 2000, Cactus: 400 };

export function stageOf(t: Tile) {
  const need = NEED[t.entity || "Grass"] || 1;
  const k = t.growth / need;
  return k > 0.66 ? 2 : k > 0.28 ? 1 : 0;
}

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const easeInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeOutBack = (p: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

/* ---------------- materials ---------------- */
// Lambert + world-space per-voxel value noise (1/16 grid) + optional ground AO + underside height fog (DESIGN §3.5).
function voxMat({ noise = 0.05, ao = false, fog = true }: { noise?: number; ao?: boolean; fog?: boolean }) {
  const m = new MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vNW;")
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vec4 wq = vec4(transformed, 1.0);
        vec3 nq = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; nq = mat3(instanceMatrix) * nq;
        #endif
        wq = modelMatrix * wq; vW = wq.xyz; vNW = normalize(mat3(modelMatrix) * nq);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vW; varying vec3 vNW;\nfloat vh(vec3 p){return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453);}",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 cellp = floor((vW - vNW * 0.004) * 16.0);
        diffuseColor.rgb *= 1.0 + (vh(cellp) - 0.5) * ${(noise * 2).toFixed(3)};
        ${ao ? "diffuseColor.rgb *= mix(0.6, 1.0, smoothstep(0.0, 0.28, vW.y));" : ""}`,
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        ${fog ? "float fz = smoothstep(-0.9, -3.6, vW.y); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.08,0.16,0.33), fz * 0.22);" : ""}`,
      );
  };
  return m;
}

function softDisc(inner: number, outer: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  if (x) {
    const g = x.createRadialGradient(32, 32, inner, 32, 32, outer);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(c);
}

const cube = new BoxGeometry(1, 1, 1);
const dummy = new Object3D();
const tmpColor = new Color();

function writeBox(mesh: InstancedMesh, i: number, b: WBox, sy = 1, baseY = 0, sxz = 1, cx = 0, cz = 0) {
  const h = b[4] * sy;
  const y = baseY + (b[1] - baseY) * sy;
  const w = b[3] * sxz;
  const d = b[5] * sxz;
  const x = cx + (b[0] + b[3] / 2 - cx) * sxz;
  const z = cz + (b[2] + b[5] / 2 - cz) * sxz;
  dummy.position.set(x, y + h / 2, z);
  dummy.rotation.set(0, b[7] || 0, 0);
  dummy.scale.set(Math.max(w, 1e-4), Math.max(h, 1e-4), Math.max(d, 1e-4));
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

function pack(list: WBox[], mat: Material, cast = true, receive = true, capacity = list.length) {
  const m = new InstancedMesh(cube, mat, Math.max(1, capacity));
  list.forEach((b, i) => {
    writeBox(m, i, b);
    m.setColorAt(i, tmpColor.set(b[6]));
  });
  m.count = list.length;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = cast;
  m.receiveShadow = receive;
  m.frustumCulled = false;
  return m;
}

/** recipe in u -> world boxes; tile centre at (wx, wz) */
function put(list: WBox[], recipe: RBox[], wx: number, wz: number, y0 = 0) {
  for (const r of recipe) {
    list.push([wx - 0.5 + r[0] * U, y0 + r[1] * U, wz - 0.5 + r[2] * U, r[3] * U, r[4] * U, r[5] * U, r[6], r[7]]);
  }
}

/* ---------------- scene description from a frame ---------------- */
function mazeSide(frame: DroneFrame) {
  if (!frame.maze) return 0;
  let n = 0;
  for (const key of Object.keys(frame.maze.walls)) {
    const [xs, ys] = key.split(",");
    n = Math.max(n, Number(xs) + 1, Number(ys) + 1);
  }
  return n;
}

function groundKind(t: Tile, x: number, y: number, side: number) {
  if (side && x < side && y < side) return "path";
  if (t.entity === "Cactus") return "sand";
  if (t.ground === "Soil") return (t.water ?? 0) > 0.3 ? "wet" : "soil";
  return "grass";
}

function mergedPumpkins(grid: Tile[][]) {
  const size = grid.length;
  const seen = new Set<string>();
  const groups: [number, number][][] = [];
  const ripe = (x: number, y: number) => grid[y][x].entity === "Pumpkin" && stageOf(grid[y][x]) >= 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (seen.has(`${x},${y}`) || !ripe(x, y)) continue;
      const stack: [number, number][] = [[x, y]];
      const group: [number, number][] = [];
      const local = new Set<string>();
      while (stack.length) {
        const [cx, cy] = stack.pop() as [number, number];
        const id = `${cx},${cy}`;
        if (local.has(id) || cx < 0 || cy < 0 || cx >= size || cy >= size || !ripe(cx, cy)) continue;
        local.add(id);
        group.push([cx, cy]);
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      local.forEach((id) => seen.add(id));
      const xs = group.map((p) => p[0]);
      const ys = group.map((p) => p[1]);
      const w = Math.max(...xs) - Math.min(...xs) + 1;
      const h = Math.max(...ys) - Math.min(...ys) + 1;
      if (w >= 2 && w === h && group.length === w * h) groups.push(group);
    }
  }
  const giant = new Set<string>();
  groups.forEach((g) => g.forEach(([x, y]) => giant.add(`${x},${y}`)));
  return { giant, groups };
}

function cropRecipe(t: Tile, seed: number, lod: boolean): RBox[] {
  const st = stageOf(t);
  const e = t.entity;
  if (!e || e === "Grass") return hay(st, seed) as RBox[];
  if (e === "Pumpkin") return pumpkin(st, seed, false, lod) as RBox[];
  if (e === "Dead_Pumpkin") return pumpkin(2, seed, true, lod) as RBox[];
  if (e === "Carrot") return carrot(st, seed) as RBox[];
  if (e === "Tree") return tree(st, seed) as RBox[];
  if (e === "Bush") return bush(st, seed) as RBox[];
  if (e === "Sunflower") return sunflower(st, seed, t.extra ?? 0) as RBox[];
  if (e === "Cactus") {
    const out = cactus(t.extra ?? 0, seed) as RBox[];
    const n = Math.max(0, Math.min(10, Math.round(t.extra ?? 0)));
    for (let p = 0; p < n; p += 1) out.push([1 + (p % 5) * 1.4, 0.2, 14.4 - Math.floor(p / 5) * 1.4, 0.8, 0.8, 0.8, ACC.pale]); // size pips
    return out;
  }
  if (e === "Treasure") return chest() as RBox[];
  return [];
}

function cropSig(t: Tile) {
  if (t.entity === "Cactus") return `C${t.extra ?? 0}`;
  if (t.entity === "Hedge") return "H";
  if (t.entity === "Sunflower") return `S${stageOf(t)}:${t.extra ?? 0}`;
  return `${t.entity ?? "-"}${stageOf(t)}`;
}

function burstColors(entity: string | null | undefined): string[] {
  switch (entity) {
    case "Tree": case "Bush": return [R.leaf[4], R.leaf[5], R.bark[3], R.leaf[6]];
    case "Carrot": return [R.carrot[3], R.carrot[4], R.leaf[5]];
    case "Pumpkin": return [R.pump[5], R.pump[4], R.pump[6], R.gold[4]];
    case "Cactus": return [R.cactus[4], R.cactus[3], ACC.flower];
    case "Sunflower": return [R.petal[3], R.petal[2], R.bark[2]];
    case "Treasure": return [R.gold[2], R.gold[3], R.gold[4]];
    default: return [R.wheat[3], R.wheat[4], R.wheat[5], R.stalk[2]];
  }
}

type Particle = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t0: number; life: number; size: number; color: string; drag: number };

export type FarmRendererOptions = {
  /** element the renderer appends its canvas, halo and stars to */
  host: HTMLElement;
};

export class IslandRenderer {
  private host: HTMLElement;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  private key = new DirectionalLight(0xfff0d8, 2.7);
  private fill = new DirectionalLight(0x5fb8ff, 0.55);
  private terrainMat = voxMat({ noise: 0.06 });
  private cropMat = voxMat({ noise: 0.05, ao: true });
  private droneMat = voxMat({ noise: 0, fog: false });
  private basic = new MeshBasicMaterial({ color: 0xffffff });
  private terrain: InstancedMesh | null = null;
  private glow: InstancedMesh | null = null;
  private crops: InstancedMesh;
  private parts: InstancedMesh;
  private beam: Mesh | null = null;
  private drone = new Group();
  private tilt = new Group();
  private body = new Group();
  private blades: InstancedMesh;
  private shadow: Mesh;
  private reticle = new Group();
  private reticleMat = new MeshBasicMaterial({ color: ACC.led, transparent: true, opacity: 0.85, depthWrite: false });
  private halo: HTMLDivElement;
  private fade: HTMLCanvasElement;
  private raf = 0;
  private ro: ResizeObserver;
  private W = 1;
  private H = 1;
  private PX = 2;
  private disposed = false;

  // state
  private frame: DroneFrame | null = null;
  private prev: DroneFrame | null = null;
  private pending: DroneFrame | null = null;
  private terrainSig = "";
  private cropsSig = "";
  private size = 1;
  private ext = 0.9;
  private maxDepth = 2;
  private center = new Vector3();
  private ranges = new Map<string, { start: number; boxes: WBox[] }>();
  private cropTotal = 0;
  private ghosts: { boxes: WBox[]; t0: number; cx: number; cz: number }[] = [];
  private pops = new Map<string, number>(); // tile -> start time
  private particles: Particle[] = [];
  private lod = false;
  private droneFrom = new Vector3();
  private droneTo = new Vector3();
  private droneT0 = 0;
  private droneDur = 0.2;
  private dir = { x: 0, z: 0 };
  private hover = 1;
  private lastFrameAt = 0;
  private interval = 0.2;
  private yaw = -Math.PI / 4;
  private yawShown = -Math.PI / 4;
  private yawFrom = -Math.PI / 4;
  private yawT0 = -10;
  private orbitT0 = -10;
  private safe: Rect = { x0: 0, y0: 0, x1: 1, y1: 1 };
  private safeShown: Rect = { x0: 0, y0: 0, x1: 1, y1: 1 };
  private safeFrom: Rect = { x0: 0, y0: 0, x1: 1, y1: 1 };
  private safeT0 = -10;
  private lastMeasure = -10;
  private alarm = false;
  private alarmT0 = -10;
  private menu = false;
  private running = false;
  private maxCalls = 0;
  private shadowDirty = true;
  private clock0 = performance.now();
  private onFly: ((item: string, from: { x: number; y: number }) => void) | null = null;

  constructor({ host }: FarmRendererOptions) {
    this.host = host;
    this.renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    const canvas = this.renderer.domElement;
    canvas.className = "gw-canvas";
    canvas.setAttribute("aria-hidden", "true");

    // stars + halo live behind the canvas (CSS, zero GPU cost)
    const stars = document.createElement("div");
    stars.className = "gw-stars";
    stars.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 90; i += 1) {
      const s = document.createElement("i");
      if (i % 14 === 0) s.className = "p";
      s.style.left = `${rnd(i, 1) * 100}%`;
      s.style.top = `${rnd(i, 2) * 100}%`;
      s.style.opacity = String(0.35 + rnd(i, 3) * 0.6);
      stars.appendChild(s);
    }
    this.halo = document.createElement("div");
    this.halo.className = "gw-halo";
    this.halo.setAttribute("aria-hidden", "true");
    this.fade = document.createElement("canvas");
    this.fade.className = "gw-fade";
    this.fade.setAttribute("aria-hidden", "true");
    host.prepend(stars);
    host.appendChild(this.halo);
    host.appendChild(canvas);
    host.appendChild(this.fade);

    this.scene.add(new HemisphereLight(0xcfe0ff, 0x2a2418, 1.15));
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.015;
    this.key.shadow.radius = 3;
    this.scene.add(this.key, this.key.target, this.fill);

    this.crops = pack([], this.cropMat, true, true, BUDGET + 1200);
    this.scene.add(this.crops);
    this.parts = pack([], this.basic, false, false, 400);
    this.scene.add(this.parts);

    // drone (DESIGN §5): solid + arms in one mesh, unlit lens/LEDs, motors, caps, hubs, blades, discs, rings
    this.drone.scale.setScalar(1.3);
    this.drone.add(this.tilt);
    this.tilt.add(this.body);
    this.body.rotation.y = Math.PI * 0.5; // nose faces west: 3/4 view of nose, flank and rotors
    const S = (b: RBox): WBox => [b[0] * U, b[1] * U, b[2] * U, b[3] * U, b[4] * U, b[5] * U, b[6], b[7]];
    const armBoxes: WBox[] = (DRONE.arms as [number, number, number][]).flatMap(([x, y, z]) => {
      const yaw = Math.atan2(-z, x);
      return [
        S([x - 4, y - 0.6, z - 0.7, 8, 1.2, 1.4, DRONE.armColor, yaw]),
        S([x - 3.6, y + 0.6, z - 0.4, 7.2, 0.3, 0.8, DRONE.armTop, yaw]),
      ];
    });
    this.body.add(pack([...(DRONE.solid as RBox[]).map(S), ...armBoxes], this.droneMat, false, false));
    this.body.add(pack((DRONE.unlit as RBox[]).map(S), this.basic, false, false));
    const motors = new InstancedMesh(new CylinderGeometry(1.7 * U, 1.9 * U, 2.6 * U, 10), this.droneMat, 4);
    const caps = new InstancedMesh(new CylinderGeometry(1.75 * U, 1.75 * U, 0.6 * U, 10), this.droneMat, 4);
    const hubs = new InstancedMesh(new CylinderGeometry(0.6 * U, 0.6 * U, 0.8 * U, 8), this.droneMat, 4);
    this.blades = new InstancedMesh(cube, new MeshBasicMaterial({ color: 0xe8eef5, transparent: true, opacity: 0.5, depthWrite: false }), 8);
    const discGeo = new CircleGeometry(DRONE.rotorR * U, 28);
    discGeo.rotateX(-Math.PI / 2);
    const ringGeo = new RingGeometry((DRONE.rotorR - 0.45) * U, DRONE.rotorR * U, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const discs = new InstancedMesh(discGeo, new MeshBasicMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide }), 4);
    const rings = new InstancedMesh(ringGeo, new MeshBasicMaterial({ color: 0xd7e7c8, transparent: true, opacity: 0.45, depthWrite: false, side: DoubleSide }), 4);
    (DRONE.motors as [number, number, number, string][]).forEach(([x, y, z, c], i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(x * U, (y + 1.3) * U, z * U);
      dummy.updateMatrix();
      motors.setMatrixAt(i, dummy.matrix);
      motors.setColorAt(i, tmpColor.set(DRONE.motorColor));
      dummy.position.y = (y + 2.7) * U;
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
      caps.setColorAt(i, tmpColor.set(c));
      dummy.position.y = (y + 3.3) * U;
      dummy.updateMatrix();
      hubs.setMatrixAt(i, dummy.matrix);
      hubs.setColorAt(i, tmpColor.set(ACC.grey));
      dummy.position.y = (y + 3.5) * U;
      dummy.updateMatrix();
      discs.setMatrixAt(i, dummy.matrix);
      rings.setMatrixAt(i, dummy.matrix);
    });
    [motors, caps, hubs, this.blades, discs, rings].forEach((m) => {
      m.frustumCulled = false;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    this.body.add(motors, caps, hubs, this.blades, discs, rings);
    this.spin(0);
    this.scene.add(this.drone);

    this.shadow = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: softDisc(4, 30), color: 0x070910, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 2;
    this.scene.add(this.shadow);

    // pulsing leaf-green tile bracket (four L brackets) — replaces v1's beacon cone
    const rb: WBox[] = [];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const x = sx * 0.47;
      const z = sz * 0.47;
      rb.push([x - (sx > 0 ? 0.16 : 0), 0, z - (sz > 0 ? U : 0), 0.16, U * 0.4, U, ACC.led], [x - (sx > 0 ? U : 0), 0, z - (sz > 0 ? 0.16 : 0), U, U * 0.4, 0.16, ACC.led]);
    });
    const ret = pack(rb, this.reticleMat, false, false);
    ret.renderOrder = 3;
    this.reticle.add(ret);
    this.scene.add(this.reticle);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.raf = requestAnimationFrame(this.tick);
  }

  setFlyHandler(fn: ((item: string, from: { x: number; y: number }) => void) | null) {
    this.onFly = fn;
  }

  setFrame(frame: DroneFrame) {
    if (frame === this.frame || frame === this.pending) return;
    this.pending = frame;
  }

  setYaw(yaw: number) {
    if (yaw === this.yaw) return;
    this.yawFrom = this.yawShown;
    this.yaw = yaw;
    this.yawT0 = this.now();
    if (reducedMotion()) this.snapshotFade();
  }

  setAlarm(alarm: boolean) {
    if (alarm && !this.alarm) this.alarmT0 = this.now();
    this.alarm = alarm;
  }

  setMenu(menu: boolean) {
    this.menu = menu;
    this.lastMeasure = -10;
  }

  setRunning(running: boolean) {
    this.running = running;
  }

  /** Preview/capture only: how long a move is expected to take, in seconds. Caps the drone tween. */
  setPace(seconds: number) {
    this.interval = MathUtils.clamp(seconds, 0.03, 0.6);
  }

  stats() {
    return { calls: this.maxCalls, instances: this.instanceCount() };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.scene.traverse((o) => {
      const m = o as Mesh;
      if (m.geometry && m.geometry !== cube) m.geometry.dispose();
    });
    [this.terrainMat, this.cropMat, this.droneMat, this.basic, this.reticleMat].forEach((m) => m.dispose());
    this.renderer.dispose();
    this.host.querySelectorAll(".gw-stars, .gw-halo, .gw-fade, canvas.gw-canvas").forEach((n) => n.remove());
  }

  /* ---------------- internals ---------------- */
  private now() {
    const hook = typeof window !== "undefined" ? (window as unknown as { __farmNow?: number | (() => number) }).__farmNow : undefined;
    if (typeof hook === "function") return hook();
    if (typeof hook === "number") return hook;
    return (performance.now() - this.clock0) / 1000;
  }

  private instanceCount() {
    return (this.terrain?.count ?? 0) + this.cropTotal + (this.glow?.count ?? 0);
  }

  private resize() {
    const r = this.host.getBoundingClientRect();
    this.W = Math.max(1, Math.round(r.width));
    this.H = Math.max(1, Math.round(r.height));
    this.PX = this.W >= 1100 ? 2 : 1.5;
    this.renderer.setPixelRatio(1 / this.PX);
    this.renderer.setSize(this.W, this.H);
    this.fade.width = Math.round(this.W / this.PX);
    this.fade.height = Math.round(this.H / this.PX);
    this.lastMeasure = -10;
  }

  private wz(y: number) {
    return this.size - 1 - y;
  }

  /** HUD-free area in CSS px (DESIGN §6). Measured from the live layout so code windows never cover the island. */
  private measureSafe(): Rect {
    const W = this.W;
    const H = this.H;
    const root = this.host.closest(".gw-root") ?? document.body;
    const hostRect = this.host.getBoundingClientRect();
    const rel = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { l: r.left - hostRect.left, t: r.top - hostRect.top, r: r.right - hostRect.left, b: r.bottom - hostRect.top, w: r.width, h: r.height };
    };
    const visible = (sel: string) => Array.from(root.querySelectorAll(sel)).map(rel).filter((r) => r.w > 0 && r.h > 0);
    if (this.menu) {
      const menu = visible(".gw-menu");
      const nav = visible(".px-nav");
      const navB = nav.length ? Math.max(...nav.map((r) => r.b)) : 0;
      if (W < 800) {
        const top = menu.length ? Math.min(...menu.map((m) => m.t)) : H;
        return { x0: 8, y0: Math.max(24, navB), x1: W - 8, y1: Math.max(H * 0.45, top - 16) };
      }
      const right = menu.length ? Math.max(...menu.map((m) => m.r)) : 0;
      return { x0: Math.min(W * 0.5, right + 32), y0: Math.max(40, navB + 8), x1: W - 24, y1: H - 24 };
    }
    const top = visible(".gw-top, .gw-items");
    const topB = top.length ? Math.max(...top.map((r) => r.b)) : 58;
    if (W < 800) {
      const wins = visible(".gw-win");
      const sheetTop = wins.length ? Math.min(...wins.map((r) => r.t)) : H * 0.6;
      const side = visible(".gw-objective, .gw-doc");
      const sideB = side.length ? Math.max(...side.map((r) => r.b)) : topB;
      const y0 = Math.min(Math.max(topB + 8, sideB + 6), sheetTop - 200);
      return { x0: 6, y0, x1: W - 6, y1: sheetTop - 8 };
    }
    // desktop: everything docked on the left (code windows, objective) pushes the safe rect right
    const left = visible(".gw-win, .gw-objective").filter((r) => r.l < W * 0.45);
    const leftR = left.length ? Math.max(...left.map((r) => r.r)) : 0;
    const x0 = Math.min(W * 0.5, leftR + 20);
    // the methods panel and the level-clear card dock on the right
    const right = visible(".gw-methods, .gw-clear").filter((r) => r.l > W * 0.5);
    const x1 = right.length ? Math.max(x0 + 240, Math.min(...right.map((r) => r.l)) - 20) : W - 20;
    return { x0, y0: topB + 10, x1, y1: H - 28 };
  }

  private rebuildTerrain(frame: DroneFrame) {
    const grid = frame.grid;
    const size = grid.length;
    const side = mazeSide(frame);
    this.size = size;
    this.ext = size / 2 + 0.4;
    this.maxDepth = 1.5 + Math.min(size, 10) * 0.42;
    this.center.set((size - 1) / 2, 0, (size - 1) / 2);
    const terr: WBox[] = [];
    const glow: WBox[] = [];
    const ext = this.ext;
    const center = this.center;
    const maxDepth = this.maxDepth;
    const C0 = Math.max(0.25, Math.ceil((ext * 2) / 28 / 0.25) * 0.25); // column size (LOD for very large farms)
    for (let gx = -ext; gx < ext - 1e-6; gx += C0) {
      for (let gz = -ext; gz < ext - 1e-6; gz += C0) {
        const cx = gx + C0 / 2;
        const cz = gz + C0 / 2;
        const sq = Math.max(Math.abs(cx), Math.abs(cz)) / ext;
        const ci = Math.hypot(cx, cz) / (ext * 1.25);
        const r = 0.6 * sq + 0.4 * ci;
        if (Math.abs(cx) > ext - C0 && Math.abs(cz) > ext - C0) continue; // rounded corners
        const X = center.x + gx;
        const Z = center.z + gz;
        const inTiles = Math.abs(cx) < size / 2 && Math.abs(cz) < size / 2;
        const top = inTiles ? -0.3 : -0.04 - (rnd(gx * 8, gz * 8, 1) > 0.7 ? U : 0);
        const n1 = rnd(Math.round(gx * 4), Math.round(gz * 4), 2);
        const depth = Math.max(0.5, maxDepth * Math.pow(Math.max(0, 1 - r), 0.75) + (n1 - 0.5) * 0.35);
        const bottom = -0.3 - depth;
        const wave = Math.sin(cx * 1.7 + cz * 0.9) * 0.06 + Math.sin(cz * 2.3) * 0.04;
        const bands: [number, number, string][] = [
          [top, -0.42 + wave, inTiles ? R.soil[0] : R.soil[3]],
          [-0.42 + wave, -0.72 + wave, R.soil[2]],
          [-0.72 + wave, -0.9 + wave, R.clay[1]],
          [-0.9 + wave, -1.2 + wave, R.rock[6]],
          [-1.2 + wave, -1.5 + wave, R.rock[5]],
          [-1.5 + wave, -1.62 + wave, R.clay[2]],
          [-1.62 + wave, -2.05 + wave, R.rock[4]],
          [-2.05 + wave, -2.6 + wave, R.rock[3]],
          [-2.6 + wave, -12, R.rock[2]],
        ];
        if (!inTiles) terr.push([X - C0 / 2, top - U * 1.5, Z - C0 / 2, C0, U * 1.5, C0, R.grass[Math.floor((gx + gz) * 4) & 1 ? 3 : 2]]);
        bands.forEach(([y1, y0, c]) => {
          const a = Math.max(y0, bottom);
          const b = Math.min(y1, inTiles || c !== R.soil[3] ? y1 : top - U * 1.5);
          if (b - a > 0.01) terr.push([X - C0 / 2, a, Z - C0 / 2, C0, b - a, C0, c]);
        });
        if (r > 0.45 && rnd(gx * 4, gz * 4, 5) > 0.93) glow.push([X - U, bottom + 0.15 + rnd(gx, gz, 6) * 0.3, Z - U, U * 2, U * 2, U * 2, rnd(gx, gz, 7) > 0.5 ? ACC.crystal : ACC.crystalL]);
        if (r < 0.35 && rnd(gx * 4, gz * 4, 8) > 0.86) {
          const l = U * (2 + rnd(gx, gz, 9) * 2);
          glow.push([X - U * 0.75, bottom - l, Z - U * 0.75, U * 1.5, l, U * 1.5, rnd(gx, gz, 10) > 0.5 ? ACC.crystal : ACC.crystalL]);
        }
        if (r > 0.7 && rnd(gx * 4, gz * 4, 11) > 0.8) {
          const len = 0.08 + rnd(gx, gz, 12) * 0.22;
          terr.push([X + (rnd(gx, gz, 13) - 0.5) * 0.15, -0.72 + wave - len, Z + (rnd(gx, gz, 14) - 0.5) * 0.15, U, len, U, rnd(gx, gz, 15) > 0.5 ? R.bark[3] : R.soil[3]]);
        }
        if (!inTiles) {
          const d = rnd(gx * 4, gz * 4, 16);
          if (d > 0.8) terr.push([X - U, top, Z - U, U * 2, U * (1 + Math.floor(rnd(gx, gz, 17) * 2)), U, R.grass[5]]);
          else if (d > 0.74) terr.push([X - U * 1.5, top, Z - U, U * 3, U * 2, U * 2.5, R.stone[2 + Math.floor(rnd(gx, gz, 18) * 2)]]);
          else if (d > 0.71) terr.push([X, top, Z, U, U * 2, U, rnd(gx, gz, 19) > 0.5 ? ACC.pale : ACC.bloom]);
          if ((cx < -ext + C0 || cz > ext - C0) && rnd(gx * 4, gz * 4, 20) > 0.72) {
            const len = U * (1 + Math.floor(rnd(gx, gz, 21) * 3));
            if (cx < -ext + C0) terr.push([X - C0 / 2 - U * 0.5, top - len, Z - U, U * 0.5, len, U * 2, R.grass[2]]);
            else terr.push([X - U, top - len, Z + C0 / 2, U * 2, len, U * 0.5, R.grass[2]]);
          }
        }
      }
    }
    // floating debris
    for (let i = 0; i < 5; i += 1) {
      const a = i * 1.37 + 0.4;
      const rr = ext * (0.75 + rnd(i, 1, 30) * 0.4);
      const y = -1.6 - rnd(i, 2, 30) * 1.4;
      const s0 = 0.12 + rnd(i, 3, 30) * 0.14;
      const X = center.x + Math.cos(a) * rr;
      const Z = center.z + Math.sin(a) * rr;
      terr.push([X, y, Z, s0, s0 * 0.8, s0, R.rock[4]], [X, y + s0 * 0.8, Z, s0, U, s0, R.grass[3]], [X + s0 * 0.25, y - s0 * 0.4, Z + s0 * 0.25, s0 * 0.5, s0 * 0.4, s0 * 0.5, R.rock[2]]);
    }
    // north marker: flat pale-stone "N" + arrow inlaid in the north rim (north = -z = up/away on screen)
    {
      const X = center.x - 0.2;
      const Z = center.z - ext + 0.06;
      const N = ["1...1.....1..", "11..1....111.", "1.1.1...1.1.1", "1..11.....1..", "1...1.....1.."];
      N.forEach((row, ry) => [...row].forEach((ch, rx) => {
        if (ch === "1") terr.push([X + U * rx * 1.15, -0.04, Z + U * ry * 1.15, U * 1.1, U * 0.5, U * 1.1, ACC.pale]);
      }));
    }
    // tiles
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const t = grid[y][x];
        const kind = groundKind(t, x, y, side);
        const Z = this.wz(y);
        put(terr, tileRecipe(kind, x * 7 + y * 13 + 3) as RBox[], x, Z);
        if (kind === "wet") for (let k = 0; k < 4; k += 1) glow.push([x - 0.4 + rnd(x, y, k + 20) * 0.75, U * 1.05, Z - 0.4 + rnd(x, y, k + 30) * 0.75, U * 2, U * 0.2, U, ACC.crystalL]);
      }
    }
    // maze walls between cells (canonical edge ids, each drawn once)
    if (frame.maze) {
      const done = new Set<string>();
      const T = 4 * U;
      Object.keys(frame.maze.walls).forEach((k) => {
        if (!frame.maze?.walls[k]) return;
        const [xs, ys, d] = k.split(",");
        const x = Number(xs);
        const y = Number(ys);
        const Z = this.wz(y);
        let id = "";
        let horiz = true;
        let ox = 0;
        let oz = 0;
        if (d === "North") { id = `h${x},${y + 1}`; horiz = true; ox = x - 0.5 - U; oz = Z - 0.5 - T / 2; }
        else if (d === "South") { id = `h${x},${y}`; horiz = true; ox = x - 0.5 - U; oz = Z + 0.5 - T / 2; }
        else if (d === "East") { id = `v${x + 1},${y}`; horiz = false; ox = x + 0.5 - T / 2; oz = Z - 0.5 - U; }
        else if (d === "West") { id = `v${x},${y}`; horiz = false; ox = x - 0.5 - T / 2; oz = Z - 0.5 - U; }
        else return;
        if (done.has(id)) return;
        done.add(id);
        (hedgeWall(18, x * 31 + y * 17 + d.length) as RBox[]).forEach(([a, b, c, w, h, dd, col]) => {
          if (horiz) terr.push([ox + a * U, b * U, oz + c * U, w * U, h * U, dd * U, col]);
          else terr.push([ox + c * U, b * U, oz + a * U, dd * U, h * U, w * U, col]);
        });
      });
      const tx = frame.maze.treasure.x;
      const tz = this.wz(frame.maze.treasure.y);
      for (let k = 0; k < 7; k += 1) glow.push([tx - 0.35 + rnd(k, 1, 1) * 0.7, 0.55 + rnd(k, 2, 1) * 1.1, tz - 0.35 + rnd(k, 3, 1) * 0.7, U, U, U, k % 2 ? R.gold[4] : R.gold[3]]);
    }
    if (this.terrain) { this.scene.remove(this.terrain); this.terrain.dispose(); }
    if (this.glow) { this.scene.remove(this.glow); this.glow.dispose(); }
    this.terrain = pack(terr, this.terrainMat);
    this.glow = pack(glow, this.basic, false, false);
    this.scene.add(this.terrain, this.glow);
    if (this.beam) { this.scene.remove(this.beam); this.beam.geometry.dispose(); this.beam = null; }
    if (frame.maze && grid[frame.maze.treasure.y]?.[frame.maze.treasure.x]?.entity === "Treasure") {
      this.beam = new Mesh(
        new CylinderGeometry(0.05, 0.16, 2.2, 6, 1, true),
        new MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.42, depthWrite: false }),
      );
      this.beam.position.set(frame.maze.treasure.x, 1.6, this.wz(frame.maze.treasure.y));
      this.scene.add(this.beam);
    }
    // lights wrap the island
    this.key.position.copy(center).add(new Vector3(-7, 9.5, -2.5));
    this.key.target.position.copy(center);
    this.key.target.updateMatrixWorld();
    Object.assign(this.key.shadow.camera, { left: -ext - 1, right: ext + 1, top: ext + 2, bottom: -ext - 3, near: 1, far: 40 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.fill.position.copy(center).add(new Vector3(6, 2, 7));
    this.shadowDirty = true;
    this.lastMeasure = -10;
    this.maxCalls = 0;
  }

  private rebuildCrops(frame: DroneFrame, terrainCount: number) {
    const grid = frame.grid;
    const size = grid.length;
    const merged = frame.maze ? { giant: new Set<string>(), groups: [] as [number, number][][] } : mergedPumpkins(grid);
    const build = (lod: boolean) => {
      const ranges = new Map<string, { start: number; boxes: WBox[] }>();
      const all: WBox[] = [];
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const key = `${x},${y}`;
          if (merged.giant.has(key)) continue;
          const t = grid[y][x];
          if (t.entity === "Hedge") continue;
          const boxes: WBox[] = [];
          put(boxes, cropRecipe(t, x * 7 + y * 13 + 3, lod), x, this.wz(y));
          ranges.set(key, { start: all.length, boxes });
          all.push(...boxes);
        }
      }
      merged.groups.forEach((g) => {
        const xs = g.map((p) => p[0]);
        const ys = g.map((p) => p[1]);
        const n = Math.max(...xs) - Math.min(...xs) + 1;
        const boxes: WBox[] = [];
        put(boxes, giantPumpkin(Math.min(n, 4)) as RBox[], Math.min(...xs), this.wz(Math.max(...ys)));
        const k = `G${Math.min(...xs)},${Math.min(...ys)}`;
        ranges.set(k, { start: all.length, boxes });
        all.push(...boxes);
      });
      // dinosaur tail and apple (DESIGN §4.4)
      (frame.tail ?? []).forEach((p, i) => all.push([p.x - 0.25, 0.02, this.wz(p.y) - 0.25, 0.5, 0.42, 0.5, i % 2 ? R.leaf[3] : R.leaf[5]]));
      if (frame.apple) all.push([frame.apple.x - 0.12, 0.02, this.wz(frame.apple.y) - 0.12, 0.24, 0.24, 0.24, "#d4541c"], [frame.apple.x - 0.03, 0.26, this.wz(frame.apple.y) - 0.03, 0.06, 0.08, 0.06, R.leaf[4]]);
      return { all, ranges };
    };
    let res = build(this.lod);
    if (!this.lod && terrainCount + res.all.length > SOFT_BUDGET) {
      this.lod = true; // pumpkin-level LOD (2 u voxels)
      res = build(true);
    }
    const cap = Math.max(0, BUDGET - terrainCount - 200);
    const list = res.all.length > cap ? res.all.filter((b, i) => b[3] * b[4] * b[5] > 1e-4 || i % 2 === 0).slice(0, cap) : res.all;
    list.forEach((b, i) => {
      writeBox(this.crops, i, b);
      this.crops.setColorAt(i, tmpColor.set(b[6]));
    });
    this.cropTotal = list.length;
    this.crops.count = list.length;
    this.crops.instanceMatrix.needsUpdate = true;
    if (this.crops.instanceColor) this.crops.instanceColor.needsUpdate = true;
    this.ranges = res.ranges;
    this.shadowDirty = true;
  }

  private hoverFor(frame: DroneFrame) {
    if (frame.maze) return 1.3;
    const t = frame.grid[frame.drone.y]?.[frame.drone.x];
    if (!t) return 1.1;
    const st = stageOf(t);
    if (t.entity === "Tree") return [0.9, 1.35, 1.75][st];
    if (t.entity === "Pumpkin" || t.entity === "Dead_Pumpkin") return 1.05;
    if (t.entity === "Cactus") return 0.75 + (6 + (t.extra ?? 0) * 1.3) * U;
    if (t.entity === "Sunflower" && st === 2) return 0.75 + (16 + Math.max(0, (t.extra ?? 11) - 7)) * U;
    if (!t.entity || t.entity === "Grass") return [0.8, 1.05, 1.42][st];
    return 1.0;
  }

  private snapshotFade() {
    const ctx = this.fade.getContext("2d");
    if (!ctx) return;
    this.renderer.render(this.scene, this.cam); // current (old) state into the drawing buffer
    ctx.clearRect(0, 0, this.fade.width, this.fade.height);
    ctx.drawImage(this.renderer.domElement, 0, 0, this.fade.width, this.fade.height);
    this.fade.style.transition = "none";
    this.fade.style.opacity = "1";
    void this.fade.offsetWidth;
    this.fade.style.transition = "opacity 220ms linear";
    this.fade.style.opacity = "0";
  }

  private applyFrame(frame: DroneFrame, t: number) {
    const prev = this.frame;
    const calm = reducedMotion();
    if (calm && prev) this.snapshotFade();
    this.prev = prev;
    this.frame = frame;
    // interval between frames (for tween length)
    if (this.lastFrameAt) this.interval = MathUtils.clamp(this.interval * 0.7 + (t - this.lastFrameAt) * 0.3, 0.03, 0.6);
    this.lastFrameAt = t;

    const side = mazeSide(frame);
    const grid = frame.grid;
    const tSig = `${grid.length}|${side}|${frame.maze ? `${frame.maze.treasure.x},${frame.maze.treasure.y},${Object.keys(frame.maze.walls).length}` : ""}|${grid
      .map((row, y) => row.map((c, x) => groundKind(c, x, y, side)[0]).join(""))
      .join("/")}|${frame.maze && grid[frame.maze.treasure.y]?.[frame.maze.treasure.x]?.entity === "Treasure" ? "T" : ""}`;
    if (tSig !== this.terrainSig) {
      if (grid.length !== this.size) this.lod = false;
      this.terrainSig = tSig;
      this.rebuildTerrain(frame);
      this.cropsSig = "";
    }
    const cSig = grid.map((row) => row.map(cropSig).join(",")).join("/") + `|${(frame.tail ?? []).map((p) => `${p.x}.${p.y}`).join(";")}|${frame.apple ? `${frame.apple.x}.${frame.apple.y}` : ""}`;
    if (cSig !== this.cropsSig) {
      // animation hooks: grow pops + harvest ghosts/bursts
      if (prev && prev.grid.length === grid.length && !calm) {
        grid.forEach((row, y) => row.forEach((c, x) => {
          const o = prev.grid[y]?.[x];
          if (!o) return;
          const was = cropSig(o);
          const is = cropSig(c);
          if (was === is) return;
          const harvested = (frame.action === "harvest" && frame.drone.x === x && frame.drone.y === y) || (o.entity && !c.entity) || (stageOf(o) === 2 && stageOf(c) === 0 && o.entity === c.entity);
          const old = this.ranges.get(`${x},${y}`);
          if (harvested && old) {
            this.ghosts.push({ boxes: old.boxes, t0: t, cx: x, cz: this.wz(y) });
            this.burst(x, this.wz(y), burstColors(o.entity), 18, t);
          } else if (c.entity || stageOf(c) > stageOf(o)) {
            this.pops.set(`${x},${y}`, t);
          }
        }));
      }
      this.cropsSig = cSig;
      this.rebuildCrops(frame, this.terrain?.count ?? 0);
    }
    // a harvest that leaves the same crop stage (grass regrows to "ripe" at once) still reads as a cut: burst + regrow pop
    if (prev && !calm && frame.action === "harvest" && frame.ok && frame !== prev) {
      const key = `${frame.drone.x},${frame.drone.y}`;
      const o = prev.grid[frame.drone.y]?.[frame.drone.x];
      const c = frame.grid[frame.drone.y]?.[frame.drone.x];
      if (o && c && cropSig(o) === cropSig(c)) {
        this.burst(frame.drone.x, this.wz(frame.drone.y), burstColors(o.entity), 18, t);
        this.pops.set(key, t);
      }
    }
    // inventory gains fly to the counter
    if (prev && this.onFly && !calm) {
      const inv = frame.inventory || {};
      const pinv = prev.inventory || {};
      Object.keys(inv).forEach((k) => {
        if ((inv[k] ?? 0) > (pinv[k] ?? 0)) {
          const p = new Vector3(frame.drone.x, 0.9, this.wz(frame.drone.y)).project(this.cam);
          this.onFly?.(k, { x: ((p.x + 1) / 2) * this.W, y: ((1 - p.y) / 2) * this.H });
        }
      });
    }
    // level complete: confetti + camera orbit
    if (frame.won && prev && !prev.won && !calm) {
      this.orbitT0 = t;
      this.confetti(t);
    }
    // drone move tween
    const target = new Vector3(frame.drone.x, this.hoverFor(frame), this.wz(frame.drone.y));
    const cur = this.dronePos(t);
    const jump = prev ? Math.abs(frame.drone.x - prev.drone.x) + Math.abs(frame.drone.y - prev.drone.y) > 1.5 : true;
    if (!prev || calm || jump || prev.grid.length !== grid.length) {
      this.droneFrom.copy(target);
      this.droneTo.copy(target);
      this.droneT0 = t;
      this.dir = { x: 0, z: 0 };
    } else {
      this.droneFrom.copy(cur);
      this.droneTo.copy(target);
      this.droneT0 = t;
      this.droneDur = MathUtils.clamp(this.interval * 0.85, 0.08, 0.32);
      const dx = target.x - cur.x;
      const dz = target.z - cur.z;
      const len = Math.hypot(dx, dz);
      this.dir = len > 0.05 ? { x: dx / len, z: dz / len } : { x: 0, z: 0 };
    }
    this.hover = target.y;
  }

  private dronePos(t: number) {
    const p = MathUtils.clamp((t - this.droneT0) / this.droneDur, 0, 1);
    const e = easeInOutCubic(p);
    return new Vector3().lerpVectors(this.droneFrom, this.droneTo, e);
  }

  private burst(x: number, z: number, colors: string[], n: number, t: number) {
    for (let i = 0; i < n; i += 1) {
      const a = rnd(i, Math.floor(t * 100), 2) * Math.PI * 2;
      const sp = 0.5 + rnd(i, 7, 3) * 0.9;
      this.particles.push({ x, y: 0.5, z, vx: Math.cos(a) * sp, vy: 1.6 + rnd(i, 3, 4) * 1.0, vz: Math.sin(a) * sp, t0: t, life: 0.6, size: U * (1.4 + (i % 3 === 0 ? 1 : 0)), color: colors[i % colors.length], drag: 0 });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  private confetti(t: number) {
    const cols = [ACC.led, "#e6c15a", ACC.orange, ACC.lens, ACC.pale, "#ffb03a"];
    for (let i = 0; i < 140; i += 1) {
      const a = rnd(i, 11, 5) * Math.PI * 2;
      const sp = 0.6 + rnd(i, 12, 5) * this.ext * 0.9;
      this.particles.push({
        x: this.center.x + (rnd(i, 13, 5) - 0.5) * this.ext,
        y: 0.6,
        z: this.center.z + (rnd(i, 14, 5) - 0.5) * this.ext,
        vx: Math.cos(a) * sp,
        vy: 3 + rnd(i, 15, 5) * 2.5,
        vz: Math.sin(a) * sp,
        t0: t + rnd(i, 16, 5) * 0.35,
        life: 2.2,
        size: U * (1.5 + (i % 3)),
        color: cols[i % cols.length],
        drag: 1.4,
      });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  private spin(t: number) {
    (DRONE.motors as [number, number, number, string][]).forEach(([x, y, z], i) => {
      for (let k = 0; k < 2; k += 1) {
        dummy.position.set(x * U, (y + 3.6) * U, z * U);
        dummy.rotation.set(0, t * (i % 2 ? -1 : 1) + k * Math.PI / 2, 0);
        dummy.scale.set(DRONE.rotorR * 2 * U * 0.95, 0.25 * U, 0.9 * U);
        dummy.updateMatrix();
        this.blades.setMatrixAt(i * 2 + k, dummy.matrix);
      }
    });
    this.blades.instanceMatrix.needsUpdate = true;
  }

  private fitCamera(t: number) {
    const calm = reducedMotion();
    if (t - this.lastMeasure > 0.4) {
      this.lastMeasure = t;
      const s = this.measureSafe();
      const d = Math.abs(s.x0 - this.safe.x0) + Math.abs(s.y0 - this.safe.y0) + Math.abs(s.x1 - this.safe.x1) + Math.abs(s.y1 - this.safe.y1);
      if (d > 6) {
        const first = this.safeShown.x1 <= 1;
        this.safeFrom = first ? s : { ...this.safeShown };
        this.safe = s;
        this.safeT0 = first || calm ? -10 : t;
      }
    }
    const ps = MathUtils.clamp((t - this.safeT0) / 0.28, 0, 1);
    const es = easeOutCubic(ps);
    const lerp = (a: number, b: number) => a + (b - a) * es;
    this.safeShown = { x0: lerp(this.safeFrom.x0, this.safe.x0), y0: lerp(this.safeFrom.y0, this.safe.y0), x1: lerp(this.safeFrom.x1, this.safe.x1), y1: lerp(this.safeFrom.y1, this.safe.y1) };

    // yaw: 90° steps tween 450 ms; level-complete orbit adds one slow turn
    const py = calm ? 1 : MathUtils.clamp((t - this.yawT0) / 0.45, 0, 1);
    let yaw = this.yawFrom + (this.yaw - this.yawFrom) * easeInOutCubic(py);
    const po = (t - this.orbitT0) / 3.2;
    if (po > 0 && po < 1 && !calm) yaw += easeInOutCubic(po) * Math.PI * 2;
    this.yawShown = yaw;
    const el = ((this.W < 800 ? 35 : 32) * Math.PI) / 180;
    const c = this.center;
    const dir = new Vector3(Math.cos(el) * Math.sin(yaw), Math.sin(el), Math.cos(el) * Math.cos(yaw));
    this.cam.position.copy(c).addScaledVector(dir, 60);
    this.cam.lookAt(c);
    this.cam.updateMatrixWorld();
    const ext = this.ext;
    const yLo = -(0.3 + this.maxDepth * 0.95);
    const yHi = this.frame?.maze ? 1.0 : 1.5;
    const inv = this.cam.matrixWorldInverse;
    const pts = [new Vector3(c.x, yLo, c.z).applyMatrix4(inv)];
    for (const x of [-ext, ext]) for (const y of [-1.0, yHi]) for (const z of [-ext, ext]) pts.push(new Vector3(c.x + x, y, c.z + z).applyMatrix4(inv));
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const bx0 = Math.min(...xs);
    const bx1 = Math.max(...xs);
    const by0 = Math.min(...ys);
    const by1 = Math.max(...ys);
    const safe = this.safeShown;
    const sw = Math.max(80, safe.x1 - safe.x0);
    const sh = Math.max(80, safe.y1 - safe.y0);
    const s = Math.max((bx1 - bx0) / sw, (by1 - by0) / sh);
    const sx = (safe.x0 + safe.x1) / 2;
    const sy = (safe.y0 + safe.y1) / 2;
    const vx = (bx0 + bx1) / 2;
    const vy = (by0 + by1) / 2;
    this.cam.left = vx - sx * s;
    this.cam.right = this.cam.left + this.W * s;
    this.cam.top = vy + sy * s;
    this.cam.bottom = this.cam.top - this.H * s;
    this.cam.updateProjectionMatrix();
    // halo behind the island
    const p = c.clone().setY(-0.4).project(this.cam);
    this.halo.style.left = `${((p.x + 1) / 2) * this.W}px`;
    this.halo.style.top = `${((1 - p.y) / 2) * this.H}px`;
    this.halo.style.transform = `translate(-50%, -50%) scale(${(sw / 900) * 1.25})`;
  }

  private tick = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden) return;
    const t = this.now();
    const calm = reducedMotion();
    if (this.pending) {
      const f = this.pending;
      this.pending = null;
      this.applyFrame(f, t);
    }
    if (!this.frame) return;
    this.fitCamera(t);

    // crop pops (grow) and harvest ghosts
    if (this.pops.size || this.ghosts.length) {
      this.pops.forEach((t0, key) => {
        const r = this.ranges.get(key);
        const p = (t - t0) / 0.32;
        if (!r || p >= 1) {
          if (r) r.boxes.forEach((b, i) => { if (r.start + i < this.cropTotal) writeBox(this.crops, r.start + i, b); });
          this.pops.delete(key);
          return;
        }
        const k = 0.3 + 0.7 * easeOutBack(Math.max(0, p));
        r.boxes.forEach((b, i) => { if (r.start + i < this.cropTotal) writeBox(this.crops, r.start + i, b, k, 0); });
      });
      this.ghosts = this.ghosts.filter((g) => t - g.t0 < 0.15);
      let n = this.cropTotal;
      const room = BUDGET + 1200 - n;
      for (const g of this.ghosts) {
        const p = (t - g.t0) / 0.15;
        const k = 1 - p;
        for (const b of g.boxes) {
          if (n - this.cropTotal >= room) break;
          writeBox(this.crops, n, b, k, 0, 1 + 0.12 * p, g.cx, g.cz);
          this.crops.setColorAt(n, tmpColor.set(b[6]));
          n += 1;
        }
      }
      this.crops.count = n;
      this.crops.instanceMatrix.needsUpdate = true;
      if (this.crops.instanceColor) this.crops.instanceColor.needsUpdate = true;
      this.shadowDirty = true;
    } else if (this.crops.count !== this.cropTotal) {
      this.crops.count = this.cropTotal;
    }

    // particles (harvest burst, confetti)
    this.particles = this.particles.filter((q) => t - q.t0 < q.life);
    let pc = 0;
    for (const q of this.particles) {
      const a = t - q.t0;
      if (a < 0) continue;
      const p = a / q.life;
      const tt = q.drag ? (1 - Math.exp(-q.drag * a)) / q.drag : a;
      const g = q.drag ? 1.2 : 4.5;
      const s = q.size * (p > 0.7 ? (1 - p) / 0.3 : 1);
      writeBox(this.parts, pc, [q.x + q.vx * tt * 0.62 - s / 2, q.y + q.vy * tt * 0.62 - g * a * a * (q.drag ? 0.35 : 0.38), q.z + q.vz * tt * 0.62 - s / 2, s, s, s, q.color, q.drag ? a * 6 : 0]);
      this.parts.setColorAt(pc, tmpColor.set(q.color));
      pc += 1;
      if (pc >= 400) break;
    }
    this.parts.count = pc;
    this.parts.visible = pc > 0;
    this.parts.instanceMatrix.needsUpdate = true;
    if (this.parts.instanceColor) this.parts.instanceColor.needsUpdate = true;

    // drone: tween, bob, tilt (≤ 15°), alarm shake, rotor spin
    const pos = this.dronePos(t);
    const pm = MathUtils.clamp((t - this.droneT0) / this.droneDur, 0, 1);
    const lean = calm ? 0 : Math.sin(Math.PI * pm) * 0.26;
    const bob = calm ? 0 : Math.sin(t * 2.4) * 0.025;
    const shakeOn = this.alarm && !calm && t - this.alarmT0 < 0.5;
    const shake = shakeOn ? Math.sin(t * 60) * 0.04 * (1 - (t - this.alarmT0) / 0.5) : 0;
    this.drone.position.set(pos.x + shake, pos.y + bob, pos.z);
    this.tilt.rotation.set(this.dir.z * lean, 0, -this.dir.x * lean);
    if (!calm) this.spin(t * (this.running || pm < 1 ? 42 : 20));
    const k = MathUtils.clamp(1.25 - pos.y * 0.25, 0.6, 1.1);
    this.shadow.position.set(pos.x, 0.06, pos.z);
    this.shadow.scale.set(1.15 * k, 1.15 * k, 1);
    (this.shadow.material as MeshBasicMaterial).opacity = 0.5 * k * (this.frame.won ? 0.6 : 1);
    this.reticle.position.set(this.droneTo.x, U * 1.2, this.droneTo.z);
    this.reticleMat.color.set(this.alarm || this.frame.ok === false ? "#d4541c" : ACC.led);
    this.reticleMat.opacity = calm ? 0.85 : 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 1.2));
    if (this.beam) {
      this.beam.scale.y = calm ? 1 : 1 + Math.sin(t * 5) * 0.09;
    }
    if (this.shadowDirty) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
    }
    this.renderer.render(this.scene, this.cam);
    const after = typeof window !== "undefined" ? (window as unknown as { __afterFarmRender?: () => void }).__afterFarmRender : undefined;
    after?.();
    this.maxCalls = Math.max(this.maxCalls, this.renderer.info.render.calls);
    const stage = this.host;
    stage.setAttribute("data-draws", String(this.maxCalls));
    stage.setAttribute("data-instances", String(this.instanceCount()));
    stage.setAttribute("data-lod", this.lod ? "1" : "0");
  };
}
