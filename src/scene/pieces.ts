import * as THREE from 'three';
import { Kit, shared } from './kit.ts';
import type { Mat } from './kit.ts';
import { NOISE_GLSL, smooth, detail } from './noise.ts';
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } from '../engine/board.ts';

export const SIDE_COLOR = ['#d9553b', '#3a70b8'];
const BODY = ['#f3e4c4', '#23262f'];
/** Pieces are turned a little larger than the square strictly needs: they are the thing to look at. */
export const GROW = 1.14;

// ---------------------------------------------------------------- knight, carved in relief

type P2 = [number, number];
/** Rounds a drawn outline so no straight edge survives into the carving. */
function soften(pts: P2[], closed: boolean, per = 5): P2[] {
  return new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), closed, 'centripetal').getPoints(pts.length * per).map((v) => [v.x, v.y]);
}
// Staunton knight facing +x, one unit tall, ears added separately. The last run of points is the back of the neck.
const FRONT: P2[] = [
  [-0.05, 0], [0.24, 0], [0.292, 0.07], [0.31, 0.16], [0.292, 0.26], [0.235, 0.35], [0.172, 0.425], [0.148, 0.49], [0.172, 0.53], [0.225, 0.522], [0.29, 0.478], [0.345, 0.437], [0.392, 0.412],
  [0.43, 0.416], [0.452, 0.445], [0.476, 0.482], [0.474, 0.53], [0.44, 0.585], [0.392, 0.65], [0.345, 0.72], [0.312, 0.785], [0.276, 0.842], [0.228, 0.89], [0.165, 0.925],
];
const BACK: P2[] = [[0.09, 0.945], [0.005, 0.938], [-0.085, 0.9], [-0.165, 0.835], [-0.228, 0.745], [-0.27, 0.635], [-0.29, 0.51], [-0.29, 0.38], [-0.278, 0.25], [-0.272, 0.12], [-0.27, 0.02]];
const OUTLINE = soften([...FRONT, ...BACK], true), CREST = soften(BACK, false, 6), CREST_LEN = CREST.map(() => 0);
for (let i = 1; i < CREST.length; i++) CREST_LEN[i] = CREST_LEN[i - 1] + Math.hypot(CREST[i][0] - CREST[i - 1][0], CREST[i][1] - CREST[i - 1][1]);

/** Distance to a segment, and how far along it. */
function seg(x: number, y: number, ax: number, ay: number, bx: number, by: number): P2 {
  const ex = bx - ax, ey = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
  return [Math.hypot(x - ax - ex * t, y - ay - ey * t), t];
}
function outlineDist(x: number, y: number): number {
  let d = 1e9, inside = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [ax, ay] = OUTLINE[j], [bx, by] = OUTLINE[i]; if (ax === bx && ay === by) continue;
    d = Math.min(d, seg(x, y, ax, ay, bx, by)[0]);
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside ? -d : d;
}
const gauss = (d: number, r: number) => Math.exp(-((d / r) ** 2));
const dome = (d: number, r: number) => Math.sqrt(Math.max(0, 1 - (d / r) ** 2));

