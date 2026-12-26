import * as THREE from 'three';
import { Kit, TILES, BLOCKS, PLASTER, PLANKS, PLAIN } from './kit.ts';
import type { Mat } from './kit.ts';
import { hash2 } from './noise.ts';
import { SIDE_COLOR } from './pieces.ts';

/** Buildings live in a strip along the west side of a lot, so they never hide the piece standing on the one behind. */
export const STRIP_X = -0.315, STRIP_W = 0.29;
const FLOOR = 0.125;

const WALLS: string[][] = [
  ['#f3e6c8', '#ead9b5', '#f6ecd6'], ['#e4ddd3', '#d8d1cb', '#ece6df'], ['#f0dcae', '#e6cd98', '#f5e7c6'], ['#f2c9a5', '#bfdad6', '#f4e4b4'],
  ['#e8c48c', '#dfb27a', '#efd3a2'], ['#a9794f', '#94683f', '#b98a5e'], ['#fbeeea', '#f3d6d3', '#fdf6f0'], ['#c9775a', '#b9654a', '#d48b6b'],
  ['#c08a55', '#ae7a48', '#cd9b68'], ['#dbe7ec', '#c9dbe3', '#e8f0f2'], ['#8a5548', '#7a4a3f', '#99645a'], ['#f3efe4', '#e6e1d3', '#fbf8f0'],
];
const WALL_KIND = [PLASTER, BLOCKS, PLASTER, PLASTER, PLASTER, PLANKS, PLASTER, BLOCKS, PLANKS, PLASTER, BLOCKS, PLANKS];
const TRIM = ['#7a5636', '#f7f3ea', '#8a6238', '#ffffff', '#f2e7d2', '#f0e2c4', '#ffffff', '#f3e3cb', '#f4e6cc', '#ffffff', '#d9cdbd', '#5b6470'];
const SHUTTER = ['#5f7f4a', '#7a68a8', '#4f7d8c', '#2f6f8f', '#74503c', '#3f6a4a', '#7fae90', '#3e6b66', '#4d6b52', '#4a86a8', '#3a4048', '#6b7f5a'];

interface House { x: number; z: number; w: number; d: number; floors: number; dist: number; side: number; seed: number; hip?: boolean }

const roofMat = (side: number, seed: number): Mat => ({ c: new THREE.Color(SIDE_COLOR[side]).multiplyScalar(0.84 + 0.22 * hash2(seed, 4)).getHex(), rough: 0.72, kind: TILES });

/** One window: a frame proud of the wall, glass set inside, sill and shutters. */
function windowAt(k: Kit, w: number, h: number, dist: number, seed: number, shutters = true) {
  const f = 0.007, trim: Mat = { c: TRIM[dist], rough: 0.7, ao: 1 };
  k.box(w + f * 2, f, 0.008, 0, h, 0.003, trim); k.box(w + f * 2.6, f, 0.013, 0, -f, 0.005, trim);
  k.box(f, h, 0.008, -w / 2 - f / 2, 0, 0.003, trim); k.box(f, h, 0.008, w / 2 + f / 2, 0, 0.003, trim);
  k.quad([-w / 2, 0, 0.0015], [w / 2, 0, 0.0015], [w / 2, h, 0.0015], [-w / 2, h, 0.0015], { c: '#3a4a58', rough: 0.16, glow: 0.35 + 0.62 * hash2(seed, 77), ao: 1 });
  k.box(0.0035, h, 0.004, 0, 0, 0.002, trim); k.box(w, 0.0035, 0.004, 0, h * 0.55, 0.002, trim);
  if (shutters) for (const s of [-1, 1]) k.box(w * 0.46, h, 0.005, s * (w * 0.75 + f), 0, 0.003, { c: SHUTTER[dist], kind: PLAIN, ao: 0.9 });
}
/** Runs a callback on each wall with x along the wall and z facing out. */
function onWall(k: Kit, x: number, z: number, w: number, d: number, face: 0 | 1 | 2 | 3, fn: (len: number) => void) {
  const T = [[x, z + d / 2, 0, w], [x + w / 2, z, Math.PI / 2, d], [x, z - d / 2, Math.PI, w], [x - w / 2, z, -Math.PI / 2, d]][face];
  k.push(T[0], 0, T[1], T[2]); fn(T[3]); k.pop();
}

