'use strict';
/* Procedural modelling: every object in the game is built here from code at load. */

const MAT = { PAINT: 0, CAR: 1, WOOD: 2, SHINGLE: 3, HIDE: 4, HAY: 5, GLASS: 6, RUBBER: 7, LAMP: 8, TEXT: 9, LEAF: 10, CHROME: 11, CLOTH: 12, SIDING: 13, BARK: 14, TIN: 15, SKIN: 16, LENS: 17, GLOSS: 18, LEATHER: 19, STEEL: 20, CRUMB: 21 };

function vnoise(x, y, z) {
  const h = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  return lerp(lerp(lerp(h(i, j, k), h(i + 1, j, k), u), lerp(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), lerp(lerp(h(i, j, k + 1), h(i + 1, j, k + 1), u), lerp(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
}
const hex = h => h.length < 5 ? [1, 1, 1] : [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));

class Geo {
  constructor() { this.v = []; this.ix = []; this.n = 0; this.m = M.id(); this.col = [1, 1, 1]; this.mat = 0; this.stack = []; }
  push(...ms) { this.stack.push(this.m); this.m = M.chain(this.m, ...ms); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  c(col, mat) { this.col = typeof col === 'string' ? hex(col) : col; if (mat !== undefined) this.mat = mat; return this; }
  vert(p, n, u = 0, v = 0, col = this.col) {
    const P = M.pt(this.m, p), N = V.norm(M.dir(this.m, n));
    this.v.push(P[0], P[1], P[2], N[0], N[1], N[2], col[0], col[1], col[2], u, v, this.mat); return this.n++;
  }
  tri(a, b, c) { this.ix.push(a, b, c); }
  quad(a, b, c, d) { this.ix.push(a, b, c, a, c, d); }
  /* flat quad, counter-clockwise, with uv rect */
  face(a, b, c, d, uv = [0, 0, 1, 1]) {
    const n = V.norm(V.cross(V.sub(b, a), V.sub(d, a)));
    const i = this.vert(a, n, uv[0], uv[1]); this.vert(b, n, uv[2], uv[1]); this.vert(c, n, uv[2], uv[3]); this.vert(d, n, uv[0], uv[3]);
    this.quad(i, i + 1, i + 2, i + 3); return this;
  }
  /* box with softened edges */
  box(cx, cy, cz, sx, sy, sz, b = .04) {
    const h = [sx / 2, sy / 2, sz / 2]; b = Math.min(b, h[0] * .9, h[1] * .9, h[2] * .9);
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, ids = [];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const p = [0, 0, 0]; p[ax] = sg * h[ax]; p[u] = [-h[u], -h[u] + b, h[u] - b, h[u]][i]; p[v] = [-h[v], -h[v] + b, h[v] - b, h[v]][j];
        const q = p.map((x, k) => clamp(x, -h[k] + b, h[k] - b)), n = V.norm(V.sub(p, q)), r = V.add(q, V.mul(n, b));
        ids.push(this.vert([r[0] + cx, r[1] + cy, r[2] + cz], n, p[u], p[v]));
      }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const a = ids[j * 4 + i], bb = ids[j * 4 + i + 1], c = ids[j * 4 + i + 5], d = ids[j * 4 + i + 4];
        sg > 0 ? this.quad(a, bb, c, d) : this.quad(a, d, c, bb);
      }
    }
    return this;
  }
  /* revolve [r,y] profile about Y */
  lathe(prof, seg = 20, wob) {
    const base = this.n, k = prof.length;
    for (let j = 0; j < k; j++) {
      const a = prof[Math.max(0, j - 1)], b = prof[Math.min(k - 1, j + 1)];
      let nr = (b[1] - a[1]), ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, s = Math.sin(t), c = Math.cos(t), w = wob ? wob(t, j) : 1; this.vert([s * prof[j][0] * w, prof[j][1], c * prof[j][0] * w], [s * nr, ny, c * nr], i / seg, j / (k - 1)); }
    }
    for (let j = 0; j < k - 1; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i; this.quad(a, a + 1, a + seg + 2, a + seg + 1); }
    return this;
  }
  /* tapered tube between two points */
  tube(a, b, r0, r1 = r0, seg = 10, caps = true) {
    const y = V.norm(V.sub(b, a)), L = V.len(V.sub(b, a)), x = V.norm(V.cross(Math.abs(y[1]) > .9 ? [1, 0, 0] : [0, 1, 0], y)), z = V.cross(x, y);
    this.push(M.basis(x, y, z, a)); const e = Math.min(r0, r1) * .25;
    this.lathe(caps ? [[0, 0], [r0 - e, 0], [r0, e], [r1, L - e], [r1 - e, L], [0, L]] : [[r0, 0], [r1, L]], seg); return this.pop();
  }
  ball(c, r, seg = 14, sy = 1) { const p = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI; p.push([Math.cos(a) * r, Math.sin(a) * r * sy]); } this.push(M.t(...c)); this.lathe(p, seg); return this.pop(); }
  /* extrude XY polygon (CCW) from z0 to z1 with bevelled rims */
  extrude(poly, z0, z1, b = .06) {
    const n = poly.length, E = [], I = [];
    for (let i = 0; i < n; i++) { const a = poly[i], c = poly[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; E.push([(c[1] - a[1]) / l, -(c[0] - a[0]) / l]); }
    for (let i = 0; i < n; i++) { const e = E[(i + n - 1) % n], f = E[i]; const mx = e[0] + f[0], my = e[1] + f[1], d = (mx * mx + my * my) / 2 || 1; I.push([poly[i][0] - mx / d * b, poly[i][1] - my / d * b]); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = poly[i], q = poly[j], N = E[i];
      const na = V.dot([...E[(i + n - 1) % n], 0], [...N, 0]) > .8 ? V.norm([N[0] + E[(i + n - 1) % n][0], N[1] + E[(i + n - 1) % n][1], 0]) : [N[0], N[1], 0];
      const nb = V.dot([...E[j], 0], [...N, 0]) > .8 ? V.norm([N[0] + E[j][0], N[1] + E[j][1], 0]) : [N[0], N[1], 0];
      let a = this.vert([p[0], p[1], z0 + b], na); this.vert([q[0], q[1], z0 + b], nb); this.vert([q[0], q[1], z1 - b], nb); this.vert([p[0], p[1], z1 - b], na); this.quad(a, a + 1, a + 2, a + 3);
      for (const s of [1, -1]) {
        const z = s > 0 ? z1 : z0, m = [N[0] * .7, N[1] * .7, s * .7];
        a = this.vert([p[0], p[1], z - s * b], m); this.vert([q[0], q[1], z - s * b], m); this.vert([I[j][0], I[j][1], z], m); this.vert([I[i][0], I[i][1], z], m);
        s > 0 ? this.quad(a, a + 1, a + 2, a + 3) : this.quad(a, a + 3, a + 2, a + 1);
      }
    }
    const T = earclip(I);
    for (const s of [1, -1]) { const o = this.n; for (const p of I) this.vert([p[0], p[1], s > 0 ? z1 : z0], [0, 0, s]); for (const t of T) s > 0 ? this.tri(o + t[0], o + t[1], o + t[2]) : this.tri(o + t[0], o + t[2], o + t[1]); }
    return this;
  }
  /* mesh a signed distance field with naive surface nets */
  sdf(f, lo, hi, cell, colf) {
    const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = N, g = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
    const at = (i, j, k) => i + nx * (j + ny * k);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[at(i, j, k)] = f([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]);
    const e = cell * .4;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let s = [0, 0, 0], c = 0; const o = [];
      for (let q = 0; q < 8; q++) o.push(g[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
      for (let a = 0; a < 8; a++) for (let ax = 0; ax < 3; ax++) { const b = a | 1 << ax; if (b === a || o[a] < 0 === o[b] < 0) continue; const t = o[a] / (o[a] - o[b]); const p = [a & 1, a >> 1 & 1, a >> 2]; p[ax] = t; s = V.add(s, p); c++; }
      if (!c) continue;
      const p = [lo[0] + (i + s[0] / c) * cell, lo[1] + (j + s[1] / c) * cell, lo[2] + (k + s[2] / c) * cell];
      const n = V.norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]);
      const cc = colf ? colf(p, n) : this.col; id[at(i, j, k)] = this.vert(p, n, cc[3] === undefined ? -1 : cc[3], 0, cc);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const a = g[at(i, j, k)] < 0;
      const q = (x, y, z, w, fl) => fl ? this.quad(x, y, z, w) : this.quad(x, w, z, y);
      if (a !== g[at(i + 1, j, k)] < 0) q(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], a);
      if (a !== g[at(i, j + 1, k)] < 0) q(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], a);
      if (a !== g[at(i, j, k + 1)] < 0) q(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], a);
    }
    return this;
  }
}
function earclip(P) {
  const ix = P.map((_, i) => i), out = []; let guard = 0;
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (ix.length > 3 && guard++ < 2000) {
    let ok = false;
    for (let i = 0; i < ix.length; i++) {
      const a = ix[(i + ix.length - 1) % ix.length], b = ix[i], c = ix[(i + 1) % ix.length];
      if (cr(P[a], P[b], P[c]) <= 1e-9) continue;
      if (ix.some(q => q !== a && q !== b && q !== c && cr(P[a], P[b], P[q]) >= 0 && cr(P[b], P[c], P[q]) >= 0 && cr(P[c], P[a], P[q]) >= 0)) continue;
      out.push([a, b, c]); ix.splice(i, 1); ok = true; break;
    }
    if (!ok) ix.splice(0, 1);
  }
  out.push([ix[0], ix[1], ix[2]]); return out;
}

