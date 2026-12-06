// Drone farm voxel recipes — v2 ("premium" pass).
// Units: 1 u = 1/16 tile. Box = [x, y, z, w, h, d, colour] in u, origin = tile corner (x,z 0..16), y = 0 is the tile's top surface.
// Lighting convention (hand-painted shading on top of real lights): key light from the WEST and above, so -x / +y faces are light,
// +z (south) faces mid, undersides dark. World +z = south, -z = north. Camera sits south-west, so north is up-left and east is up-right on screen.
// Every colour comes from a 4-6 step ramp below; the renderer adds ±5 % per-voxel value noise on a world-space 1/16 grid,
// so merged boxes still read as individual voxels.

export const R = {
  grass:   ["#1f4d2b", "#2f6b3a", "#3d8f4e", "#4f9f52", "#5fae5a", "#8fd06a"],
  soil:    ["#2e1d12", "#3b2617", "#4a3220", "#6b4a2e", "#8a5e38", "#a87747"],
  wet:     ["#1c130c", "#241810", "#2e1f14", "#3d2a1b", "#4f3622"],
  sand:    ["#7a5c36", "#9c7a4a", "#b8925a", "#d1ad72", "#e3c58d"],
  rock:    ["#1a2236", "#232e48", "#2e3b58", "#3a4866", "#4b5a7a", "#63739a", "#8291b4"],
  clay:    ["#4e2f1c", "#64402a", "#7a5236"],
  stone:   ["#3a4560", "#4b5a74", "#6c7a90", "#8a96a8", "#a9b4c4"],
  wheat:   ["#6e4f17", "#9a7222", "#c99a34", "#e6c15a", "#f2d27a", "#fff1b0"],
  stalk:   ["#6b6a24", "#8f8a34", "#b5a24a", "#cdb35e"],
  leaf:    ["#163a20", "#1f4d2b", "#2a6436", "#3a8045", "#55a352", "#7dce4a", "#a6e07a"],
  bark:    ["#2e1d12", "#3b2617", "#5a3a20", "#6b4a2e", "#8a5e38"],
  carrot:  ["#8a2c0c", "#c2481a", "#e86a22", "#ff8a2a", "#ffb066"],
  pump:    ["#5a2409", "#8a3e12", "#b8561a", "#d86c1c", "#e8801c", "#ffa646", "#ffc27a"],
  pumpG:   ["#4a5a1c", "#6b7f2a", "#8fa23c", "#b8b84a"],
  dead:    ["#2f2c26", "#3f3b33", "#4b473d", "#5e594d", "#6f6a5c"],
  cactus:  ["#163f26", "#1f5232", "#2a6b3c", "#3f9a5c", "#62bd7c", "#9fe0a8"],
  petal:   ["#9a6a18", "#c99a34", "#e6c15a", "#ffd76a", "#fff1b0"],
  hedge:   ["#123018", "#1b4425", "#245c30", "#2f6b3a", "#3d8f4e", "#55a352", "#7dce4a"],
  wood:    ["#3b2617", "#5a3a20", "#8a5a32", "#a87747"],
  metal:   ["#2a3346", "#4b5a74", "#8393a8", "#c5d0dc"],
  gold:    ["#7a5612", "#b8872a", "#e6c15a", "#ffe08a", "#fff6c8"],
};
export const ACC = { white: "#eef2f5", white2: "#d6dde6", grey: "#c5d0dc", slate: "#4b5a74", slate2: "#6c7a90", navy: "#10182a", glass: "#1d2c4a",
  lens: "#3aa0d8", glint: "#e9f7ff", orange: "#ff4d1c", orange2: "#ff7a3d", led: "#7dce4a", motor: "#2a3346", skid: "#8393a8", flower: "#ff4d1c", flowerL: "#ff8a5c", spine: "#eef5e0", pale: "#d7e7c8", crystal: "#3aa0d8", crystalL: "#9fdcff", pebble: "#8a96a8", bloom: "#ffd76a" };

export function rnd(a, b = 0, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 1274126177) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const L = (() => { const v = [-0.62, 0.74, -0.26]; const n = Math.hypot(...v); return v.map((x) => x / n); })();