function house(k: Kit, h: House) {
  const { x, z, w, d, floors, dist, side, seed } = h, H = 0.03 + floors * FLOOR;
  const wall: Mat = { c: WALLS[dist][(hash2(seed, 1) * 3) | 0], kind: WALL_KIND[dist], ao: 0.7 }, roof = roofMat(side, seed);
  k.box(w + 0.012, 0.032, d + 0.012, x, 0, z, { c: '#9d9282', kind: BLOCKS, ao: 0.6 });
  k.box(w, H, d, x, 0, z, wall);
  const rh = 0.085 + 0.05 * hash2(seed, 2);
  if (h.hip) k.hip(w, rh, d, x, H, z, roof, 0.022, 0.12); else k.gable(w, rh, d, x, H, z, roof, wall, 0.022);
  for (const face of [0, 1, 2, 3] as const) onWall(k, x, z, w, d, face, (len) => {
    const n = Math.max(1, Math.floor(len / 0.105));
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * (len - 0.02), y = 0.045 + f * FLOOR;
      if (face === 1 && f === 0 && i === (n >> 1)) { // door
        k.push(u, 0, 0); k.box(0.052, 0.088, 0.006, 0, 0.012, 0.002, { c: TRIM[dist], ao: 1 }); k.box(0.038, 0.078, 0.008, 0, 0.012, 0.004, { c: SHUTTER[dist], kind: PLANKS, ao: 0.9 });
        k.box(0.062, 0.012, 0.03, 0, 0, 0.012, { c: '#c9bfae' }); k.ball(0.0085, 0.036, 0.095, 0.014, { c: '#ffe2a8', glow: 1.2 }, 6);
        k.pop(); continue;
      }
      k.push(u, y, 0); windowAt(k, 0.03, 0.05, dist, seed * 31 + face * 7 + f * 3 + i, len > 0.16); k.pop();
    }
    if (dist === 0 || dist === 2) { // timber framing
      const t: Mat = { c: '#7a5636', ao: 1 };
      for (let f = 1; f <= floors; f++) k.box(len, 0.009, 0.006, 0, 0.03 + f * FLOOR - 0.012, 0.001, t);
      for (const s of [-1, 1]) k.box(0.009, H, 0.006, s * (len / 2 - 0.005), 0, 0.001, t);
    }
  });
  // Chimney, slightly off the ridge.
  const cz = z + (hash2(seed, 6) - 0.5) * d * 0.5, cx = x + w * 0.17;
  k.box(0.036, rh * 0.75 + 0.05, 0.036, cx, H + rh * 0.3, cz, { c: '#a8705a', kind: BLOCKS }); k.box(0.046, 0.01, 0.046, cx, H + rh * 1.05 + 0.05, cz, { c: '#8d8377' });
  k.cyl(0.01, 0.008, 0.022, cx, H + rh * 1.05 + 0.06, cz, { c: '#b5694c' }, 7);
  if (floors > 1 && !h.hip) { // dormer on the street side
    const y = H + rh * 0.16; k.box(0.055, 0.05, 0.055, x + w * 0.27, y, z, wall);
    k.push(x + w * 0.27, 0, z, Math.PI / 2); k.gable(0.055, 0.03, 0.055, 0, y + 0.05, 0, roof, wall, 0.008); k.pop();
    onWall(k, x + w * 0.27, z, 0.055, 0.055, 1, () => { k.push(0, y + 0.01, 0); windowAt(k, 0.026, 0.03, dist, seed + 5, false); k.pop(); });
  }
}
const cone = (k: Kit, r: number, h: number, x: number, y: number, z: number, m: Mat, seg = 14) => k.lathe([[r * 0.6, 0], [r, 0.004], [r, 0.004], [r * 0.45, h * 0.52], [0, h]], x, y, z, m, seg);
const finial = (k: Kit, x: number, y: number, z: number, s = 1) => { k.cyl(0.004 * s, 0.002 * s, 0.05 * s, x, y, z, GOLD, 6); k.ball(0.01 * s, x, y + 0.018 * s, z, GOLD, 8); };
const GOLD: Mat = { c: '#e6b95c', metal: 1, rough: 0.28, ao: 1 };