/* SDF primitives */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const ell = (p, c, r) => { const q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]], k0 = Math.hypot(...q), k1 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]); return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };
const cap = (p, a, b, r0, r1) => { const pa = V.sub(p, a), ba = V.sub(b, a), h = clamp(V.dot(pa, ba) / V.dot(ba, ba), 0, 1); return V.len(V.sub(pa, V.mul(ba, h))) - lerp(r0, r1, h); };
const rbox = (p, c, h, r) => { const q = [Math.abs(p[0] - c[0]) - h[0] + r, Math.abs(p[1] - c[1]) - h[1] + r, Math.abs(p[2] - c[2]) - h[2] + r]; return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0) - r; };

/* Text atlas cells: [u0,v0,u1,v1], drawn in render.js */
const ATLAS = { bus: [0, .875, 1, 1], feed: [0, .75, 1, .875], farm: [0, .5, .5, .75], plate: [.5, .625, 1, .75], moon: [.5, .5, 1, .625], sign: [0, .25, .5, .5], propane: [.5, .25, 1, .5], stop: [0, 0, .25, .25] };

const Models = {};
function wheel(g, x, y, z, r, w, side, hub = '#b9b7ae') {
  g.push(M.t(x, y, z), M.rx(Math.PI / 2 * side));
  g.c('#15161a', MAT.RUBBER).lathe([[r * .58, -w / 2], [r * .9, -w / 2], [r, -w / 2 + .07], [r, w / 2 - .07], [r * .9, w / 2], [r * .6, w / 2], [r * .56, w / 2 - .08]], 26);
  g.c(hub, MAT.CHROME).lathe([[r * .58, w / 2 - .1], [r * .5, w / 2 - .16], [r * .3, w / 2 - .12], [r * .22, w / 2 - .02], [0, w / 2]], 18); g.pop();
}
const mirrorZ = (fn) => { fn(1); fn(-1); };

