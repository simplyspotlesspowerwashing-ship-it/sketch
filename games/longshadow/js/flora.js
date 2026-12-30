// Vegetation, rocks, props and obstacles: geometry builders, impostor baking, streaming instancer, grass.
import { THREE, U, NOISE, ROADFN, HGTFN, material, addMesh, dispose, scene, shadowScene, renderer, rng, clamp, lerp, smooth } from './core.js';
import { MATFN, LAYERS } from './textures.js';
import { roadAt, groundY, hasBand, road } from './world.js';
import { cliffKinds, cliffBand } from './cliff.js';
import { cityKinds, cityBand } from './city.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const col = a => new THREE.Vector3(...a.map(c => Math.pow(c, 2.2)));
const L = n => LAYERS.indexOf(n) + '.';
// ---------- JS noise ----------
const hh = (x, y, z) => { let n = Math.imul(x, 0x9E3779B9) ^ Math.imul(y, 0x85EBCA6B) ^ Math.imul(z, 0xC2B2AE35); n ^= n >>> 15; n = Math.imul(n, 0x2C1B3C6D); n ^= n >>> 12; n = Math.imul(n, 0x297A2D39); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  return lerp(lerp(lerp(hh(i, j, k), hh(i + 1, j, k), a), lerp(hh(i, j + 1, k), hh(i + 1, j + 1, k), a), b), lerp(lerp(hh(i, j, k + 1), hh(i + 1, j, k + 1), a), lerp(hh(i, j + 1, k + 1), hh(i + 1, j + 1, k + 1), a), b), c) * 2 - 1; }
const f3 = (x, y, z, o = 4) => { let s = 0, a = .5; for (; o--;) { s += a * n3(x, y, z); x = x * 2.03 + 5.1; y = y * 2.03 + 1.7; z = z * 2.03 + 8.3; a *= .5; } return s; };

// ---------- mesh builder. aC = (bend, ao, variation, leaf flag) ----------
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(p, n, u, v, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(...c); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  tube(pts, rad, seg, c, v0 = 0, vs = .5) {
    let prev = null, d = V(), x = V(1, 0, 0), y = V(); let len = v0;
    pts.forEach((p, k) => { d.copy(pts[Math.min(k + 1, pts.length - 1)]).sub(pts[Math.max(k - 1, 0)]).normalize(); if (k) len += p.distanceTo(pts[k - 1]); y.crossVectors(d, x); if (y.lengthSq() < .01) y.crossVectors(d, V(0, 0, 1)); y.normalize(); x.crossVectors(y, d).normalize();
      const row = []; for (let s = 0; s <= seg; s++) { const a = s / seg * TAU, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); row.push(this.v(p.clone().addScaledVector(n, rad[k]), n, s / seg, len * vs, typeof c === 'function' ? c(k) : c)); }
      if (prev) for (let s = 0; s < seg; s++) this.quad(prev[s], row[s], row[s + 1], prev[s + 1]); prev = row; });
  }
  card(o, dx, dy, tile, c, n) { // tile: atlas cell 0..3 ; o = base centre
    const tu = (tile & 1) * .5, tv = tile >> 1 ? 0 : .5, N = n || V().crossVectors(dx, dy).normalize(), e = .004, q = [];
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) q.push(this.v(o.clone().addScaledVector(dx, s).addScaledVector(dy, t), N, tu + e + (.5 - 2 * e) * (s * .5 + .5), tv + e + (.5 - 2 * e) * t, c)); this.quad(...q);
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); return g; }
}
export { Geo, V };

// ---------- leaf atlas ----------
let atlas;
function leafAtlas() {
  const S = 1024, h = S / 2, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), r = rng(77);
  const g = t => `rgb(${t | 0},${(r() * 255) | 0},0)`;
  const cell = (cx, cy, f) => { x.save(); x.beginPath(); x.rect(cx * h, cy * h, h, h); x.clip(); x.translate(cx * h + h / 2, cy * h + h); f(); x.restore(); };
  // 0: spruce bough (grows upward from bottom centre)
  cell(0, 0, () => { const bough = (px, py, a, len, w, d) => { const dx = Math.sin(a), dy = -Math.cos(a); x.strokeStyle = g(60); x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(px + dx * len, py + dy * len); x.stroke();
      const n = len / 2.1; for (let i = 0; i < n; i++) { const t = i / n, nx = px + dx * len * t, ny = py + dy * len * t; for (const s of [-1, 1]) { const b = a + s * (.55 + r() * .5), l = (12 + r() * 8) * (1 - t * .35); x.strokeStyle = g(70 + r() * 145 + t * 35); x.lineWidth = 1.5 + r() * .8; x.beginPath(); x.moveTo(nx, ny); x.quadraticCurveTo(nx + Math.sin(b) * l * .6, ny - Math.cos(b) * l * .6, nx + Math.sin(b - s * .25) * l, ny - Math.cos(b - s * .25) * l); x.stroke(); } }
      if (d) for (let i = 1; i < 11; i++) for (const s of [-1, 1]) { if (d === 2 && r() < .13) continue; const t = (i + (r() - .5) * .9) / 11.5, L_ = len * .46 * (1 - t * .78) * (.45 + r() * .75); if (d === 1 && L_ < 26) continue; bough(px + dx * len * t, py + dy * len * t, a + s * (.55 + r() * .55), L_, w * .5, d === 2 && L_ > 90 ? 1 : 0); } };
    bough(0, -2, 0, h * .93, 7, 2); });
  const leaf = (px, py, a, l, w, t) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = g(t); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(w, -l * .25, w * .8, -l * .7, 0, -l); x.bezierCurveTo(-w * .8, -l * .7, -w, -l * .25, 0, 0); x.fill(); x.strokeStyle = g(t * .7); x.lineWidth = 1; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -l * .95); x.stroke(); x.restore(); };
  const twig = (px, py, a, len, d, f) => { const n = 5; let X = px, Y = py, A = a; x.lineWidth = 1.5 + d * 1.6; for (let i = 0; i < n; i++) { A += (r() - .5) * .35; const nx = X + Math.sin(A) * len / n, ny = Y - Math.cos(A) * len / n; x.strokeStyle = g(50); x.beginPath(); x.moveTo(X, Y); x.lineTo(nx, ny); x.stroke(); X = nx; Y = ny; if (d) twig(X, Y, A + (i & 1 ? 1 : -1) * (.5 + r() * .5), len * .55, d - 1, f); f(X, Y, A, d); } };
  // 1: broad leaves
  cell(1, 0, () => { for (let k = 0; k < 3; k++) twig(0, 0, (k - 1) * .42 + (r() - .5) * .3, h * (.5 + r() * .26), 2, (X, Y, A, d) => { if (d < 2) if (r() > .2) { const l = 19 + r() * 17, B = A + (r() - .5) * 2.8, T = 70 + r() * 185; for (const [o, k] of [[-1.15, .62], [1.15, .62], [-.6, .85], [.6, .85], [0, 1]]) { leaf(X, Y, B + o, l * k, l * .2 * k + 2.5, T * (.9 + .1 * k)); } } }); });
  // 2: fine leaflets
  cell(0, 1, () => { for (let k = 0; k < 5; k++) twig(0, 0, (k - 2) * .38, h * (.62 + r() * .2), 2, (X, Y, A) => { for (let q = 0; q < 3; q++) leaf(X + (r() - .5) * 12, Y + (r() - .5) * 12, A + (r() - .5) * 2.6, 11 + r() * 9, 3 + r() * 2, 80 + r() * 160); }); });
  // 3: long blades (bamboo)
  cell(1, 1, () => { for (let k = 0; k < 5; k++) twig(0, 0, (k - 2) * .5, h * (.5 + r() * .25), 1, (X, Y, A) => { for (let q = 0; q < 3; q++) leaf(X, Y, A + (r() - .5) * 2.2, 55 + r() * 45, 5 + r() * 3, 90 + r() * 150); }); });
  const im = x.getImageData(0, 0, S, S), d = im.data, out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let q = 0; q < S; q++) { const a = ((S - 1 - y) * S + q) * 4, b = (y * S + q) * 4; const A = d[a + 3]; out[b] = A > 20 ? d[a] : 140; out[b + 1] = A > 20 ? d[a + 1] : 128; out[b + 2] = 0; out[b + 3] = A; }
  const t = new THREE.DataTexture(out, S, S); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- species ----------
