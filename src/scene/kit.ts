import * as THREE from 'three';
import { NOISE_GLSL } from './noise.ts';

/** Surface patterns drawn in the shader, so walls and roofs hold up when you zoom in. */
export const PLAIN = 0, TILES = 1, BLOCKS = 2, PLASTER = 3, PLANKS = 4, COBBLE = 5, GRASS = 6, SLAB = 7, WOOD = 8;
export interface Mat { c: THREE.ColorRepresentation; rough?: number; metal?: number; glow?: number; kind?: number; ao?: number }

type V = [number, number, number];
const tmpC = new THREE.Color();

/** Accumulates coloured primitives into one geometry, so a whole building is a single draw call. */
export class Kit {
  p: number[] = []; n: number[] = []; col: number[] = []; uv: number[] = []; mat: number[] = [];
  m = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];
  private v = new THREE.Vector3();
  private nm = new THREE.Matrix3();

  push(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)));
    this.nm.getNormalMatrix(this.m);
    return this;
  }
  pushM(m: THREE.Matrix4) { this.stack.push(this.m.clone()); this.m.multiply(m); this.nm.getNormalMatrix(this.m); return this; }
  pop() { this.m = this.stack.pop()!; this.nm.getNormalMatrix(this.m); return this; }

  vert(p: V, n: V, m: Mat, uv: [number, number], shade = 1) {
    this.v.set(...p).applyMatrix4(this.m); this.p.push(this.v.x, this.v.y, this.v.z);
    this.v.set(...n).applyMatrix3(this.nm).normalize(); this.n.push(this.v.x, this.v.y, this.v.z);
    tmpC.set(m.c); this.col.push(tmpC.r * shade, tmpC.g * shade, tmpC.b * shade);
    this.uv.push(uv[0], uv[1]);
    this.mat.push(m.glow ?? 0, m.rough ?? 0.85, m.metal ?? 0, m.kind ?? PLAIN);
  }
  /** Counter-clockwise quad with per-corner shade. */
  quad(a: V, b: V, c: V, d: V, m: Mat, sh: [number, number, number, number] = [1, 1, 1, 1]) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n: V = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const w = Math.hypot(...(e1 as V)), h = Math.hypot(...(e2 as V));
    const o = a[0] * 1.7 + a[2] * 2.3;
    const P: V[] = [a, b, c, d], U: [number, number][] = [[o, 0], [o + w, 0], [o + w, h], [o, h]];
    for (const i of [0, 1, 2, 0, 2, 3]) this.vert(P[i], n, m, U[i], sh[i]);
  }
  tri(a: V, b: V, c: V, m: Mat) {
    const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a)));
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = c[1] - a[1];
    this.vert(a, [n.x, n.y, n.z], m, [0, 0]); this.vert(b, [n.x, n.y, n.z], m, [w, 0]); this.vert(c, [n.x, n.y, n.z], m, [w / 2, h]);
  }
  /** Box standing on y, centred on x and z. `bevel` chamfers the top edge so it catches light. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, m: Mat, bevel = 0) {
    const a = m.ao ?? 0.72, X = w / 2, Z = d / 2, t = y + h - bevel;
    const s: [number, number, number, number] = [a, a, 1, 1];
    this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, t, z + Z], [x - X, t, z + Z], m, s);
    this.quad([x + X, y, z - Z], [x - X, y, z - Z], [x - X, t, z - Z], [x + X, t, z - Z], m, s);
    this.quad([x + X, y, z + Z], [x + X, y, z - Z], [x + X, t, z - Z], [x + X, t, z + Z], m, s);
    this.quad([x - X, y, z - Z], [x - X, y, z + Z], [x - X, t, z + Z], [x - X, t, z - Z], m, s);
    const b = bevel, T = y + h;
    if (b) {
      this.quad([x - X, t, z + Z], [x + X, t, z + Z], [x + X - b, T, z + Z - b], [x - X + b, T, z + Z - b], m);
      this.quad([x + X, t, z - Z], [x - X, t, z - Z], [x - X + b, T, z - Z + b], [x + X - b, T, z - Z + b], m);
      this.quad([x + X, t, z + Z], [x + X, t, z - Z], [x + X - b, T, z - Z + b], [x + X - b, T, z + Z - b], m);
      this.quad([x - X, t, z - Z], [x - X, t, z + Z], [x - X + b, T, z + Z - b], [x - X + b, T, z - Z + b], m);
    }
    this.quad([x - X + b, T, z + Z - b], [x + X - b, T, z + Z - b], [x + X - b, T, z - Z + b], [x - X + b, T, z - Z + b], m);
  }
  /** Pitched roof with its ridge along z. */
  gable(w: number, h: number, d: number, x: number, y: number, z: number, roof: Mat, wall: Mat, over = 0.02) {
    const X = w / 2, Z = d / 2, k = h / X, ox = X + over, oy = y - over * k, oz = Z + over, th = 0.012;
    this.tri([x - X, y, z + Z], [x + X, y, z + Z], [x, y + h, z + Z], wall);
    this.tri([x + X, y, z - Z], [x - X, y, z - Z], [x, y + h, z - Z], wall);
    const e: [number, number, number, number] = [0.86, 0.86, 1.06, 1.06];
    this.quad([x + ox, oy + th, z + oz], [x + ox, oy + th, z - oz], [x, y + h + th, z - oz], [x, y + h + th, z + oz], roof, e);
    this.quad([x - ox, oy + th, z - oz], [x - ox, oy + th, z + oz], [x, y + h + th, z + oz], [x, y + h + th, z - oz], roof, e);
    const edge: Mat = { ...wall, kind: PLAIN };
    for (const s of [1, -1]) {
      const f = z + oz * s;
      const q: V[] = [[x - ox, oy, f], [x, y + h, f], [x, y + h + th, f], [x - ox, oy + th, f]];
      const r: V[] = [[x, y + h, f], [x + ox, oy, f], [x + ox, oy + th, f], [x, y + h + th, f]];
      if (s > 0) { this.quad(q[0], q[1], q[2], q[3], edge); this.quad(r[0], r[1], r[2], r[3], edge); }
      else { this.quad(q[1], q[0], q[3], q[2], edge); this.quad(r[1], r[0], r[3], r[2], edge); }
    }
    const dark: Mat = { ...edge, c: tmpC.set(wall.c).multiplyScalar(0.45).getHex() };
    this.quad([x + X, y, z - oz], [x + ox, oy, z - oz], [x + ox, oy, z + oz], [x + X, y, z + oz], dark);
    this.quad([x - ox, oy, z - oz], [x - X, y, z - oz], [x - X, y, z + oz], [x - ox, oy, z + oz], dark);
    for (const s of [1, -1]) {
      const a: V = [x + ox * s, oy, z - oz], b: V = [x + ox * s, oy, z + oz], c: V = [x + ox * s, oy + th, z + oz], q: V = [x + ox * s, oy + th, z - oz];
      if (s > 0) this.quad(b, a, q, c, edge); else this.quad(a, b, c, q, edge);
    }
  }
  /** Four-sided roof; `top` > 0 leaves a flat (mansard). */
  hip(w: number, h: number, d: number, x: number, y: number, z: number, roof: Mat, over = 0.02, top = 0) {
    const X = w / 2 + over, Z = d / 2 + over, tx = X * top, tz = Z * top, T = y + h;
    const e: [number, number, number, number] = [0.84, 0.84, 1.06, 1.06];
    this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + tx, T, z + tz], [x - tx, T, z + tz], roof, e);
    this.quad([x + X, y, z - Z], [x - X, y, z - Z], [x - tx, T, z - tz], [x + tx, T, z - tz], roof, e);
    this.quad([x + X, y, z + Z], [x + X, y, z - Z], [x + tx, T, z - tz], [x + tx, T, z + tz], roof, e);
    this.quad([x - X, y, z - Z], [x - X, y, z + Z], [x - tx, T, z + tz], [x - tx, T, z - tz], roof, e);
    if (top) this.quad([x - tx, T, z + tz], [x + tx, T, z + tz], [x + tx, T, z - tz], [x - tx, T, z - tz], roof);
  }
  /** Surface of revolution from [radius, y] pairs, smooth except where a point is repeated. */
  lathe(prof: [number, number][], x: number, y: number, z: number, m: Mat, seg = 16, shadeLow = 1) {
    let len = 0;
    const H = prof[prof.length - 1][1] - prof[0][1] || 1;
    const slope = prof.map((_, i) => {
      const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)];
      const same = (q?: [number, number]) => q && q[0] === prof[i][0] && q[1] === prof[i][1];
      const p0 = same(prof[i - 1]) ? prof[i] : a, p1 = same(prof[i + 1]) ? prof[i] : b;
      const dr = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l];
    });
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], l = Math.hypot(r1 - r0, y1 - y0);
      if (l === 0) continue;
      const s0 = shadeLow + (1 - shadeLow) * ((y0 - prof[0][1]) / H), s1 = shadeLow + (1 - shadeLow) * ((y1 - prof[0][1]) / H);
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2, b = ((k + 1) / seg) * Math.PI * 2;
        const P = (r: number, yy: number, t: number): V => [x + Math.sin(t) * r, y + yy, z + Math.cos(t) * r];
        const Nn = (j: number, t: number): V => [Math.sin(t) * slope[j][0], slope[j][1], Math.cos(t) * slope[j][0]];
        const R = Math.max(r0, r1), u0 = a * R, u1 = b * R;
        const A = () => this.vert(P(r0, y0, a), Nn(i, a), m, [u0, len], s0), B = () => this.vert(P(r0, y0, b), Nn(i, b), m, [u1, len], s0);
        const C = () => this.vert(P(r1, y1, b), Nn(i + 1, b), m, [u1, len + l], s1), D = () => this.vert(P(r1, y1, a), Nn(i + 1, a), m, [u0, len + l], s1);
        if (r0 > 0) { A(); B(); C(); if (r1 > 0) { A(); C(); D(); } } else { A(); C(); D(); }
      }
      len += l;
    }
  }
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, m: Mat, seg = 12) {
    this.lathe([[r0, 0], [r1, h], [r1, h], [0, h]], x, y, z, m, seg, m.ao ?? 0.75);
  }
  ball(r: number, x: number, y: number, z: number, m: Mat, seg = 10, squash = 1) {
    const pr: [number, number][] = [];
    const n = Math.max(4, seg >> 1);
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (Math.PI * i) / n; pr.push([i === 0 || i === n ? 0 : Math.cos(a) * r, Math.sin(a) * r * squash]); }
    this.lathe(pr, x, y, z, m, seg);
  }
  /** Copy any three.js geometry in. */
  add(g: THREE.BufferGeometry, m: Mat) {
    const q = g.index ? g.toNonIndexed() : g, P = q.getAttribute('position'), Q = q.getAttribute('normal'), U = q.getAttribute('uv');
    for (let i = 0; i < P.count; i++) this.vert([P.getX(i), P.getY(i), P.getZ(i)], [Q.getX(i), Q.getY(i), Q.getZ(i)], m, U ? [U.getX(i), U.getY(i)] : [0, 0]);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 4));
    return g;
  }
}