// Voxelise an ellipsoid shell, shade it by the key-light direction, merge equal-colour runs along x.
// opts.ribs = n vertical grooves, opts.cut(y) to flatten, opts.step = voxel size in u.
export function blob(cx, cy, cz, rx, ry, rz, ramp, opts = {}) {
  const step = opts.step || 1, out = [], seed = opts.seed || 1;
  const k = (x, y, z) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, dz = (z - cz) / rz;
    let r = dx * dx + dy * dy + dz * dz;
    if (opts.ribs) { const a = Math.atan2(dz, dx); r /= (1 + 0.07 * Math.cos(a * opts.ribs)) ** 2; }
    if (opts.lumpy) r *= 1 + (rnd(Math.floor(x / 2), Math.floor(y / 2) + seed, Math.floor(z / 2)) - 0.5) * opts.lumpy;
    return r;
  };
  const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1), y0 = Math.max(opts.floor ?? -99, Math.floor(cy - ry - 1)), y1 = Math.ceil(cy + ry + 1), z0 = Math.floor(cz - rz - 1), z1 = Math.ceil(cz + rz + 1);
  for (let y = y0; y < y1; y += step) for (let z = z0; z < z1; z += step) {
    let run = null;
    for (let x = x0; x < x1; x += step) {
      const px = x + step / 2, py = y + step / 2, pz = z + step / 2;
      const inside = k(px, py, pz) <= 1;
      const shell = inside && [[step, 0, 0], [-step, 0, 0], [0, step, 0], [0, -step, 0], [0, 0, step], [0, 0, -step]].some(([a, b, c]) => k(px + a, py + b, pz + c) > 1 || (opts.floor !== undefined && py + b < opts.floor));
      let col = null;
      if (shell) {
        const n = [(px - cx) / rx, (py - cy) / ry, (pz - cz) / rz]; const m = Math.hypot(...n) || 1;
        let s = (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / m; // -1..1
        s = s * 0.5 + 0.5 + (rnd(x, y + seed, z) - 0.5) * 0.08;
        let i = Math.max(0, Math.min(ramp.length - 1, Math.floor(s * ramp.length)));
        if (opts.ribs) { const a = Math.atan2(pz - cz, px - cx); if (Math.cos(a * opts.ribs) < -0.82) i = Math.max(0, i - 2); }
        col = ramp[i];
        if (opts.cullDown && n[1] / m < -0.3) col = null; // underside sits in its own shadow on the soil: never seen
      }
      if (col && run && run[6] === col) run[3] += step;
      else { if (run) out.push(run); run = col ? [x, y, z, step, step, step, col] : null; }
    }
    if (run) out.push(run);
  }
  return out;
}