const BARK = (k = 0) => [0, 1, .5, 0];
const species = {
  spruce(r, o) { const g = new Geo(), H = 15, lv = 44, w = o.wide ?? .2; const lean = V((r() - .5) * .5, 0, (r() - .5) * .5); const P = t => V(lean.x * t * t, H * t, lean.z * t * t);
    g.tube([0, .1, .35, .7, 1].map(P), [.24, .17, .12, .06, .01], 7, BARK());
    for (let i = 0; i < lv; i++) { const t = .07 + .92 * Math.pow(i / lv, .92), n = i < lv * .8 ? 8 : 5, Ln = (Math.pow(1 - t, .8) * H * w + .24) * (.74 + r() * .42), a0 = r() * TAU;
      for (let k = 0; k < n; k++) { if (r() < .07) continue; const inn = k % 4 === 3, a = a0 + k / n * TAU + (r() - .5) * .5, l = Ln * (.75 + r() * .45) * (inn ? .5 : 1), out = V(Math.cos(a), 0, Math.sin(a)), side = V(-out.z, 0, out.x), dr = lerp(.34, -.45, t) + (r() - .5) * .15 + (inn ? .75 : 0); let p = P(t); const wd = l * (inn ? .62 : .44) + .06, ns = inn || t > .7 ? 2 : 3; let pr = null;
        for (let s = 0; s <= ns; s++) { const q = s / ns, c = p.clone().addScaledVector(out, l * q).add(V(0, -l * (dr * q + .28 * q * q * (1 - t) - .16 * q * q * q), 0)); const N = out.clone().multiplyScalar(.55).add(V(0, .75, 0)).normalize(), row = []; for (const e of [-1, 0, 1]) row.push(g.v(c.clone().addScaledVector(side, e * wd).add(V(0, e ? -wd * .3 : 0, 0)), N.clone().addScaledVector(side, e * .4).normalize(), .25 + e * .245, .503 + q * .494, [t * .5 + q * .3, .35 + .65 * q, r(), 1])); if (pr) { g.quad(pr[0], pr[1], row[1], row[0]); g.quad(pr[1], pr[2], row[2], row[1]); } pr = row; }
        if (!inn && t < .86 && (k + i) % 2 === 0) { const hs = r(), hd = wd * (.75 + r() * .5); let q0 = null; for (let s = 0; s <= 2; s++) { const q = .12 + s * .42, c = p.clone().addScaledVector(out, l * q).add(V(0, -l * (dr * q + .28 * q * q * (1 - t) - .16 * q * q * q), 0)).addScaledVector(side, (hs - .5) * wd * .5), N = side.clone().multiplyScalar(hs < .5 ? -.6 : .6).add(out.clone().multiplyScalar(.6)).add(V(0, .35, 0)).normalize(), k0 = [t * .5 + q * .3, .22 + .45 * q, hs * .7, 1], a_ = g.v(c, N, .25, .503 + q * .48, k0), b_ = g.v(c.clone().add(V(0, -hd, 0)).addScaledVector(out, .12 * l), N, .25 + (hs < .5 ? .245 : -.245), .503 + q * .48, k0); if (q0) g.quad(q0[0], q0[1], b_, a_); q0 = [a_, b_]; } } } }
    return { g: g.build(), h: H * 1.03, w: H * w * 1.25 }; },
  broad(r, o) { const g = new Geo(), H = o.h ?? 11, tips = []; const grow = (p, d, len, rad, dep) => { const pts = [p.clone()], rr = [rad], n = dep > 2 ? 5 : 3; let q = p.clone(), e = d.clone(); for (let i = 1; i <= n; i++) { e.add(V((r() - .5) * .3, .06 + (o.up ?? 0), (r() - .5) * .3)).normalize(); q = q.clone().addScaledVector(e, len / n); pts.push(q); rr.push(rad * (1 - i / n * .5)); }
        g.tube(pts, rr, dep > 2 ? 8 : dep > 1 ? 5 : 3, [clamp(p.y / H) * .4, 1, .5, 0], p.y); if (dep < 3) pts.slice(1).forEach(t => tips.push([t, e.clone()])); if (dep === 0) return;
        const k = dep > 2 ? (o.b ?? 5) : 3; for (let i = 0; i < k; i++) { const t = dep > 2 ? lerp(o.low ?? .45, 1, (i + 1) / k) : .4 + .6 * (i + 1) / k, a = i * 2.4 + r(), u = V(Math.cos(a), 0, Math.sin(a)), sp = o.sp ?? .75; grow(pts[Math.max(1, Math.round(t * n))].clone(), e.clone().multiplyScalar(1 - sp * .55).addScaledVector(u, sp).normalize(), len * (.5 + r() * .22), rr[n] * .72, dep - 1); } };
    grow(V(), V((r() - .5) * .12, 1, (r() - .5) * .12), H * (o.trunk ?? .44), o.rad ?? .22, 3); let c = V(); tips.forEach(t => c.add(t[0])); c.divideScalar(tips.length || 1); let R = 0; tips.forEach(t => R = Math.max(R, t[0].distanceTo(c)));
    if (o.leaf !== 0) for (const [p, d] of tips) for (let k = 0; k < (o.dens ?? 2); k++) { const s = (o.ls ?? 1.25) * (.7 + r() * .6), a = V(r() - .5, r() - .5, r() - .5).normalize(), up = d.clone().multiplyScalar(.6).add(V(r() - .5, (r() - .35), r() - .5).multiplyScalar(1.4)).normalize(), sd = a.cross(up).normalize(), rel = p.clone().sub(c), N = rel.clone().normalize().multiplyScalar(.9).add(V(0, .35, 0)).normalize(); g.card(p.clone().addScaledVector(up, -s * .15), sd.multiplyScalar(s * .5), up.multiplyScalar(s), o.tile ?? 1, [clamp(p.y / H) * .8 + .2, clamp(.25 + .75 * rel.length() / R + rel.y / R * .2), r(), 1], N); }
    g_bbox(g); return { g: g.build(), h: g.hh, w: g.ww }; },
  acacia(r) { const g = new Geo(), H = 6.6; g.tube([V(), V(.12, 1, .05), V(.05, 2.1, .1)], [.27, .2, .17], 8, BARK()); const n = 7; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .6, R = 1.6 + r() * 2.5, e = V(Math.cos(a) * R, H * (.86 + r() * .1), Math.sin(a) * R), b = V(.05, 2, .1), m = b.clone().lerp(e, .5).add(V(-Math.cos(a) * .3, .5, -Math.sin(a) * .3)); g.tube([b, m, e], [.12, .075, .025], 5, [.1, 1, .5, 0]);
        for (let k = 0; k < 5; k++) { const f = e.clone().add(V((r() - .5) * 2.4, .25 + r() * .3, (r() - .5) * 2.4)); g.tube([m.clone().lerp(e, .5), f], [.035, .01], 3, [.2, 1, .5, 0]); } }
      for (let i = 0; i < 330; i++) { const a = r() * TAU, q = Math.sqrt(r()), R = q * (4.3 + .5 * Math.sin(a * 3 + 1)), y = H * .93 + (1 - q * q) * .75 + (r() - .5) * .42 - q * .15, s = .75 + r() * .5, u = V(Math.cos(a) * .7 + (r() - .5), .45 + r() * .5, Math.sin(a) * .7 + (r() - .5)).normalize(), sd = V(r() - .5, (r() - .5) * .5, r() - .5).cross(u).normalize(); g.card(V(Math.cos(a) * R, y - .3, Math.sin(a) * R), sd.multiplyScalar(s * .6), u.multiplyScalar(s * .8), 2, [.5, clamp(.35 + (y - H * .88) / 1.1), r(), 1], V(Math.cos(a) * q * .7, .8, Math.sin(a) * q * .7).normalize()); }
      return { g: g.build(), h: 8, w: 5.4 }; },
  bamboo(r) { const g = new Geo(); for (let i = 0; i < 13; i++) { const a = r() * TAU, R = r() * 1.5, H = 9 + r() * 5, b = V(Math.cos(a) * R, -.2, Math.sin(a) * R), l = V(Math.cos(a) * (1 + r() * 2), 0, Math.sin(a) * (1 + r() * 2)); const P = t => b.clone().add(V(l.x * t * t, H * t - t * t * t * 1.3, l.z * t * t)); g.tube([0, .2, .4, .6, .8, 1].map(P), [.055, .052, .045, .036, .024, .006], 6, k => [k * .16, 1, r(), .3]);
        for (let k = 0; k < 20; k++) { const t = .38 + .62 * r(), p = P(t), q = r() * TAU, s = 1.1 + r() * .7, u = V(Math.cos(q), .1 - r() * .7, Math.sin(q)).normalize(), sd = V(0, 1, 0).cross(u).add(V(0, (r() - .5), 0)).normalize(); g.card(p, sd.multiplyScalar(s * .5), u.multiplyScalar(s), 3, [t, .4 + .6 * t, r(), 1], V(u.x * .6, .75, u.z * .6).normalize()); } }
      return { g: g.build(), h: 14.5, w: 4.4 }; },
  shrub(r, o) { const g = new Geo(), n = o.n ?? 96, tall = o.n ? 1 : 0; for (let i = 0; i < n; i++) { const a = r() * TAU, e = Math.asin(.06 + .94 * r()), u = V(Math.cos(a) * Math.cos(e), Math.sin(e) * .82, Math.sin(a) * Math.cos(e)), q = tall ? 0 : .28 + .42 * Math.sqrt(r()), lump = 1 + .3 * Math.sin(a * 3 + 1) * Math.cos(e), s = tall ? .8 + r() * .3 : .3 + r() * .2, d = u.clone().multiplyScalar(.8).add(V((r() - .5) * .9, .45, (r() - .5) * .9)).normalize(), sd = V(r() - .5, r() - .5, r() - .5).cross(d).normalize(); g.card(u.clone().multiplyScalar(q * lump).add(V(0, -.06, 0)), sd.multiplyScalar(s * (tall ? .22 : .5)), d.multiplyScalar(s), o.tile ?? 2, [.4, clamp(.2 + q * 1.1 + u.y * .25), r(), 1], u.clone().add(V(0, .3, 0)).normalize()); } return { g: g.build(), h: 1.05, w: 1 }; },
};
function g_bbox(g) { let h = 0, w = 0; for (let i = 0; i < g.p.length; i += 3) { h = Math.max(h, g.p[i + 1]); w = Math.max(w, Math.hypot(g.p[i], g.p[i + 2])); } g.hh = h * 1.02; g.ww = w * 1.02; }

