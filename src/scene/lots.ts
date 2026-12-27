import * as THREE from 'three';
import { N, SQUARES, CHANCE, isChance, DISTRICTS, districtOf, col, row, isLot, priceOf, baseRent } from '../engine/board.ts';
import { Kit, kitMesh, shared, COBBLE, WOOD, SLAB, PLAIN, BLOCKS, PLANKS } from './kit.ts';
import type { Mat } from './kit.ts';
import { Leaves, leafMesh, GREENS } from './nature.ts';
import { building, STRIP_X } from './buildings.ts';
import type { Built } from './buildings.ts';
import { SIDE_COLOR } from './pieces.ts';
import { hash2 } from './noise.ts';

export const worldX = (s: number) => col(s) - (N - 1) / 2;
export const worldZ = (s: number) => (N - 1) / 2 - row(s);
/** The 8x8 board is modelled at one unit a square, then shrunk to sit on the island. */
export const BOARD_SCALE = 7 / N;
const EDGE = N / 2 + 0.13;
/** The paved square a piece stands on: offset east of the building strip. */
export const PAD_X = 0.15, PAD_SIZE = 0.66, PAD_Y = 0.052;
/** Every square between the two armies has its pad off centre, Chance or lot, so pieces line up down a file. */
export const offset = (s: number) => (row(s) > 1 && row(s) < N - 2 ? PAD_X : 0);
const TILE = 0.955, TILE_H = 0.035;