/** Row of small windows round a drum. */
function drumWindows(k: Kit, x: number, z: number, r: number, y: number, n: number, dist: number, seed: number) {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.4; k.push(x + Math.sin(a) * r, y, z + Math.cos(a) * r, a); windowAt(k, 0.024, 0.045, dist, seed + i, false); k.pop(); }
}

export interface Built { geo: THREE.BufferGeometry; chimney?: THREE.Vector3; top: number; /** How far the owner's flagpole is raised, if it stands on a tower. */ pole?: number }

export function building(dist: number, level: number, side: number, lot: number): Built {
  const k = new Kit(), S = lot * 13 + dist, x = STRIP_X, w = STRIP_W;
  const out: Built = { geo: null!, top: 0.4 };
  if (level === 1) {
    const z = -0.17 + 0.08 * hash2(S, 3);
    house(k, { x, z, w: 0.21, d: 0.3, floors: 1, dist, side, seed: S }); out.chimney = new THREE.Vector3(x + 0.036, 0.32, z);
    // Front garden: path, picket fence, woodpile.
    const pale: Mat = { c: TRIM[dist], ao: 0.85 };
    for (let i = 0; i < 9; i++) k.box(0.011, 0.055, 0.007, x - 0.12 + i * 0.03, 0, 0.42, pale);
    k.box(0.26, 0.007, 0.005, x, 0.03, 0.416, pale); for (let i = 0; i < 8; i++) k.box(0.007, 0.055, 0.011, x - 0.13, 0, 0.17 + i * 0.034, pale); k.box(0.005, 0.007, 0.26, x - 0.127, 0.03, 0.29, pale);
    k.box(0.09, 0.012, 0.06, x + 0.02, 0, 0.2, { c: '#8a6a48', kind: PLANKS }); k.box(0.08, 0.03, 0.05, x + 0.02, 0.01, 0.2, { c: '#6d8a3e' });
    out.top = 0.34;
  } else if (level === 2) {
    let z = -0.445;
    const d = [0.27 + 0.05 * hash2(S, 8), 0.3, 0]; d[2] = 0.89 - d[0] - d[1];
    d.forEach((q, i) => { const f = [3, 2, 2][(i + ((hash2(S, 9) * 3) | 0)) % 3]; house(k, { x: x + (hash2(S, 20 + i) - 0.5) * 0.014, z: z + q / 2, w: w - 0.02, d: q - 0.006, floors: f, dist, side, seed: S * 3 + i, hip: hash2(S, 30 + i) > 0.68 }); z += q; });
    out.chimney = new THREE.Vector3(x + 0.05, 0.56, -0.3); out.top = 0.58;
  } else if (level === 3) mansion(k, out, dist, side, S);
  else castle(k, out, dist, side, S);
  out.geo = k.geo();
  return out;
}

/** A row of windows along every wall of a box, with a stone course under each floor. */
function storeys(k: Kit, x: number, z: number, w: number, d: number, floors: number, dist: number, seed: number, faces: (0 | 1 | 2 | 3)[], skip?: (face: number, floor: number, u: number) => boolean) {
  for (const f of faces) onWall(k, x, z, w, d, f, (len) => {
    const n = Math.max(1, Math.floor(len / 0.082));
    for (let q = 0; q < floors; q++) {
      for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * (len - 0.015); if (skip?.(f, q, u)) continue; k.push(u, 0.05 + q * 0.135, 0); windowAt(k, 0.028, 0.068, dist, seed + f * 31 + q * 7 + i, false); k.box(0.046, 0.007, 0.012, 0, 0.077, 0.004, { c: TRIM[dist], ao: 1 }); k.pop(); }
      if (q) k.box(len + 0.006, 0.011, 0.01, 0, 0.03 + q * 0.135 - 0.006, 0.002, { c: TRIM[dist], ao: 1 });
    }
  });
}