function buildCow() {
  const body = new Geo();
  const f = p => {
    const z = Math.abs(p[2]), q = [p[0], p[1], z];
    let d = ell(p, [.1, .02, 0], [1.5, .84, .7]);
    d = smin(d, rbox(p, [0, .28, 0], [1.38, .5, .5], .32), .3);
    d = smin(d, ell(q, [-1.18, .32, .3], [.46, .56, .36]), .25);
    d = smin(d, ell(q, [1.0, -.05, .28], [.48, .78, .36]), .3);
    d = smin(d, cap(p, [1.2, .2, 0], [2.02, .82, 0], .56, .33), .3);
    d = smin(d, cap(p, [1.35, -.45, 0], [1.75, .3, 0], .28, .22), .3);
    let h = ell(p, [2.2, 1.0, 0], [.36, .36, .3]);
    h = smin(h, cap(p, [2.3, .94, 0], [2.86, .58, 0], .27, .2), .2);
    h = smin(h, ell(p, [2.92, .54, 0], [.19, .19, .23]), .12);
    h = smin(h, cap(q, [2.1, 1.16, .24], [1.98, 1.14, .66], .1, .07), .08);
    h = smin(h, ell(q, [1.99, 1.12, .62], [.09, .13, .2]), .1);
    d = smin(d, h, .16);
    d = smin(d, ell(p, [-.82, -.78, 0], [.48, .33, .36]), .18);
    d = smin(d, ell(q, [-1.18, -.35, .34], [.34, .62, .26]), .2);
    return d;
  };
  const pink = hex('#d99a8c'), wh = hex('#efe9dc'), bk = hex('#17161a');
  body.c(wh, MAT.HIDE).sdf(f, [-1.9, -1.35, -1.05], [3.3, 1.6, 1.05], .055, p => {
    if (p[0] > 2.8) return pink; if (p[1] < -.72 && p[0] < -.4) return pink;
    if (p[0] > 1.85) return [...wh, Math.min((Math.abs(p[2]) - .1 - (p[0] - 1.9) * .05) * 1.4, 2.72 - p[0]) ];
    const s = p[2] > 0 ? 3.1 : 9.7; const n = vnoise(p[0] * .95 + s, p[1] * .85 + 1.3, p[2] * .5 + s) + .22 * vnoise(p[0] * 3.1, p[1] * 3.1, s);
    return [...wh, Math.min(n - .66, p[1] + .62)];
  });
  mirrorZ(s => {
    body.c('#f6f3ea', MAT.GLASS).ball([2.36, 1.09, .245 * s], .085, 14); body.c('#08080a', MAT.GLASS).ball([2.385, 1.09, .285 * s], .06, 12);
    body.c('#3a2422', MAT.CLOTH).ball([3.05, .62, .1 * s], .045, 8);
    body.c('#d8cdb0', MAT.PAINT).tube([2.12, 1.3, .15 * s], [2.16, 1.56, .3 * s], .055, .02, 8);
    for (const x of [-.95, -.7]) body.c(pink, MAT.CLOTH).tube([x, -1.02, .13 * s], [x, -1.22, .14 * s], .05, .035, 7);
  });
  body.c('#c33b2a', MAT.PAINT).box(1.95, 1.02, .74, .16, .2, .02, .01);
  body.c('#6b4a2c', MAT.CLOTH).push(M.t(1.72, .5, 0), M.rz(-.72)).lathe([[.47, -.07], [.5, -.05], [.5, .05], [.47, .07]], 20).pop();
  body.c('#c79a3a', MAT.CHROME).push(M.t(2.02, .02, 0)).lathe([[0, -.2], [.19, -.2], [.2, -.16], [.13, .06], [.06, .12], [0, .12]], 12).pop();
  const leg = front => { const g = new Geo(); const kx = front ? .04 : -.12;
    g.c(wh, MAT.HIDE).sdf(p => { let d = cap(p, [0, .1, 0], [kx, -.62, 0], front ? .23 : .29, .125); d = smin(d, ell(p, [kx, -.64, 0], [.15, .16, .14]), .08); d = smin(d, cap(p, [kx, -.64, 0], [0, -1.2, 0], .115, .1), .08); return smin(d, ell(p, [.02, -1.22, 0], [.15, .1, .13]), .06); }, [-.5, -1.45, -.4], [.5, .5, .4], .06, p => [...wh, Math.min(p[1] + .15, vnoise(p[0] * 2 + (front ? 4 : 7), p[1] * 2, p[2]) - .5)]);
    g.c('#2a2420', MAT.RUBBER).tube([.02, -1.27, 0], [.06, -1.46, 0], .125, .155, 10); return g; };
  const tail = new Geo(); tail.c(wh, MAT.HIDE).tube([0, 0, 0], [-.42, -.35, 0], .07, .05, 8).tube([-.42, -.35, 0], [-.62, -1.0, 0], .05, .035, 8).c('#1c1a1c', MAT.HAY).ball([-.66, -1.2, 0], .12, 9, 2.1);
  return { parts: [{ g: body, at: [0, 0, 0] }, { g: leg(1), at: [1.0, -.55, .36], sw: 0 }, { g: leg(1), at: [1.0, -.55, -.36], sw: 2.4 }, { g: leg(0), at: [-1.18, -.5, .36], sw: 3.6 }, { g: leg(0), at: [-1.18, -.5, -.36], sw: 1.2 }, { g: tail, at: [-1.62, .5, 0], sw: 5, tail: 1 }] };
}

function buildBus() {
  const g = new Geo(), Y = '#f0a818', L = 5.6;
  g.c(Y, MAT.CAR).extrude([[-L, -1.05], [4.0, -1.05], [4.0, .62], [3.7, 1.78], [3.45, 2.0], [-5.2, 2.0], [-5.5, 1.82], [-L, 1.5]], -1.6, 1.6, .16);
  g.extrude([[3.8, -1.05], [6.05, -1.05], [6.15, -.7], [6.1, .3], [5.85, .52], [3.9, .74]], -1.32, 1.32, .16);
  g.c('#ece7d8', MAT.CAR).box(-.9, 2.03, 0, 8.4, .1, 2.7, .05);
  for (let i = 0; i < 8; i++) g.c('#d9d3c2', MAT.CAR).box(-4.7 + i * 1.08, 2.09, 0, .07, .06, 2.8, .02);
  g.c(Y, MAT.CAR).box(-2.6, 2.17, 0, .9, .14, .9, .05).box(1.6, 2.17, 0, .9, .14, .9, .05);
  mirrorZ(s => {
    for (let i = 0; i < 8; i++) { const x = -4.75 + i * 1.04;
      g.c('#1a1c20', MAT.PAINT).box(x, .98, 1.585 * s, .88, .84, .08, .05);
      g.c('#5d7380', MAT.GLASS).box(x, 1.19, 1.62 * s, .74, .34, .04, .02).box(x, .78, 1.61 * s, .74, .34, .04, .02);
      if (i % 3 === 1) { g.c('#caa07e', MAT.CLOTH).ball([x + .05, .88, 1.62 * s], .17, 10).c(i > 4 ? '#7a3b22' : '#2b211c', MAT.HAY).ball([x + .03, .98, 1.6 * s], .175, 10); } }
    g.c('#1b1b1d', MAT.PAINT).box(-.75, .36, 1.62 * s, 9.5, .1, .06, .02).box(-.75, -.12, 1.62 * s, 9.5, .1, .06, .02).box(-.75, -.72, 1.62 * s, 9.5, .1, .06, .02);
    g.c('#1b1b1d', MAT.TEXT); const z = 1.645 * s, a = [-2.95, .05, z], b = [1.65, .05, z], u = ATLAS.bus;
    s > 0 ? g.face(a, b, [1.65, .32, z], [-2.95, .32, z], u) : g.face(b, a, [-2.95, .32, z], [1.65, .32, z], u);
    for (const x of [-3.5, 4.75]) { g.c('#101114', MAT.RUBBER).push(M.t(x, -1.0, 1.34 * s), M.rx(Math.PI / 2)).lathe([[0, -.3], [.86, -.3], [.86, .3], [0, .3]], 24).pop(); wheel(g, x, -1.12, 1.42 * s, .72, .5, s, '#d8b04a'); }
    g.c('#f8efd2', MAT.LAMP).push(M.t(6.12, -.18, .92 * s), M.rz(-Math.PI / 2)).lathe([[.24, -.05], [.24, .05], [.14, .09], [0, .1]], 16).pop();
    g.c('#f39a1f', MAT.LAMP).ball([5.95, .3, 1.0 * s], .11, 10); g.c('#c32518', MAT.LAMP).box(-5.62, .1, 1.2 * s, .06, .26, .3, .03).box(-5.45, 1.72, 1.15 * s, .1, .2, .24, .04);
    g.c('#17181b', MAT.PAINT).tube([4.1, .7, 1.55 * s], [4.7, 1.0, 1.95 * s], .035).box(4.75, .98, 2.0 * s, .1, .5, .32, .04);
  });
  g.c('#4c6470', MAT.GLASS).push(M.t(3.9, 1.18, 0), M.rz(.25)).box(0, 0, 0, .06, 1.0, 2.7, .02).pop(); g.c(Y, MAT.CAR).push(M.t(3.93, 1.18, 0), M.rz(.25)).box(0, 0, 0, .07, 1.04, .08, .02).pop();
  g.c('#4c6470', MAT.GLASS).box(-5.6, 1.0, .72, .06, .7, .85, .02).box(-5.6, 1.0, -.72, .06, .7, .85, .02);
  g.c('#17181b', MAT.PAINT).box(6.14, -.42, 0, .1, .7, 1.3, .03); for (let i = 0; i < 5; i++) g.c('#9b9a92', MAT.CHROME).box(6.2, -.68 + i * .13, 0, .04, .04, 1.2, .01);
  g.c('#1b1c20', MAT.PAINT).box(6.25, -.98, 0, .22, .3, 2.8, .07).box(-5.75, -.95, 0, .22, .3, 3.1, .07);
  g.c('#26272b', MAT.PAINT).box(0, -1.15, 0, 9, .22, 1.7, .05).tube([-5.2, -1.2, .4], [2, -1.2, .4], .09); g.box(1.5, -1.25, -.5, 1.4, .4, .8, .06);
  /* stop sign */
  g.c('#c22a1e', MAT.PAINT).push(M.t(3.0, .55, 1.82), M.rx(Math.PI / 2)).lathe([[0, -.03], [.34, -.03], [.34, .03], [0, .03]], 8).pop();
  return { parts: [{ g, at: [0, 0, 0] }] };
}

