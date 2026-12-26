import * as THREE from 'three';
import { shared } from './kit.ts';
import { fbm, hash2, noise2, detail } from './noise.ts';
import { landHeight, WATER_Y } from './island.ts';

/** Foliage built from hundreds of small leaf cards with rounded normals, so crowns look soft and ragged, not like balls. */
export class Leaves {
  p: number[] = []; n: number[] = []; c: number[] = []; s: number[] = [];
  seed: number;
  constructor(seed = 1) { this.seed = seed * 7919 + 13; }
  r() { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; }
  private col = new THREE.Color();
  leaf(x: number, y: number, z: number, nx: number, ny: number, nz: number, size: number, color: THREE.ColorRepresentation, shade: number, sway: number, long = 1.5) {
    // A folded diamond, randomly turned but mostly lying on the crown surface.
    const a = this.r() * 6.283, t = new THREE.Vector3(Math.cos(a), (this.r() - 0.5) * 1.2, Math.sin(a)).normalize();
    const nn = new THREE.Vector3(nx, ny, nz).normalize(), u = t.clone().sub(nn.clone().multiplyScalar(t.dot(nn) * 0.75)).normalize(), v = nn.clone().cross(u).normalize();
    const L = size * long, W = size * 0.62, P = [[-L / 2, 0, 0], [0, -W / 2, size * 0.16], [L / 2, 0, 0], [0, W / 2, size * 0.16]];
    this.col.set(color).multiplyScalar(shade);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [a1, b1, c1] = P[i];
      this.p.push(x + u.x * a1 + v.x * b1 + nn.x * c1, y + u.y * a1 + v.y * b1 + nn.y * c1, z + u.z * a1 + v.z * b1 + nn.z * c1);
      this.n.push(nn.x, nn.y, nn.z); this.c.push(this.col.r, this.col.g, this.col.b); this.s.push(sway);
    }
  }
  /** Leafy blob. `under` is the shade at the bottom. */
  blob(x: number, y: number, z: number, r: number, count: number, size: number, colors: string[], sway = 1, squash = 0.86, under = 0.42) {
    count = Math.round(count * detail.k); size /= detail.k ** 0.42;
    for (let i = 0; i < count; i++) {
      const u = 1 - (2 * (i + 0.5)) / count, a = i * 2.39996 + this.r() * 0.7, q = Math.sqrt(1 - u * u), rr = r * (0.74 + 0.36 * this.r());
      const nx = Math.cos(a) * q, nz = Math.sin(a) * q, h = u * 0.5 + 0.5;
      this.leaf(x + nx * rr, y + u * rr * squash, z + nz * rr, nx, u * 0.9 + 0.25, nz, size * (0.75 + 0.5 * this.r()), colors[(this.r() * colors.length) | 0], (under + (1.12 - under) * h) * (0.86 + 0.28 * this.r()), sway * (y + u * r));
    }
    // A lumpy heart, lit like the leaves around it, so gaps read as more foliage and not as a dark ball.
    const core = new THREE.IcosahedronGeometry(r * 0.84, detail.k < 0.5 ? 1 : 2).toNonIndexed(), P = core.getAttribute('position'), off = this.seed % 97;
    for (let i = 0; i < P.count; i++) {
      const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), k = 0.84 + 0.24 * hash2(Math.round((X / r) * 90) + off, Math.round((Y / r) * 90) + Math.round((Z / r) * 70)), l = Math.hypot(X, Y, Z);
      const h = Y / l * 0.5 + 0.5, m = (under * 0.6 + (0.86 - under * 0.6) * h) * (k * 2.6 - 1.62);
      this.col.set(colors[(i / 3 | 0) % colors.length]).multiplyScalar(m);
      this.p.push(x + X * k, y + Y * k * squash, z + Z * k); this.n.push(X / l, Y / l * 0.9 + 0.25, Z / l); this.c.push(this.col.r, this.col.g, this.col.b); this.s.push(sway * (y + Y));
    }
  }
  solid(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, shade: number, sway = 0) {
    const q = g.index ? g.toNonIndexed() : g, P = q.getAttribute('position'), N = q.getAttribute('normal');
    this.col.set(color).multiplyScalar(shade);
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(this.col.r, this.col.g, this.col.b); this.s.push(sway); }
  }
  trunk(x: number, z: number, h: number, r: number, color = '#6b5138', y = 0) { this.solid(new THREE.CylinderGeometry(r * 0.92, r * 1.75, h * 0.16, 6).translate(x, y + h * 0.07, z), color, 0.8); this.solid(new THREE.CylinderGeometry(r * 0.65, r, h, 6).translate(x, y + h / 2, z), color, 1); }
  tree(x: number, z: number, s: number, colors: string[], y = 0) {
    const h = 0.17 * s;
    this.trunk(x, z, h * 1.4, 0.019 * s, '#6b5138', y);
    const lobes = 6, ph = this.r() * 6, tall = 0.9 + 0.35 * this.r();
    for (let i = 0; i < 3; i++) { // limbs
      const a = ph + i * 2.1, g = new THREE.CylinderGeometry(0.005 * s, 0.009 * s, 0.13 * s, 5).translate(0, 0.06 * s, 0).rotateZ(-0.65).rotateY(a).translate(x, y + h * 0.95, z); this.solid(g, '#5d4630', 0.9);
    }
    this.blob(x + (this.r() - 0.5) * 0.04 * s, y + h + 0.15 * s * tall, z, 0.105 * s, 260, 0.02 * s, colors, 1, 0.92);
    for (let i = 0; i < lobes; i++) { const a = ph + (i / lobes) * 6.283 + this.r() * 0.5, o = (0.07 + 0.04 * this.r()) * s; this.blob(x + Math.cos(a) * o, y + h + (0.045 + 0.1 * this.r()) * s * tall, z + Math.sin(a) * o, (0.056 + 0.03 * this.r()) * s, 130, 0.0185 * s, colors); }
  }
  pine(x: number, z: number, s: number, y = 0, colors = ['#2f5f43', '#3a6e4a', '#284f3b']) {
    this.trunk(x, z, 0.12 * s, 0.018 * s, '#5b4531', y);
    const lx = (this.r() - 0.5) * 0.05 * s, lz = (this.r() - 0.5) * 0.05 * s, tiers = detail.k < 0.5 ? 7 : 10, H = 0.5 * s;
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1), yy = y + 0.07 * s + f * H * 0.9, R = (0.15 * s * (1 - f) ** 0.85 + 0.014 * s) * (0.86 + 0.26 * this.r()), dr = 0.02 * s * this.r(), n = Math.round((23 - 13 * f) * (0.55 + 0.45 * detail.k)), o = this.r() * 6;
      for (let i = 0; i < n; i++) {
        const a = o + (i / n) * 6.283 + this.r() * 0.2, c = Math.cos(a), q = Math.sin(a), L = R * (0.74 + 0.42 * this.r()), w = ((R * 2.3) / n + 0.007 * s) * (0.7 + 0.5 * this.r());
        this.col.set(colors[(this.r() * colors.length) | 0]);
        const top = yy + 0.06 * s, tip = yy - 0.012 * s - 0.028 * s * this.r() - dr;
        const V = [[0, top, 0, 0.5], [c * L - q * w, tip + 0.02 * s, q * L + c * w, 0.95], [c * L * 1.16, tip - 0.01 * s, q * L * 1.16, 1.25], [c * L + q * w, tip + 0.02 * s, q * L - c * w, 0.95]];
        for (const j of [0, 2, 1, 0, 3, 2]) { const [vx, vy, vz, sh] = V[j]; this.p.push(x + vx + lx * f, vy, z + vz + lz * f); this.n.push(c * 0.7, 0.75, q * 0.7); const k = sh * (0.6 + 0.5 * f); this.c.push(this.col.r * k, this.col.g * k, this.col.b * k); this.s.push(f * 0.5 * s); }
      }
    }
    this.solid(new THREE.ConeGeometry(0.075 * s, H * 0.9, 7).translate(x, y + 0.08 * s + H * 0.45, z), '#1c3a2a', 0.8);
  }
  /** Upright blade or stalk made of two crossed slivers. */
  blade(x: number, z: number, h: number, w: number, base: string, tip: string, y = 0) {
    const a = this.r() * 3.14, lean = (this.r() - 0.5) * h * 0.5, l2 = (this.r() - 0.5) * h * 0.5;
    const cb = new THREE.Color(base), ct = new THREE.Color(tip), v = 0.8 + 0.4 * this.r();
    for (const q of [a, a + 1.57]) {
      const c = Math.cos(q) * w, s = Math.sin(q) * w;
      const V = [[x - c, y, z - s, 0], [x + c, y, z + s, 0], [x + lean + c * 0.7, y + h, z + l2 + s * 0.7, 1], [x + lean - c * 0.7, y + h, z + l2 - s * 0.7, 1]];
      for (const i of [0, 1, 2, 0, 2, 3]) { const [px, py, pz, t] = V[i]; this.p.push(px, py, pz); this.n.push(0.15 * Math.sin(a * 9), 1, 0.15 * Math.cos(a * 9)); const k = t ? ct : cb, z2 = t ? v : v * 0.75; this.c.push(k.r * z2, k.g * z2, k.b * z2); this.s.push(t * 0.35); }
    }
  }
  get empty() { return this.p.length === 0; }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1));
    return g;
  }
}