/* ---------------- ground ---------------- */
// Tile block: 15x15 top (1 u groove), 6 u deep. kind: grass | soil | wet | sand | path
export function tile(kind, s) {
  const o = [];
  const side = kind === "sand" ? R.sand[1] : kind === "wet" ? R.wet[2] : R.soil[2];
  o.push([0.5, -6, 0.5, 15, 5, 15, side]);
  o.push([0.5, -6, 0.5, 15, 1.5, 15, R.soil[1]]); // dark foot band
  if (kind === "grass") {
    o.push([0.5, -1, 0.5, 15, 1.25, 15, R.grass[3]]);
    for (let i = 0; i < 22; i += 1) { const x = 1 + Math.floor(rnd(s, i, 1) * 14), z = 1 + Math.floor(rnd(s, i, 2) * 14); o.push([x, 0.25, z, 1, rnd(s, i, 3) > 0.7 ? 1 : 0.5, 1, R.grass[rnd(s, i, 4) > 0.5 ? 4 : 2]]); }
    for (let i = 0; i < 2; i += 1) if (rnd(s, i, 9) > 0.55) o.push([2 + Math.floor(rnd(s, i, 7) * 12), 0.25, 2 + Math.floor(rnd(s, i, 8) * 12), 1, 1, 1, i ? ACC.pale : ACC.bloom]);
    // grass lip drips over the two camera-facing sides (west -x, south +z)
    for (let i = 0; i < 5; i += 1) { const z = 1 + Math.floor(rnd(s, i, 11) * 13); o.push([0.3, -1 - Math.floor(rnd(s, i, 12) * 2) - 1, z, 0.5, 1 + Math.floor(rnd(s, i, 12) * 2) + 1, 1 + Math.floor(rnd(s, i, 13) * 2), R.grass[2]]); }
    for (let i = 0; i < 5; i += 1) { const x = 1 + Math.floor(rnd(s, i, 14) * 13); o.push([x, -1 - Math.floor(rnd(s, i, 15) * 2) - 1, 15.2, 1 + Math.floor(rnd(s, i, 16) * 2), 1 + Math.floor(rnd(s, i, 15) * 2) + 1, 0.5, R.grass[2]]); }
  } else if (kind === "soil" || kind === "wet" || kind === "sand") {
    const r = kind === "sand" ? R.sand : kind === "wet" ? R.wet : R.soil;
    const lo = kind === "sand" ? 1 : 2, hi = kind === "sand" ? 3 : 4;
    o.push([0.5, -1, 0.5, 15, 1, 15, r[lo]]);
    // grass rim (1.5 u) around tilled ground
    if (kind !== "sand") {
      o.push([0.5, -1, 0.5, 15, 1.3, 1.5, R.grass[3]], [0.5, -1, 14, 15, 1.3, 1.5, R.grass[3]], [0.5, -1, 2, 1.5, 1.3, 12, R.grass[3]], [14, -1, 2, 1.5, 1.3, 12, R.grass[3]]);
      for (let i = 0; i < 6; i += 1) o.push([0.5 + Math.floor(rnd(s, i, 21) * 14), 0.3, rnd(s, i, 22) > 0.5 ? 0.5 : 14.5, 1, 0.6, 1, R.grass[4]]);
    }
    // furrows: 4 raised ridges east-west, trench between
    for (let k = 0; k < 4; k += 1) { const z = 2.5 + k * 3; o.push([2.5, 0, z, 11, 1, 1.6, r[hi]], [2.5, 0, z + 1.6, 11, 0.4, 0.6, r[hi - 1]]); }
    for (let i = 0; i < 4; i += 1) o.push([3 + Math.floor(rnd(s, i, 31) * 10), 1, 2.5 + Math.floor(rnd(s, i, 32) * 4) * 3, 1, 0.5, 1, r[hi + 1] || r[hi]]);
    if (kind === "sand") for (let i = 0; i < 3; i += 1) o.push([2 + Math.floor(rnd(s, i, 41) * 12), 0, 1 + Math.floor(rnd(s, i, 42) * 14), 1.5, 1, 1.5, ACC.pebble]);
  } else if (kind === "path") {
    o.push([0.5, -1, 0.5, 15, 1, 15, R.stone[0]]); // mortar
    const stones = [[1, 1, 6, 5], [8, 1, 7, 4], [1, 7, 4, 4], [6, 6, 5, 5], [12, 6, 3, 5], [1, 12, 6, 3], [8, 12, 7, 3]];
    stones.forEach(([x, z, w, d], i) => o.push([x, 0, z, w, 0.75 + rnd(s, i, 51) * 0.5, d, R.stone[1 + Math.floor(rnd(s, i, 52) * 4)]]));
    for (let i = 0; i < 3; i += 1) o.push([1 + Math.floor(rnd(s, i, 53) * 14), 0, 1 + Math.floor(rnd(s, i, 54) * 14), 1, 1, 1, R.grass[3]]);
  }
  return o;
}