/** Half thickness of the carving at a point of the profile, and how recessed that point is (for the stain in the cuts). */
function relief(x: number, y: number, far = false): { p: number; h: number; cut: number } {
  const p = outlineDist(x, y); if (p >= 0) return { p, h: 0, cut: 0 };
  const muzzle = smooth(0.24, 0.42, x) * smooth(0.36, 0.46, y), head = smooth(0.5, 0.66, y + x * 0.35);
  let h = 0.205 - 0.075 * smooth(0.02, 0.5, y) - 0.012 * head - 0.038 * muzzle, cut = 0;
  const wide = 0.15 - 0.075 * muzzle; h *= Math.sqrt(1 - (1 - Math.min(1, -p / wide)) ** 2);
  // Round cheek, with a crease where the jaw meets the neck.
  const ch = Math.hypot((x - 0.212) / 1.02, y - 0.637); h += 0.034 * dome(ch, 0.118);
  const crease = gauss(ch - 0.121, 0.0085) * smooth(0.27, 0.2, x + (y - 0.63) * 0.35); h -= 0.016 * crease; cut += 0.7 * crease;
  // Facial ridge from the eye to the nostril, and the hollow above it.
  const [rd] = seg(x, y, 0.292, 0.69, 0.41, 0.545); h += 0.0115 * gauss(rd, 0.017); const [hd] = seg(x, y, 0.345, 0.675, 0.405, 0.595); h -= 0.007 * gauss(hd, 0.015);
  // Eye: socket, ball, heavy upper lid.
  const eu = (x - 0.283) * 0.86 - (y - 0.742) * 0.5, ev = (x - 0.283) * 0.5 + (y - 0.742) * 0.86, e = Math.hypot(eu / 1.45, ev);
  const socket = gauss(e, 0.0235); h -= 0.026 * socket; cut += socket * 0.95; if (e < 0.0155) { h += 0.0235 * dome(e, 0.0155); }
  const [lid] = seg(x, y, 0.236, 0.755, 0.318, 0.779); h += 0.0135 * gauss(lid, 0.0115);
  // Nostril with a flared rim, and the mouth.
  const n = Math.hypot((x - 0.437) / 1.25, y - 0.522); h += 0.011 * gauss(n - 0.021, 0.0095); const pit = gauss(n, 0.0125); h -= 0.03 * pit; cut += pit;
  const [md, mt] = seg(x, y, 0.49, 0.458, 0.372, 0.487), lip = gauss(md, 0.0062) * (1 - 0.6 * mt); h -= 0.022 * lip; cut += lip * 0.9; h += 0.006 * gauss(md - 0.016, 0.008) * (1 - mt);
  // Bridle line of the throat, and the breast.
  const [bd] = seg(x, y, 0.255, 0.13, 0.11, 0.42); h += 0.012 * gauss(bd, 0.045);
  // Mane: heavy locks that leave the crest and sweep down and forward, each with a rounded back, a sharp valley and its own tip.
  let c = 1e9, u = 0;
  for (let i = 1; i < CREST.length; i++) { const [d, t] = seg(x, y, CREST[i - 1][0], CREST[i - 1][1], CREST[i][0], CREST[i][1]); if (d < c) { c = d; u = CREST_LEN[i - 1] + t * (CREST_LEN[i] - CREST_LEN[i - 1]); } }
  const L = CREST_LEN[CREST_LEN.length - 1], v = u / L, reach = 0.185 * smooth(-0.1, 0.2, v) * (1 - 0.35 * smooth(0.6, 1, v));
  // The two sides are half a lock out of step, so from behind the mane parts down the middle instead of running round in hoops.
  const ph = (u - c * 1.05 - 2.2 * c * c) / (0.118 + 0.02 * Math.sin(u * 5)) + (far ? 0.85 : 0.35), f = ph - Math.floor(ph), lock = Math.sin(Math.PI * f) ** 0.7, tip = reach * (0.66 + 0.4 * Math.sqrt(Math.max(0, 1 - (1.7 * f - 0.98) ** 2)));
  const on = smooth(tip + 0.004, tip - 0.008, c) * smooth(0.99, 0.95, v) * smooth(-0.01, 0.03, u);
  if (on > 0) {
    h += on * (0.006 + 0.029 * lock) * Math.min(1, 0.45 + -p / 0.05);
    cut += on * (1 - lock) ** 2 * 0.95;
  }
  const under = gauss(c - tip - 0.004, 0.008) * smooth(0.97, 0.9, v) * smooth(0.02, 0.08, u); h -= 0.006 * under; cut += 0.55 * under;
  return { p, h: Math.max(0.002, h), cut: Math.min(1, Math.max(0, cut)) };
}
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** A pricked ear: a leaning cone, hollowed on the side that faces forward and out. */
function ear(x: number, y: number, z: number): number {
  const A = [0.17, 0.885, 0.05], B = [0.2, 1.055, 0.066], e = B.map((q, i) => q - A[i]), w = [x - A[0], y - A[1], z - A[2]], l2 = e[0] ** 2 + e[1] ** 2 + e[2] ** 2, t = Math.min(1, Math.max(0, (w[0] * e[0] + w[1] * e[1] + w[2] * e[2]) / l2));
  const d = Math.hypot((w[0] - e[0] * t) * 0.82, w[1] - e[1] * t, w[2] - e[2] * t) - (0.041 * (1 - t) ** 0.62 * (1 + 0.55 * t) + 0.004);
  const s = Math.min(1, Math.max(0, (t - 0.2) / 0.6)), hollow = Math.hypot(x - (A[0] + e[0] * t + 0.036), (y - (A[1] + e[1] * (0.2 + 0.6 * s))), z - (A[2] + e[2] * t + 0.014)) - 0.025 * (1 - 0.6 * t);
  return Math.max(d, -hollow);
}
function knightField(x: number, y: number, z: number, r = relief(x, y, z < 0)): number {
  const az = Math.abs(z), body = r.p < 0 ? (az - r.h) * 0.8 : Math.hypot(az, r.p);
  return y > 0.8 && x > 0.05 ? smin(body, ear(x, y, az), 0.02) : body;
}