const GILT: Mat = { c: '#f0bf55', metal: 0.85, rough: 0.3, ao: 1 };
/** An upright question mark, 0.4 high, standing on its dot. */
function question(k: Kit, m: Mat) {
  const c = new THREE.CatmullRomCurve3([[-0.1, 0.27], [-0.1, 0.33], [-0.052, 0.388], [0.02, 0.395], [0.09, 0.35], [0.095, 0.275], [0.045, 0.215], [0.004, 0.17], [0, 0.11]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  k.add(new THREE.TubeGeometry(c, 40, 0.029, 12), m); k.ball(0.029, -0.1, 0.27, 0, m, 12); k.ball(0.029, 0, 0.11, 0, m, 12); k.ball(0.036, 0, 0.036, 0, m, 14);
}
/** The gold question mark that turns above each Chance square. */
export class ChanceMarks {
  group = new THREE.Group(); private m: THREE.Mesh[]; private t = 0; private kick = CHANCE.map(() => 0); figures = CHANCE.map((s) => { const f = new Figure(); f.write('', '?', '#ffc93c'); f.mesh.position.x += worldX(s); f.mesh.position.z = worldZ(s); this.group.add(f.mesh); return f; });
  constructor() { const k = new Kit(); question(k, { ...GILT, glow: 0.045 }); const g = k.geo(); this.m = CHANCE.map((s) => { const m = kitMesh(g); m.position.set(worldX(s) + STRIP_X, 0, worldZ(s)); this.group.add(m); return m; }); }
  /** A card is being drawn here: spin up. */
  draw(s: number) { this.kick[CHANCE.indexOf(s)] = 1; }
  update(dt: number) { this.t += dt; this.m.forEach((m, i) => { this.kick[i] = Math.max(0, this.kick[i] - dt * 0.7); const k = this.kick[i]; m.rotation.y += dt * (0.9 + 14 * k * k); m.position.y = TILE_H + 0.105 + 0.014 * Math.sin(this.t * 1.7 + i * 2) + 0.16 * Math.sin(Math.min(1, k * 1.2) * Math.PI); }); }
}

/** Everything that never changes: streets, lot grounds, paved pads, home courts and walls. */
export function makeGround(): THREE.Mesh {
  const k = new Kit();
  k.box(N + 0.02, 0.02, N + 0.02, 0, -0.02, 0, { c: '#8f8674', kind: COBBLE, ao: 1 });
  for (let s = 0; s < SQUARES; s++) {
    const x = worldX(s), z = worldZ(s), light = (col(s) + row(s)) % 2 === 1, d = districtOf[s];
    if (isChance(s)) { // Chance: plum paving with a gold frame
      k.box(TILE + 0.02, TILE_H, TILE + 0.02, x, 0, z, { c: '#6a4f9c', kind: COBBLE, ao: 0.65 }, 0.01);
      k.box(PAD_SIZE + 0.05, 0.012, PAD_SIZE + 0.05, x + PAD_X, TILE_H, z, GILT); k.box(PAD_SIZE, 0.02, PAD_SIZE, x + PAD_X, TILE_H - 0.002, z, { c: '#33225c', rough: 0.5, ao: 1, kind: SLAB }, 0.007);
      k.cyl(0.13, 0.12, 0.03, x + STRIP_X, TILE_H, z, { c: '#d9cdb6', kind: BLOCKS }, 24); k.cyl(0.1, 0.09, 0.05, x + STRIP_X, TILE_H + 0.03, z, { c: '#efe4cc', rough: 0.5 }, 24); k.lathe([[0.1, 0], [0.108, 0.008], [0.1, 0.016]], x + STRIP_X, TILE_H + 0.072, z, GILT, 24);
      for (const e of [-1, 1]) { // a deck of cards on a little stand either side
        k.box(0.13, 0.07, 0.16, x + STRIP_X, TILE_H, z + e * 0.32, { c: '#4a3576', rough: 0.5 }, 0.006); k.box(0.14, 0.01, 0.17, x + STRIP_X, TILE_H + 0.068, z + e * 0.32, GILT, 0.003);
        for (let i = 0; i < 6; i++) { k.push(x + STRIP_X, TILE_H + 0.078 + i * 0.006, z + e * 0.32, (hash2(i, s + e) - 0.5) * 0.22); k.box(0.082, 0.005, 0.12, 0, 0, 0, { c: i % 2 ? '#fff8e8' : '#ff9d3c', ao: 1 }); k.pop(); }
      }
      continue;
    }
    if (d < 0) { // where the armies start: a plain wooden chequer, dark enough for ivory and light enough for ebony
      k.box(TILE + 0.045, TILE_H + 0.013, TILE + 0.045, x, 0, z, { c: light ? '#c0915a' : '#845637', rough: 0.55, ao: 0.8, kind: WOOD }, 0.008);
      continue;
    }
    // The whole square is laid in its set's colour, so the three squares of a set read as one block. The pad says whose it is.
    k.box(TILE + 0.02, TILE_H, TILE + 0.02, x, 0, z, { c: DISTRICTS[d].color, kind: COBBLE, rough: 0.8, ao: 0.75 }, 0.01);
    k.box(PAD_SIZE + 0.035, 0.012, PAD_SIZE + 0.035, x + PAD_X, TILE_H, z, { c: '#3c3027', ao: 1 }, 0.004);
    k.box(PAD_SIZE, 0.02, PAD_SIZE, x + PAD_X, TILE_H - 0.002, z, { c: light ? '#a8957a' : '#85735d', rough: 0.62, ao: 1, kind: SLAB }, 0.007);
  }
  // Low castle walls behind each home court.
  for (const side of [0, 1]) {
    const z = side ? -EDGE : EDGE, st: Mat = side ? { c: '#6d7687', kind: BLOCKS, ao: 0.6 } : { c: '#e2cfa8', kind: BLOCKS, ao: 0.6 }, cap: Mat = { c: side ? '#8b94a5' : '#f3e6c8', ao: 1 };
    k.box(N + 0.1, 0.13, 0.12, 0, -0.02, z, st);
    for (let i = 0, n = Math.round(N / 0.147); i < n; i++) k.box(0.075, 0.045, 0.1, -N / 2 + (i + 0.5) * (N / n), 0.11, z, cap, 0.006);
    for (const x of [-EDGE, EDGE]) {
      k.cyl(0.17, 0.155, 0.42, x, -0.04, z, st, 20); k.lathe([[0.155, 0], [0.185, 0.03], [0.185, 0.07], [0.185, 0.07], [0.12, 0.07]], x, 0.37, z, cap, 20);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.push(x + Math.sin(a) * 0.162, 0.44, z + Math.cos(a) * 0.162, a); k.box(0.07, 0.05, 0.04, 0, 0, 0, cap, 0.005); k.pop(); }
      k.lathe([[0.1, 0], [0.135, 0.004], [0.135, 0.004], [0.06, 0.12], [0, 0.26]], x, 0.44, z, { c: SIDE_COLOR[side], kind: 1, rough: 0.7 }, 18);
      k.ball(0.014, x, 0.7, z, { c: '#e6b95c', metal: 1, rough: 0.3 }, 8);
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; k.push(x + Math.sin(a) * 0.158, 0.2, z + Math.cos(a) * 0.158, a); k.box(0.022, 0.07, 0.006, 0, 0, 0, { c: '#2c333e', glow: 0.4 + i * 0.1, ao: 1 }); k.pop(); }
    }
  }
  // Side kerbs and street lamps along the east and west edges.
  for (const x of [-EDGE + 0.01, EDGE - 0.01]) {
    k.box(0.09, 0.05, N - 0.1, x, -0.02, 0, { c: '#cbbd9f', kind: BLOCKS }, 0.01);
    for (let i = 0; i < N - 1; i++) lamp(k, x, -(N - 2) / 2 + i);
  }
  return kitMesh(k);
}
export const LAMPS: [number, number][] = [];
function lamp(k: Kit, x: number, z: number) {
  const iron: Mat = { c: '#2c3138', rough: 0.5, metal: 0.4 };
  k.cyl(0.02, 0.014, 0.03, x, 0.03, z, iron, 8); k.cyl(0.007, 0.006, 0.23, x, 0.05, z, iron, 6);
  k.lathe([[0.012, 0], [0.024, 0.04], [0.024, 0.04], [0, 0.04]], x, 0.28, z, { c: '#fff0c8', glow: 1.35, rough: 0.3 }, 8); k.lathe([[0.031, 0], [0.014, 0.018], [0, 0.026]], x, 0.32, z, iron, 8);
  LAMPS.push([x, z]);
}

