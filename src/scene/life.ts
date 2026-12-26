import * as THREE from 'three';
import { Kit, kitMesh, shared, PLANKS } from './kit.ts';
import type { Mat } from './kit.ts';
import { WATER_Y } from './island.ts';
import { LAMPS } from './lots.ts';
import type { LotView } from './lots.ts';

/** Soft round sprite used for smoke, dust, light pools and sparkles. */
export const softTexture = (() => {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 32, a = Math.max(0, 1 - r); d.set([255, 255, 255, 255 * a * a * (3 - 2 * a)], (y * n + x) * 4); }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();

function boat(sail: string, hull: string): THREE.Group {
  const k = new Kit(), m: Mat = { c: hull, rough: 0.5 }, deck: Mat = { c: '#b98a58', kind: PLANKS };
  // Lofted hull: cross-sections from stern to bow.
  const S: [number, number, number][] = [[-0.3, 0.062, 0.1], [-0.2, 0.09, 0.09], [0, 0.1, 0.088], [0.18, 0.075, 0.1], [0.3, 0.036, 0.118], [0.37, 0.002, 0.135]];
  for (let i = 0; i < S.length - 1; i++) {
    const [x0, w0, h0] = S[i], [x1, w1, h1] = S[i + 1], keel = -0.03;
    for (const s of [1, -1]) {
      const A: [number, number, number] = [x0, keel, w0 * 0.35 * s], B: [number, number, number] = [x1, keel, w1 * 0.35 * s], C: [number, number, number] = [x1, h1, w1 * s], D: [number, number, number] = [x0, h0, w0 * s];
      if (s > 0) k.quad(A, B, C, D, m); else k.quad(B, A, D, C, m);
      const g = 0.012, R: Mat = { c: '#f6efe0', ao: 1 };
      if (s > 0) k.quad([x0, h0 - g, w0 + 0.002], [x1, h1 - g, w1 + 0.002], [x1, h1 + 0.003, w1 + 0.002], [x0, h0 + 0.003, w0 + 0.002], R); else k.quad([x1, h1 - g, -w1 - 0.002], [x0, h0 - g, -w0 - 0.002], [x0, h0 + 0.003, -w0 - 0.002], [x1, h1 + 0.003, -w1 - 0.002], R);
    }
    k.quad([x0, h0 - 0.018, w0], [x1, h1 - 0.018, w1], [x1, h1 - 0.018, -w1], [x0, h0 - 0.018, -w0], deck);
  }
  k.quad([-0.3, -0.03, -0.022], [-0.3, -0.03, 0.022], [-0.3, 0.1, 0.062], [-0.3, 0.1, -0.062], m);
  k.box(0.13, 0.05, 0.09, -0.12, 0.07, 0, { c: '#f3e8d2' }, 0.006); k.cyl(0.0075, 0.005, 0.62, 0.05, 0.06, 0, { c: '#7a5636' }, 7);
  k.pushM(new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0.05, 0.14, 0)); k.cyl(0.005, 0.005, 0.3, 0, 0, 0, { c: '#7a5636' }, 6); k.pop();
  // Sails with real belly.
  const sailTri = (a: number[], b: number[], c: number[], belly: number) => { const n = 7, P = (u: number, v: number): [number, number, number] => { const w = 1 - u - v, q = belly * Math.sin(Math.PI * Math.min(1, u + v)) * (0.4 + w) * 0.9; return [a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v + q]; }; const M: Mat = { c: sail, rough: 0.9, ao: 1 };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const p = P(i / n, j / n), q = P((i + 1) / n, j / n), r = P(i / n, (j + 1) / n); k.tri(p, q, r, M); k.tri(p, r, q, M); if (i + j < n - 1) { const t = P((i + 1) / n, (j + 1) / n); k.tri(q, t, r, M); k.tri(q, r, t, M); } } };
  sailTri([0.04, 0.66, 0], [0.04, 0.155, 0], [-0.24, 0.155, 0.02], 0.06); sailTri([0.06, 0.6, 0], [0.35, 0.145, 0], [0.075, 0.17, 0.01], 0.05);
  k.ball(0.012, 0.05, 0.69, 0, { c: '#ffd890', glow: 1.3 }, 8);
  const g = new THREE.Group(); g.add(kitMesh(k)); return g;
}