/** Naive surface nets. */
function meshField(f: (x: number, y: number, z: number, r?: ReturnType<typeof relief>) => number, min: number[], max: number[], cell: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // The carving depends only on the profile position, so it is worked out once per column and side.
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const X = min[0] + i * cell, Y = min[1] + j * cell, near = relief(X, Y), far = relief(X, Y, true); for (let k = 0; k < nz; k++) { const Z = min[2] + k * cell; v[id(i, j, k)] = f(X, Y, Z, Z < 0 ? far : near); } }
  const vi = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], idx: number[] = [], cut: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let x = 0, y = 0, z = 0, c = 0;
    const g = (a: number, b: number, e: number) => v[id(i + a, j + b, k + e)];
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      if (a & bit) continue;
      const b = a | bit, va = g(a & 1, (a >> 1) & 1, a >> 2), vb = g(b & 1, (b >> 1) & 1, b >> 2);
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb); c++;
      x += (a & 1) + (bit === 1 ? t : 0); y += ((a >> 1) & 1) + (bit === 2 ? t : 0); z += (a >> 2) + (bit === 4 ? t : 0);
    }
    if (!c) continue;
    vi[id(i, j, k)] = pos.length / 3;
    const X = min[0] + (i + x / c) * cell, Y = min[1] + (j + y / c) * cell, Z = min[2] + (k + z / c) * cell, side = Z < 0;
    pos.push(X, Y, Z); cut.push(relief(X, Y, side).cut);
  }
  const face = (a: number, b: number, c: number, d: number, flip: boolean) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[id(i, j, k)] < 0;
    if (s !== v[id(i + 1, j, k)] < 0) face(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !s);
    if (s !== v[id(i, j + 1, k)] < 0) face(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !s);
    if (s !== v[id(i, j, k + 1)] < 0) face(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !s);
  }
  // Rub down the grid's stair-steps: shrink a little, then grow back, so the form keeps its size.
  const next: number[][] = pos.length ? Array.from({ length: pos.length / 3 }, () => []) : [];
  for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { next[idx[i + a]].push(idx[i + b]); next[idx[i + b]].push(idx[i + a]); }
  for (const w of [0.55, -0.5, 0.55, -0.5, 0.45]) { const old = pos.slice(); next.forEach((q, i) => { if (!q.length) return; for (let k = 0; k < 3; k++) { let s = 0; for (const j of q) s += old[j * 3 + k]; pos[i * 3 + k] = old[i * 3 + k] + (s / q.length - old[i * 3 + k]) * w; } }); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('cut', new THREE.Float32BufferAttribute(cut, 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- turned pieces

/** Rounded profile between key points: enough segments that the lathe looks turned, not faceted. */
function curve(pts: [number, number][], per = 5): [number, number][] {
  const c = new THREE.CatmullRomCurve3(pts.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  return c.getPoints((pts.length - 1) * per).map((v) => [Math.max(0, v.x), v.y]);
}
function build(type: number, side: number): THREE.BufferGeometry {
  const k = new Kit(), SEG = detail.k < 1 ? 24 : 36;
  const body: Mat = { c: BODY[side], rough: side ? 0.24 : 0.34 }, brass: Mat = { c: '#e0b25a', rough: 0.26, metal: 1 }, enamel: Mat = { c: SIDE_COLOR[side], rough: 0.3 };
  const r = type === PAWN ? 0.2 : type === ROOK ? 0.238 : type === KNIGHT ? 0.238 : 0.245;
  const ring = (R: number, y: number, h: number, m: Mat) => k.lathe([[R - 0.006, 0], [R, h * 0.25], [R, h * 0.75], [R - 0.006, h]], 0, y, 0, m, SEG);
  // Shared foot: a heavy base with an enamel band in the owner's colour and one brass line.
  k.lathe(curve([[r - 0.006, 0], [r, 0.012], [r, 0.03]], 3), 0, 0, 0, body, SEG, 0.55);
  ring(r + 0.003, 0.03, 0.03, enamel);
  k.lathe(curve([[r, 0.06], [r * 0.995, 0.075], [r * 0.9, 0.1], [r * 0.79, 0.112]], 4), 0, 0, 0, body, SEG);
  ring(r * 0.8, 0.112, 0.014, brass);
  const neck = (pts: [number, number][]) => k.lathe(curve(pts), 0, 0, 0, body, SEG);
  if (type === PAWN) {
    neck([[r * 0.76, 0.126], [0.12, 0.17], [0.078, 0.25], [0.066, 0.34], [0.074, 0.375]]);
    k.lathe(curve([[0.07, 0.372], [0.118, 0.386], [0.122, 0.396], [0.07, 0.412]], 4), 0, 0, 0, body, SEG);
    ring(0.074, 0.408, 0.012, brass);
    k.ball(0.107, 0, 0.51, 0, body, 28);
  } else if (type === ROOK) {
    neck([[r * 0.76, 0.126], [0.158, 0.17], [0.135, 0.27], [0.128, 0.4], [0.138, 0.47], [0.152, 0.49]]);
    ring(0.158, 0.488, 0.016, brass);
    k.lathe([[0.15, 0.502], [0.178, 0.525], [0.182, 0.545], [0.182, 0.545], [0.182, 0.605], [0.182, 0.605], [0.125, 0.605], [0.125, 0.605]], 0, 0, 0, body, SEG);
    // The well is a deeper stone with a brass lip, or in low sun it reads as a hole through the piece.
    k.lathe([[0.125, 0.605], [0.125, 0.545], [0.125, 0.545], [0, 0.545]], 0, 0, 0, { c: side ? '#1a1e28' : '#8a7049', rough: 0.7 }, SEG);
    ring(0.128, 0.6, 0.009, brass);
    // Battlements: six merlons cut from the same ring.
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2, a1 = a0 + 0.72, R = 0.182, q = 0.125, y0 = 0.605, y1 = 0.672, n = 5;
      const P = (rad: number, y: number, a: number): [number, number, number] => [Math.sin(a) * rad, y, Math.cos(a) * rad];
      for (let j = 0; j < n; j++) {
        const a = a0 + ((a1 - a0) * j) / n, b = a0 + ((a1 - a0) * (j + 1)) / n;
        k.quad(P(R, y0, a), P(R, y0, b), P(R, y1, b), P(R, y1, a), body); k.quad(P(q, y0, b), P(q, y0, a), P(q, y1, a), P(q, y1, b), body); k.quad(P(R, y1, a), P(R, y1, b), P(q, y1, b), P(q, y1, a), body);
      }
      k.quad(P(q, y0, a0), P(R, y0, a0), P(R, y1, a0), P(q, y1, a0), body); k.quad(P(R, y0, a1), P(q, y0, a1), P(q, y1, a1), P(R, y1, a1), body);
    }
  } else if (type === BISHOP) {
    neck([[r * 0.76, 0.126], [0.142, 0.18], [0.086, 0.29], [0.067, 0.42], [0.075, 0.485]]);
    k.lathe(curve([[0.07, 0.48], [0.125, 0.498], [0.13, 0.51], [0.082, 0.528]], 4), 0, 0, 0, body, SEG);
    ring(0.085, 0.524, 0.014, brass);
    k.lathe(curve([[0.066, 0.538], [0.1, 0.585], [0.113, 0.645], [0.1, 0.71], [0.062, 0.768], [0.028, 0.796], [0.022, 0.805]], 5), 0, 0, 0, body, SEG);
    k.ball(0.03, 0, 0.826, 0, brass, 14);
    // The mitre cut: a dark slot across the head.
    const g = new THREE.TorusGeometry(0.1045, 0.0085, 8, 40, Math.PI * 1.02).rotateX(Math.PI / 2).rotateY(-0.05);
    k.pushM(new THREE.Matrix4().makeRotationZ(-0.72).setPosition(0.012, 0.664, 0)); k.add(g.rotateY(Math.PI / 2), { c: side ? '#07090d' : '#4a3a26', rough: 0.9 }); k.pop();
  } else if (type === QUEEN || type === KING) {
    const h = type === KING ? 0.09 : 0;
    neck([[r * 0.76, 0.126], [0.15, 0.18], [0.095, 0.3], [0.074, 0.46 + h], [0.084, 0.56 + h]]);
    k.lathe(curve([[0.078, 0.555 + h], [0.142, 0.575 + h], [0.147, 0.588 + h], [0.09, 0.608 + h]], 4), 0, 0, 0, body, SEG);
    ring(0.094, 0.603 + h, 0.016, brass);
    if (type === QUEEN) {
      k.lathe(curve([[0.076, 0.617], [0.092, 0.68], [0.132, 0.775], [0.143, 0.8]], 5), 0, 0, 0, body, SEG);
      k.lathe([[0.143, 0.8], [0.146, 0.808], [0.128, 0.808], [0.128, 0.808], [0.1, 0.782]], 0, 0, 0, brass, SEG);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.ball(0.021, Math.sin(a) * 0.133, 0.823, Math.cos(a) * 0.133, brass, 10); }
      k.lathe(curve([[0.115, 0.79], [0.09, 0.835], [0.03, 0.862], [0.018, 0.868]], 4), 0, 0, 0, enamel, SEG);
      k.ball(0.034, 0, 0.892, 0, brass, 14);
    } else {
      k.lathe(curve([[0.078, 0.707], [0.09, 0.77], [0.124, 0.865], [0.13, 0.885]], 5), 0, 0, 0, body, SEG);
      ring(0.135, 0.882, 0.022, brass);
      k.lathe(curve([[0.128, 0.903], [0.1, 0.938], [0.034, 0.962], [0.026, 0.972]], 4), 0, 0, 0, enamel, SEG);
      const c = 0.03; k.box(c, 0.135, c, 0, 0.965, 0, brass, 0.006); k.box(0.096, c, c, 0, 1.022, 0, brass, 0.006);
    }
  } else if (type === KNIGHT) {
    k.lathe(curve([[r * 0.76, 0.126], [r * 0.74, 0.14], [0.16, 0.16], [0, 0.162]], 4), 0, 0, 0, body, SEG);
    const s = 0.62;
    k.pushM(new THREE.Matrix4().compose(new THREE.Vector3(-0.03, 0.145, 0), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
    // Inlaid glass eyes.
    { const at = relief(0.283, 0.742).h; for (const z of [-1, 1]) k.ball(0.0175, 0.283, 0.742, z * (at + 0.004), { c: side ? '#e0b25a' : '#2b1a10', rough: 0.12, metal: side ? 0.6 : 0.51, ao: 1 }, 12); }
    // Stain settles in the cuts, as it does on a carved piece.
    const g = knightHead(), at = k.col.length; k.add(g, body); const q = g.getAttribute('cut'), stain = side ? 0.72 : 0.6;
    for (let i = 0; i < q.count; i++) for (let j = 0; j < 3; j++) k.col[at + i * 3 + j] *= 1 - q.getX(i) * stain * (j === 2 && !side ? 1.12 : 1);
    k.pop();
  }
  return k.geo().scale(GROW, GROW, GROW);
}
let headGeo: THREE.BufferGeometry | null = null;
const knightHead = () => (headGeo ??= meshField(knightField, [-0.34, -0.03, -0.25], [0.52, 1.09, 0.25], detail.k < 0.5 ? 0.018 : detail.k < 1 ? 0.0145 : 0.0104).toNonIndexed());

const materials: THREE.MeshPhysicalMaterial[] = [];
function material(side: number): THREE.MeshPhysicalMaterial {
  if (materials[side]) return materials[side];
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: side ? 1.5 : 0.6 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = shared.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec4 vMat; varying vec3 vO;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvMat = aMat; vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vMat; varying vec3 vO; uniform float uNight; ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vMat.z < .5) { // fine marble veining, fixed to the piece
        vec2 q = vO.xy*5. + vO.zx*3.7; float w = fbm2(q*1.3); float v = pow(1.-abs(2.*fbm2(q+2.4*w)-1.), 9.);
        ${side ? 'diffuseColor.rgb += v*vec3(.10,.115,.15) + .012*w;' : 'diffuseColor.rgb *= 1.02 - v*vec3(.22,.29,.38) - .10*w;'}
      }`)
      .replace('#include <opaque_fragment>', `// Ivory darkens at its outline and ebony lightens, so either stands clear of any square.
      { float e = 1.-abs(dot(normalize(vNormal), normalize(vViewPosition))); ${side ? 'outgoingLight += vec3(.34,.42,.58)*pow(e, 3.)*.55;' : 'outgoingLight *= mix(vec3(1.), vec3(.30,.20,.12), smoothstep(.45, .95, e));'} }
      #include <opaque_fragment>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float rim = pow(1.-abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.); totalEmissiveRadiance += rim*uNight*${side ? 'vec3(.30,.40,.72)' : 'vec3(.05,.07,.14)'}; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.z;');
  };
  return (materials[side] = m);
}

const cache = new Map<number, THREE.BufferGeometry>();
export function makePiece(signed: number): THREE.Mesh {
  const type = Math.abs(signed), side = signed > 0 ? 0 : 1;
  let g = cache.get(signed);
  if (!g) cache.set(signed, (g = build(type, side)));
  const m = new THREE.Mesh(g, material(side));
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; // never dropped at the edge of a turning view
  // Knights look across the board at an angle so their profile is readable from the default camera.
  m.rotation.y = type === KNIGHT ? (side ? -0.55 : 0.55) : type === BISHOP ? 0.7 : 0.15;
  return m;
}
