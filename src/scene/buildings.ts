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
  ['#e8c48c', '#dfb27a', '#efd3a2'], ['#a9794f', '#94683f', '#b98a5e'], ['#fbeeea', '#f3d6d3', '#fdf6f0'], ['#c9775a', '#b9654a', '#d48b6b'], ['#f1ead9', '#e8dec6', '#f7f1e4'],
];
const WALL_KIND = [PLASTER, BLOCKS, PLASTER, PLASTER, PLASTER, PLANKS, PLASTER, BLOCKS, BLOCKS];
const TRIM = ['#7a5636', '#f7f3ea', '#8a6238', '#ffffff', '#f2e7d2', '#f0e2c4', '#ffffff', '#f3e3cb', '#ffffff'];
const SHUTTER = ['#5f7f4a', '#7a68a8', '#4f7d8c', '#2f6f8f', '#74503c', '#3f6a4a', '#7fae90', '#3e6b66', '#4a6a86'];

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
const STONE: Mat = { c: '#d9cfbd', kind: BLOCKS, ao: 0.68 };

/** Row of small windows round a drum. */
function drumWindows(k: Kit, x: number, z: number, r: number, y: number, n: number, dist: number, seed: number) {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.4; k.push(x + Math.sin(a) * r, y, z + Math.cos(a) * r, a); windowAt(k, 0.024, 0.045, dist, seed + i, false); k.pop(); }
}

export interface Built { geo: THREE.BufferGeometry; spin?: { geo: THREE.BufferGeometry; at: THREE.Vector3; axis: 'x' | 'y'; speed: number }; beam?: THREE.Vector3; chimney?: THREE.Vector3; top: number }