function buildTruck() {
  const g = new Geo(), R = '#8f3524', C = '#e9dfc6';
  g.c(R, MAT.CAR).extrude([[-3.2, -.55], [3.25, -.55], [3.32, -.2], [3.28, .32], [3.05, .46], [1.25, .6], [-3.2, .6]], -1.22, 1.22, .13);
  g.c(C, MAT.CAR).extrude([[-.62, .5], [1.42, .5], [.98, 1.42], [.76, 1.58], [-.4, 1.58], [-.58, 1.44]], -1.1, 1.1, .14);
  g.c('#0f1012', MAT.PAINT).box(-1.95, .6, 0, 2.3, .06, 2.0, .02); g.c(R, MAT.CAR);
  mirrorZ(s => {
    g.c(R, MAT.CAR).box(-1.95, .72, 1.1 * s, 2.5, .26, .18, .06);
    g.c(C, MAT.CAR).box(0, .06, 1.23 * s, 6.2, .26, .05, .02);
    g.c('#465a63', MAT.GLASS).extrude([[-.36, .66], [1.08, .66], [.78, 1.36], [-.36, 1.36]], s > 0 ? 1.08 : -1.13, s > 0 ? 1.13 : -1.08, .02);
    g.c(C, MAT.CAR).box(.42, 1.0, 1.11 * s, .07, .74, .06, .02);
    g.c('#b9b7ae', MAT.CHROME).box(-.1, .4, 1.25 * s, .3, .06, .06, .02);
    for (const x of [-2.1, 2.2]) { g.c('#0c0d0f', MAT.RUBBER).push(M.t(x, -.5, .98 * s), M.rx(Math.PI / 2)).lathe([[0, -.27], [.78, -.27], [.78, .27], [0, .27]], 24).pop(); wheel(g, x, -.62, 1.06 * s, .64, .42, s); }
    g.c('#f8efd2', MAT.LAMP).push(M.t(3.3, .1, .85 * s), M.rz(-Math.PI / 2)).lathe([[.22, -.05], [.22, .06], [.12, .1], [0, .11]], 16).pop(); g.c('#c32518', MAT.LAMP).box(-3.24, .15, 1.0 * s, .05, .3, .18, .02);
    g.c('#b9b7ae', MAT.CHROME).tube([1.25, .75, 1.15 * s], [1.3, .9, 1.45 * s], .03).box(1.3, .98, 1.5 * s, .08, .24, .2, .03);
  });
  g.c('#3b4d56', MAT.GLASS).push(M.t(1.24, 1.0, 0), M.rz(.45)).box(0, 0, 0, .05, .86, 1.9, .02).pop().box(-.62, 1.08, 0, .05, .5, 1.6, .02);
  g.c('#b9b7ae', MAT.CHROME).box(3.42, -.42, 0, .18, .24, 2.5, .07).box(-3.32, -.42, 0, .18, .24, 2.4, .07); g.c('#141517', MAT.PAINT).box(3.3, .1, 0, .08, .36, 1.2, .03); for (let i = 0; i < 4; i++) g.c('#b9b7ae', MAT.CHROME).box(3.35, -.03 + i * .09, 0, .03, .03, 1.15, .01);
  g.c('#fff', MAT.TEXT).face([3.52, -.52, .3], [3.52, -.52, -.3], [3.52, -.3, -.3], [3.52, -.3, .3], ATLAS.plate).face([-3.42, -.52, -.3], [-3.42, -.52, .3], [-3.42, -.3, .3], [-3.42, -.3, -.3], ATLAS.plate);
  g.c('#fff', MAT.TEXT).face([-3.0, .28, 1.262], [-.9, .28, 1.262], [-.9, .54, 1.262], [-3.0, .54, 1.262], ATLAS.feed).face([-.9, .28, -1.262], [-3.0, .28, -1.262], [-3.0, .54, -1.262], [-.9, .54, -1.262], ATLAS.feed);
  g.c('#1d1e21', MAT.PAINT).box(0, -.7, 0, 5.6, .2, 1.2, .05).tube([-3, -.72, .5], [1, -.72, .5], .07);
  g.c('#c9a14c', MAT.HAY).box(-1.6, .9, .3, 1.0, .55, .8, .08).box(-2.55, .88, -.25, .8, .5, 1.1, .08);
  return { parts: [{ g, at: [0, 0, 0] }] };
}