/** What stands on the strip beside the pad until something is built there. */
function plants(s: number): { wild: Leaves; bits: Kit } {
  const d = districtOf[s], wild = new Leaves(s + 101), bits = new Kit(), X = STRIP_X, y = TILE_H;
  const R = (n: number) => hash2(s, n);
  if (d === 0) {
    const t = (x: number, z: number, q: number) => { wild.tree(x, z, q, GREENS, y); for (let i = 0; i < 9; i++) { const a = wild.r() * 6.283, r = 0.15 * q * (0.8 + 0.3 * wild.r()); bits.ball(0.0125 * q + 0.003, x + Math.cos(a) * r, y + (0.2 + 0.15 * wild.r()) * q, z + Math.sin(a) * r, { c: i % 3 ? '#d8392c' : '#e8a13a', rough: 0.35 }, 7); } };
    t(X - 0.01, -0.25, 1.05 + 0.2 * R(1)); t(X + 0.02, 0.16, 0.92 + 0.2 * R(2));
  } else if (d === 1) {
    for (let r = 0; r < 4; r++) for (let i = 0; i < 24; i++) lavender(wild, X - 0.12 + r * 0.08 + (wild.r() - 0.5) * 0.012, -0.445 + (i / 23) * 0.89, y, 1);
  } else if (d === 2) {
    for (let i = 0; i < 620; i++) wild.blade(X - 0.14 + 0.28 * wild.r(), -0.455 + 0.91 * wild.r(), 0.08 + 0.035 * wild.r(), 0.0032, '#a98436', wild.r() < 0.3 ? '#f0cc6a' : '#dfb24c', y);
  } else if (d === 3) {
    const crate: Mat = { c: '#a5784a', kind: PLANKS };
    for (let i = 0; i < 5; i++) { const q = 0.055 + 0.03 * R(i + 3); bits.push(X - 0.07 + 0.15 * R(i + 9), 0, -0.4 + i * 0.13, R(i) * 1.5); bits.box(q, q, q, 0, y, 0, crate, 0.004); bits.pop(); }
    for (let i = 0; i < 4; i++) bits.lathe([[0.026, 0], [0.034, 0.035], [0.026, 0.07], [0.026, 0.07], [0, 0.07]], X + 0.08 - 0.07 * (i % 2), y, 0.24 + i * 0.052, { c: '#87603a', kind: PLANKS }, 12);
    // Coiled rope and a little hoist.
    for (let i = 0; i < 3; i++) bits.lathe([[0.03 - i * 0.004, 0], [0.036 - i * 0.004, 0.006], [0.03 - i * 0.004, 0.012]], X - 0.08, y + i * 0.011, 0.36, { c: '#d8c08c' }, 14);
    bits.box(0.02, 0.28, 0.02, X - 0.1, y, -0.12, { c: '#6f5539' }); bits.box(0.2, 0.016, 0.016, X - 0.02, y + 0.27, -0.12, { c: '#6f5539' }); bits.box(0.004, 0.11, 0.004, X + 0.07, y + 0.16, -0.12, { c: '#e0cfa0' }); bits.box(0.045, 0.045, 0.045, X + 0.07, y + 0.115, -0.12, crate, 0.003);
  } else if (d === 4) {
    for (let r = 0; r < 3; r++) { const x = X - 0.1 + r * 0.1; for (let i = 0; i < 7; i++) { const z = -0.42 + i * 0.14; bits.box(0.008, 0.13, 0.008, x, y, z, { c: '#8a6a48' }); if (i < 6) for (let j = 0; j < 15; j++) wild.leaf(x + (wild.r() - 0.5) * 0.035, y + 0.055 + 0.085 * wild.r(), z + 0.14 * wild.r(), wild.r() - 0.5, 0.8, wild.r() - 0.5, 0.034, wild.r() < 0.18 ? '#a8563a' : ['#6f933e', '#85a648', '#5c7f38'][j % 3], 0.75 + 0.35 * wild.r(), 0.3); if (i < 6 && (i + r) % 2) for (let j = 0; j < 5; j++) bits.ball(0.0075, x + 0.013 * (hash2(i, j) - 0.5) * 2, y + 0.05 + 0.007 * j, z + 0.07, { c: '#5b2a5c', rough: 0.4 }, 6); } bits.box(0.003, 0.003, 0.84, x, y + 0.115, 0, { c: '#b8b0a0' }); }
  } else if (d === 5) {
    wild.pine(X - 0.05, -0.3, 0.66 + 0.12 * R(1), y); wild.pine(X + 0.03, -0.02, 0.52 + 0.12 * R(2), y); wild.pine(X - 0.05, 0.25, 0.6 + 0.12 * R(3), y);
    for (let i = 0; i < 3; i++) bits.pushM(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(X + 0.08 - (i === 2 ? 0.016 : i * 0.032), y + (i === 2 ? 0.04 : 0.015), 0.33)), bits.cyl(0.015, 0.015, 0.13, 0, 0, 0, { c: '#7d5a3a', ao: 1 }, 8), bits.pop();
  } else if (d === 6) {
    const hedge = (l: Leaves, x: number, z: number, r: number) => { l.blob(x, y + r * 0.7, z, r, Math.round(900 * r), 0.02, ['#5f9148', '#70a353', '#548441'], 0.15, 0.95); for (let i = 0; i < 420 * r; i++) { const a = l.r() * 6.283, u = 0.15 + 0.8 * l.r(), q = Math.sqrt(1 - u * u) * r * 1.08; bits.ball(0.0085 + 0.004 * l.r(), x + Math.cos(a) * q, y + r * 0.7 + u * r * 1.0, z + Math.sin(a) * q, { c: ['#f07a9c', '#ffd0dc', '#e2476f', '#fff1ee'][(l.r() * 4) | 0], rough: 0.6 }, 5); } };
    for (let i = 0; i < 5; i++) hedge(wild, X + (i % 2 ? 0.06 : -0.06), -0.38 + i * 0.19, 0.062 + 0.016 * R(i + 2));
  } else if (d === 7) {
    const cloth = [['#d8483f', '#fff3dc'], ['#2f8f8a', '#fff3dc'], ['#e0a02c', '#fff3dc']];
    for (let i = 0; i < 2; i++) { // market stalls
      const z = -0.25 + i * 0.45, c = cloth[(s + i) % 3];
      for (const a of [-1, 1]) for (const b of [-1, 1]) bits.box(0.01, a > 0 ? 0.15 : 0.19, 0.01, X + a * 0.085, y, z + b * 0.13, { c: '#7a5636' });
      for (let j = 0; j < 7; j++) { const z0 = z - 0.147 + j * 0.042; bits.quad([X + 0.115, y + 0.142, z0 + 0.042], [X + 0.115, y + 0.142, z0], [X - 0.1, y + 0.2, z0], [X - 0.1, y + 0.2, z0 + 0.042], { c: c[j % 2], rough: 0.8 }); bits.quad([X + 0.115, y + 0.12, z0 + 0.042], [X + 0.115, y + 0.12, z0], [X + 0.115, y + 0.142, z0], [X + 0.115, y + 0.142, z0 + 0.042], { c: c[j % 2], rough: 0.8 }); bits.quad([X - 0.1, y + 0.196, z0 + 0.042], [X - 0.1, y + 0.196, z0], [X + 0.115, y + 0.138, z0], [X + 0.115, y + 0.138, z0 + 0.042], { c: '#8a7a68' }); }
      bits.box(0.15, 0.06, 0.26, X, y, z, { c: '#9a6f45', kind: PLANKS });
      for (let j = 0; j < 22; j++) bits.ball(0.0115, X - 0.05 + 0.1 * hash2(j, s + i), y + 0.067, z - 0.11 + (j / 22) * 0.22, { c: ['#e8762c', '#cf3a30', '#8fb03c', '#f0c33c'][(j / 6) | 0], rough: 0.45 }, 6);
      bits.ball(0.017, X + 0.07, y + 0.128, z, { c: '#ffb85c', glow: 1.15, rough: 0.5 }, 8);
    }
  } else if (d === 8) { // timber yard: stacked logs, sawn planks, a sawhorse
    const lie = (x: number, h: number, z: number, r: number, len: number, c: string) => { bits.pushM(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, h, z - len / 2)); bits.cyl(r, r, len, 0, 0, 0, { c, kind: PLANKS }, 11); bits.pop(); for (const e of [-1, 1]) { bits.push(x, h, z + (e * len) / 2, e > 0 ? 0 : Math.PI); bits.pushM(new THREE.Matrix4().makeRotationX(Math.PI / 2)); bits.cyl(r * 0.86, r * 0.86, 0.004, 0, 0, 0, { c: '#e6c48e', ao: 1 }, 11); bits.cyl(r * 0.4, r * 0.4, 0.0055, 0, 0, 0, { c: '#c99a5e', ao: 1 }, 9); bits.pop(); bits.pop(); } };
    for (const [n, h, o] of [[4, 0, 0], [3, 1, 0.5], [2, 2, 1]]) for (let i = 0; i < n; i++) lie(X - 0.1 + (i + o) * 0.062, y + 0.031 + h * 0.054, -0.23, 0.031, 0.34, ['#7b4f2e', '#8a5b36', '#6d4527'][(i + h) % 3]);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) bits.box(0.046, 0.014, 0.27, X - 0.075 + i * 0.05, y + j * 0.0185, 0.19 + 0.012 * (R(i + j * 4) - 0.5), { c: ['#d9ae72', '#e3bd84', '#cc9f62'][(i + j) % 3], kind: PLANKS, ao: 0.9 });
    for (const a of [-1, 1]) bits.box(0.17, 0.05, 0.012, X, y, 0.385 + a * 0.022, { c: '#8a6238' }); lie(X, y + 0.066, 0.385, 0.016, 0.1, '#8a5b36');
  } else if (d === 9) { // fountain court: a tiered fountain and clipped box trees
    const st: Mat = { c: '#f3f1ea', rough: 0.5 }, water: Mat = { c: '#58bfe2', rough: 0.06, ao: 1 };
    bits.lathe([[0.125, 0], [0.132, 0.012], [0.12, 0.02], [0.12, 0.05], [0.13, 0.058], [0.13, 0.064], [0.13, 0.064], [0.108, 0.064]], X, y, -0.03, st, 28); bits.lathe([[0.11, 0], [0, 0.001]], X, y + 0.052, -0.03, water, 24);
    bits.lathe([[0.03, 0], [0.016, 0.03], [0.014, 0.1], [0.062, 0.128], [0.068, 0.14], [0.068, 0.14], [0.055, 0.14]], X, y + 0.05, -0.03, st, 20); bits.lathe([[0.057, 0], [0, 0.001]], X, y + 0.183, -0.03, water, 18); bits.lathe([[0.012, 0], [0.008, 0.05], [0.026, 0.066], [0.026, 0.066], [0, 0.066]], X, y + 0.18, -0.03, st, 14); bits.ball(0.013, X, y + 0.258, -0.03, { c: '#e6b95c', metal: 1, rough: 0.3 }, 10);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; bits.cyl(0.0028, 0.0045, 0.075, X + Math.cos(a) * 0.069, y + 0.068, -0.03 + Math.sin(a) * 0.069, { c: '#c9f0fb', rough: 0.08, ao: 1 }, 5); }
    for (const [z, q] of [[-0.35, 0.055], [0.3, 0.055]]) { bits.box(0.07, 0.04, 0.07, X, y, z, { c: '#c9b99c' }, 0.004); bits.cyl(0.006, 0.006, 0.06, X, y + 0.04, z, { c: '#6b4a30' }, 6); wild.blob(X, y + 0.125, z, q, 240, 0.017, ['#4f8a45', '#5f9a50', '#467c3f'], 0.15, 1); }
  }
  return { wild, bits };
}