export function building(dist: number, level: number, side: number, lot: number): Built {
  const k = new Kit(), S = lot * 13 + dist, x = STRIP_X, w = STRIP_W, roof = roofMat(side, S), R = SIDE_COLOR[side];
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
  } else {
    const z = -0.2;
    house(k, { x, z: 0.31, w: w - 0.03, d: 0.25, floors: 2, dist, side, seed: S + 9 });
    out.chimney = new THREE.Vector3(x + 0.045, 0.46, 0.31);
    if (dist === 0) { // cider house: long gambrel barn with a cupola and casks
      const wall: Mat = { c: '#a8432f', kind: PLANKS }, t: Mat = { c: '#f6efe0', ao: 1 };
      k.box(w + 0.02, 0.04, 0.47, x, 0, z, STONE); k.box(w, 0.3, 0.45, x, 0, z, wall);
      k.hip(w, 0.12, 0.45, x, 0.3, z, roof, 0.025, 0.62); k.gable(w * 0.62, 0.075, 0.44, x, 0.42, z, roof, wall, 0.012);
      onWall(k, x, z, w, 0.45, 1, () => { k.box(0.13, 0.17, 0.006, 0, 0.02, 0.002, t); k.box(0.11, 0.155, 0.008, 0, 0.02, 0.004, { c: '#7c3324', kind: PLANKS, ao: 1 }); for (const s of [-1, 1]) { k.push(s * 0.15, 0.08, 0); windowAt(k, 0.045, 0.06, 1, S + s, false); k.pop(); } k.push(0, 0.21, 0); windowAt(k, 0.05, 0.05, 1, S + 5, false); k.pop(); });
      onWall(k, x, z, w, 0.45, 0, () => { for (const s of [-1, 1]) { k.push(s * 0.07, 0.2, 0); windowAt(k, 0.04, 0.06, 1, S + s + 8, false); k.pop(); } });
      k.box(0.09, 0.1, 0.09, x, 0.47, z, t); k.hip(0.09, 0.09, 0.09, x, 0.57, z, roof, 0.018); finial(k, x, 0.65, z, 1.2);
      for (let i = 0; i < 4; i++) { const cz = 0.06 + (i % 2) * 0.07, cy = i > 2 ? 0.07 : 0; k.lathe([[0.024, 0], [0.032, 0.03], [0.024, 0.06], [0.024, 0.06], [0, 0.06]], x + 0.18, cy, cz - (i > 1 ? 0.035 : 0) - 0.14, { c: '#9a6a3c', kind: PLANKS }, 10); }
      out.top = 0.75;
    } else if (dist === 1) { // observatory
      k.box(w, 0.13, 0.4, x, 0, z, STONE, 0.01); onWall(k, x, z, w, 0.4, 1, (l) => { for (let i = -1; i <= 1; i++) { k.push(i * l * 0.3, 0.04, 0); windowAt(k, 0.03, 0.06, 1, S + i, false); k.pop(); } });
      k.cyl(0.135, 0.125, 0.33, x, 0.13, z, STONE, 24); drumWindows(k, x, z, 0.133, 0.27, 6, 1, S);
      k.lathe([[0.125, 0], [0.15, 0.012], [0.15, 0.03], [0.15, 0.03], [0.13, 0.03]], x, 0.45, z, { c: '#f7f3ea' }, 24);
      const dome: [number, number][] = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; dome.push([Math.cos(a) * 0.137, Math.sin(a) * 0.15]); }
      k.lathe(dome, x, 0.48, z, { c: R, rough: 0.35, metal: 0.35 }, 28);
      k.push(x, 0.48, z, 0.6); for (let i = 1; i < 9; i++) { const a = (i / 10) * Math.PI / 2; k.push(0, Math.sin(a) * 0.15, Math.cos(a) * 0.137); k.box(0.05, 0.024, 0.02, 0, -0.01, 0, { c: '#2b3240', glow: 0.5, ao: 1 }); k.pop(); }
      k.pushM(new THREE.Matrix4().makeRotationX(0.95).setPosition(0, 0.07, 0.07)); k.cyl(0.026, 0.02, 0.17, 0, 0, 0, GOLD, 14); k.pop(); k.pop();
      out.top = 0.68;
    } else if (dist === 2) { // windmill
      k.lathe([[0.15, 0], [0.142, 0.03], [0.142, 0.03], [0.085, 0.5]], x, 0, z, { c: '#f4ead4', kind: PLASTER }, 20, 0.7); drumWindows(k, x, z, 0.127, 0.12, 5, 3, S); drumWindows(k, x, z, 0.106, 0.31, 3, 3, S + 9);
      k.lathe([[0.17, 0], [0.17, 0.012], [0.17, 0.012], [0.1, 0.012]], x, 0.2, z, { c: '#8a6238', kind: PLANKS }, 20); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; k.box(0.006, 0.045, 0.006, x + Math.sin(a) * 0.162, 0.21, z + Math.cos(a) * 0.162, { c: '#8a6238' }); }
      cone(k, 0.108, 0.17, x, 0.49, z, roof, 20); finial(k, x, 0.65, z);
      const s = new Kit(), wood: Mat = { c: '#7a5636', ao: 1 }, cloth: Mat = { c: '#fbf3e2', ao: 1 };
      for (let i = 0; i < 4; i++) { s.pushM(new THREE.Matrix4().makeRotationX((i * Math.PI) / 2)); s.box(0.01, 0.33, 0.012, 0, 0.015, 0, wood); s.box(0.004, 0.25, 0.062, 0.002, 0.075, 0.036, cloth); for (let j = 0; j < 6; j++) s.box(0.007, 0.005, 0.066, 0.001, 0.08 + j * 0.047, 0.036, wood); s.pop(); }
      s.ball(0.022, 0.01, 0, 0, GOLD, 10);
      k.pushM(new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x + 0.05, 0.535, z)); k.cyl(0.012, 0.012, 0.1, 0, 0, 0, wood, 8); k.pop();
      out.spin = { geo: s.geo(), at: new THREE.Vector3(x + 0.155, 0.535, z), axis: 'x', speed: 0.75 }; out.top = 0.88;
    } else if (dist === 3) { // lighthouse
      k.lathe([[0.17, 0], [0.165, 0.07], [0.165, 0.07], [0.1, 0.075]], x, 0, z, { c: '#8d857a', kind: BLOCKS }, 22, 0.7);
      for (let i = 0; i < 6; i++) { const y0 = 0.07 + i * 0.1, r0 = 0.115 - i * 0.0085; k.lathe([[r0, 0], [r0 - 0.0085, 0.1]], x, y0, z, { c: i % 2 ? R : '#fbf7ee', rough: 0.55 }, 26); }
      drumWindows(k, x, z, 0.108, 0.18, 3, 3, S); drumWindows(k, x, z, 0.09, 0.4, 3, 3, S + 4);
      k.lathe([[0.066, 0], [0.095, 0.02], [0.095, 0.034], [0.095, 0.034], [0.05, 0.034]], x, 0.665, z, { c: '#f4efe4' }, 24); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.box(0.004, 0.035, 0.004, x + Math.sin(a) * 0.09, 0.7, z + Math.cos(a) * 0.09, { c: '#3b3f48' }); }
      k.lathe([[0.092, 0], [0.092, 0.005]], x, 0.732, z, { c: '#3b3f48' }, 24); k.cyl(0.05, 0.05, 0.085, x, 0.7, z, { c: '#ffe9b0', glow: 1.3, rough: 0.1 }, 16);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.box(0.005, 0.085, 0.005, x + Math.sin(a) * 0.053, 0.7, z + Math.cos(a) * 0.053, { c: '#3b3f48' }); }
      k.lathe([[0.066, 0], [0.066, 0.008], [0.045, 0.04], [0.012, 0.06], [0, 0.062]], x, 0.785, z, { c: R, rough: 0.4 }, 22); finial(k, x, 0.845, z);
      out.beam = new THREE.Vector3(x, 0.742, z); out.top = 0.95;
    } else if (dist === 4) { // chateau
      const wall: Mat = { c: '#f2dfb8', kind: BLOCKS }; k.box(w - 0.05, 0.27, 0.36, x, 0, z, wall); k.hip(w - 0.05, 0.16, 0.36, x, 0.27, z, roof, 0.018, 0.3);
      for (const f of [0, 1, 2, 3] as const) onWall(k, x, z, w - 0.05, 0.36, f, (l) => { const n = f % 2 ? 4 : 2; for (let q = 0; q < 2; q++) for (let i = 0; i < n; i++) { k.push(((i + 0.5) / n - 0.5) * l * 0.84, 0.04 + q * 0.12, 0); windowAt(k, 0.026, 0.062, 4, S + f * 9 + q * 4 + i, false); k.pop(); } k.box(l, 0.01, 0.008, 0, 0.142, 0.002, { c: '#fffaf0', ao: 1 }); });
      for (const [tx, tz, th] of [[0.12, 0.2, 0.36], [0.12, -0.2, 0.42], [-0.12, 0.2, 0.36], [-0.12, -0.2, 0.36]]) { k.cyl(0.05, 0.05, th, x + tx, 0, z + tz, wall, 16); drumWindows(k, x + tx, z + tz, 0.052, th - 0.1, 4, 4, S + th * 50); k.lathe([[0.05, 0], [0.058, 0.008], [0.058, 0.016]], x + tx, th - 0.012, z + tz, { c: '#fffaf0' }, 16); cone(k, 0.066, 0.2, x + tx, th, z + tz, roof, 16); finial(k, x + tx, th + 0.19, z + tz, 0.9); }
      out.top = 0.7;
    } else if (dist === 5) { // hunting lodge
      const log: Mat = { c: '#8a5d38', kind: PLANKS }; k.box(w + 0.02, 0.05, 0.47, x, 0, z, { c: '#8d857a', kind: BLOCKS }); k.box(w - 0.02, 0.17, 0.43, x, 0.04, z, log);
      k.gable(w + 0.02, 0.34, 0.43, x, 0.17, z, roof, log, 0.03);
      onWall(k, x, z, w, 0.46, 0, () => { k.push(0, 0.2, 0.002); windowAt(k, 0.075, 0.085, 5, S, false); k.pop(); k.push(0, 0.33, 0.002); windowAt(k, 0.035, 0.05, 5, S + 1, false); k.pop(); for (const s of [-1, 1]) { k.push(s * 0.08, 0.08, -0.012); windowAt(k, 0.04, 0.06, 5, S + s + 4, true); k.pop(); } });
      k.push(x, 0, z, Math.PI / 2); k.box(0.17, 0.2, 0.1, 0, 0.04, 0.12, log); k.gable(0.19, 0.14, 0.12, 0, 0.24, 0.115, roof, log, 0.02); k.box(0.06, 0.11, 0.008, 0, 0.05, 0.17, { c: '#4d3322', kind: PLANKS, ao: 1 }); k.push(0, 0.19, 0.172); windowAt(k, 0.05, 0.05, 5, S + 9, false); k.pop(); k.pop();
      k.box(0.07, 0.53, 0.08, x - 0.09, 0, z - 0.12, { c: '#8f877b', kind: BLOCKS }); k.box(0.085, 0.016, 0.095, x - 0.09, 0.53, z - 0.12, { c: '#6f685e' }); out.chimney = new THREE.Vector3(x - 0.09, 0.56, z - 0.12); out.top = 0.62;
    } else if (dist === 6) { // glasshouse: white ribs over tinted glass
      const glass: Mat = { c: '#a8d8d0', rough: 0.08, glow: 2.5, ao: 1 }, rib: Mat = { c: '#ffffff', rough: 0.5, ao: 1 };
      k.box(w + 0.02, 0.06, 0.5, x, 0, z, STONE, 0.006); k.push(x, 0.06, z);
      const n = 9, arc = (r: number, i: number): [number, number] => { const a = (i / n) * Math.PI; return [Math.cos(a) * r, 0.09 + Math.sin(a) * r * 1.05]; };
      for (let i = 0; i < n; i++) { const [x0, y0] = arc(0.125, i), [x1, y1] = arc(0.125, i + 1); k.quad([x0, y0, 0.23], [x0, y0, -0.23], [x1, y1, -0.23], [x1, y1, 0.23], glass); for (const s of [1, -1]) k.tri(s > 0 ? [x0, y0, 0.23] : [x1, y1, -0.23], s > 0 ? [x1, y1, 0.23] : [x0, y0, -0.23], [0, 0.09, 0.23 * s], glass); }
      k.box(0.25, 0.09, 0.46, 0, 0, 0, glass);
      for (let j = 0; j <= 8; j++) { const zz = -0.23 + j * 0.0575; for (let i = 0; i < n; i++) { const [x0, y0] = arc(0.128, i), [x1, y1] = arc(0.128, i + 1), g = 0.0035; k.quad([x0, y0, zz + g], [x0, y0, zz - g], [x1, y1, zz - g], [x1, y1, zz + g], rib); } for (const s of [-1, 1]) k.box(0.007, 0.092, 0.007, s * 0.126, 0, zz, rib); }
      for (const i of [0, 2, 4.5, 7, 9]) { const [a, b] = arc(0.128, i); k.box(0.007, 0.007, 0.47, a, b - 0.003, 0, rib); }
      const dome: [number, number][] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; dome.push([Math.cos(a) * 0.1, Math.sin(a) * 0.12]); }
      k.cyl(0.1, 0.1, 0.07, 0, 0.17, 0, glass, 16); k.lathe(dome, 0, 0.24, 0, glass, 16); k.lathe([[0.1, 0], [0.108, 0.006], [0.1, 0.014]], 0, 0.235, 0, { c: R }, 20);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; k.push(0, 0, 0, a); k.box(0.006, 0.07, 0.006, 0, 0.17, 0.101, rib); for (let j = 0; j < 7; j++) { const [r0, y0] = dome[j], [r1, y1] = dome[j + 1]; k.quad([-0.003, 0.24 + y0, r0 + 0.003], [0.003, 0.24 + y0, r0 + 0.003], [0.003, 0.24 + y1, r1 + 0.003], [-0.003, 0.24 + y1, r1 + 0.003], rib); } k.pop(); }
      cone(k, 0.03, 0.05, 0, 0.355, 0, { c: R, rough: 0.5 }, 12); finial(k, 0, 0.4, 0); k.pop(); out.top = 0.55;
    } else if (dist === 7) { // clock tower over a market hall
      const brick: Mat = { c: '#c26a4c', kind: BLOCKS }, t: Mat = { c: '#f6e7cd', ao: 1 };
      k.box(w, 0.15, 0.44, x, 0, z, brick); k.hip(w, 0.1, 0.44, x, 0.15, z, roof, 0.02, 0.15);
      for (const f of [0, 1, 3] as const) onWall(k, x, z, w, 0.44, f, (l) => { const n = f % 2 ? 4 : 2; for (let i = 0; i < n; i++) { k.push(((i + 0.5) / n - 0.5) * l * 0.92, 0, 0); k.box(0.062, 0.112, 0.006, 0, 0, 0.002, t); k.box(0.046, 0.1, 0.007, 0, 0, 0.003, { c: '#4a3a34', glow: 0.4 + i * 0.05, ao: 1 }); k.pop(); } });
      k.box(0.135, 0.58, 0.135, x, 0, z, brick); for (const y of [0.24, 0.42]) k.box(0.147, 0.012, 0.147, x, y, z, t);
      for (const f of [0, 1, 2, 3] as const) onWall(k, x, z, 0.135, 0.135, f, () => {
        k.push(0, 0.28, 0); windowAt(k, 0.03, 0.09, 7, S + f, false); k.pop();
        k.pushM(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.5, 0)); k.cyl(0.055, 0.055, 0.007, 0, 0, 0, GOLD, 24); k.cyl(0.048, 0.048, 0.009, 0, 0, 0, { c: '#fff6df', glow: 0.55, ao: 1 }, 24); k.pop();
        k.push(0, 0.5, 0.0105); k.box(0.005, 0.034, 0.002, 0, 0, 0, { c: '#2b2622', ao: 1 }); k.pushM(new THREE.Matrix4().makeRotationZ(-1.9)); k.box(0.006, 0.024, 0.002, 0, 0, 0, { c: '#2b2622', ao: 1 }); k.pop(); k.pop();
      });
      k.box(0.16, 0.018, 0.16, x, 0.575, z, t, 0.004); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.018, 0.085, 0.018, x + a * 0.055, 0.59, z + b * 0.055, t);
      k.lathe([[0.034, 0], [0.028, 0.02], [0.016, 0.044], [0, 0.048]], x, 0.61, z, GOLD, 12); k.box(0.145, 0.014, 0.145, x, 0.675, z, t); k.hip(0.13, 0.2, 0.13, x, 0.688, z, roof, 0.012); finial(k, x, 0.875, z, 1.2); out.top = 1.0;
    } else { // the Exchange: temple front and gilt dome
      const m: Mat = { c: '#f3ecdc', rough: 0.6, ao: 0.75 };
      for (let i = 0; i < 3; i++) k.box(w + 0.05 - i * 0.02, 0.018, 0.53 - i * 0.02, x, i * 0.018, z, m, 0.003);
      k.box(w - 0.07, 0.24, 0.38, x, 0.05, z, { ...m, kind: BLOCKS }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const zz = z - 0.215 + i * 0.086; k.lathe([[0.017, 0], [0.013, 0.012], [0.0115, 0.2], [0.018, 0.215], [0.018, 0.225]], x + s * 0.13, 0.054, zz, m, 10, 0.8); }
      onWall(k, x, z, w - 0.07, 0.38, 1, () => { for (const i of [-1, 0, 1]) { k.push(i * 0.11, 0.06, 0); windowAt(k, 0.045, 0.13, 8, S + i, false); k.pop(); } });
      k.box(w + 0.02, 0.035, 0.49, x, 0.278, z, m, 0.004); k.gable(w + 0.02, 0.07, 0.49, x, 0.313, z, roof, m, 0.012);
      k.cyl(0.092, 0.092, 0.08, x, 0.33, z, m, 24); drumWindows(k, x, z, 0.093, 0.35, 8, 8, S); k.lathe([[0.092, 0], [0.104, 0.007], [0.104, 0.016], [0.09, 0.016]], x, 0.408, z, m, 24);
      const dome: [number, number][] = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; dome.push([Math.cos(a) * 0.094, Math.sin(a) * 0.115]); } k.lathe(dome, x, 0.423, z, GOLD, 28); k.cyl(0.02, 0.018, 0.035, x, 0.532, z, m, 10); cone(k, 0.024, 0.04, x, 0.567, z, GOLD, 10); finial(k, x, 0.6, z); out.top = 0.75;
    }
  }
  out.geo = k.geo();
  return out;
}