/** Uniforms shared by every material in the scene. */
export const shared = { uTime: { value: 0 }, uNight: { value: 0 }, uWind: { value: 1 } };

let kitMat: THREE.MeshStandardMaterial | null = null;
/** The one material used for all architecture and ground. Colour, gloss, glow and pattern come from vertex data. */
export function kitMaterial(): THREE.MeshStandardMaterial {
  if (kitMat) return kitMat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aMat; attribute vec2 aUv; varying vec4 vMat; varying vec2 vU; varying vec3 vW;`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
      vMat = aMat; vU = aUv; vW = (modelMatrix * vec4(transformed, 1.)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vMat; varying vec2 vU; varying vec3 vW; uniform float uNight; uniform float uTime;
      ${NOISE_GLSL}
      float gBump = 0.;
      // Returns (shade, height): mortar lines and per-unit variation, faded out before it can shimmer.
      vec2 bricks(vec2 u, vec2 size, float gap, float stagger){
        vec2 q = u/size; float rowId = floor(q.y); q.x += stagger*mod(rowId,2.);
        vec2 id = vec2(floor(q.x), rowId), f = fract(q);
        vec2 e = min(f, 1.-f)*size; float edge = min(e.x, e.y);
        float line = smoothstep(gap*.4, gap, edge);
        float vis = 1. - smoothstep(.25, .9, max(fwidth(u.x)/size.x, fwidth(u.y)/size.y));
        float tone = .86 + .28*h21(id+3.1);
        return vec2(mix(1., tone*mix(.62,1.,line), vis), line*vis);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float k = vMat.w; vec2 s = vec2(1.,0.);
        if (k > .5 && k < 1.5) { s = bricks(vU, vec2(.034,.03), .005, .5); float v = fract(vU.y/.03); s.x *= mix(1., .82+.3*v, s.y); }
        else if (k > 1.5 && k < 2.5) s = bricks(vU, vec2(.075,.04), .006, .5);
        else if (k > 2.5 && k < 3.5) s = vec2(.94+.12*fbm2(vU*9.), 0.);
        else if (k > 3.5 && k < 4.5) s = bricks(vU, vec2(.4,.028), .004, .37);
        else if (k > 4.5 && k < 5.5) s = bricks(vU + .006*vnoise(vU*30.), vec2(.075,.062), .010, .5);
        else if (k > 7.5) { // planed timber: long grain, a few darker rings
          float a = fbm2(vW.xz*vec2(1.6,9.)+7.), g = vnoise(vW.xz*vec2(5.,120.)), r = pow(.5+.5*sin((vW.z+.22*a)*46.), 6.); float vis = 1.-smoothstep(.003,.012,fwidth(vW.z));
          s = vec2(.84+.26*a+(g-.5)*.16*vis-.12*r*vis, 0.); }
        else if (k > 6.5) { // cut stone: speckle, faint veins, a honed slab joint
          float a = fbm2(vW.xz*4.3+2.), sp = h21(floor(vW.xz*230.)), v = pow(1.-abs(2.*fbm2(vW.xz*2.1+a)-1.), 12.); float vis = 1.-smoothstep(.002,.008,fwidth(vW.x));
          s = vec2(.90 + .17*a - .13*v + (sp-.5)*.13*vis, 0.); }
        else if (k > 5.5) { float a = fbm2(vW.xz*7.), b = vnoise(vW.xz*60.); s = vec2(.74+.34*a+.22*b, b); }
        diffuseColor.rgb *= s.x; gBump = s.y;
        // Broad weathering so no surface is one flat colour.
        diffuseColor.rgb *= .93 + .14*vnoise(vW.xz*3.1 + vW.y*4.);
        // Rock and timber stay dark where the sea reaches.
        diffuseColor.rgb *= 1. - .5*smoothstep(-.42, -.49, vW.y + .05*vnoise(vW.xz*14.)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.y + (1.-gBump)*.0, .04, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.z;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vMat.x > 0.) {
        float on = smoothstep(vMat.x*.75, vMat.x*.75+.18, uNight);
        float fl = .92 + .08*sin(uTime*(2.+vMat.x*3.) + vMat.x*90.);
        vec3 warm = mix(vec3(1.,.42,.10), vec3(1.,.58,.20), fract(vMat.x*17.));
        // Above 2: lit glass, above 1: a bare lamp, otherwise a window.
        totalEmissiveRadiance += warm * fl * (vMat.x > 2. ? .42*uNight : vMat.x > 1. ? 3.4*smoothstep(.2,.6,uNight) : 1.35*on);
      }`);
  };
  return (kitMat = m);
}
export function kitMesh(k: Kit | THREE.BufferGeometry, cast = true): THREE.Mesh {
  const mesh = new THREE.Mesh(k instanceof Kit ? k.geo() : k, kitMaterial());
  mesh.castShadow = cast; mesh.receiveShadow = true;
  return mesh;
}