function buildHouse() {
  const g = new Geo(), W = '#dcd8c8', T = '#f2eee2';
  g.c(W, MAT.SIDING).extrude([[-3, -2.6], [3, -2.6], [3, .4], [0, 2.75], [-3, .4]], -4.1, 4.1, .03);
  g.stack.length; /* gable faces ±Z; ridge runs along Z, whole model is yawed 90° below */
  mirrorZ(s => {
    g.push(M.t(1.62 * s, 1.68, 0), M.rz(-s * Math.atan2(2.35, 3))).c('#4a4440', MAT.SHINGLE).box(0, 0, 0, 4.5, .2, 9.1, .04).pop();
    g.push(M.t(1.62 * s, 1.55, 0), M.rz(-s * Math.atan2(2.35, 3))).c(T, MAT.PAINT).box(0, 0, 4.42, 4.45, .28, .12, .03).box(0, 0, -4.42, 4.45, .28, .12, .03).pop();
    g.c(T, MAT.PAINT); for (const z of [-4.08, 4.08]) g.box(3.0 * s, -1.1, z, .2, 3.0, .2, .03);
  });
  g.c('#5a524c', MAT.SHINGLE).box(0, 2.95, 0, .4, .16, 9.1, .05);
  const win = (x, y, z, ax, lit, w = 1.05, h = 1.35) => {
    const B = (dx, dy, dz, sx, sy, sz) => ax ? g.box(x + dz * Math.sign(x), y + dy, z + dx, sz, sy, sx, .02) : g.box(x + dx, y + dy, z + dz * Math.sign(z), sx, sy, sz, .02);
    g.c(T, MAT.PAINT); B(0, 0, .03, w + .26, h + .26, .1); g.c(lit ? '#ffcf7a' : '#3c4b54', lit ? MAT.LAMP : MAT.GLASS); B(0, 0, .08, w, h, .06);
    g.c(T, MAT.PAINT); B(0, 0, .13, .06, h, .05); B(0, .05, .13, w, .07, .05); B(0, -h / 2 - .14, .12, w + .4, .1, .22);
    g.c('#3e5a5c', MAT.WOOD); B(-w / 2 - .38, 0, .06, .42, h + .16, .08); B(w / 2 + .38, 0, .06, .42, h + .16, .08);
  };
  for (const s of [1, -1]) { win(3.02 * s, -.9, -2.4, 1, s > 0); win(3.02 * s, -.9, 2.4, 1, s < 0 || 1);
    /* the family, still inside */
    g.c('#2a1c14', MAT.CLOTH).ball([3.13 * s, -1.0, 2.55], .2, 10).ball([3.13 * s, -1.2, 2.2], .15, 10).box(3.13 * s, -1.38, 2.55, .03, .5, .46, .01).box(3.13 * s, -1.45, 2.2, .03, .3, .32, .01).tube([3.13 * s, -1.2, 2.75], [3.14 * s, -.75, 2.86], .05); }
  win(0, 1.0, 4.12, 0, 1, .8, .9); win(0, 1.0, -4.12, 0, 0, .8, .9); win(1.6, -.95, 4.12, 0, 0); win(-1.6, -.95, 4.12, 0, 1); win(0, -.95, -4.12, 0, 1);
  /* front door + porch on +X (camera) side */
  g.c('#a8402c', MAT.WOOD).box(3.05, -1.35, 0, .1, 2.1, 1.0, .03).c(T, MAT.PAINT).box(3.03, -1.3, .6, .12, 2.3, .14, .02).box(3.03, -1.3, -.6, .12, 2.3, .14, .02).box(3.03, -.2, 0, .12, .16, 1.34, .02).c('#c9a14c', MAT.CHROME).ball([3.14, -1.4, .36], .06, 8);
  g.c('#8d8272', MAT.WOOD).box(3.7, -2.5, 0, 1.5, .16, 3.0, .03); g.push(M.t(3.75, .28, 0), M.rz(-.22)).c('#4a4440', MAT.SHINGLE).box(0, 0, 0, 1.75, .13, 3.3, .03).pop();
  g.c(T, MAT.PAINT); for (const z of [-1.35, 1.35]) g.box(4.3, -1.15, z, .14, 2.7, .14, .02);
  g.c('#7d4034', MAT.PAINT).box(-1.2, 2.5, -2.2, .8, 2.0, .8, .03).c('#5c2e26', MAT.PAINT).box(-1.2, 3.5, -2.2, .95, .16, .95, .03);
  /* torn foundation */
  const r = rngFrom(5); for (let i = 0; i < 46; i++) { const a = r() * 6 - 3, z = r() * 8.2 - 4.1, h = .25 + r() * .9; g.c(i % 3 ? '#6e5a44' : '#8d8679', MAT.WOOD).push(M.t(a, -2.6 - h / 2 + .1, z), M.rz((r() - .5) * .5), M.rx((r() - .5) * .5)).box(0, 0, 0, .12 + r() * .25, h, .12 + r() * .2, .02).pop(); }
  g.c('#77706a', MAT.PAINT).tube([1.2, -2.6, 2.4], [1.3, -3.9, 2.3], .07).tube([1.3, -3.9, 2.3], [1.7, -4.0, 2.2], .07);
  return { parts: [{ g, at: [0, 0, 0], pre: M.ry(-Math.PI / 2) }] };
}

function buildTractor() {
  const g = new Geo(), G = '#2f6b35', Y = '#e3b422';
  g.c(G, MAT.CAR).extrude([[-.2, -.1], [2.2, -.1], [2.3, .1], [2.25, .72], [2.05, .86], [-.1, .95]], -.46, .46, .1);
  g.c('#2a2c2e', MAT.PAINT).box(.9, -.3, 0, 2.4, .5, .6, .06).box(-.9, -.1, 0, 1.5, .8, .8, .08); g.c('#17181a', MAT.PAINT).box(2.28, .36, 0, .05, .56, .66, .02);
  mirrorZ(s => {
    wheel(g, -1.1, -.2, 1.05 * s, 1.18, .62, s, Y); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; g.c('#15161a', MAT.RUBBER).push(M.t(-1.1, -.2, 1.05 * s), M.rz(a), M.t(1.18, 0, 0), M.rx(.45 * (i % 2 ? 1 : -1))).box(0, 0, 0, .14, .12, .56, .02).pop(); }
    wheel(g, 1.8, -.72, .82 * s, .62, .34, s, Y);
    g.c(G, MAT.CAR).push(M.t(-1.1, -.2, 1.0 * s)); for (let i = 0; i < 7; i++) { const a = .35 + i / 6 * 2.1; g.push(M.rz(a), M.t(1.34, 0, 0)).box(0, 0, 0, .07, .54, .6, .03).pop(); } g.pop();
    g.c('#f8efd2', MAT.LAMP).push(M.t(2.3, .55, .28 * s), M.rz(-Math.PI / 2)).lathe([[.13, -.04], [.13, .04], [0, .07]], 12).pop();
    for (const x of [-1.6, -.2]) g.c('#1f2123', MAT.PAINT).tube([x, .5, .62 * s], [x + .1, 2.05, .62 * s], .05);
  });
  g.c(G, MAT.CAR).box(-.85, 2.1, 0, 2.1, .12, 1.7, .05); g.c('#1b1c1e', MAT.CLOTH).box(-1.1, .55, 0, .6, .16, .6, .07).box(-1.42, .85, 0, .14, .6, .6, .06);
  g.c('#3a3b3d', MAT.CHROME).tube([1.4, .85, .2], [1.4, 1.9, .2], .06).tube([-.1, .8, 0], [-.55, 1.15, 0], .035); g.push(M.t(-.56, 1.16, 0), M.rz(.9)).c('#1b1c1e', MAT.RUBBER).lathe([[.25, -.03], [.29, 0], [.25, .03], [.22, 0], [.25, -.03]], 16).pop();
  return { parts: [{ g, at: [0, 0, 0] }] };
}