function ico(det, f, uvs) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, m = new Map(), idx = [], P = []; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = v.toArray().map(q => Math.round(q * 1e4)).join(); if (!m.has(k)) { m.set(k, P.length); P.push(f(v.normalize())); } idx.push(m.get(k)); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap(v => v.toArray()), 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length * 2), 2)); o.setIndex(idx); o.computeVertexNormals(); return o; }
const rockF = (sd, fl = .72, sharp = .5) => v => { // facet planes carve a believable fractured block
  const r = rng(sd * 97 + 3); let k = 1; if (!rockF.c) rockF.c = {}; const pl = rockF.c[sd] ??= Array.from({ length: 15 }, () => [V(r() - .5, r() - .5, r() - .5).normalize(), .62 + r() * .3]);
  for (const [n, d] of pl) { const c = v.dot(n); if (c > .05) k = Math.min(k, lerp(1, d / c, sharp + .4)); } k = Math.min(k, 1.05) * (1 + .13 * f3(v.x * 2 + sd, v.y * 2, v.z * 2, 5) + .05 * Math.abs(f3(v.x * 6, v.y * 6 + sd, v.z * 6, 4))); return V(v.x * k, (v.y * fl) * k + fl * .55, v.z * k); };
const chev = s => { const g = new Geo(); for (const x of [-.3, .3]) g.tube([V(x, -.4, .05), V(x, 1.75, .05), V(x, 1.76, .05)], [.03, .03, .001], 6, [0, 1, .5, 0]); for (const f of [-1, 1]) { const n = V(0, 0, f), q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([i, j]) => g.v(V(-i * f * .52, .75 + j * 1.0, f * .012), n, (f < 0 ? i * s : i) * .5 + .5, j, [0, 1, .5, f < 0 ? .9 : .3])); g.quad(...q); } return [g.build()]; };
const props = {
  rock: (s = 1) => [ico(24, rockF(s)), ico(10, rockF(s)), ico(4, rockF(s))],
  slab: (s = 9) => [ico(24, v => { const e = V(Math.sign(v.x) * Math.pow(Math.abs(v.x), .45), v.y, Math.sign(v.z) * Math.pow(Math.abs(v.z), .5)); const n = 1 + .12 * f3(v.x * 1.7 + s, v.y * 2, v.z * 1.7, 5), t = 1 - .25 * Math.max(v.y, 0) + .1 * n3(v.y * 3, s, 0); return V(e.x * .52 * n * t + v.y * .1, (v.y * 1.0 + .85) * 1.25, e.z * .2 * n * t); })],
  ice: (s = 5) => [ico(20, rockF(s, .85, .6)), ico(10, rockF(s, .85, .6)), ico(4, rockF(s, .85, .6))],
  cone: () => [ico(24, v => { const h = v.y * .5 + .5, R = Math.sqrt(Math.max(1 - v.y * v.y, 0)); const e = 1 - h; const q = V(v.x, 0, v.z); q.normalize(); const rr = (v.y < -.9 ? R * 2.3 : Math.max(e, .03)) * 1.0; const n = 1 + .06 * f3(v.x * 4, v.y * 4, v.z * 4, 4); return V(q.x * rr * n, Math.max((v.y + .9) / 1.9, 0) * .86 * n, q.z * rr * n); })],
  basalt: () => { const g = new Geo(), r = rng(5); const c = []; const hx = .44; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = (i + (j & 1) * .5) * hx, z = j * hx * .866, d = Math.hypot(x * .9, z * 1.1); if (d > 1.62) continue; c.push([x, z, Math.max(.12, 1.75 + 1.25 * n3(x * 1.1 + 3, .3, z * 1.1 + 1) - Math.max(0, d - .75) * 1.5 + (r() - .5) * .34)]); } for (const [x, z, h] of c) { const v = [.5 + r() * .2, 1, r(), 0]; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, b = (k + 1) / 6 * TAU, R = .252, n = V(Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)), A = V(x + Math.cos(a) * R, 0, z + Math.sin(a) * R), Bb = V(x + Math.cos(b) * R, 0, z + Math.sin(b) * R), At = A.clone().setY(h), Bt = Bb.clone().setY(h - .02); A.y = Bb.y = -1; g.quad(g.v(Bb, n, 1, 0, v), g.v(A, n, 0, 0, v), g.v(At, n, 0, 1, v), g.v(Bt, n, 1, 1, v)); const u = V(0, 1, 0), t = [g.v(V(x, h + .025, z), u, 0, 0, v), g.v(Bt, u, 0, 0, v), g.v(At, u, 0, 0, v)]; g.i.push(...t); } } return [g.build()]; },
  log: () => { const g = new Geo(), r = rng(8), n = 14, p = [], q = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push(V((t - .5) * 2, .1 + .012 * Math.sin(t * 9), .02 * Math.sin(t * 5))); q.push(.1 * (1.12 - .28 * t) * (1 + .05 * Math.sin(i * 7.7))); } g.tube(p, q, 18, [0, 1, .5, 0], 0, 3); for (const e of [0, n]) { const c = p[e], N = V(e ? 1 : -1, 0, 0), m = g.v(c, N, .5, .5, [0, 1, .5, .7]); let pr; for (let s = 0; s <= 18; s++) { const a = s / 18 * TAU, i = g.v(c.clone().add(V(0, Math.cos(a) * q[e], Math.sin(a) * q[e])), N, .5 + Math.cos(a) * .5, .5 + Math.sin(a) * .5, [0, 1, .5, .7]); if (s) e ? g.i.push(m, pr, i) : g.i.push(m, i, pr); pr = i; } }
    for (let i = 0; i < 7; i++) { const t = .15 + r() * .75, a = (r() - .2) * 2.6, c = p[Math.round(t * n)]; const d = V((r() - .3) * .1, Math.cos(a), Math.sin(a)).normalize(); g.tube([c.clone(), c.clone().addScaledVector(d, .1 + .1 * r()), c.clone().addScaledVector(d, .17 + r() * .16).add(V(.05, 0, 0))], [.022, .015, .008], 6, [0, 1, .5, 0], 0, 3); } return [g.build()]; },
  bale: () => { const g = new Geo(), n = 40; const ring = (x, R) => { const a = []; for (let s = 0; s <= n; s++) { const t = s / n * TAU, k = R * (1 + .02 * n3(s * .8, x * 3, 1)); a.push(V(x, .98 + Math.cos(t) * k, Math.sin(t) * k)); } return a; }; const xs = [[-.98, .9], [-.92, .985], [-.5, 1], [0, .99], [.5, 1], [.92, .985], [.98, .9]]; let pr; for (const [x, R] of xs) { const row = ring(x, R).map((p, s) => g.v(p, V(Math.abs(x) > .95 ? Math.sign(x) * .7 : 0, Math.cos(s / n * TAU), Math.sin(s / n * TAU)).normalize(), s / n * 6, x, [0, 1, .5, .8])); if (pr) for (let s = 0; s < n; s++) g.quad(pr[s], pr[s + 1], row[s + 1], row[s]); pr = row; } for (const e of [-1, 1]) { const N = V(e, 0, 0), m = g.v(V(e, .98, 0), N, 0, 0, [0, 1, .5, .9]); let q; ring(e * .98, .9).forEach((p, s) => { const i = g.v(p, N, (p.y - .98), p.z, [0, 1, .5, .9]); if (s) e > 0 ? g.i.push(m, q, i) : g.i.push(m, i, q); q = i; }); } return [g.build()]; },
  barrier: () => { const g = new Geo(), pr = [[-.3, 0], [-.3, .08], [-.17, .26], [-.1, .82], [-.08, .84], [.08, .84], [.1, .82], [.17, .26], [.3, .08], [.3, 0]]; for (let i = 0; i < pr.length - 1; i++) { const [a, b] = pr[i], [c, d] = pr[i + 1], n = V(0, c - a, -(d - b)); n.set(0, (c - a), -(d - b)).normalize(); const N = V(0, n.y, n.z); const q = [[-1.5, a, b], [1.5, a, b], [1.5, c, d], [-1.5, c, d]].map(([x, z, y]) => g.v(V(x, y, z), N, x / 3 + .5, y, [0, 1, .5, .6])); g.quad(q[0], q[3], q[2], q[1]); } for (const e of [-1.5, 1.5]) { const N = V(Math.sign(e), 0, 0), m = g.v(V(e, .3, 0), N, .5, .3, [0, 1, .5, 0]); const q = pr.map(([z, y]) => g.v(V(e, y, z), N, .5, y, [0, 1, .5, 0])); for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; e > 0 ? g.i.push(m, b, a) : g.i.push(m, a, b); } } return [g.build()]; },
  post: () => { const g = new Geo(); g.tube([V(0, -.3, 0), V(0, 1.02, 0), V(0, 1.05, 0)], [.052, .045, .001], 8, [0, 1, .5, 0], -.3, 1); return [g.build()]; },
  chevl: () => chev(1), chevr: () => chev(-1),
  pole: () => { const g = new Geo(); g.tube([V(0, -.5, 0), V(.03, 4, 0), V(0, 8.6, 0), V(0, 8.62, 0)], [.15, .125, .1, .001], 9, [0, 1, .5, 0], 0, .3); g.tube([V(-1.25, 7.9, .1), V(1.25, 7.9, .1)], [.055, .055], 4, [0, 1, .5, 0]); g.tube([V(-.7, 7.88, .1), V(0, 7.25, .1), V(.7, 7.88, .1)], [.02, .02, .02], 4, [0, 1, .5, 0]); for (const x of [-1.15, -.55, .55, 1.15]) g.tube([V(x, 7.93, .1), V(x, 8.07, .1), V(x, 8.12, .1)], [.03, .05, .02], 7, [0, 1, .5, .5]); return [g.build()]; },
  turbine: () => { const g = new Geo(); const T = [0, .2, .5, .8, 1].map(t => V(0, t * 62, 0)); g.tube(T, [1.9, 1.75, 1.5, 1.2, 1.05], 24, [0, 1, .5, 0]); g.tube([V(0, 62.6, 3.2), V(0, 62.8, 3), V(0, 62.9, -1), V(0, 62.8, -2.4), V(0, 62.8, -2.5)], [.4, 1.25, 1.35, 1.1, .1], 16, [0, 1, .5, 0]); g.tube([V(0, 62.8, -2.5), V(0, 62.8, -3.4), V(0, 62.8, -4.1)], [1.2, .95, .05], 16, [0, 1, .5, .4]);
    for (let b = 0; b < 3; b++) { const a = b / 3 * TAU, d = V(Math.sin(a), Math.cos(a), 0), s = V(Math.cos(a), -Math.sin(a), 0), rows = []; const sec = 14; for (let i = 0; i <= 18; i++) { const t = i / 18, R = .6 + t * 30, c = (t < .06 ? .75 : t < .22 ? lerp(.75, 2.5, (t - .06) / .16) : lerp(2.5, .35, (t - .22) / .78)), th = t < .06 ? .75 : lerp(.55, .06, t), tw = lerp(.35, .04, t), row = []; for (let k = 0; k <= sec; k++) { const q = k / sec * TAU, u = Math.cos(q), w = Math.sin(q) * (t < .06 ? 1 : (u > 0 ? 1 : 1 + u * .85)); const X = (u * .5 + .2) * c, Z = w * th * .5; const x = X * Math.cos(tw) - Z * Math.sin(tw), z = X * Math.sin(tw) + Z * Math.cos(tw); row.push(g.v(V(0, 62.8, -3.2).addScaledVector(d, R).addScaledVector(s, x).add(V(0, 0, z)), s.clone().multiplyScalar(u * .35).add(V(0, 0, w || .001)).normalize(), t, u, [0, 1, .5, .4])); } if (rows.length) { const p = rows[rows.length - 1]; for (let k = 0; k < sec; k++) g.quad(p[k], row[k], row[k + 1], p[k + 1]); } rows.push(row); } } return [g.build()]; },
  saguaro: () => { const g = new Geo(); const arm = (pts, R) => { const cur = new THREE.CatmullRomCurve3(pts), n = 22, P = cur.getPoints(n), rib = 15, seg = rib * 4; const st = g.p.length / 3; const rad = P.map((p, i) => R * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (i / n - .86) / .14), 2))) + .001) * (.84 + .16 * Math.sin(i / n * 2.6))); g.tube(P, rad, seg, [0, 1, .5, 0], 0, 1); for (let i = st; i < g.p.length / 3; i++) { const k = (i - st) % (seg + 1), row = Math.floor((i - st) / (seg + 1)), q = Math.pow(Math.abs(Math.cos(k / seg * Math.PI * rib)), .6), c = P[row]; const f = .8 + .2 * q; g.p[i * 3] = c.x + (g.p[i * 3] - c.x) * f; g.p[i * 3 + 1] = c.y + (g.p[i * 3 + 1] - c.y) * f; g.p[i * 3 + 2] = c.z + (g.p[i * 3 + 2] - c.z) * f; g.c[i * 4 + 1] = .35 + .65 * q; g.c[i * 4 + 2] = q; } }; arm([V(0, -.4, 0), V(.04, 2, .02), V(0, 4.5, .05), V(.03, 6.6, 0)], .29); arm([V(.1, 2.6, 0), V(.75, 2.5, .1), V(1.05, 3, .12), V(1.08, 4.9, .1)], .2); arm([V(-.1, 3.2, 0), V(-.65, 3.1, -.15), V(-.9, 3.6, -.2), V(-.9, 5.2, -.18)], .185); const b = g.build(); b.computeVertexNormals(); return [b]; },
  mound: () => [ico(24, v => { const h = v.y * .5 + .5, R = Math.sqrt(Math.max(1 - v.y * v.y, 0)); const n = 1 + .5 * f3(v.x * 1.7, v.y * 1.2, v.z * 1.7 + 4, 4); return V(v.x * (.5 + .6 * (1 - h)) * n + .15 * Math.sin(h * 4), h * 2.3 * (1 + .25 * n3(v.x * 2, 0, v.z * 2)) - .15, v.z * (.5 + .6 * (1 - h)) * n); })],
  dead: null,
};