let leafMat: THREE.MeshStandardMaterial | null = null;
export function leafMaterial() {
  if (leafMat) return leafMat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime; sh.uniforms.uWind = shared.uWind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime, uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 w0 = modelMatrix * vec4(transformed,1.);
        #ifdef USE_INSTANCING
        w0 = modelMatrix * instanceMatrix * vec4(transformed,1.);
        #endif
        float g = sin(uTime*1.3 + w0.x*1.1 + w0.z*.7) * .6 + sin(uTime*2.9 + w0.x*3.7 + w0.z*2.9) * .28;
        float fl = sin(uTime*6. + dot(position, vec3(61.,47.,53.))) * .10;
        transformed.xz += aSway * uWind * (g + fl) * vec2(.045, .02); }`);
    // Both faces of a leaf use the crown normal, or half of every tree would be lit from behind.
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * pow(max(dot(-directionalLights[0].direction, normalize(-vViewPosition))*-1.,0.),3.) * .02;
      #endif`);
  };
  return (leafMat = m);
}
export function leafMesh(l: Leaves) { const m = new THREE.Mesh(l.geo(), leafMaterial()); m.castShadow = m.receiveShadow = true; return m; }

export const GREENS = ['#6f9a3c', '#83ac46', '#5d8a38', '#91b552'];