function buildHay() { const g = new Geo(), pr = []; for (let i = 0; i <= 14; i++) pr.push([1.28 * (1 - .05 * Math.pow(Math.abs(i / 7 - 1), 6)) + (i % 2) * .02, -1.05 + i * .15]);
  g.push(M.rx(Math.PI / 2)).c('#c79b45', MAT.HAY).lathe([[0, -1.03], [.4, -1.06], [.8, -1.03], [1.15, -1.06], ...pr, [1.15, 1.06], [.8, 1.03], [.4, 1.06], [0, 1.03]], 30, (t, j) => 1 + .02 * Math.sin(t * 9 + j)); g.pop();
  g.c('#e6dcc0', MAT.CLOTH); for (const z of [-.6, 0, .6]) g.push(M.t(0, 0, z), M.rx(Math.PI / 2)).lathe([[1.29, -.02], [1.315, 0], [1.29, .02]], 30).pop();
  const r = rngFrom(9); g.c('#dcb65e', MAT.HAY); for (let i = 0; i < 90; i++) { const a = r() * TAU, z = r() * 2.1 - 1.05, R = 1.24, b = a + (r() - .5) * .7; g.tube([Math.sin(a) * R, Math.cos(a) * R, z], [Math.sin(b) * (R + .2 + r() * .2), Math.cos(b) * (R + .2 + r() * .2), z + r() * .3 - .15], .014, .008, 3, false); }
  return { parts: [{ g, at: [0, 0, 0] }] }; }

function buildBarn() { /* a torn-off slab of red barn: tin roof over siding */
  const g = new Geo(), r = rngFrom(21);
  for (let i = 0; i < 15; i++) { const x = -4.4 + i * .63, h = 2.0 + r() * 1.3; g.c(i % 4 === 1 ? '#7e2c21' : i % 3 ? '#8d3325' : '#97402e', MAT.WOOD).push(M.t(x, .55 - h / 2, 1.5 + r() * .04), M.rz((r() - .5) * .04)).box(0, 0, 0, .58, h, .1, .02).pop(); if (i % 2) { const k = 1.2 + r() * 1.5; g.push(M.t(x, .5 - k / 2, -1.5)).box(0, 0, 0, .58, k, .1, .02).pop(); } }
  g.c('#e7e0cf', MAT.WOOD).box(0, .5, 1.6, 9.3, .22, .1, .02).push(M.t(-1.3, -.45, 1.6), M.rz(.62)).box(0, 0, 0, 2.6, .2, .08, .02).pop().push(M.t(-1.3, -.45, 1.61), M.rz(-.62)).box(0, 0, 0, 2.6, .2, .08, .02).pop().box(-2.45, -.45, 1.6, .2, 1.8, .1, .02).box(-.15, -.45, 1.6, .2, 1.8, .1, .02).box(-1.3, -1.35, 1.6, 2.4, .2, .1, .02);
  g.c('#5e4a38', MAT.WOOD); for (let i = 0; i < 6; i++) g.box(-4.2 + i * 1.68, .52, 0, .16, .26, 3.3, .02);
  for (let i = 0; i < 24; i++) { const x = -4.7 + i * .41, l = 3.8 + (i > 19 || i < 2 ? -r() * 1.3 : r() * .1); g.c(vnoise(i * .7, 1, 1) > .58 ? '#8b6a55' : '#9aa09c', MAT.TIN).box(x, .74 + (i % 2) * .035, (l - 3.8) * .5 * (i % 2 ? 1 : -1), .42, .05, l, .02); }
  g.c('#fff', MAT.TEXT).face([1.0, -.95, 1.585], [3.9, -.95, 1.585], [3.9, .3, 1.585], [1.0, .3, 1.585], ATLAS.farm);
  return { parts: [{ g, at: [0, 0, 0] }] };
}

function buildTramp() { const g = new Geo(); g.c('#16181c', MAT.CLOTH).lathe([[0, .52], [2.05, .52], [2.05, .5], [0, .5]], 32); g.c('#2c67b0', MAT.CAR).lathe([[2.05, .5], [2.1, .57], [2.5, .57], [2.56, .5], [2.5, .44], [2.05, .46]], 32);
  g.c('#a9aeb0', MAT.CHROME).lathe([[2.5, .38], [2.57, .44], [2.5, .5]], 32); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, s = Math.sin(a), c = Math.cos(a); g.tube([s * 2.5, .42, c * 2.5], [s * 2.6, -.9, c * 2.6], .06); if (i % 2) { const b = a + TAU / 6; g.tube([s * 2.6, -.9, c * 2.6], [Math.sin(b) * 2.6, -.9, Math.cos(b) * 2.6], .06); } }
  g.c('#e9e6dc', MAT.CLOTH).lathe([[1.1, .526], [1.2, .53], [1.3, .526]], 32); return { parts: [{ g, at: [0, 0, 0] }] }; }

function buildOuthouse() { const g = new Geo(), r = rngFrom(3); const wood = ['#8a765c', '#7a684f', '#95815f'];
  for (let i = 0; i < 5; i++) for (const [a, b] of [[0, 1], [1, 1], [0, -1], [1, -1]]) { const o = -.88 + i * .44; g.c(wood[(i * 7 + a * 3 + (b > 0 ? 1 : 0)) % 3], MAT.WOOD); a ? g.box(1.05 * b, 0, o, .08, 2.9 + r() * .1, .42, .015) : g.box(o, 0, 1.05 * b, .42, 2.9 + r() * .1, .08, .015); }
  g.c('#6d5a42', MAT.WOOD).box(0, -.1, 1.12, 1.3, 2.3, .06, .02).c('#54452f', MAT.WOOD).box(0, .75, 1.17, 1.2, .14, .05, .01).box(0, -.9, 1.17, 1.2, .14, .05, .01); g.c('#0d0c0b', MAT.TEXT).face([-.3, .2, 1.16], [.3, .2, 1.16], [.3, .62, 1.16], [-.3, .62, 1.16], ATLAS.moon);
  g.push(M.t(0, 1.62, 0), M.rz(-.09)).c('#8f9591', MAT.TIN); for (let i = 0; i < 7; i++) g.box(-1.2 + i * .4, (i % 2) * .03, 0, .4, .06, 2.7, .02); g.pop(); g.c('#5e4a38', MAT.WOOD).box(0, -1.5, 0, 2.3, .16, 2.3, .03); g.c('#7d6a50', MAT.WOOD).box(.2, -1.75, .4, .14, .5, .14, .02);
  return { parts: [{ g, at: [0, 0, 0] }] }; }

function leafClump(g, c, R, n, r, cols, size) { for (let i = 0; i < n; i++) { const d = V.norm([r() - .5, r() - .42, r() - .5]), rr = R * Math.pow(r(), .4), p = V.add(c, V.mul(d, rr)), a = r() * TAU, s = size * (.6 + r() * .8), x = V.norm(V.cross(d, [Math.sin(a), Math.cos(a), .3])), y = V.cross(d, x), nn = V.norm(V.add(d, V.mul([r() - .5, r() - .5, r() - .5], .9)));
    g.c(V.mul(cols[Math.floor(r() * cols.length)], .7 + .5 * rr / R), MAT.LEAF); const i0 = g.vert(V.add(p, V.mul(x, -s)), nn); g.vert(V.add(p, V.mul(y, -s * .55)), nn); g.vert(V.add(p, V.mul(x, s)), nn); g.vert(V.add(p, V.mul(y, s * .55)), nn); g.quad(i0, i0 + 1, i0 + 2, i0 + 3); } }