// ---------- materials ----------
const FADE = `varying float vF;`, FADEV = (k) => `{vec3 o=(M*vec4(0,0,0,1)).xyz;float d=distance(o,uCam);vF=${k};}`;
const treeMat = (o, bake) => material({
  uniforms: { uAt: { value: atlas }, cL0: { value: col(o.leaf0 ?? [.1, .16, .07]) }, cL1: { value: col(o.leaf1 ?? [.3, .36, .15]) }, cL2: { value: col(o.leaf2 ?? o.leaf1 ?? [.3, .36, .15]) }, cB: { value: col(o.bark ?? [.3, .25, .2]) }, cB2: { value: col(o.bark2 ?? [.16, .13, .1]) }, uSnow: { value: o.snow ?? 0 }, uFd: { value: o.fd ?? 90 } }, side: THREE.DoubleSide, a2c: !bake, defines: { ...(o.birch ? { BIRCH: 1 } : {}), ...(bake ? { BAKE: bake } : {}) },
  vhead: `${FADE}varying float vI;uniform float uFd;`, vert: bake ? 'vF=1.;vI=.5;' : `${FADEV('1.-smoothstep(uFd-4.,uFd,d)')}vI=fract(sin(dot(M[3].xz,vec2(12.98,78.2)))*437.5);`,
  wvert: bake ? '' : `{float s=uWind.z*aC.x*aC.x;float t=uTime*1.3+w.x*.12+w.z*.09;w.xz+=uWind.xy*s*(.16*sin(t)+.1*sin(t*2.3+1.)+.12);if(aC.w>.9){w.xyz+=uWind.z*.022*sin(uTime*vec3(6.1,7.3,5.7)+w.zxy*3.+aC.z*20.);}}`,
  fhead: `${FADE}varying float vI;uniform sampler2D uAt;uniform vec3 cL0,cL1,cL2,cB,cB2;uniform float uSnow;${NOISE}${MATFN}`,
  frag: `if(vF<.02)discard;if(vC.w>.9){vec4 t=texture(uAt,vUv);vec2 dx=dFdx(vUv)*1024.,dy=dFdy(vUv)*1024.;float lod=.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1.));float a=t.a*(1.+lod*${bake ? '.03' : '.13'});float lf=t.g;${bake ? 'if(a<.42)discard;' : 'alpha=clamp((a-.45)/max(fwidth(a),.0001)+.5,0.,1.)*vF;if(alpha<.02)discard;'}
    float fl_=${bake ? '.8' : '1.-smoothstep(1.2,3.,lod)*.6'};N=normalize(normalize(vN)+(vec3(lf,fract(lf*7.3),fract(lf*17.7))-.5)*1.15*fl_);alb=mix(cL0,mix(cL1,cL2,clamp(vI*1.3-.15+(vC.z-.5)*.7+(lf-.5)*.5*fl_,0.,1.)),t.r*(.8+.28*vC.z));float in_=smoothstep(.15,.95,vC.y);ao=.1+.9*in_;alb*=.42+.58*in_;rough=mix(.85,.6,fl_*lf);tr=.55*ao*ao;float sn=smoothstep(.62,1.12,(gl_FrontFacing?.32:-.12)+N.y*.4+vC.y*.42+t.r*.38+(vC.z-.5)*.5+(vI-.5)*.25)*uSnow;alb=mix(alb,vec3(.82,.86,.92),sn);tr*=1.-sn*.6;}
    else if(vC.w>.2){alb=mix(cL1,cL0,.3)*(.8+.5*vC.z);float nd=fract(vUv.y*2.2);alb*=1.-.5*smoothstep(.06,.0,abs(nd-.5));rough=.4;}
    else{Mt m=mt(${L('bark')},vec2(vUv.x*2.,vUv.y*.7));alb=mix(cB2,cB,m.t.r);
     #ifdef BIRCH
     float bk=smoothstep(.1,.4,fbm(vec2(vUv.x*5.,vUv.y*9.),4)+.12);alb=mix(alb,vec3(.03,.028,.025),bk);
     #endif
     N=normalize(N+vec3(m.n.x,0.,m.n.y)*.5);ao=m.ao;rough=.9;alb=mix(alb*(1.-.25*uSnow),vec3(.8,.84,.9),uSnow*smoothstep(.35,.75,N.y+fbm(vUv*vec2(3.,2.),3)*.9));}`,
  post: bake === 1 ? 'gl_FragColor=vec4(sqrt(alb),1.);return;' : bake === 2 ? 'gl_FragColor=vec4(normalize(vN)*(gl_FrontFacing||vC.w>.9?1.:-1.)*.5+.5,vC.w>.9?ao*.5+.5:ao*.5);return;' : '',
  dhead: 'uniform sampler2D uAt;', dfrag: `if(vC.w>.9&&texture(uAt,vUv).a<.45)discard;` });