/* ---------------- crops ---------------- */
function stalkClump(o, cx, cz, n, s, stage) {
  for (let i = 0; i < n; i += 1) {
    const x = cx + Math.floor(rnd(s, i, 61) * 4) - 1, z = cz + Math.floor(rnd(s, i, 62) * 4) - 1;
    if (stage === 0) { o.push([x, 0, z, 1, 1 + Math.floor(rnd(s, i, 63) * 2), 1, R.grass[3 + (i % 2)]]); continue; }
    if (stage === 1) { const h = 3 + Math.floor(rnd(s, i, 63) * 3); o.push([x, 0, z, 1, h, 1, R.leaf[3 + (i % 2)]]); o.push([x, h, z, 1, 1, 1, i % 3 ? R.leaf[5] : R.stalk[3]]); continue; }
    const h = 3 + Math.floor(rnd(s, i, 63) * 4), lean = rnd(s, i, 64) > 0.6 ? 1 : 0;
    o.push([x, 0, z, 1, h, 1, R.stalk[2 + (i % 2)]]);
    if (rnd(s, i, 65) > 0.5) o.push([x - 1, Math.floor(h * 0.45), z, 1, 1, 1, R.stalk[1]]);
    const ex = x + lean;
    // ear: 2 wide, 4 tall, kernel shading, pale awn on top
    o.push([ex, h, z, 1, 4, 1, R.wheat[3]], [ex + 1, h, z, 1, 4, 1, R.wheat[2]], [ex, h, z + 1, 1, 3, 1, R.wheat[1]]);
    o.push([ex, h + 1, z - 0.4, 1, 1, 0.4, R.wheat[4]], [ex - 0.4, h + 2, z, 0.4, 1, 1, R.wheat[4]], [ex, h + 4, z, 1, 1, 1, R.wheat[4]], [ex + (i % 2), h + 5, z, 1, 1, 1, R.wheat[5]]);
  }
}
// Hay / grass (engine "Grass" or empty grassland): tufts -> green blades -> golden wheat sheaves
export function hay(stage, s) {
  const o = [];
  const clumps = [[3, 3], [8, 2], [13, 4], [4, 8], [9, 8], [13, 10], [3, 13], [8, 13], [12, 14]];
  clumps.forEach(([x, z], i) => stalkClump(o, x, z, stage === 2 ? 4 : 4, s * 31 + i, stage));
  return o;
}
// Bush (engine "Bush"): low rounded shrub with blossoms
export function bush(stage, s) {
  const r = [3.5, 5, 6.2][stage];
  const o = blob(8, r * 0.75, 8, r, r * 0.8, r, R.leaf.slice(1, 7), { floor: 0, lumpy: 0.5, seed: s });
  if (stage === 2) for (let i = 0; i < 5; i += 1) o.push([4 + Math.floor(rnd(s, i, 71) * 8), 4 + Math.floor(rnd(s, i, 72) * 4), 3 + Math.floor(rnd(s, i, 73) * 3), 1, 1, 1, i % 2 ? ACC.pale : ACC.bloom]);
  return o;
}
// Tree (engine "Tree"): sapling -> young -> full: flared trunk, two-tier canopy, dark underside
export function tree(stage, s) {
  const o = [];
  if (stage === 0) {
    o.push([7, 0, 7, 2, 5, 2, R.bark[3]], [7, 0, 7, 1, 5, 1, R.bark[4]]);
    return o.concat(blob(8, 7, 8, 3.2, 2.6, 3.2, R.leaf.slice(2, 7), { seed: s }));
  }
  const th = stage === 1 ? 8 : 10;
  o.push([6.5, 0, 6.5, 3, th, 3, R.bark[2]], [6.5, 0, 6.5, 1, th, 3, R.bark[3]], [6.5, 0, 9, 3, th, 0.5, R.bark[1]]);
  o.push([5.5, 0, 7, 1, 2, 2, R.bark[3]], [9.5, 0, 7.5, 1, 1, 2, R.bark[2]], [7, 0, 9.5, 2, 1, 1, R.bark[1]], [7.5, 0, 5.5, 2, 1.5, 1, R.bark[3]]);
  if (stage === 1) return o.concat(blob(8, 11.5, 8, 5.2, 4, 5.2, R.leaf.slice(1, 7), { lumpy: 0.4, seed: s }));
  return o.concat(
    blob(8, 13.5, 8, 7.2, 5, 7.2, R.leaf.slice(0, 6), { lumpy: 0.45, seed: s }),
    blob(7, 18.5, 7.5, 5, 3.6, 5, R.leaf.slice(2, 7), { lumpy: 0.4, seed: s + 3 }),
    blob(11, 15.5, 10, 3.6, 3, 3.6, R.leaf.slice(1, 6), { lumpy: 0.4, seed: s + 5 }),
  );
}
// Carrot (engine "Carrot"): 4 plants per tile; feathery fronds; orange crown shows only when ready
export function carrot(stage, s) {
  const o = [];
  [[4, 4], [11, 4], [4, 11], [11, 11]].forEach(([cx, cz], p) => {
    const q = s * 13 + p;
    if (stage === 0) { o.push([cx, 0, cz, 1, 2, 1, R.leaf[4]], [cx + 1, 1, cz, 1, 1, 1, R.leaf[5]]); return; }
    const fronds = stage === 1 ? 3 : 5;
    if (stage === 2) {
      o.push([cx - 1, -0.5, cz - 1, 3, 2, 3, R.carrot[3]], [cx - 1, -0.5, cz + 1, 3, 2, 1, R.carrot[2]], [cx + 1, -0.5, cz - 1, 1, 2, 3, R.carrot[2]], [cx - 1, 1.5, cz - 1, 1, 0.5, 1, R.carrot[4]], [cx, 1.5, cz, 1, 0.5, 1, R.carrot[1]]);
    }
    for (let f = 0; f < fronds; f += 1) {
      const dx = [0, -1, 1, 0, 0][f], dz = [0, 0, 0, -1, 1][f], h = (stage === 1 ? 3 : 5) + Math.floor(rnd(q, f, 81) * 3);
      const x = cx + dx, z = cz + dz;
      o.push([x, 1.5, z, 1, h, 1, R.leaf[3]]);
      for (let k = 2; k < h; k += 2) o.push([x + (dx || (k % 4 ? 1 : -1)), 1.5 + k, z + (dz || 0), 1, 1, 1, R.leaf[k % 4 ? 5 : 4]]);
      o.push([x, 1.5 + h, z, 1, 1, 1, R.leaf[6]]);
    }
  });
  return o;
}
function vineLeaves(o, s) {
  [[2, 3], [12, 2], [13, 12], [3, 12]].forEach(([x, z], i) => { if (rnd(s, i, 91) < 0.25) return; o.push([x, 0, z, 3, 1, 3, R.leaf[3]], [x + 1, 1, z + 1, 1, 0.5, 1, R.leaf[5]], [x, 0, z + 3, 1, 0.5, 2, R.leaf[2]]); });
}
// Pumpkin (engine "Pumpkin" / "Dead_Pumpkin"): vine -> green gourd -> ribbed orange
export function pumpkin(stage, s, dead = false, lod = false) {
  const step = lod ? 2 : 1; // LOD: 2 u voxels (~1/4 the instances) when a field would pass the instance budget
  const o = [];
  vineLeaves(o, s);
  if (stage === 0) { o.push([7, 0, 7, 2, 3, 2, R.leaf[3]], [5, 2, 7, 2, 1, 2, R.leaf[4]], [9, 3, 7, 2, 1, 2, R.leaf[5]], [8, 4, 8, 1, 1, 1, ACC.bloom]); return o; }
  if (stage === 1) return o.concat(blob(8, 3, 8, 3.6, 2.8, 3.6, R.pumpG, { ribs: 8, floor: 0, seed: s, step }), [[7.5, 5.5, 7.5, 1, 2, 1, R.leaf[2]]]);
  const ramp = dead ? R.dead : R.pump.slice(1, 7);
  const ry = dead ? 3.4 : 4.4;
  o.push(...blob(8, ry, 8, 6.2, ry, 6.2, ramp, { ribs: 8, floor: 0, seed: s, cullDown: true, step }));
  if (!dead) o.push([7, ry * 2 - 0.5, 7, 2, 2.5, 2, R.bark[3]], [8, ry * 2 + 1.5, 7, 2, 1, 1, R.bark[2]], [10, ry * 2 + 0.5, 7, 1, 1, 1, R.leaf[4]], [9, ry * 2, 9, 3, 0.5, 2, R.leaf[4]]);
  else o.push([7.5, ry * 2 - 0.5, 7.5, 1, 1, 1, R.dead[1]]);
  return o;
}
// Giant pumpkin: one ribbed shell over an N x N block. Built from 2 u voxels (keeps N=3 under ~900 instances).
export function giantPumpkin(n) {
  const W = n * 16, ry = n * 5.2;
  const o = blob(W / 2, ry, W / 2, W / 2 - 1, ry, W / 2 - 1, R.pump, { ribs: 10, floor: 0, step: 2, seed: 7, cullDown: true });
  o.push([W / 2 - 2, ry * 2 - 1, W / 2 - 2, 4, 5, 4, R.bark[3]], [W / 2, ry * 2 + 3, W / 2 - 2, 4, 2, 2, R.bark[2]], [W / 2 + 3, ry * 2 + 1, W / 2 - 2, 2, 2, 2, R.bark[2]]);
  o.push([W / 2 + 2, ry * 2 - 1, W / 2 + 1, 6, 1, 4, R.leaf[4]], [W / 2 - 7, ry * 2 - 2, W / 2 - 3, 5, 1, 4, R.leaf[3]]);
  for (let i = 0; i < 8; i += 1) { const a = i / 8 * Math.PI * 2; o.push([W / 2 + Math.cos(a) * (W / 2 + 1) - 2, 0, W / 2 + Math.sin(a) * (W / 2 + 1) - 2, 4, 1, 4, R.leaf[2 + (i % 3)]]); }
  return o;
}
// Cactus (engine "Cactus", extra = size 0..9): saguaro with ribs, arms, spines, flower at 8+
export function cactus(extra, s) {
  const o = [], h = 6 + Math.round((extra ?? 0) * 1.3);
  // ribbed trunk: rounded 4x4 cross-section, alternating rib/groove columns
  const cols = [[6, 7], [6, 8], [7, 6], [8, 6], [9, 7], [9, 8], [7, 9], [8, 9]];
  cols.forEach(([x, z], i) => o.push([x, 0, z, 1, h, 1, R.cactus[i % 2 ? 2 : 4]]));
  o.push([7, 0, 7, 2, h, 2, R.cactus[3]], [7, h, 7, 2, 1, 2, R.cactus[5]], [6.5, h - 0.5, 7, 3, 0.5, 2, R.cactus[4]]);
  const arm = (dir, y0, up) => { const x = dir < 0 ? 3 : 11; o.push([dir < 0 ? 4 : 10, y0, 7, 2, 2, 2, R.cactus[3]], [x, y0, 7, 2, up, 2, R.cactus[dir < 0 ? 4 : 2]], [x, y0 + up, 7, 2, 1, 2, R.cactus[5]]); };
  if (h >= 10) arm(-1, Math.floor(h * 0.35), Math.floor(h * 0.35));
  if (h >= 13) arm(1, Math.floor(h * 0.5), Math.floor(h * 0.3));
  for (let i = 0; i < Math.floor(h / 2); i += 1) { const y = 1 + Math.floor(rnd(s, i, 101) * (h - 1)); const side = i % 4; const p = [[5.6, y, 7.5], [10, y, 8], [7.5, y, 5.6], [8, y, 10]][side]; o.push([p[0], p[1], p[2], 0.4, 0.4, 0.4, ACC.spine]); }
  if (extra >= 8) o.push([7, h + 1, 7, 2, 1, 2, ACC.flower], [6, h + 1, 7.5, 1, 0.6, 1, ACC.flowerL], [9, h + 1, 7.5, 1, 0.6, 1, ACC.flowerL], [7.5, h + 2, 7.5, 1, 0.6, 1, ACC.bloom]);
  return o;
}
// Sunflower (engine "Sunflower"): stem, two leaves, head facing south-west toward the camera
// petals (7..15, optional): a ripe flower with more petals stands taller and has a wider head.
export function sunflower(stage, s, petals = 0) {
  const k = petals ? Math.max(0, Math.min(8, petals - 7)) : 4;
  const h = [4, 9, 8 + k][stage];
  const o = [[7.5, 0, 7.5, 1, h, 1, R.leaf[3]], [8.5, 4, 7.5, 3, 1, 2, R.leaf[4]], [4.5, 6, 7.5, 3, 1, 2, R.leaf[4]]];
  if (stage === 0) return o;
  const r = stage === 1 ? 2 : k < 3 ? 2 : k < 6 ? 3 : 4;
  for (let x = -r - 1; x <= r + 1; x += 1) for (let y = -r - 1; y <= r + 1; y += 1) {
    const d = Math.hypot(x, y); if (d > r + 1.2) continue;
    o.push([7.5 + x, h + y + r, 9, 1, 1, 1, d < r - 0.3 ? R.bark[(x + y) & 1 ? 1 : 2] : R.petal[Math.max(1, Math.min(4, Math.round(3 - y * 0.4 + (x < 0 ? 0.6 : -0.4))))]]);
  }
  return o;
}
// Treasure chest (engine "Treasure" inside a maze)
export function chest() {
  return [
    [3, 0, 4, 10, 6, 8, R.wood[2]], [3, 0, 4, 10, 1, 8, R.wood[0]], [3, 6, 4, 10, 2, 8, R.wood[3]], [4, 8, 5, 8, 1, 6, R.wood[3]],
    [2.6, 0, 6, 10.8, 8, 1, R.metal[2]], [2.6, 0, 9, 10.8, 8, 1, R.metal[2]], [7, 3, 12.1, 2, 3, 0.5, R.gold[3]], [7.5, 4, 12.5, 1, 1, 0.3, R.gold[0]],
    [1, 0, 12, 3, 1, 3, R.gold[2]], [2, 1, 13, 1, 1, 1, R.gold[4]], [12, 0, 1, 3, 1.5, 3, R.gold[2]], [13, 1.5, 2, 1, 0.5, 1, R.gold[3]], [5, 9, 7, 6, 0.5, 2, R.gold[3]],
  ];
}
// Maze hedge wall segment along +x (length in u). Uneven top, dark base -> light crown, blossoms.
export function hedgeWall(len, s) {
  const o = [];
  for (let x = 0; x < len; x += 2) {
    const h = 12 + Math.floor(rnd(s, x, 111) * 3);
    o.push([x, 0, 0, 2, 4, 4, R.hedge[1]], [x, 4, 0, 2, h - 7, 4, R.hedge[3]], [x, h - 3, 0, 2, 3, 4, R.hedge[4]], [x, h, 0.5, 2, 1, 3, R.hedge[5]]);
    if (rnd(s, x, 112) > 0.6) o.push([x + Math.floor(rnd(s, x, 113) * 2), 4 + Math.floor(rnd(s, x, 114) * (h - 6)), 4, 1, 1, 0.5, R.hedge[6]]);
    if (rnd(s, x, 115) > 0.82) o.push([x, h - 2 - Math.floor(rnd(s, x, 116) * 5), 4.1, 1, 1, 0.4, rnd(s, x, 117) > 0.5 ? ACC.pale : ACC.bloom]);
  }
  return o;
}