function branchTree(g, r, p, d, len, rad, depth, tips) { const e = V.add(p, V.mul(d, len)); g.c('#4a3a2c', MAT.BARK).tube(p, e, rad, rad * .68, depth > 1 ? 7 : 5, false); if (depth <= 0) { tips.push(e); return; } const n = depth > 2 ? 3 : 2 + (r() > .5); for (let i = 0; i < n; i++) { const nd = V.norm(V.add(d, V.mul([r() - .5, r() - .32, r() - .5], 1.35))); branchTree(g, r, V.add(p, V.mul(d, len * (.65 + r() * .35))), nd, len * (.62 + r() * .2), rad * .6, depth - 1, tips); } if (depth < 3) tips.push(e); }
function buildUproot() { /* uprooted oak, lying on its side */
  const g = new Geo(), r = rngFrom(14), tips = [], cols = ['#4d6330', '#5f7236', '#3c5228', '#7b8240'].map(hex);
  g.c('#4a3a2c', MAT.BARK).tube([-3.4, 0, 0], [.2, .06, 0], .5, .4, 12); for (let i = 0; i < 30; i++) { const a = i / 13 * TAU + r() * .3; let p = [-3.2, 0, 0], d = V.norm([-.45 + r() * .4, Math.sin(a), Math.cos(a)]), rad = .1 + r() * .09; for (let k = 0; k < 4; k++) { const e = V.add(p, V.mul(d, .34 + r() * .16)); if (e[1] < .75) g.tube(p, e, rad, rad * .62, 7, false); p = e; rad *= .62; d = V.norm(V.add(d, [-.25 + r() * .3, (r() - .55) * .8, (r() - .5) * .8])); } } g.c('#5b422c', MAT.HAY).ball([-3.45, 0, 0], .72, 12, 1.05);
  for (let i = 0; i < 5; i++) branchTree(g, r, [-.2 + i * .15, 0, 0], V.norm([1, (r() - .62) * 1.1, (r() - .5) * 1.7]), 1.35, .23, 2, tips);
  for (const t of tips) if (t[1] < 1.15) leafClump(g, t, .66, 95, r, cols, .115); return { parts: [{ g, at: [0, 0, 0] }] }; }