const impMat = (o, A, B, w, h) => material({ uniforms: { uIA: { value: A }, uIB: { value: B }, uSz: { value: new THREE.Vector2(w, h) }, uFd: { value: o.fd ?? 90 }, uFar: { value: o.far ?? 900 }, uSnow: { value: o.snow ?? 0 } }, a2c: true, side: THREE.DoubleSide,
  vhead: `${FADE}uniform vec2 uSz;uniform float uFd,uFar;varying mat3 vM;`,
  vert: `${FADEV('smoothstep(uFd-9.,uFd-4.,d)*(1.-smoothstep(uFar*.86,uFar,d))')}vM=mat3(M);`,
  wvert: `{vec3 o=M[3].xyz;float s=length(M[1].xyz);
   #ifdef DEPTH
   vec2 v=normalize(uSunDir.xz);
   #else
   vec2 v=normalize(uCam.xz-o.xz);
   #endif
   vec2 r=vec2(v.y,-v.x);w.xyz=o+vec3(r.x,0,r.y)*position.x*uSz.x*s+vec3(0,position.y*uSz.y*s,0);vec3 l=vec3(v.x,0,v.y)*mat3(M)/s;float a=atan(l.x,l.z);float k=floor(a/6.2831853*8.+.5);vUv=vec2((mod(k+8.,8.)+position.x*.5+.5)/8.,position.y);}`,
  fhead: `${FADE}varying mat3 vM;uniform sampler2D uIA,uIB;uniform float uSnow;`,
  frag: `if(vF<.02)discard;vec4 a=texture(uIA,vUv),b=texture(uIB,vUv);float A=a.a*1.3;{vec2 q=vUv*vec2(1024.,256.);vec2 qi=floor(q),qf=q-qi;qf=qf*qf*(3.-2.*qf);
#define HQ(o) fract(sin(dot(qi+o,vec2(12.9898,78.233)))*43758.5)
float nz=mix(mix(HQ(vec2(0)),HQ(vec2(1,0)),qf.x),mix(HQ(vec2(0,1)),HQ(vec2(1,1)),qf.x),qf.y);A+=(nz-.5)*.75*smoothstep(1.25,.5,a.a)*smoothstep(.05,.3,a.a)*(1.-smoothstep(.8,2.2,fwidth(q.x)));}alpha=clamp((A-.42)/max(fwidth(A),.001)+.5,0.,1.)*vF;if(alpha<.05)discard;alb=a.rgb*a.rgb/max(a.a*a.a,.05);N=normalize(vM*(b.rgb/max(a.a,.05)*2.-1.));float q=b.a/max(a.a,.05);ao=q>.5?q*2.-1.:q*2.;tr=q>.5?.42*ao:0.;rough=.7;`,
  dhead: 'uniform sampler2D uIA;', dfrag: 'if(texture(uIA,vUv).a<.4)discard;' });
const COVER = `uniform vec3 cC0,cC1,cR0,cR1;uniform vec4 uK;`;
const rockMat = (b, o = {}) => { const g = b.ground, R = o.col ?? g.R; return material({ uniforms: { cR0: { value: col(R[1]) }, cR1: { value: col(R[2]) }, cC0: { value: col((g.C ?? g.A)[1]) }, cC1: { value: col((g.C ?? g.A)[2]) }, uK: { value: new THREE.Vector4(o.cover ?? g.rockCover ?? .25, o.scale ?? 1, o.tr ?? 0, g.stripe ?? 0) }, uGlow: { value: o.glow ?? 0 } },
  vhead: 'varying vec3 vO,vON;varying float vS;', vert: 'vO=position;vON=normal;vS=length(M[0].xyz);',
  fhead: `varying vec3 vO,vON;varying float vS;uniform float uGlow;${NOISE}${MATFN}${COVER}`,
  frag: `vec3 q=vO*vS/uK.y,w=pow(abs(normalize(vON)),vec3(5.));w/=w.x+w.y+w.z;Mt a=mt(LR,q.zy*.28),b=mt(LR,q.xz*.28+.3),c_=mt(LR,q.xy*.28+.6);Mt d1=mt(LR,(w.x>.5?q.zy:w.y>.5?q.xz:q.xy)*1.1+.2);
   vec2 t=a.t*w.x+b.t*w.y+c_.t*w.z;float h=a.h*w.x+b.h*w.y+c_.h*w.z;alb=mix(cR0,cR1,clamp(t.r*.8+.1+.3*fbm(vP.xz*.4+vP.y,3)+.3*(d1.t.r-.5),0.,1.));if(uK.w>0.){float s=gn(vec2(vO.y*vS*1.4+fbm(q.xz,2),3.))+.5*gn(vec2(vO.y*vS*5.,1.));alb*=1.+uK.w*.4*s;}
   vec3 nn=vec3(0,a.n.y,a.n.x)*w.x+vec3(b.n.x,0,b.n.y)*w.y+vec3(c_.n.x,c_.n.y,0)*w.z;N=normalize(N+(nn*.8+.35*vec3(d1.n.x,d1.n.y,-d1.n.x))*${(o.nb ?? 1).toFixed(2)});rough=mix(a.r,b.r,w.y);ao=(a.ao*w.x+b.ao*w.y+c_.ao*w.z)*smoothstep(-.35,.6,vO.y+.35);alb*=mix(.7,1.,ao);
   float k=smoothstep(.55,.9,N.y+h*.2-.1)*uK.x;alb=mix(alb,mix(cC0,cC1,t.g),k);rough=mix(rough,.9,k);tr=uK.z;${o.glow ? `float gk=smoothstep(.02,.003,abs(fbm(q.xz*1.1+q.y*.9,5)))*smoothstep(.02,.22,fbm(q.zx*.35+7.,2))*smoothstep(.75,.0,vO.y);emis=vec3(5.,.8,.07)*gk*uGlow;` : ''}`, defines: { LR: L(R[0]) } }); };