/** Level 3: a country house the length of the lot. Columned porch, two wings, mansard roof and a domed lantern. */
function mansion(k: Kit, out: Built, dist: number, side: number, S: number) {
  const x = STRIP_X, wall: Mat = { c: WALLS[dist][0], kind: WALL_KIND[dist], ao: 0.72 }, trim: Mat = { c: TRIM[dist], rough: 0.6, ao: 1 }, white: Mat = { c: '#fffaf0', rough: 0.55, ao: 1 }, roof = roofMat(side, S), R = SIDE_COLOR[side];
  k.box(0.3, 0.035, 0.93, x, 0, 0, { c: '#a79d8d', kind: BLOCKS, ao: 0.6 });
  // Middle block, three storeys.
  const W = 0.235, D = 0.44, H = 0.435; k.box(W, H, D, x, 0, 0, wall);
  storeys(k, x, 0, W, D, 3, dist, S, [0, 1, 2, 3], (f, q, u) => f === 1 && q < 2 && Math.abs(u) < 0.075);
  k.box(W + 0.03, 0.018, D + 0.03, x, H, 0, white, 0.004); k.hip(W + 0.01, 0.115, D + 0.01, x, H + 0.018, 0, roof, 0.004, 0.68);
  for (const dz of [-0.13, 0, 0.13]) { // dormers
    k.box(0.05, 0.055, 0.05, x + W / 2 - 0.02, H + 0.022, dz, white); k.hip(0.05, 0.028, 0.05, x + W / 2 - 0.02, H + 0.077, dz, roof, 0.007, 0.1);
    onWall(k, x + W / 2 - 0.02, dz, 0.05, 0.05, 1, () => { k.push(0, H + 0.03, 0); windowAt(k, 0.024, 0.034, dist, S + dz * 90, false); k.pop(); });
  }
  // Wings.
  for (const s of [-1, 1]) {
    const z = s * 0.335, h = 0.3; k.box(0.28, h, 0.24, x, 0, z, wall); storeys(k, x, z, 0.28, 0.24, 2, dist, S + s * 50, [0, 1, 2, 3], (f) => f === (s > 0 ? 2 : 0));
    k.box(0.3, 0.014, 0.26, x, h, z, white, 0.004); k.hip(0.29, 0.13, 0.25, x, h + 0.014, z, roof, 0.004, 0.12); finial(k, x, h + 0.14, z, 0.8);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.014, h, 0.014, x + a * 0.138, 0, z + b * 0.118, trim); // corner stones
  }
  // Porch: steps, four columns, pediment, double door.
  const px = x + W / 2; for (let i = 0; i < 3; i++) k.box(0.075 - i * 0.014, 0.012, 0.2 - i * 0.012, px + 0.03, i * 0.012, 0, { c: '#e9e0cd' });
  for (let i = 0; i < 4; i++) { const z = -0.075 + i * 0.05; k.cyl(0.0105, 0.0085, 0.205, px + 0.046, 0.036, z, white, 12); k.box(0.026, 0.01, 0.026, px + 0.046, 0.034, z, white); k.box(0.026, 0.01, 0.026, px + 0.046, 0.239, z, white); }
  k.box(0.07, 0.022, 0.2, px + 0.03, 0.249, 0, white); k.push(px + 0.027, 0, 0, Math.PI / 2); k.gable(0.2, 0.062, 0.07, 0, 0.271, 0, roof, white, 0.008); k.pop(); k.ball(0.011, px + 0.066, 0.295, 0, { c: R, rough: 0.35 }, 10);
  onWall(k, x, 0, W, D, 1, () => { k.box(0.066, 0.125, 0.006, 0, 0.034, 0.002, trim); for (const s of [-1, 1]) k.box(0.027, 0.112, 0.008, s * 0.015, 0.034, 0.004, { c: SHUTTER[dist], kind: PLANKS, ao: 1 }); k.box(0.066, 0.02, 0.006, 0, 0.16, 0.003, { c: '#ffe0a0', glow: 0.8, ao: 1 }); });
  // Lantern and dome on the roof.
  const y = H + 0.133; k.cyl(0.062, 0.062, 0.014, x, y, 0, white, 20); k.cyl(0.045, 0.045, 0.08, x, y + 0.014, 0, wall, 18); drumWindows(k, x, 0, 0.0455, y + 0.028, 6, dist, S + 3);
  k.lathe([[0.045, 0], [0.058, 0.008], [0.058, 0.016], [0.058, 0.016], [0.046, 0.016]], x, y + 0.092, 0, white, 20); const dome: [number, number][] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; dome.push([Math.cos(a) * 0.05, Math.sin(a) * 0.062]); }
  k.lathe(dome, x, y + 0.108, 0, { c: R, rough: 0.38, metal: 0.2 }, 22); finial(k, x, y + 0.166, 0, 1.3);
  for (const z of [-0.185, 0.185]) { k.box(0.036, 0.17, 0.05, x - 0.05, H, z, { c: '#a8705a', kind: BLOCKS }); k.box(0.046, 0.012, 0.06, x - 0.05, H + 0.17, z, trim); for (const a of [-0.012, 0.012]) k.cyl(0.008, 0.007, 0.022, x - 0.05, H + 0.18, z + a, { c: '#b5694c' }, 7); }
  out.chimney = new THREE.Vector3(x - 0.05, H + 0.2, 0.185); out.top = 0.82;
}