function buildRider(kind) { /* jointed figure; all parts hang from their joint at the origin. Facing +X.
     A storm chaser: big hat, wind goggles, short denim jacket. Few shapes, all of them clean, so it reads at any size. */
  const P = kind ? { coat: '#17181d', trim: '#2a2c33', leg: '#26272d', hat: '#121216', band: '#a5182a', skin: '#c99a78', boot: '#0f0e10', glove: '#1d1d22', hair: '#141214', lens: '#ff2a1c', frame: '#3a3d45', neck: '#55585f' }
    : { coat: '#1f4e86', trim: '#e9dcc0', leg: '#b98f57', hat: '#f3e4bd', band: '#c8321c', skin: '#e0a57c', boot: '#5a2c16', glove: '#7d4520', hair: '#6b3417', lens: '#ff9a1f', frame: '#5b3a22', neck: '#e0371c' };
  const G = () => new Geo(), o = {}, K = 1.2;
  /* jacket: one smooth chest, a fleece hem and a zip */
  o.torso = G(); o.torso.c(P.coat, MAT.CLOTH).sdf(p => { let d = ell(p, [.0, .5, 0], [.215, .27, .315]); d = smin(d, ell(p, [0, .22, 0], [.19, .24, .245]), .16); return Math.max(d, .1 - p[1]); }, [-.35, .0, -.45], [.35, .9, .45], .026);
  o.torso.c(P.leg, MAT.CLOTH).sdf(p => smin(ell(p, [0, .03, 0], [.185, .15, .235]), ell(p, [-.03, -.03, 0], [.18, .13, .215]), .08), [-.32, -.26, -.35], [.32, .26, .35], .026);
  o.torso.c(P.trim, MAT.CLOTH).push(M.t(0, .115, 0), M.s(.79, 1, 1)).lathe([[.225, -.05], [.262, -.035], [.272, 0], [.262, .035], [.225, .05]], 28).pop();
  o.torso.c(P.trim, MAT.CHROME).push(M.t(.205, .42, 0), M.rz(.05)).box(0, 0, 0, .022, .5, .022, .008).pop();
  o.torso.c(P.neck, MAT.CLOTH).push(M.t(.01, .76, 0), M.s(1.05, 1, 1.15)).lathe([[.1, -.1], [.17, -.075], [.2, -.03], [.2, .01], [.175, .055], [.13, .085], [.09, .08]], 26).pop();
  /* head */
  o.head = G(); o.head.push(M.t(0, .02, 0), M.s(K));
  o.head.c(P.skin, MAT.SKIN).sdf(p => { let d = ell(p, [0, .215, 0], [.168, .175, .158]); d = smin(d, ell(p, [.045, .115, 0], [.118, .095, .118]), .09); d = smin(d, ell(p, [.172, .158, 0], [.036, .03, .032]), .03); for (const s of [1, -1]) d = smin(d, ell(p, [-.015, .175, .158 * s], [.034, .046, .022]), .015); return smin(d, cap(p, [-.01, -.05, 0], [0, .1, 0], .08, .08), .04); }, [-.26, -.15, -.26], [.28, .46, .26], .017);
  o.head.c(P.hair, MAT.SKIN).sdf(p => { let d = ell(p, [-.022, .225, 0], [.178, .19, .172]); d = smin(d, ell(p, [-.15, .1, 0], [.06, .1, .11]), .08); d = Math.max(d, p[0] - .035 - Math.max(0, p[1] - .3) * .9); return Math.max(d, .03 - p[1], ell(p, [-.01, .17, Math.sign(p[2]) * .17], [.05, .06, .07]) * -1); }, [-.3, -.04, -.26], [.2, .46, .26], .017);
  o.head.c(P.frame, MAT.RUBBER).push(M.t(-.004, .235, 0), M.rz(-.06), M.s(1, 1, .955)).lathe([[.168, -.026], [.184, -.022], [.184, .022], [.168, .026]], 32).pop();
  for (const s of [1, -1]) { o.head.push(M.t(.13, .232, .066 * s), M.ry(-.34 * s), M.rz(-Math.PI / 2)).c(P.frame, MAT.CHROME).lathe([[.052, -.03], [.069, -.02], [.071, .028], [.063, .042], [.052, .042], [.05, .03]], 26).c(P.lens, MAT.LENS).lathe([[0, .046], [.026, .043], [.046, .035], [.054, .024]].reverse(), 24).pop(); }
  o.head.c(P.frame, MAT.CHROME).box(.172, .236, 0, .022, .024, .03, .006);
  { const q = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 2 - 1; q.push([.163 - .014 * a * a, .083 + .017 * a * a, .05 * a]); } o.head.c(kind ? '#5a2f26' : '#8a3522', MAT.SKIN); for (let i = 0; i < 8; i++) o.head.tube(q[i], q[i + 1], .0075, .0075, 8); }
  o.head.pop();
  /* hat: tall pinched crown, wide rolled brim */
  o.hat = G(); { const g = o.hat; g.push(M.t(-.005, .035, 0), M.s(1.17)); g.c(P.hat, MAT.SKIN); const base = g.n, seg = 56, rows = [[0, .285], [.07, .29], [.12, .285], [.155, .262], [.17, .215], [.18, .13], [.192, .04], [.205, .018], [.25, .012, 1], [.31, .016, 1], [.37, .03, 1], [.405, .044, 1], [.412, .036, 1], [.4, .022, 1], [.31, -.002, 1], [.19, -.004], [.1, .02], [.0, .03]];
    const at = (j, a) => { const s = Math.sin(a), c = Math.cos(a), R = rows[j]; let y = R[1]; if (R[2]) y += .1 * s * s * Math.pow(R[0] / .4, 2.4) - .06 * c * c * R[0] / .4; const z = s * R[0] * (R[2] ? .93 : .92), x = c * R[0] * 1.14; if (j < 5) y -= .085 * Math.exp(-z * z * 260) * [1, 1, .9, .55, .15][j] + (x > 0 ? .1 * x : 0); return [x, y, z]; };
    for (let j = 0; j < rows.length; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, e = .02, p = at(j, a), da = V.sub(at(j, a + e), at(j, a - e)), dj = V.sub(at(Math.min(j + 1, rows.length - 1), a), at(Math.max(j - 1, 0), a)); let n = V.cross(da, dj); if (V.len(n) < 1e-7) n = [0, 1, 0]; g.vert(p, V.norm(n)); }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i; g.quad(a, a + 1, a + seg + 2, a + seg + 1); }
    g.c(P.band, MAT.CLOTH).push(M.t(0, .052, 0), M.s(1.14, 1, .92)).lathe([[.186, -.03], [.2, -.026], [.194, .026], [.18, .03]], 40).pop(); g.pop(); }
  const limb = (a, r0, r1, col, mat = MAT.CLOTH) => { const g = G(); g.c(col, mat).sdf(p => cap(p, [0, 0, 0], [0, -a, 0], r0, r1), [-.25, -a - .2, -.25], [.25, .25, .25], .022); return g; };
  o.arm = limb(.36, .108, .088, P.coat); o.fore = limb(.29, .088, .078, P.coat);
  o.fore.c(P.trim, MAT.CLOTH).lathe([[.06, -.335], [.09, -.33], [.098, -.3], [.09, -.27], [.06, -.265]], 24);
  o.fore.c(P.glove, MAT.SKIN).sdf(p => { let d = cap(p, [0, -.33, 0], [.005, -.4, 0], .058, .066); d = smin(d, ell(p, [.022, -.455, 0], [.062, .07, .072]), .05); return smin(d, cap(p, [.03, -.385, .045], [.078, -.44, .05], .026, .024), .03); }, [-.14, -.58, -.16], [.18, -.26, .16], .014);
  o.thigh = limb(.5, .14, .112, P.leg); o.shin = limb(.36, .112, .095, P.leg);
  o.shin.c(P.boot, MAT.SKIN).sdf(p => { let d = cap(p, [0, -.33, 0], [0, -.5, 0], .122, .09); d = smin(d, cap(p, [.01, -.535, 0], [.19, -.55, 0], .088, .066), .07); return Math.max(d, -.6 - p[1], p[1] + .3 + .12 * p[0]); }, [-.22, -.68, -.2], [.36, -.2, .2], .02);
  o.shin.c(kind ? '#08080a' : '#2a1509', MAT.RUBBER).sdf(p => Math.max(cap([p[0], 0, p[2]], [-.01, 0, 0], [.19, 0, 0], .094, .074), Math.abs(p[1] + (p[0] < .05 ? .612 : .606)) - (p[0] < .05 ? .03 : .014)), [-.2, -.68, -.16], [.34, -.55, .16], .014);
  o.dims = { hip: .1, sho: .6, shoZ: .315, neck: .8, arm: .36, thigh: .5, shin: .62 }; return o;
}
function buildTree(seed, sc) { /* broad prairie cottonwood: short trunk, heaped crown */
  const g = new Geo(), r = rngFrom(seed), cols = ["#2c3a1e", "#37481f", "#25311a", "#43502a"].map(hex), n = 17, W = 2.9 + r(), H = 1.9 + r() * .8; g.c("#3a2e24", MAT.BARK).tube([0, 0, 0], [.1, 2.0, 0], .34, .24, 7, false);
  for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), q = Math.sqrt((i + .5) / n), y = 3.5 + (r() - .35) * H * 1.5 * (1 - q * q * .55), p = [Math.sin(a) * q * W, y, Math.cos(a) * q * W]; if (i % 2) g.c("#3a2e24", MAT.BARK).tube([.1, 1.7, 0], p, .13, .04, 5, false); leafClump(g, p, .95 + r() * .5, 46, r, cols, .24); } return g; }
function buildPole() { const g = new Geo(); g.c('#4d3f33', MAT.BARK).tube([0, 0, 0], [0, 11, 0], .19, .13, 8).box(0, 10.1, 0, .16, .2, 3.0, .03).box(0, 9.2, 0, .14, .18, 2.3, .03); g.c('#8b9aa0', MAT.GLASS); for (const [y, w] of [[10.3, 1.35], [9.38, 1.0]]) for (const z of [-w, -w * .45, w * .45, w]) g.tube([0, y - .05, z], [0, y + .17, z], .06, .045, 7); g.c('#5b6064', MAT.TIN).tube([.3, 7.7, .1], [.3, 8.8, .1], .24, .24, 12); return g; }
function buildWindmill() { const g = new Geo(); g.c('#74797a', MAT.TIN); const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; g.tube([a[0] * 1.1, 0, a[1] * 1.1], [a[0] * .15, 10, a[1] * .15], .06, .05, 5); for (let k = 0; k < 4; k++) { const y0 = k * 2.4, y1 = y0 + 2.4, s0 = 1.1 - y0 * .095, s1 = 1.1 - y1 * .095; g.tube([a[0] * s0, y0, a[1] * s0], [b[0] * s1, y1, b[1] * s1], .03, .03, 4, false).tube([a[0] * s1, y1, a[1] * s1], [b[0] * s1, y1, b[1] * s1], .03, .03, 4, false); } }
  for (let i = 0; i < 14; i++) g.push(M.t(0, 10.4, .4), M.rz(i / 14 * TAU), M.t(1.05, 0, 0), M.rx(.5)).box(0, 0, 0, 1.3, .3, .02, .005).pop(); g.box(0, 10.4, -1.4, .04, .8, 1.3, .01).tube([0, 10.4, .4], [0, 10.4, -1], .05); return g; }