const propMat = (o) => material({ uniforms: { uC0: { value: col(o.c0) }, uC1: { value: col(o.c1) }, uSnow: { value: o.snow ?? 0 } }, side: o.side ?? THREE.FrontSide, defines: { KIND: o.kind },
  vhead: 'varying vec3 vO;', vert: 'vO=position;' + (o.vert ?? ''),
  fhead: `varying vec3 vO;uniform vec3 uC0,uC1;uniform float uSnow;${NOISE}${MATFN}`,
  frag: `
  #if KIND==0
   if(vC.w>.65){float r=length(vUv-.5)*2.;float g=sin(r*60.+fbm(vUv*6.,3)*6.)*.5+.5;alb=mix(vec3(.42,.28,.15),vec3(.62,.46,.28),g)*(.6+.4*smoothstep(1.,.85,r))*(1.-.4*smoothstep(.02,.0,abs(fbm(vUv*3.,3))));rough=.85;}else{Mt m=mt(${L('bark')},vUv*vec2(2.,.6));alb=mix(uC0,uC1,m.t.r);N=normalize(N+vec3(m.n.y,m.n.x,m.n.x)*.7);ao=m.ao;rough=.92;float ms=smoothstep(.2,.6,N.y+fbm(vP.xz*2.,3)*.8-.2);alb=mix(alb,vec3(.09,.11,.03),ms*.5);}
  #elif KIND==1
   float st=fbm(vec2(vUv.x*(vC.w>.85?1.:30.),vUv.y*(vC.w>.85?1.:9.))*vec2(6.,8.),4);float sp=vC.w>.85?sin(length(vUv)*70.+fbm(vUv*9.,3)*5.)*.5+.5:.5;float fi=fbm(vP.xy*vec2(38.,9.)+vP.z*31.,3);alb=mix(uC0,uC1,clamp(.5+st*.8+fi*.7+(sp-.5)*.6,0.,1.));N=normalize(N+vec3(fi,st,fi)*.55);ao=.75+.25*sp;rough=.95;tr=.15;
  #elif KIND==2
   float n=fbm(vP.xz*2.+vP.y*3.,5),n2=fbm(vO.xy*9.,4);alb=mix(uC0,uC1,.5+n*.8);alb*=1.-.35*smoothstep(.0,.4,n2)*smoothstep(.5,.0,vO.y);if(vC.w>.5&&vO.y>.34&&vO.y<.74){float s=fract((vO.x+vO.y)*.9);float w=smoothstep(-.35,.0,n2+n);alb=mix(alb,s<.5?vec3(.62,.05,.02):vec3(.72),w*.9);rough=.55;}N=normalize(N+.12*vec3(n2,n,n2));
  #elif KIND==3
   alb=vec3(.68);rough=.5;if(uSnow>.2){alb=mix(vec3(.7,.16,.02),vec3(.75),step(.5,fract(vO.y*2.2)));}if(vO.y>.72&&vO.y<.94)alb=vec3(.02);if(vO.y>.78&&vO.y<.89){alb=uC1;emis=uC1*uHead*.5;}alb*=.8+.3*fbm(vec2(vUv.x*6.,vO.y*5.),3)+.1;if(vO.y<.3)alb*=mix(.6,1.,vO.y/.3);
  #elif KIND==4
   float v=fbm(vP.xz*.2+vP.y*.05,3);alb=vec3(.74,.75,.76)*(.93+.12*v);rough=.42;
  #elif KIND==5
   float q=vC.z;alb=mix(uC0,uC1,q*.7+.3*fbm(vP.xz*3.+vP.y*2.,3)+.1);float sp=step(.8,q)*step(.55,fract(vO.y*22.))*(.6+.4*h1(ivec2(floor(vO.y*22.),floor(vUv.x*60.))));alb=mix(alb,vec3(.62,.56,.42),sp*.6);ao=vC.y;alb=mix(alb,vec3(.23,.17,.11),smoothstep(.9,.2,vO.y));rough=.75;tr=.08;
  #elif KIND==7
   alb=vec3(.3,.31,.32);rough=.4;metal=.5;if(vC.w>.8){metal=0.;vec2 q=vUv;float e=min(min(q.x,1.-q.x),min(q.y,1.-q.y));float v=q.x-abs(q.y-.5)*.62;float k=step(.18,v)*step(v,.5);vec3 a=vec3(.86,.52,.02);alb=mix(a,vec3(.012),k);if(e<.03)alb=vec3(.012);rough=.38;emis=alb*(.12+uHead*.9);alb*=.86+.25*fbm(vUv*5.+vP.xz,4);}
  #elif KIND==6
   if(vC.w>.4){alb=vec3(.3,.34,.33);rough=.15;}else{Mt m=mt(${L('bark')},vec2(vUv.x,vUv.y*.4));alb=mix(uC0,uC1,m.t.r);N=normalize(N+vec3(m.n.x,0,m.n.y)*.3);rough=.95;}
  #endif
  alb=mix(alb,vec3(.86,.89,.94),uSnow*smoothstep(.3,.75,N.y+.3*fbm(vP.xz*3.,3)));` });

// ---------- impostor baking ----------
let jobs = [], kept = {}; // drawn once their shaders have compiled in the background, so a tunnel never stalls
function bakeImpostor(g, w, h, o) {
  const out = []; for (const k of [1, 2]) { const T = new THREE.WebGLRenderTarget(2048, 512, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 4 });
    const m = new THREE.Mesh(g, treeMat(o, k)), s = new THREE.Scene(); s.add(m); m.frustumCulled = false; jobs.push(async () => { renderer.setRenderTarget(T); await renderer.compileAsync(s, new THREE.OrthographicCamera()); renderer.setRenderTarget(T); renderer.setClearColor(0, 0); renderer.clear();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = new THREE.OrthographicCamera(-w, w, h, 0, .1, 200); c.position.set(Math.sin(a) * 60, 0, Math.cos(a) * 60); c.lookAt(0, 0, 0); T.viewport.set(i * 256, 0, 256, 512); T.scissor.set(i * 256, 0, 256, 512); renderer.setRenderTarget(T); renderer.render(s, c); }
    if (kept[k]) m.material.dispose(); else kept[k] = m.material; }); T.texture.anisotropy = 4; out.push(T); }
  return out;
}