/* ---------------- drone ---------------- */
// Local units = u (1/16 tile). Nose = -z. Centre of hull at origin. Overall ~21 u (1.3 tiles) rotor to rotor.
export const DRONE = {
  solid: [
    [-4.5, 0, -5.5, 9, 2, 11, ACC.white], [-3.5, 2, -4.5, 7, 1, 9, ACC.white], [-3.5, -1, -4.5, 7, 1, 9, ACC.grey],   // hull: low, wide, chamfered
    [-4.65, 0.7, -5.65, 9.3, 0.6, 11.3, ACC.orange],                                                              // accent band
    [-3, -0.5, -6.5, 6, 2.5, 1, ACC.orange], [-2, 2, -6, 4, 0.7, 1.4, ACC.orange2],                               // nose
    [-2, 3, -3.2, 4, 0.8, 4.6, ACC.navy], [-1.5, 3.5, -2.8, 3, 0.5, 2.6, ACC.glass],                               // canopy
    [-1.6, -2.6, -5.6, 3.2, 1.8, 2.6, ACC.motor],                                                                 // gimbal housing
    [-3, -3.4, -3, 0.8, 2.6, 0.8, ACC.slate], [2.2, -3.4, -3, 0.8, 2.6, 0.8, ACC.slate], [-3, -3.4, 2.2, 0.8, 2.6, 0.8, ACC.slate], [2.2, -3.4, 2.2, 0.8, 2.6, 0.8, ACC.slate], // struts
    [-3.8, -4.2, -6.2, 1, 0.9, 12.4, ACC.skid], [2.8, -4.2, -6.2, 1, 0.9, 12.4, ACC.skid], [-3.8, -3.6, -6.8, 1, 0.9, 0.9, ACC.skid], [2.8, -3.6, -6.8, 1, 0.9, 0.9, ACC.skid], // skids
    [2, 3, 3, 0.5, 2.2, 0.5, ACC.slate],                                                                          // antenna
  ],
  unlit: [[-1.1, -2.2, -6.25, 2.2, 1.1, 0.5, ACC.lens], [-0.7, -1.7, -6.35, 0.6, 0.4, 0.2, ACC.glint], [-1, 0.8, 5.5, 2, 0.9, 0.4, ACC.led], [-1.2, 4.05, -2.6, 1, 0.2, 0.8, ACC.glint], [2, 5.2, 3, 0.5, 0.5, 0.5, ACC.led]],
  arms: [[5, 1, 5], [-5, 1, 5], [5, 1, -5], [-5, 1, -5]], // arm centres; each an 8 x 1.2 x 1.4 box rotated to point at its motor
  motors: [[7.4, 0.4, -7.4, ACC.orange], [-7.4, 0.4, -7.4, ACC.orange], [7.4, 0.4, 7.4, ACC.skid], [-7.4, 0.4, 7.4, ACC.skid]], // front pods wear orange caps
  rotorR: 4.8, armColor: ACC.slate, armTop: ACC.slate2, motorColor: ACC.motor,
};