/** V-shaped wake that fades out behind a hull. */
function wake(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uNight: shared.uNight }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uTime, uNight; void main(){ float x = 1.-vU.x, y = abs(vU.y-.5)*2.; float arm = .10+.80*x; float a = smoothstep(.10,.0,abs(y-arm))*(.7+.3*sin(x*60.-uTime*6.)) + .35*smoothstep(.16,.0,y)*(1.-x); a *= smoothstep(0.,.06,x)*pow(1.-x,1.6); gl_FragColor = vec4(vec3(.95,.98,1.)*mix(1.,.35,uNight), a*.55); }` });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62).rotateX(-Math.PI / 2), m); w.position.set(-0.6, 0.012, 0); w.renderOrder = 3; return w;
}

function gullGeo(): THREE.BufferGeometry {
  const k = new Kit(), w: Mat = { c: '#ffffff', ao: 1 }, t: Mat = { c: '#c3cad2', ao: 1 }, d: Mat = { c: '#3a4048', ao: 1 };
  k.pushM(new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-0.055, 0, 0)); k.lathe([[0, 0], [0.012, 0.03], [0.014, 0.06], [0.009, 0.09], [0, 0.11]], 0, 0, 0, w, 8); k.pop();
  k.tri([-0.045, 0, 0], [-0.085, 0.002, 0.018], [-0.085, 0.002, -0.018], w); k.tri([0.053, -0.002, 0.004], [0.072, -0.004, 0], [0.053, -0.002, -0.004], { c: '#f0a030' });
  for (const s of [1, -1]) { const q = (a: number[], b: number[], c: number[], e: number[], m: Mat) => { const A = a as [number, number, number], B = b as typeof A, C = c as typeof A, E = e as typeof A; k.quad(A, B, C, E, m); k.quad(B, A, E, C, m); }; q([0.025, 0.004, 0.008 * s], [-0.02, 0.004, 0.008 * s], [-0.024, 0.02, 0.07 * s], [0.018, 0.02, 0.07 * s], w); q([0.018, 0.02, 0.07 * s], [-0.024, 0.02, 0.07 * s], [-0.048, 0.008, 0.125 * s], [-0.02, 0.01, 0.125 * s], t); q([-0.02, 0.01, 0.125 * s], [-0.048, 0.008, 0.125 * s], [-0.058, 0.004, 0.15 * s], [-0.05, 0.004, 0.15 * s], d); }
  return k.geo();
}

interface Puff { life: number; max: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; grow: number; a: number; c: THREE.Color; g: number }

/** Boats, gulls, smoke, dust and lamplight. */
export const COURSES = [[1.04, 0.07, 13.2, 7.05, 0.014, 2.5, '#fff8ea', '#b8473a'], [1.04, 0.07, 13.2, 7.05, 0.014, 5.5, '#f2dcc0', '#2f5f8c'], [0, 0, 15.9, 13.5, -0.01, 0.35, '#fff8ea', '#3c6e5c']] as const;

export class Life {
  group = new THREE.Group();
  /** Everything that happens on the board, in board units: particles, lamplight and beams. */
  local = new THREE.Group();
  private boats: { g: THREE.Group; cx: number; cz: number; rx: number; rz: number; w: number; p: number }[] = [];
  private gulls: { m: THREE.Mesh; r: number; w: number; p: number; h: number; cx: number; cz: number }[] = [];
  private puffs: Puff[] = []; private pts: THREE.Points; private cap = 420; private smokeT = 0;
  private pools: THREE.InstancedMesh; private poolMat: THREE.MeshBasicMaterial; private beams: THREE.Mesh[] = [];
  constructor() {
    // Courses are checked against landHeight in tests/scene.test.ts. The two inner boats share one course, half a lap apart.
    for (const [cx, cz, rx, rz, w, p, sail, hull] of COURSES) { const g = boat(sail, hull); g.add(wake()); g.scale.setScalar(1.05); this.boats.push({ g, cx, cz, rx, rz, w, p }); this.group.add(g); }
    const moored = boat('#f4e2c8', '#2f6f8f'); moored.name = 'moored'; moored.position.set(-7.1, WATER_Y, 1.05); moored.rotation.y = 1.6; this.group.add(moored);
    const gg = gullGeo(), gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    gm.onBeforeCompile = (sh) => { sh.uniforms.uTime = shared.uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 w = modelMatrix*vec4(0.,0.,0.,1.); float ph = uTime*7. + w.y*40.; float glide = smoothstep(-.2,.5,sin(uTime*.45+w.y*9.)); float s = abs(position.z); transformed.y += (sin(ph - s*9.)*.42*glide + .10)*s; }`); };
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(gg, gm); m.castShadow = true; m.scale.setScalar(1.35); this.gulls.push({ m, r: 1.2 + i * 0.55, w: (i % 2 ? -1 : 1) * (0.34 - i * 0.025), p: i * 1.7, h: 2.0 + (i % 3) * 0.33, cx: [-5.2, 4.6, -4.2, 5, 0.5, -1][i], cz: [1, -4, -4.5, 1.5, -5.4, 5.4][i] }); this.group.add(m); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.cap * 3), 3)); g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(this.cap * 4), 4)); g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(this.cap), 1));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uMap: { value: softTexture }, uH: { value: 900 } }, vertexShader: 'attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uH; void main(){ vC=aCol; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aSize*uH/-p.z; }', fragmentShader: 'varying vec4 vC; uniform sampler2D uMap; void main(){ float a=texture2D(uMap,gl_PointCoord).a*vC.a; if(a<.003) discard; gl_FragColor=vec4(vC.rgb,a); }' }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 6; this.local.add(this.pts);
    this.poolMat = new THREE.MeshBasicMaterial({ map: softTexture, color: '#ff9a48', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.poolMat, 110); this.pools.count = 0; this.pools.renderOrder = 4; this.pools.frustumCulled = false; this.local.add(this.pools);
  }
  /** Warm light on the street beside lamps and lived-in buildings. */
  refreshLights(lots: (LotView | null)[]) {
    const M = new THREE.Matrix4(); let n = 0;
    const put = (x: number, y: number, z: number, s: number) => { if (n < 110) this.pools.setMatrixAt(n++, M.makeScale(s, 1, s).setPosition(x, y, z)); };
    for (const [x, z] of LAMPS) put(x * 0.985, 0.058, z, 0.75);
    this.beams.forEach((b) => b.removeFromParent()); this.beams = [];
    for (const l of lots) if (l && l.level > 0) {
      const p = l.group.position; put(p.x - 0.08, 0.057, p.z - 0.05, l.level > 1 ? 1.05 : 0.7);
      if (l.built?.beam) { const b = lightBeam(); b.position.copy(l.built.beam).add(p); b.position.y += 0.035; this.beams.push(b); this.local.add(b); }
    }
    this.pools.count = n; this.pools.instanceMatrix.needsUpdate = true;
  }
  puff(p: Partial<Puff> & { x: number; y: number; z: number }) { if (this.puffs.length < this.cap) this.puffs.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 0.1, grow: 0.1, a: 0.5, c: new THREE.Color('#fff'), g: 0, ...p }); }
  dust(x: number, y: number, z: number, n = 14, spread = 0.3, color = '#e8dcc4') { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random(), v = 0.25 + Math.random() * 0.45; this.puff({ x: x + Math.cos(a) * spread * 0.5, y: y + 0.02, z: z + Math.sin(a) * spread * 0.5, vx: Math.cos(a) * v, vy: 0.12 + Math.random() * 0.25, vz: Math.sin(a) * v, size: 0.07, grow: 0.22, a: 0.42, max: 0.55 + Math.random() * 0.35, c: new THREE.Color(color).multiplyScalar(1 - 0.6 * shared.uNight.value) }); } }
  spark(x: number, y: number, z: number, color: string, n = 18) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 0.3 + Math.random() * 0.9; this.puff({ x, y, z, vx: Math.cos(a) * v, vy: 0.9 + Math.random() * 1.3, vz: Math.sin(a) * v, size: 0.032, grow: -0.02, a: 1, max: 0.6 + Math.random() * 0.45, c: new THREE.Color(color).multiplyScalar(2.2), g: 3.4 }); } }
  update(dt: number, lots: (LotView | null)[], height: number, fov: number) {
    const t = shared.uTime.value;
    for (const b of this.boats) { const a = b.p + t * b.w, x = b.cx + Math.cos(a) * b.rx, z = b.cz + Math.sin(a) * b.rz, s = Math.sign(b.w), dx = -Math.sin(a) * b.rx * s, dz = Math.cos(a) * b.rz * s; b.g.position.set(x, WATER_Y + 0.012 * Math.sin(t * 1.5 + b.p), z); b.g.rotation.set(0.05 * Math.sin(t * 1.1 + b.p) - 0.07 * s, Math.atan2(-dz, dx), 0.03 * Math.sin(t * 1.4 + b.p), 'YXZ'); }
    const mo = this.group.getObjectByName('moored')!; mo.position.y = WATER_Y + 0.01 * Math.sin(t * 1.3); mo.rotation.x = 0.04 * Math.sin(t * 1.05);
    for (const g of this.gulls) { const a = g.p + t * g.w, s = Math.sign(g.w); g.m.position.set(g.cx + Math.cos(a) * g.r, g.h + 0.15 * Math.sin(t * 0.5 + g.p), g.cz + Math.sin(a) * g.r); g.m.rotation.set(-0.38 * s, Math.atan2(-Math.cos(a) * s, -Math.sin(a) * s), 0, 'YXZ'); g.m.visible = shared.uNight.value < 0.85; }
    this.smokeT -= dt;
    if (this.smokeT < 0) { this.smokeT = 0.2; for (const l of lots) if (l?.built?.chimney && Math.random() < 0.5) { const c = l.built.chimney, p = l.group.position; this.puff({ x: p.x + c.x, y: c.y + 0.04, z: p.z + c.z, vx: 0.05 + Math.random() * 0.02, vy: 0.13 + Math.random() * 0.04, vz: 0.02, size: 0.035, grow: 0.075, a: 0.2, max: 2.6, c: new THREE.Color('#f4f0ea').multiplyScalar(1 - 0.72 * shared.uNight.value) }); } }
    const P = this.pts.geometry.getAttribute('position') as THREE.BufferAttribute, C = this.pts.geometry.getAttribute('aCol') as THREE.BufferAttribute, S = this.pts.geometry.getAttribute('aSize') as THREE.BufferAttribute;
    let n = 0;
    this.puffs = this.puffs.filter((p) => (p.life += dt) < p.max);
    for (const p of this.puffs) { p.vy -= p.g * dt; const drag = p.g ? 1 : Math.exp(-dt * 1.7); p.vx *= drag; p.vz *= drag; if (!p.g) p.vy *= Math.exp(-dt * 0.5); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = p.life / p.max; P.setXYZ(n, p.x, p.y, p.z); C.setXYZW(n, p.c.r, p.c.g, p.c.b, p.a * (1 - k) * Math.min(1, k * 8)); S.setX(n, Math.max(0.005, p.size + p.grow * p.life)); n++; }
    this.pts.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = S.needsUpdate = true;
    (this.pts.material as THREE.ShaderMaterial).uniforms.uH.value = height / (2 * Math.tan((fov * Math.PI) / 360));
    const nk = Math.max(0, (shared.uNight.value - 0.3) / 0.7); this.poolMat.opacity = 0.27 * nk; this.pools.visible = nk > 0.01;
    for (const b of this.beams) { b.rotation.y = t * 0.55; b.visible = nk > 0.05; (b.material as THREE.ShaderMaterial).uniforms.uA.value = nk; }
  }
}
function lightBeam(): THREE.Mesh {
  const g = new THREE.BufferGeometry(), L = 6.5, W = 0.75, pos: number[] = [], uv: number[] = [];
  for (const s of [1, -1]) for (const [uy, uz] of [[1, 0], [0, 1]]) { const a = [0, 0, 0], b = [L * s, W * uy, W * uz], c = [L * s, -W * uy, -W * uz]; pos.push(...a, ...b, ...c); uv.push(0, 0.5, 1, 0, 1, 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uA; void main(){ float w = max(vU.x,.001); float y = (vU.y-.5)*2./w; float a = pow(max(1.-abs(y),0.),1.8)*pow(1.-vU.x,1.7); gl_FragColor=vec4(vec3(1.,.86,.55)*a*.42*uA, 1.); }' });
  const b = new THREE.Mesh(g, m); b.renderOrder = 7; b.frustumCulled = false; return b;
}