// ---------- registry & streaming ----------
let kinds = {}, order = [], bands = new Map(), biome, seed, rts = [], grass = [], obstacles = [];
const CAP = 9000;
function inst(geo, mat, cap = CAP, ord = 2, sg) { const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.renderOrder = ord; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return addMesh(m, scene, sg); }
export const isTree = k => species[k];
function addKind(name, e) {
  if (kinds[name]) return kinds[name]; const b = biome, r = rng(name.length * 131 + 7), k = kinds[name] = { name, lods: [], e }; order.push(k);
  if (e.geos) { k.far = e.far; const [a, z] = e.geos; if (z) { k.lods.push([inst(a, e.mat, 500, 2), 0, e.lodAt], [inst(z, e.mat, 1500, 2), e.lodAt, e.far]); } else k.lods.push([inst(a, e.mat, 3000), 0, e.far]); return k; }
  const sp = e.sp ?? name.replace(/\d+$/, '');
  if (species[sp]) { const o = { far: 1000, fd: 90, ...(e.o ?? {}) }, s = species[sp](r, o); k.h = s.h; const imp = s.h > 2.5; if (!imp) o.fd = o.fd2 ?? 130; k.fd = o.fd; k.lods.push([inst(s.g, treeMat(o), imp ? 900 : 6000), 0, o.fd]);
    if (imp) { const [A, B] = bakeImpostor(s.g, s.w, s.h, o); rts.push(A, B); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); k.lods.push([inst(q, impMat(o, A.texture, B.texture, s.w, s.h)), o.fd - 9, o.far]); const a = k.lods[0][0], im = k.lods[1][0], t2 = new THREE.InstancedMesh(q, im.userData.twin.material, 1); t2.instanceMatrix = a.instanceMatrix; Object.assign(t2, { frustumCulled: false, matrixAutoUpdate: false, matrixWorldAutoUpdate: false }); t2.userData = { src: a, cMin: 2 }; a.userData.twin2 = t2; a.userData.twin.userData.cMax = 1; im.userData.twin.userData.cMin = 1; shadowScene.add(t2); } else k.lods[0][0].userData.twin.userData.cMax = 2;
    k.far = imp ? o.far : o.fd; return k; }
  const sn = b.snowy ?? 0, G = props[sp](e.seed); let m;
  if (sp === 'rock' || sp === 'slab' || sp === 'basalt' || sp === 'mound') m = rockMat(b, { ...(sp === 'basalt' ? { nb: .35 } : {}), ...(sp === 'mound' ? { col: ['dirt', [.42, .24, .14], [.62, .4, .25]], cover: 0 } : {}), ...(e.o ?? {}) });
  else if (sp === 'ice') m = rockMat(b, { col: ['ice', [.32, .55, .68], [.8, .92, .97]], cover: .8, tr: .5, ...(e.o ?? {}) });
  else if (sp === 'cone') m = rockMat(b, { col: ['sand', [.7, .68, .66], [.93, .92, .9]], cover: 0, tr: .1 });
  else if (sp === 'log') m = propMat({ kind: 0, c0: [.16, .11, .08], c1: [.42, .33, .25], snow: sn, ...(e.o ?? {}) });
  else if (sp === 'bale') m = propMat({ kind: 1, c0: [.42, .31, .14], c1: [.84, .7, .42] });
  else if (sp === 'barrier') m = propMat({ kind: 2, c0: [.42, .41, .38], c1: [.66, .65, .61], snow: sn });
  else if (sp === 'post') m = propMat({ kind: 3, c0: [1, 1, 1], c1: [.95, .3, .06], snow: sn * .4 });
  else if (sp === 'turbine') m = propMat({ kind: 4, c0: [1, 1, 1], c1: [1, 1, 1], vert: `if(aC.w>.35&&p.z<-2.45){float a=uTime*.95+M[3].x;float c=cos(a),s=sin(a);p.y-=62.8;p.xy=mat2(c,s,-s,c)*p.xy;n.xy=mat2(c,s,-s,c)*n.xy;p.y+=62.8;}` });
  else if (sp === 'saguaro') m = propMat({ kind: 5, c0: [.13, .2, .1], c1: [.4, .47, .26] });
  else if (sp === 'chevl' || sp === 'chevr') m = propMat({ kind: 7, c0: [1, 1, 1], c1: [1, 1, 1], snow: sn * .3 });
  else if (sp === 'pole') m = propMat({ kind: 6, c0: [.2, .16, .13], c1: [.46, .39, .33], snow: sn });
  k.far = e.far ?? 700; if (G[2]) { const lo = G[2]; k.lods.push([inst(G[0], m, 400, 2, G[1]), 0, 34], [inst(G[1], m, 1500, 2, lo), 34, 110], [inst(lo, m, 5000), 110, k.far]); k.lods[2][0].userData.twin.userData.cMin = 2; } else k.lods.push([inst(G[0], m, 2500), 0, k.far]); return k;
}
const noise2 = (x, z) => f3(x, 0, z, 3);
const tmpM = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tp = V(), ts = V();
function put(B, name, x, y, z, s, ry, tilt = 0, sy, r2 = 0) { te.set(tilt, ry, r2); tq.setFromEuler(te); tmpM.compose(tp.set(x, y, z), tq, typeof s === 'number' ? ts.set(s, sy ?? s, s) : ts.copy(s)); (B[name] ??= []).push(new Float32Array(tmpM.elements)); }
let S0 = 0, S1 = 1e9, SB = 0;   // race span along the road
export function setSpan(a, b, c = 0) { S0 = a; S1 = b; SB = c; }
function makeBand(b) {
  const B = { obs: [] }, r = rng((seed ^ Math.imul(b + 5000, 0x9E3779B1)) >>> 0), z0 = b * 128, o = {}, sea = biome.terr.sea ? biome.terr.sea[0] : (biome.water ? biome.water.y : -1e4);
  for (const e of biome.flora) { const n = e.n * (Q.dens ?? 1); for (let i = 0; i < n; i++) { const z = z0 + r() * 128, sd = e.side ?? (r() < .5 ? -1 : 1), u = r(), d = e.min + (e.max - e.min) * Math.pow(u, e.bias ?? 1.6), k1 = r(), k2 = r(), k3 = r(), k4 = r(); roadAt(z, o); const c = Math.sqrt(1 + o.t * o.t), lat = sd * (o.w + d), x = o.x - lat / c, zz = z + lat * o.t / c;
      if (Math.abs(x) > 505 || !hasBand(Math.floor(zz / 128))) continue; roadAt(zz, o); if (Math.abs(x - o.x) / Math.sqrt(1 + o.t * o.t) < o.w + e.min * .8) continue;
      if (e.cl && noise2(x * (e.cf ?? .012) + 31 + (e.cs ?? 0), zz * (e.cf ?? .012)) < e.cl - .5 + k4 * .22) continue; const y = groundY(x, zz); if (y < sea + (e.wet ? -.4 : .35)) continue;
      const sl = Math.hypot(groundY(x + 2, zz) - groundY(x - 2, zz), groundY(x, zz + 2) - groundY(x, zz - 2)) / 4; if (sl > (e.slope ?? .5)) continue;
      const s = lerp(e.s[0], e.s[1], Math.pow(k1, e.sb ?? 1.5)); const nm = e.v ? e.k + (1 + Math.floor(k2 * e.v)) : e.k; put(B, nm, x, y - (e.sink ?? .06) * s, zz, e.asp ? V(s * (.7 + k2 * .7), s * (.55 + k3 * .7), s * (.7 + k4 * .6)) : s, k3 * TAU, (k2 - .5) * (e.tilt ?? .08), e.asp ? undefined : s * (.88 + k2 * .28) * (e.flat ?? 1)); } }
  // roadside furniture
  const R = biome.road; if (R.posts) for (let z = z0; z < z0 + 128; z += R.posts) { roadAt(z, o); const c = Math.sqrt(1 + o.t * o.t); for (const s of [-1, 1]) { const l = s * (o.w + 1.15), x = o.x - l / c, zz = z + l * o.t / c; put(B, 'post', x, o.y - .02, zz, 1, 0, (r() - .5) * .08, biome.snowy ? 2.1 : 1.15); } }
  if (R.poles && b % 1 === 0) for (let z = z0; z < z0 + 128; z += 64) { roadAt(z, o); const c = Math.sqrt(1 + o.t * o.t), l = R.poles * (o.w + 11), x = o.x - l / c, zz = z + l * o.t / c; if (hasBand(Math.floor(zz / 128))) put(B, 'pole', x, groundY(x, zz), zz, 1, Math.atan(o.t), 0); }
  if (biome.city) cityBand(B, biome, z0, r, put); if (biome.cliff) cliffBand(B, biome, z0, r, put);
  // arrow boards on the outside of real bends
  for (let q = Math.ceil(z0 / 15) * 15; q < z0 + 128; q += 15) { roadAt(q + 8, o); const cv = o.c; if (Math.abs(cv) < .0105 || q < 60) continue; const e = Math.sign(cv); roadAt(q, o); const c = Math.sqrt(1 + o.t * o.t), l = e * (o.w + (biome.city ? .7 : 2.1)), x = o.x - l / c, zz = q + l * o.t / c; put(B, e > 0 ? 'chevl' : 'chevr', x, Math.max(biome.city ? o.y : groundY(x, zz), o.y - .5) - .05, zz, 1, Math.atan(o.t) + e * .16); }
  // obstacles, laid out in readable patterns with a guaranteed lane
  const ob = biome.obst; let sA = road.s[(z0 / 4) & 8191], sB = road.s[((z0 + 128) / 4) & 8191]; const first = 230, gap = (ob.gap ?? 105) * 1.25;
  for (let q = Math.ceil(sA / gap); q * gap < sB; q++) { const s = q * gap; if (s < S0 + first || s > S1 - 70) continue; const rr = rng((seed ^ Math.imul(q + 77, 0x5bd1e995)) >>> 0); const dif = smooth(0, 5200, s + SB); const z = z0 + 128 * (s - sA) / (sB - sA); 
    const place = (lat, dz, K, sc) => { const zz0 = z + dz; roadAt(zz0, o); const c = Math.sqrt(1 + o.t * o.t), x = o.x - lat / c, zz = zz0 + lat * o.t / c, a = Math.atan(o.t) + (K.yaw === undefined ? rr() * TAU : K.yaw + (rr() - .5) * (K.jit ?? .3)); const sz = sc * lerp(K.s[0], K.s[1], rr()), name = K.v ? K.k + (1 + Math.floor(rr() * K.v)) : K.k; roadAt(zz, o); put(B, name, x, o.y - (K.sink ?? .05) * sz, zz, sz, a); B.obs.push({ x, z: zz, a, r: K.r * sz, l: (K.l ?? 0) * sz, h: K.h * sz, y: o.y, hit: -9, soft: K.soft }); };
    const K = ob.list[Math.floor(rr() * ob.list.length)], hx = (K.l || K.r) * K.s[1], long = !!K.l, lane = lerp(4.7, 3.9, dif), side = (e, q) => long ? e * (-w_ + lane + hx + q * 1.4) : null, w_ = biome.road.w, W = o.w || biome.road.w, w = biome.road.w, p = rr(), sd = rr() < .5 ? -1 : 1; 
    if (p < .34) { place(side(sd, rr()) ?? sd * w * (.12 + rr() * .5), 0, K, 1); if (dif > .3 && rr() < dif) place(side(-sd, 1 + rr()) ?? -sd * w * (.75 + rr() * .2), long ? 34 : 16 + rr() * 14, K, .85); }
    else if (p < .62) { const c = (rr() - .5) * w * .9, g = lerp(2.9, 2.35, dif); for (const e of [-1, 1]) { let l = c + e * (g + hx); for (let i = 0; i < 3 && Math.abs(l) - hx < w - .3; i++) { place(l, (rr() - .5) * 3, K, .92); l += e * (hx * 2.1 + .5); } } }
    else if (p < .84) { const g = long ? 42 : 32; place(side(sd, .2) ?? sd * w * .5, 0, K, 1); place(side(-sd, .2) ?? -sd * w * .5, g, K, 1); if (dif > .35 && !long) place(sd * w * .45, 2 * g, K, 1); }
    else { place(side(sd, .5) ?? sd * w * .85, 0, K, 1.1); if (!long) place(sd * w * .3, 5, K, .9); } }
  return B;
}
export let Q = { dens: 1, grass: 1 };
export async function buildFlora(b, sd, tick = async () => { }) {
  for (const k of order) for (const [m] of k.lods) dispose(m); for (const g of grass) { dispose(g); } for (const t of rts) t.dispose(); rts = []; grass = []; kinds = {}; order = []; bands.clear(); biome = b; seed = sd; last = V(1e9); atlas ??= leafAtlas();
  const ex = (e, o) => { if (e.v) for (let i = 1; i <= e.v; i++) addKind(e.k + i, { ...e, seed: i * 3 + (o || 0) }); else addKind(e.k, e); };
  if (b.city) for (const k of cityKinds(b)) { addKind(k.name, k); await tick(); }
  if (b.cliff) for (const k of cliffKinds(b)) { addKind(k.name, k); await tick(); }
  for (const e of b.flora) { ex(e); await tick(); } for (const e of b.obst.list) { ex(e); await tick(); } addKind('chevl', { far: 420 }); addKind('chevr', { far: 420 }); if (b.road.posts) addKind('post', { far: 260 }); if (b.road.poles) addKind('pole', { far: 900 });
  for (const j of jobs.splice(0)) { await j(); await tick(); }
  if (b.grass) for (const l of [0, 1]) grass.push(makeGrass(b.grass, l));
}
// only the half of the lawn in front of the camera is drawn
const gF = { value: new THREE.Vector2(0, 1) };
export function aimGrass(fz, fx = 0) { gF.value.set(fx, fz); for (const g of grass) { const N = g.userData.N, n = Math.ceil(N * (Math.abs(fz) > .8 ? .56 : Math.abs(fz) > .45 ? .75 : 1)); g.geometry.instanceCount = N * n; if (g.userData.lite) g.userData.lite.instanceCount = N * n; g.material.uniforms.uGz.value = fz > 0 ? N - n : 0; } }
let last = V(1e9), active = [], lf = V(0, 0, 1);
// what stands behind the camera only casts shadows, so it is sorted last and left out of the main view
export function updateFlora(cam, force, f = lf) {
  if (!force && cam.distanceToSquared(last) < 36 && lf.x * f.x + lf.z * f.z > .95 * Math.hypot(f.x, f.z)) return; last.copy(cam); { const l = Math.hypot(f.x, f.z) || 1; lf = V(f.x / l, 0, f.z / l); } const b0 = Math.floor((cam.z - 150) / 128), b1 = Math.floor((cam.z + (biome.city ? 1800 : 1050)) / 128); let made = 0;
  for (const k of bands.keys()) if (k < b0 - 1 || k > b1 + 2) bands.delete(k);
  active = []; for (let b = b0; b <= b1; b++) { let B = bands.get(b); if (!B) { if (made && !force) continue; if (!hasBand(b) || !hasBand(b + 1) || !hasBand(b - 1)) continue; B = makeBand(b); bands.set(b, B); made++; if (made && !force) last.x = 1e9; } active.push(B); }
  for (const k of order) for (const [m, a, d] of k.lods) { let n = 0, nf = 0; const A = m.instanceMatrix.array, cap = A.length / 16, a2 = a ? (a - 9) ** 2 : 0, d2 = (d + 9) ** 2, exact = k.lods.length > 1 && !m.material.uniforms.uFd; for (let back = 0; back < 2; back++) { if (back) nf = n; for (const B of active) { const l = B[k.name]; if (!l) continue; for (const e of l) { const dx = e[12] - cam.x, dz = e[14] - cam.z, q = dx * dx + dz * dz; if ((dx * lf.x + dz * lf.z < -15) !== !!back || q < (exact && a ? a * a : a2) || q > (exact && !a ? d * d : d2)) continue; if (n >= cap) break; A.set(e, n++ * 16); } } } m.count = nf; m.userData.all = n; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; }
  obstacles = active.flatMap(B => B.obs);
}
export const nearObstacles = () => obstacles;