/** One lavender plant: grey-green mound, thin stems, a flower spike on each. */
function lavender(l: Leaves, x: number, z: number, y: number, s: number) {
  for (let i = 0; i < 5; i++) l.blade(x + (l.r() - 0.5) * 0.03, z + (l.r() - 0.5) * 0.03, 0.036 * s, 0.0035, '#6d8456', '#8ca273', y);
  for (let i = 0; i < 6; i++) { const a = l.r() * 6.283, o = 0.011 + 0.013 * l.r(), px = x + Math.cos(a) * o, pz = z + Math.sin(a) * o, h = (0.052 + 0.03 * l.r()) * s, c = ['#7d58c4', '#9670d8', '#b08fe6'][(l.r() * 3) | 0]; l.blade(px, pz, h, 0.0011, '#7d9162', '#8d9f70', y); l.blade(px + Math.cos(a) * 0.004, pz + Math.sin(a) * 0.004, 0.028 * s, 0.0036, c, c, y + h * 0.72); }
}

const FLAG = (() => { const g = new THREE.PlaneGeometry(0.17, 0.095, 10, 3); g.translate(0.085, 0, 0); return g; })();
function flagMaterial(color: string) {
  const m = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.75 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float x = position.x/.17; vec4 w = modelMatrix*vec4(0.,0.,0.,1.); float p = uTime*5.2 - x*5.5 + w.x*2.3 + w.z*3.1;
        transformed.z += sin(p)*.024*x + sin(p*1.7+1.)*.008*x; transformed.y *= 1.-.45*x*x; transformed.y -= .012*x*x; }`);
  };
  return m;
}
const flagMats = SIDE_COLOR.map(flagMaterial);
const sideMats = SIDE_COLOR.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.38 }));
const poleMat = new THREE.MeshStandardMaterial({ color: '#e6b95c', metalness: 0.9, roughness: 0.35 });
const kerbGeo = (() => { const k = new Kit(), h = 0.05, w = 0.036, q = TILE / 2 - 0.004; const m: Mat = { c: '#fff', kind: PLAIN }; k.box(q * 2, h, w, 0, 0, q - w / 2, m, 0.006); k.box(q * 2, h, w, 0, 0, -q + w / 2, m, 0.006); k.box(w, h, q * 2 - w * 2, q - w / 2, 0, 0, m, 0.006); k.box(w, h, q * 2 - w * 2, -q + w / 2, 0, 0, m, 0.006); return k.geo(); })();
/** The pad itself turns the owner's colour, so ownership reads from any angle and under any building. */
const bandGeo = (() => { const k = new Kit(); k.box(PAD_SIZE + 0.02, 0.022, PAD_SIZE + 0.02, 0, 0, 0, { c: '#fff', kind: SLAB, ao: 1 }, 0.004); return k.geo(); })();
const padMats = ['#dc6146', '#5a93dc'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
/** Poles and boards that go up before a building and come down after it. */
const scaffoldGeo = (() => { const k = new Kit(), w: Mat = { c: '#b98a52', ao: 1 }, X = 0.15, Z = 0.46; for (const x of [-X, X]) for (const z of [-Z, -Z / 3, Z / 3, Z]) k.box(0.014, 1, 0.014, x, 0, z, w); for (const y of [0.3, 0.62, 0.94]) for (const x of [-X, X]) k.box(0.035, 0.012, Z * 2 + 0.05, x, y, 0, { c: '#d3a868', kind: PLANKS, ao: 1 }); for (const y of [0.3, 0.62, 0.94]) for (const z of [-Z, Z]) k.box(X * 2, 0.01, 0.012, 0, y, z, w); return k.geo(); })();
const poleGeo = new THREE.CylinderGeometry(0.0065, 0.008, 0.42, 7).translate(0, 0.21, 0);

/** The figure painted on a pad: the price while the square is for sale, the rent once it is owned. */
class Figure {
  private c = document.createElement('canvas'); private tex: THREE.CanvasTexture; mesh: THREE.Mesh; private said = '';
  constructor() {
    this.c.width = this.c.height = 160; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(figureGeo, new THREE.MeshStandardMaterial({ map: this.tex, transparent: true, depthWrite: false, roughness: 0.7 }));
    this.mesh.position.set(PAD_X, PAD_Y + 0.0062, 0); this.mesh.receiveShadow = true; this.mesh.renderOrder = 4;
  }
  write(small: string, big: string, ink = '#fff8e6') {
    if (this.said === small + big) return; this.said = small + big;
    const g = this.c.getContext('2d')!; g.clearRect(0, 0, 160, 160); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#2a1d14'; g.fillStyle = ink;
    const line = (t: string, px: number, y: number) => { g.font = `800 ${px}px "Figtree Variable", system-ui, sans-serif`; g.lineWidth = px * 0.2; g.strokeText(t, 80, y); g.fillText(t, 80, y); };
    if (small) line(small, 36, 48); line(big, big.length === 1 ? 128 : 58, small ? 100 : 84); this.tex.needsUpdate = true;
  }
}
const figureGeo = new THREE.PlaneGeometry(PAD_SIZE, PAD_SIZE).rotateX(-Math.PI / 2);

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

export class LotView {
  group = new THREE.Group(); s: number; owner = -1; level = 0;
  private wild = new THREE.Group(); private kerb: THREE.Mesh; private band: THREE.Mesh; private scaffold: THREE.Mesh | null = null; private rest: Float32Array | null = null; private pole = new THREE.Group(); private flag: THREE.Mesh;
  private body: THREE.Group | null = null; private old: THREE.Group | null = null;
  readonly figure = new Figure();
  built: Built | null = null; private rise = 1; private base = TILE_H; private mark = 1; private wildK = 1;
  constructor(s: number) {
    this.s = s; this.group.position.set(worldX(s), 0, worldZ(s));
    const { wild, bits } = plants(s);
    // Clutter in the building strip goes when something is built.
    const strip = new Kit(), rest = new Kit();
    for (let v = 0; v < bits.p.length / 3; v += 3) {
      const cx = (bits.p[v * 3] + bits.p[v * 3 + 3] + bits.p[v * 3 + 6]) / 3, t = cx < -0.14 ? strip : rest;
      for (let q = v; q < v + 3; q++) { t.p.push(...bits.p.slice(q * 3, q * 3 + 3)); t.n.push(...bits.n.slice(q * 3, q * 3 + 3)); t.col.push(...bits.col.slice(q * 3, q * 3 + 3)); t.uv.push(...bits.uv.slice(q * 2, q * 2 + 2)); t.mat.push(...bits.mat.slice(q * 4, q * 4 + 4)); }
    }
    if (!wild.empty) this.wild.add(leafMesh(wild));
    if (strip.p.length) this.wild.add(kitMesh(strip));
    if (rest.p.length) this.group.add(kitMesh(rest));
    this.kerb = new THREE.Mesh(kerbGeo, sideMats[0]); this.kerb.receiveShadow = true; this.kerb.visible = false;
    this.band = new THREE.Mesh(bandGeo, padMats[0]); this.band.receiveShadow = true; this.band.visible = false; this.band.position.set(PAD_X, PAD_Y - 0.0175, 0);
    const p = new THREE.Mesh(poleGeo, poleMat), ball = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), poleMat); ball.position.y = 0.425; p.castShadow = true;
    this.flag = new THREE.Mesh(FLAG, flagMats[0]); this.flag.position.set(0.006, 0.36, 0); this.flag.rotation.y = 0.35; this.flag.castShadow = true;
    this.pole.add(p, ball, this.flag); this.pole.position.set(0.42, TILE_H, -0.42); this.pole.visible = false;
    this.group.add(this.wild, this.kerb, this.band, this.pole, this.figure.mesh); this.figure.write('', `$${priceOf(s)}`);
  }
  set(owner: number, level: number, animate: boolean) {
    if (owner === this.owner && level === this.level) return;
    const changedOwner = owner !== this.owner; this.figure.write(owner < 0 ? '' : 'Rent', `$${owner < 0 ? priceOf(this.s) : baseRent(this.s, level)}`);
    this.owner = owner;
    this.kerb.visible = this.band.visible = this.pole.visible = owner >= 0;
    if (owner >= 0) { this.kerb.material = sideMats[owner]; this.band.material = padMats[owner]; this.flag.material = flagMats[owner]; }
    if (changedOwner) this.mark = animate && owner >= 0 ? 0 : 1;
    if (level !== this.level || changedOwner) {
      this.old?.removeFromParent(); this.old = this.body; this.body = null; this.built = null;
      if (level > 0) {
        const b = building(districtOf[this.s], level, owner, this.s), g = new THREE.Group(); this.built = b;
        const m = kitMesh(b.geo); g.add(m); b.geo.computeBoundingSphere(); this.rest = animate ? (b.geo.getAttribute('position').array as Float32Array).slice() : null;
        g.position.y = TILE_H; this.body = g; this.group.add(g);
      }
      this.rise = animate ? 0 : 1;
      this.scaffold?.removeFromParent(); this.scaffold = null;
      if (animate && level > 0) { const f = kitMesh(scaffoldGeo); f.position.set(STRIP_X, TILE_H, level === 1 ? -0.1 : 0); f.scale.set(1, 0.001, level === 1 ? 0.6 : 1); this.scaffold = f; this.group.add(f); this.raise(0); }
      if (!animate) { this.old?.removeFromParent(); this.old = null; }
    }
    this.pole.position.y = this.base = TILE_H + (this.built?.pole ?? 0);
    this.level = level; this.wildK = level > 0 ? 0 : 1;
    if (!animate) { this.wild.scale.setScalar(this.wildK || 0.001); this.wild.visible = this.wildK > 0; if (this.body) this.body.scale.setScalar(1); this.kerb.position.y = 0.006; this.kerb.scale.setScalar(1); this.band.scale.setScalar(1); this.pole.scale.setScalar(1); }
  }
  /** Builds upward: everything above the working height is held down at it, so walls rise course by course and the roof goes on last. */
  private raise(k: number) {
    const g = this.body?.children[0] as THREE.Mesh | undefined, r = this.rest; if (!g || !r) return;
    const p = g.geometry.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array, cut = 0.002 + k * (this.built!.top + 0.45);
    for (let i = 1; i < a.length; i += 3) a[i] = Math.min(r[i], cut);
    p.needsUpdate = true; this.body!.visible = k > 0;
    if (k >= 1) this.rest = null;
  }
  update(dt: number) {
    if (this.mark < 1 && this.owner >= 0) {
      // Claimed: colour spreads from the pad to the lot line, then the flag is driven in.
      this.mark = Math.min(1, this.mark + dt * 1.15);
      const m = this.mark, b = Math.max(0.01, easeBack(Math.min(1, m / 0.35))), k = Math.min(1, Math.max(0, (m - 0.15) / 0.4)), f = Math.min(1, Math.max(0, (m - 0.4) / 0.24)), w = Math.max(0, (m - 0.64) / 0.36);
      this.band.scale.set(b, 1, b); this.kerb.visible = k > 0; const s = 0.55 + 0.45 * easeOut(k); this.kerb.scale.set(s, 1, s); this.kerb.position.y = 0.006;
      this.pole.visible = f > 0; this.pole.position.y = this.base + 0.9 * (1 - f * f); this.pole.rotation.z = Math.sin(w * 22) * 0.16 * (1 - w) ** 2 * (w > 0 ? 1 : 0);
    }
    if (this.rise < 1) {
      this.rise = Math.min(1, this.rise + dt * 0.78);
      const r = this.rise, out = Math.max(0, 1 - r * 5), up = Math.min(1, Math.max(0, (r - 0.18) / 0.62));
      if (this.old) { this.old.scale.set(1, Math.max(0.001, out), 1); if (!out) { this.old.removeFromParent(); this.old = null; } }
      if (this.body) { this.raise(up); const p = Math.max(0, (r - 0.8) / 0.2), q = Math.sin(p * Math.PI) * 0.05; this.body.scale.set(1 + q, 1 - q, 1 + q); }
      if (this.scaffold) { const h = this.built!.top + 0.06, s = r < 0.8 ? easeOut(Math.min(1, r / 0.2)) : 1 - easeOut((r - 0.8) / 0.2); this.scaffold.scale.y = Math.max(0.001, h * s); if (r >= 1) { this.scaffold.removeFromParent(); this.scaffold = null; } }
      const w = this.wildK ? Math.max(0.001, r) : Math.max(0.001, out);
      if (this.wild.visible || this.wildK) { this.wild.visible = w > 0.01; this.wild.scale.set(1, w, 1); }
    }
  }
}
export const makeLots = () => Array.from({ length: SQUARES }, (_, s) => (isLot(s) ? new LotView(s) : null));