/** Battlements round the top edge of a box. */
function battlements(k: Kit, x: number, z: number, w: number, d: number, y: number, m: Mat, q = 0.022) {
  for (const f of [0, 1, 2, 3] as const) onWall(k, x, z, w, d, f, (len) => { const n = Math.max(2, Math.round(len / (q * 1.9))); for (let i = 0; i < n; i++) k.box(q, q * 1.1, 0.016, ((i + 0.5) / n - 0.5) * (len - 0.004), y, -0.006, m); });
}
/** Round tower: flared top on corbels, battlements, and a tall cone if `cap`. */
function tower(k: Kit, x: number, z: number, r: number, h: number, stone: Mat, light: Mat, roof: Mat | null, dist: number, seed: number) {
  k.lathe([[r * 1.16, 0], [r * 1.03, 0.05], [r, 0.09], [r * 0.95, h]], x, 0, z, stone, 20, 0.72);
  for (let y = 0.13; y < h - 0.1; y += 0.15) drumWindows(k, x, z, r * 0.985, y, 3, dist, seed + y * 40);
  k.lathe([[r * 0.95, 0], [r * 1.2, 0.028], [r * 1.2, 0.05], [r * 1.2, 0.05], [r * 0.8, 0.05]], x, h - 0.004, z, light, 20);
  const n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; k.push(x + Math.sin(a) * r * 1.1, h + 0.044, z + Math.cos(a) * r * 1.1, a); k.box(r * 0.42, 0.024, 0.014, 0, 0, 0, light); k.pop(); }
  if (roof) { k.cyl(r * 0.86, r * 0.86, 0.045, x, h + 0.044, z, stone, 18); cone(k, r * 1.12, r * 3.7, x, h + 0.086, z, roof, 20); finial(k, x, h + 0.08 + r * 3.7, z, 1.1); }
}
/** Level 4: a castle that fills the whole lot. The keep stands on the building strip and its walls ring the piece like a courtyard. */
function castle(k: Kit, out: Built, dist: number, side: number, S: number) {
  const x = STRIP_X, base = new THREE.Color(WALLS[dist][1]).lerp(new THREE.Color('#cfc8ba'), 0.62), stone: Mat = { c: base.getHex(), kind: BLOCKS, ao: 0.68 }, light: Mat = { c: base.clone().lerp(new THREE.Color('#fff8e8'), 0.5).getHex(), kind: BLOCKS, ao: 1 }, roof = roofMat(side, S), R = SIDE_COLOR[side];
  k.box(0.3, 0.05, 0.93, x, 0, 0, { c: '#8d8578', kind: BLOCKS, ao: 0.55 });
  // Great keep, stepped up in two stages.
  const kz = -0.13; k.box(0.245, 0.5, 0.42, x, 0, kz, stone); k.box(0.262, 0.024, 0.437, x, 0.485, kz, light, 0.004); battlements(k, x, kz, 0.262, 0.437, 0.505, light);
  storeys(k, x, kz, 0.245, 0.42, 3, dist, S, [1, 3]); storeys(k, x, kz, 0.245, 0.42, 3, dist, S + 9, [0, 2], (_f, q) => q === 0);
  k.box(0.165, 0.24, 0.2, x, 0.49, kz, stone); k.box(0.182, 0.018, 0.217, x, 0.715, kz, light, 0.004); storeysAt(k, x, kz, 0.165, 0.2, 0.57, dist, S + 20); k.hip(0.165, 0.27, 0.2, x, 0.733, kz, roof, 0.014, 0.1); k.box(0.02, 0.012, 0.03, x, 1.0, kz, GOLD); finial(k, x, 1.0, kz - 0.008, 1.5); 
  // Corner towers, no two the same height.
  for (const [dx, dz, r, h] of [[0.1, -0.285, 0.05, 0.74], [-0.1, -0.285, 0.047, 0.62], [0.1, 0.075, 0.047, 0.64], [-0.095, 0.075, 0.056, 0.92]]) tower(k, x + dx, kz + dz + 0.03, r, h, stone, light, roof, dist, S + dz * 70 + dx * 30);
  // Banners down the front of the keep.
  for (const dz of [-0.075, 0.075]) { k.push(x + 0.1255, 0.4, kz + dz, Math.PI / 2); k.box(0.05, 0.007, 0.007, 0, 0.055, 0.002, GOLD); k.quad([-0.021, -0.09, 0.004], [0.021, -0.09, 0.004], [0.021, 0.055, 0.004], [-0.021, 0.055, 0.004], { c: R, rough: 0.8, ao: 1 }); k.tri([-0.021, -0.09, 0.004], [0, -0.118, 0.004], [0.021, -0.09, 0.004], { c: R, rough: 0.8, ao: 1 }); k.ball(0.01, 0, 0, 0.005, GOLD, 8, 1); k.pop(); }
  // Gatehouse opening onto the courtyard.
  const gz = 0.31; k.box(0.2, 0.27, 0.19, x - 0.01, 0, gz, stone); battlements(k, x - 0.01, gz, 0.2, 0.19, 0.27, light, 0.02);
  for (const s of [-1, 1]) tower(k, x + 0.088, gz + s * 0.098, 0.034, 0.36, stone, light, roof, dist, S + s * 8 + 60);
  onWall(k, x - 0.01, gz, 0.2, 0.19, 1, () => { k.box(0.092, 0.15, 0.012, 0, 0.012, 0.002, light); k.box(0.07, 0.132, 0.014, 0, 0.012, 0.003, { c: '#2a211b', ao: 1 }); for (let i = 0; i < 5; i++) k.box(0.004, 0.132, 0.004, -0.028 + i * 0.014, 0.012, 0.012, { c: '#6f7784', metal: 0.6, rough: 0.4 }); for (let i = 0; i < 4; i++) k.box(0.07, 0.004, 0.004, 0, 0.035 + i * 0.03, 0.013, { c: '#6f7784', metal: 0.6, rough: 0.4 }); k.push(0, 0.185, 0); windowAt(k, 0.03, 0.045, dist, S + 77, false); k.pop(); });
  // Curtain walls and outer turrets round the courtyard. The front one is low so the piece inside is never hidden.
  const E = 0.418, wallTo = (z: number, h: number) => { const w = 0.6, cx = 0.13; k.box(w, h, 0.05, cx, 0, z, stone); k.box(w, 0.012, 0.058, cx, h - 0.004, z, light); for (let i = 0, n = 13; i < n; i++) for (const s of [-1, 1]) k.box(0.022, 0.024, 0.012, cx - w / 2 + (i + 0.5) * (w / n), h + 0.006, z + s * 0.021, light); };
  wallTo(-E, 0.17); wallTo(E, 0.075); tower(k, E, -E, 0.05, 0.27, stone, light, null, dist, S + 90); tower(k, E, E, 0.044, 0.14, stone, light, null, dist, S + 95);
  for (let i = 0; i < 4; i++) { k.push(-0.06 + i * 0.12, 0.09, -E + 0.027); k.box(0.02, 0.05, 0.004, 0, 0, 0, { c: '#2c333e', glow: 0.4 + i * 0.12, ao: 1 }); k.pop(); }
  out.chimney = new THREE.Vector3(x - 0.02, 0.36, gz); out.top = 1.24; out.pole = 0.31;
}
/** One ring of windows at a given height. */
function storeysAt(k: Kit, x: number, z: number, w: number, d: number, y: number, dist: number, seed: number) {
  for (const f of [0, 1, 2, 3] as const) onWall(k, x, z, w, d, f, (len) => { const n = Math.floor(len / 0.07); for (let i = 0; i < n; i++) { k.push(((i + 0.5) / n - 0.5) * (len - 0.02), y, 0); windowAt(k, 0.026, 0.08, dist, seed + f * 5 + i, false); k.pop(); } });
}