// ---------- grass ----------
function makeGrass(o, ring, lite) {
  const N = ring ? 170 : 150, cell = ring ? (o.cell ?? .5) * 2.7 : (o.cell ?? .5), g = new THREE.InstancedBufferGeometry(), p = [], idx = [], c = [], bl = lite ? 5 : ring ? 8 : 10, seg = lite ? 1 : ring ? 2 : 3, r = rng(3 + ring);
  for (let b = 0; b < bl; b++) { const a = r() * TAU, d = Math.sqrt(r()) * .6, h = .6 + r() * .55, bd = .15 + r() * .5, base = p.length / 3; for (let s = 0; s <= seg; s++) for (const e of s < seg ? [-1, 1] : [0]) { p.push(e, s / seg, b); c.push(a, d, h, bd); } for (let s = 0; s < seg; s++) { const q = base + s * 2; if (s < seg - 1) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else idx.push(q, q + 1, q + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(idx); g.instanceCount = N * N; if (lite) return g;
  const m = material({ side: THREE.DoubleSide, shadow: !ring && o.shadow !== false, uniforms: { gC0: { value: col(o.c0) }, gC1: { value: col(o.c1) }, gC2: { value: col(o.c2 ?? o.c1) }, uG: { value: new THREE.Vector4(o.h, o.w ?? .012, o.cover ?? .5, o.min ?? .6) }, uG2: { value: new THREE.Vector4(cell, N, o.ear ?? 0, biome.terr.sea ? biome.terr.sea[0] + .5 : -1e4) }, uG3: { value: new THREE.Vector4(o.freq ?? .06, o.maxSlope ?? .6, o.snow ?? 0, o.rows ?? 0) }, uGz: { value: 0 }, uGF: gF },
    vhead: `${NOISE}${ROADFN}${HGTFN}uniform vec4 uG,uG2,uG3;uniform float uGz;uniform vec2 uGF;varying vec3 vG;`,
    vert: `float N=uG2.y,cl=uG2.x;vec2 ij=vec2(float(gl_InstanceID%int(N)),float(gl_InstanceID/int(N))+uGz)-N*.5;vec2 cb=floor(uCam.xz/cl)+ij;ivec2 ci=ivec2(cb);vec2 jt=h22(ci);vec2 gp=(cb+jt)*cl;float rnd=h1(ci+51);
     vec2 rl=gp-uCam.xz;float rr=length(rl);float ed=1.-smoothstep(.72,1.,rr/(cl*N*.5));if(dot(rl,uGF)<rr*.36-3.)ed=0.;${ring ? `float inn=${((o.cell ?? .5) * 75 * .78).toFixed(1)};ed*=smoothstep(inn,inn*1.25,rr);` : ''}if(ed<=0.){p=vec3(0,-1e5,0);vG=vec3(0);}else{vec4 ri=roadInfo(gp);float d=abs(ri.x)-ri.z;float nz=fbm(gp*uG3.x,3)*.9+.5;float cv=smoothstep(1.-uG.z-.18,1.-uG.z+.18,nz+rnd*.3-.1)*smoothstep(uG.w,uG.w+2.2,d+nz*1.2);
     float gy=hTex(gp);float sl=abs(hTex(gp+vec2(1.5,0))-gy)+abs(hTex(gp+vec2(0,1.5))-gy);cv*=1.-smoothstep(uG3.y,uG3.y*1.6,sl/1.5);cv*=step(uG2.w,gy);
     float S=ed*cv;float a=aC.x+rnd*6.28,t=position.y;vec2 dir=vec2(cos(a),sin(a));float hh_=uG.x*aC.z*(.65+.6*rnd)*(.55+.6*nz)*S;float wd=.62*uG.y*${ring ? '2.6' : '1.'}*(1.-.55*t)*(1.+uG2.z*step(.6,t)*1.6);float bd=aC.w*(.7+.6*jt.x);
     float ws=uTime*1.7;float gst=gn(gp*.06-uWind.xy*uTime*.55)*.6+.5;vec2 wn=uWind.xy*uWind.z*(gst*.55+.12*sin(ws*2.+gp.x*1.3+gp.y*.8+aC.x));
     vec2 off=dir*bd*t*t*hh_+wn*t*t*hh_;vec2 rc=gp+vec2(cos(aC.x*3.),sin(aC.x*3.))*aC.y*cl*.9;
     float td=length(rc-uCar.xz);float fl=smoothstep(1.5,.6,td)*uCar.w;hh_*=1.-.8*fl;
     vec2 sd=vec2(-dir.y,dir.x);vec3 toc=normalize(vec3(rc.x,gy,rc.y)-uCam);sd=normalize(mix(sd,vec2(-toc.z,toc.x),.45));float gy2=gy;p=vec3(rc.x+off.x+sd.x*position.x*wd,gy2+t*hh_*(1.-.35*bd*t)-.03,rc.y+off.y+sd.y*position.x*wd);if(S<.02)p=vec3(0,-1e5,0);
     n=normalize(vec3(sd.y*position.x*.45+dir.x*.5,1.1,-sd.x*position.x*.45+dir.y*.5));vG=vec3(t,rnd*.6+nz*.5,uG2.z*step(.6,t));vUv=vec2(position.x,t);}`,
    fhead: 'uniform vec3 gC0,gC1,gC2;uniform vec4 uG3;varying vec3 vG;',
    frag: `N=normalize(vN);alb=mix(gC0,mix(gC1,gC2,clamp(vG.y,0.,1.)),vG.x*.8+.2);alb*=.75+.5*vG.y*.6;ao=.25+.75*vG.x;rough=.7;tr=.5*vG.x+.08;alb*=.82;alb=mix(alb,vec3(.8,.84,.9),uG3.z*smoothstep(.5,1.,vG.x));` });
  const M = new THREE.Mesh(g, m); M.renderOrder = 2.5; M.castS = !ring; M.userData.N = N; addMesh(M, scene, ring ? undefined : (M.userData.lite = makeGrass(o, 0, 1))); if (M.userData.twin) M.userData.twin.userData.cMax = 1; return M;
}
