import * as THREE from 'three';
import { Kit, shared } from './kit.ts';
import type { Mat } from './kit.ts';
import { NOISE_GLSL, smooth, detail } from './noise.ts';
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } from '../engine/board.ts';

export const SIDE_COLOR = ['#d9553b', '#3a70b8'];
const BODY = ['#e2cfa9', '#363c4b'];

// ---------------------------------------------------------------- knight, sculpted as a distance field

// Profile of a Staunton knight, facing +x, one unit tall.
const PROFILE: [number, number][] = [
  [0.25, 0], [0.285, 0.09], [0.28, 0.2], [0.225, 0.31], [0.15, 0.4], [0.125, 0.465], [0.17, 0.5], [0.25, 0.485], [0.33, 0.445], [0.405, 0.425],
  [0.455, 0.45], [0.475, 0.505], [0.455, 0.565], [0.385, 0.635], [0.31, 0.715], [0.255, 0.8], [0.215, 0.87], [0.185, 0.925], [0.175, 1.03], [0.12, 0.985],
  [0.085, 0.94], [0.0, 0.945], [-0.1, 0.9], [-0.19, 0.81], [-0.255, 0.68], [-0.285, 0.53], [-0.285, 0.36], [-0.27, 0.18], [-0.26, 0],
];
function profileDist(x: number, y: number): number {
  let d = 1e9, inside = false;
  for (let i = 0, j = PROFILE.length - 1; i < PROFILE.length; j = i++) {
    const [ax, ay] = PROFILE[j], [bx, by] = PROFILE[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
    const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return Math.sqrt(d) * (inside ? -1 : 1);
}
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const ell = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) =>
  (Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) * Math.min(rx, ry, rz);

function knightField(x: number, y: number, z: number): number {
  const p = profileDist(x, y), az = Math.abs(z);
  const muzzle = smooth(0.2, 0.44, x) * smooth(0.36, 0.5, y);
  let th = 0.215 - 0.085 * smooth(0.05, 0.75, y) - 0.05 * muzzle;
  // Swell from the outline inwards so the form is round, not a cut-out.
  th = Math.min(th + 0.012, 0.012 + Math.sqrt(Math.max(0, -p) * 0.3));
  let d = smax(p, az - th, 0.06);
  d = smin(d, ell(x, y, az, 0.165, 0.6, 0.075, 0.11, 0.105, 0.07), 0.05);
  // Mane: a raised crest down the back with carved locks.
  const crest = smooth(0.13, 0.03, -p) * smooth(0.12, -0.12, x) * smooth(0.04, 0.12, y);
  if (crest > 0) d -= crest * (0.012 + 0.012 * Math.sin((y * 1.0 + (x + 0.2) * 1.1) * 44));
  d = smax(d, -ell(x, y, az, 0.255, 0.735, 0.115, 0.034, 0.026, 0.04), 0.02);
  d = smin(d, ell(x, y, az, 0.252, 0.732, 0.082, 0.02, 0.02, 0.02), 0.008);
  d = smax(d, -ell(x, y, az, 0.425, 0.53, 0.075, 0.02, 0.016, 0.03), 0.015);
  // Mouth line and the gap between the ears.
  d = smax(d, -Math.max(Math.hypot((y - 0.468 - (x - 0.42) * 0.2) * 1.4) - 0.007, 0.36 - x, 0.045 - az), 0.012);
  d = smax(d, -Math.max(az - 0.022 - (y - 0.94) * 0.35, 0.945 - y), 0.02);
  return d;
}

/** Naive surface nets. */
function meshField(f: (x: number, y: number, z: number) => number, min: number[], max: number[], cell: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[id(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  const vi = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [];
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
    const X = min[0] + (i + x / c) * cell, Y = min[1] + (j + y / c) * cell, Z = min[2] + (k + z / c) * cell, e = cell * 0.8;
    pos.push(X, Y, Z);
    const gx = f(X + e, Y, Z) - f(X - e, Y, Z), gy = f(X, Y + e, Z) - f(X, Y - e, Z), gz = f(X, Y, Z + e) - f(X, Y, Z - e), l = Math.hypot(gx, gy, gz) || 1;
    nor.push(gx / l, gy / l, gz / l);
  }
  const face = (a: number, b: number, c: number, d: number, flip: boolean) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[id(i, j, k)] < 0;
    if (s !== v[id(i + 1, j, k)] < 0) face(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !s);
    if (s !== v[id(i, j + 1, k)] < 0) face(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !s);
    if (s !== v[id(i, j, k + 1)] < 0) face(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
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
    k.add(knightHead(), body); k.pop();
  }
  return k.geo();
}
let headGeo: THREE.BufferGeometry | null = null;
const knightHead = () => (headGeo ??= meshField(knightField, [-0.36, -0.03, -0.27], [0.53, 1.08, 0.27], 0.0135));

const materials: THREE.MeshPhysicalMaterial[] = [];
function material(side: number): THREE.MeshPhysicalMaterial {
  if (materials[side]) return materials[side];
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: side ? 1.9 : 0.9 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = shared.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec4 vMat; varying vec3 vO;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvMat = aMat; vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vMat; varying vec3 vO; uniform float uNight; ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vMat.z < .5) { // fine marble veining, fixed to the piece
        vec2 q = vO.xy*5. + vO.zx*3.7; float w = fbm2(q*1.3); float v = pow(1.-abs(2.*fbm2(q+2.4*w)-1.), 9.);
        ${side ? 'diffuseColor.rgb += v*vec3(.10,.115,.15) + .012*w;' : 'diffuseColor.rgb *= 1.02 - v*vec3(.22,.29,.38) - .10*w;'}
      }`)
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
  m.castShadow = m.receiveShadow = true;
  // Knights look across the board at an angle so their profile is readable from the default camera.
  m.rotation.y = type === KNIGHT ? (side ? -0.55 : 0.55) : type === BISHOP ? 0.7 : 0.15;
  return m;
}