/** Trees, scrub and grass on the island outside the board. */
export function makeWilds(): THREE.Group {
  const G = new THREE.Group();
  const kinds: [THREE.BufferGeometry, number][] = [];
  for (let i = 0; i < 4; i++) { const l = new Leaves(i + 3); l.tree(0, 0, 1.5, i === 3 ? ['#a9a644', '#c0b24c', '#8f9a3e'] : i === 2 ? ['#54803a', '#648f40', '#49733a'] : GREENS); kinds.push([l.geo(), 0]); }
  for (let i = 0; i < 2; i++) { const l = new Leaves(i + 30); l.pine(0, 0, 1.55); kinds.push([l.geo(), 1]); }
  { const l = new Leaves(50); l.blob(0, 0.05, 0, 0.09, 150, 0.021, GREENS, 0.6, 0.75); l.blob(0.08, 0.03, 0.04, 0.06, 80, 0.02, GREENS, 0.6, 0.75); l.blob(-0.05, 0.025, 0.06, 0.045, 60, 0.019, GREENS, 0.6, 0.75); kinds.push([l.geo(), 2]); }
  { const l = new Leaves(60); for (let i = 0; i < 26; i++) l.blade((l.r() - 0.5) * 0.15, (l.r() - 0.5) * 0.15, 0.035 + 0.045 * l.r(), 0.0032, '#6e8f3c', '#a5bf5e'); kinds.push([l.geo(), 3]); }
  const spots: [number, number, number, number, number][][] = kinds.map(() => []);
  const taken: [number, number, number][] = [];
  const place = (kind: number, x: number, z: number, i: number, scale = 1) => {
    const h = landHeight(x, z), q = Math.max(Math.abs(x), Math.abs(z)), rad = [0.2, 0.17, 0.12, 0.05][kinds[kind][1]] * scale;
    if (q < 4.0 + rad || h - WATER_Y < (kind < 6 ? 0.24 : 0.17)) return false;
    if (Math.abs(landHeight(x + 0.1, z) - h) + Math.abs(landHeight(x, z + 0.1) - h) > (kind < 6 ? 0.16 : 0.2)) return false;
    if (Math.abs(z - 1.1) < 0.4 && x < -3.9 && x > -7) return false; // keep the pier path open
    if (taken.some(([a, b, c]) => (a - x) ** 2 + (b - z) ** 2 < (c + rad) ** 2 * 0.8)) return false;
    taken.push([x, z, rad]);
    spots[kind].push([x, h - 0.012, z, hash2(i, 8) * 6.283, scale * (0.78 + 0.45 * hash2(i, 9))]);
    return true;
  };
  const rnd = new Leaves(77);
  // Groves: a cluster of trees, then scrub around their feet. Low planting only on the shore facing the camera.
  const groves: [number, number, number, number, boolean][] = [[-5.2, -4.7, 1.0, 15, true], [-1.9, -5.0, 0.8, 9, true], [1.6, -4.9, 0.9, 13, true], [5.2, -4.4, 1.3, 20, true], [6.0, -2.6, 0.7, 9, true], [4.85, 0.3, 0.6, 8, false], [-4.9, -1.9, 0.7, 11, false], [-4.75, 2.9, 0.6, 7, false], [-5.3, 4.4, 0.6, 7, false], [4.7, -1.6, 0.4, 4, false], [4.7, 2.3, 0.35, 4, false], [5.0, 4.6, 0.4, 3, false], [-9.6, -1.2, 0.5, 5, true], [9.2, 3.4, 0.4, 3, false], [3.5, -10.5, 0.8, 8, true], [-7.6, 7.6, 0.3, 2, false]];
  groves.forEach(([cx, cz, r, n, pine], g) => {
    let got = 0;
    for (let i = 0; i < n * 14 && got < n; i++) { const a = rnd.r() * 6.283, q = Math.sqrt(rnd.r()) * r; if (place(pine && rnd.r() < 0.72 ? 4 + ((rnd.r() * 2) | 0) : (rnd.r() * 4) | 0, cx + Math.cos(a) * q * 1.25, cz + Math.sin(a) * q, g * 100 + i, 0.72 + 0.42 * rnd.r())) got++; }
    for (let i = 0; i < n * 2.4; i++) { const a = rnd.r() * 6.283, q = r * (0.5 + 0.75 * rnd.r()); place(rnd.r() < 0.55 ? 6 : 7, cx + Math.cos(a) * q * 1.25, cz + Math.sin(a) * q, g * 100 + i + 50, 0.55 + 0.45 * rnd.r()); }
  });
  for (let i = 0; i < 3000; i++) { const x = (hash2(i, 1) - 0.5) * 24, z = (hash2(i, 2) - 0.5) * 24, d = fbm(x * 1.1 + 5, z * 1.1); if (d > 0.5) place(d > 0.66 && hash2(i, 4) < 0.25 ? 6 : 7, x, z, i, 0.55 + 0.4 * hash2(i, 5)); }
  const M = new THREE.Matrix4(), c = new THREE.Color();
  kinds.forEach(([g], k) => {
    const s = spots[k]; if (!s.length) return;
    const im = new THREE.InstancedMesh(g, leafMaterial(), s.length);
    s.forEach(([x, y, z, r, sc], i) => {
      M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r, 0)), new THREE.Vector3(sc, sc * (0.9 + 0.25 * noise2(i, k)), sc)); im.setMatrixAt(i, M);
      im.setColorAt(i, c.setHSL(0.13 * (hash2(i, k) - 0.5) + 0.12, 0.3, 0.86 + 0.1 * hash2(k, i)).lerp(new THREE.Color('#fff'), 0.45));
    });
    im.castShadow = im.receiveShadow = true; G.add(im);
  });
  return G;
}
