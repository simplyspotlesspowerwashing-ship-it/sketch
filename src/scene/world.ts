import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, Effect, BlendFunction } from 'postprocessing';
// @ts-expect-error n8ao ships no types
import { N8AOPostPass } from 'n8ao';
import { dayAt, makeSky } from './sky.ts';
import type { DayState } from './sky.ts';
import { makeTerrain, makeWater, makeWorks } from './island.ts';
import { shared } from './kit.ts';

/** The hour every game is played at. */
const SUNSET = 0.635;
export type Quality = 'high' | 'medium' | 'low';

/** Final colour touch: gentle contrast, a warm-cool split and a soft vignette. */
class GradeEffect extends Effect {
  constructor() {
    super('Grade', `void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){
      vec3 x = c.rgb; float l = dot(x, vec3(.2126,.7152,.0722));
      x = mix(vec3(l), x, 1.1);
      x = mix(x, x*x*(3.-2.*x), .22);
      x += mix(vec3(-.006,.0,.014), vec3(.012,.004,-.012), smoothstep(.1,.8,l));
      vec2 q = uv-.5; x *= 1. - .42*smoothstep(.32,.95, dot(q,q)*2.);
      o = vec4(clamp(x,0.,1.), c.a); }`, { blendFunction: BlendFunction.NORMAL });
  }
}
/** Miniature-photography blur for the title only. In play it would smear pieces as the camera turns, so it is switched off. */
class TiltEffect extends Effect {
  constructor() {
    super('Tilt', `uniform float amount; void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){
      float d = abs(uv.y-.5)*2.; float r = smoothstep(.62, 1.15, d)*amount;
      if (r < .02) { o = c; return; }
      vec3 s = c.rgb; float w = 1.;
      for (int i=1;i<20;i++){ float a = float(i)*2.39996, k = sqrt(float(i)/20.); vec2 off = vec2(cos(a),sin(a))*k*r*texelSize*resolution.y*.0062;
        vec3 t = min(texture2D(inputBuffer, uv+off).rgb, vec3(1.6)); s += t; w += 1.; }
      o = vec4(s/w, c.a); }`, { uniforms: new Map([['amount', new THREE.Uniform(innerWidth < 720 ? 0.4 : 1)]]) });
  }
}

export class World {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(27, 1, 0.35, 160);
  sun = new THREE.DirectionalLight('#fff', 3); hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  composer!: EffectComposer; private tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  private pmrem: THREE.PMREMGenerator; private skyScene = new THREE.Scene(); private envRT: THREE.WebGLRenderTarget | null = null; private envT = -1; private envAt = -1;
  day!: DayState; time = 0; quality: Quality = 'high';
  /** Orbit: yaw, pitch, distance and the point looked at. */
  view = { yaw: 0.32, pitch: 0.86, dist: 19, x: 0, y: 0, z: 0 }; goal = { ...this.view };

  canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement, quality: Quality) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.add(makeSky(), makeTerrain(), makeWater(), makeWorks(), this.sun, this.sun.target, this.hemi);
    this.skyScene.add(makeSky());
    const c = this.sun.shadow.camera; c.left = c.bottom = -8.2; c.right = c.top = 8.2; c.near = 4; c.far = 42;
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.012; this.sun.shadow.radius = 2.2;
    this.setQuality(quality); this.setTime(SUNSET, true);
  }
  private tilt: EffectPass | null = null; private soft = false;
  setSoft(on: boolean) { this.soft = on; if (this.tilt) this.tilt.enabled = on; }
  setQuality(q: Quality) {
    this.quality = q;
    const size = q === 'high' ? 4096 : q === 'medium' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.composer?.dispose();
    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: q === 'low' ? 0 : 4 });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (q === 'high') {
      const ao = new N8AOPostPass(this.scene, this.camera, innerWidth, innerHeight);
      Object.assign(ao.configuration, { aoRadius: 0.42, distanceFalloff: 0.6, intensity: 2.6, halfRes: true, aoSamples: 12, denoiseSamples: 6, denoiseRadius: 6, gammaCorrection: false });
      ao.configuration.color = new THREE.Color('#1c1430');
      this.composer.addPass(ao);
    }
    const bloom = new BloomEffect({ luminanceThreshold: 1.05, luminanceSmoothing: 0.35, intensity: 0.75, mipmapBlur: true, radius: 0.72 });
    this.tilt = q === 'low' ? null : new EffectPass(this.camera, new TiltEffect()); if (this.tilt) { this.tilt.enabled = this.soft; this.composer.addPass(this.tilt); }
    this.composer.addPass(new EffectPass(this.camera, bloom, this.tone, new GradeEffect(), ...(q === 'low' ? [new SMAAEffect()] : [])));
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight, cap = this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, cap));
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.composer.setSize(w, h);
  }
  setTime(t: number, force = false) {
    this.time = t;
    const d = (this.day = dayAt(t));
    this.sun.position.copy(d.sunDir).multiplyScalar(22); this.sun.color.copy(d.sun); this.sun.intensity = d.sunI * 0.8;
    this.hemi.color.copy(d.amb); this.hemi.groundColor.copy(d.ground); this.hemi.intensity = d.ambI * 0.75;
    this.renderer.toneMappingExposure = d.exp;
    const now = performance.now();
    if (force || (Math.abs(t - this.envT) > 0.002 && now - this.envAt > 120)) {
      this.envT = t; this.envAt = now;
      const next = this.pmrem.fromScene(this.skyScene, 0, 1, 100, { size: 64 });
      this.scene.environment = next.texture; this.envRT?.dispose(); this.envRT = next;
      this.scene.environmentIntensity = 0.55;
    }
  }
  /** Solves for the camera that fits the board inside a rectangle of the screen (in pixels), at a given angle. */
  fit(yaw: number, pitch: number, r: { l: number; t: number; r: number; b: number }) {
    const c = new THREE.PerspectiveCamera(this.camera.fov, innerWidth / innerHeight, 1, 200), v = new THREE.Vector3(), g = { yaw, pitch, dist: 20, x: 0, y: 0, z: 0 };
    c.updateProjectionMatrix();
    for (let i = 0; i < 14; i++) {
      c.position.set(g.x + Math.sin(yaw) * Math.cos(pitch) * g.dist, Math.sin(pitch) * g.dist, g.z + Math.cos(yaw) * Math.cos(pitch) * g.dist); c.lookAt(g.x, 0, g.z); c.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y, z] of [[-3.8, 0, 3.68], [3.8, 0, 3.68], [-3.8, 0, -3.5], [3.8, 0, -3.5], [-3, 0.75, -3], [0, 1.1, -3], [3, 0.75, -3]]) { v.set(x, y, z).project(c); const X = (v.x * 0.5 + 0.5) * innerWidth, Y = (0.5 - v.y * 0.5) * innerHeight; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      g.dist = Math.min(60, Math.max(8, g.dist * Math.max((x1 - x0) / (r.r - r.l), (y1 - y0) / (r.b - r.t))));
      const px = (2 * g.dist * Math.tan((c.fov * Math.PI) / 360)) / innerHeight, dx = ((x0 + x1) / 2 - (r.l + r.r) / 2) * px, dy = (((y0 + y1) / 2 - (r.t + r.b) / 2) * px) / Math.sin(pitch);
      g.x += dx * Math.cos(yaw) + dy * Math.sin(yaw); g.z += dy * Math.cos(yaw) - dx * Math.sin(yaw);
    }
    return g;
  }
  /** A knock from a heavy landing; dies away by itself. */
  private shake = 0; private shakeT = 0;
  jolt(k: number) { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { this.shake = Math.max(this.shake, k); this.shakeT = 0; } }
  /** Point on the ground under a screen position, for the camera's destination rather than wherever it is mid-glide. */
  private ground(px: number, py: number): { x: number; z: number } | null {
    const c = this.probe, g = this.goal, p = this.tilted(g.pitch, g.dist); c.fov = this.camera.fov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix();
    c.position.set(g.x + Math.sin(g.yaw) * Math.cos(p) * g.dist, g.y + Math.sin(p) * g.dist, g.z + Math.cos(g.yaw) * Math.cos(p) * g.dist); c.lookAt(g.x, g.y, g.z); c.updateMatrixWorld();
    const v = new THREE.Vector3((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(c).sub(c.position);
    if (v.y > -1e-3) return null; const k = -c.position.y / v.y;
    return { x: c.position.x + v.x * k, z: c.position.z + v.z * k };
  }
  private probe = new THREE.PerspectiveCamera();
  /** Close in, the camera stays above the tallest things on the board instead of passing through them. */
  private tilted(pitch: number, dist: number) { return Math.max(pitch, Math.asin(Math.min(0.95, 2.3 / dist))); }
  /** The whole-board view: zooming out never goes much past it, and eases back towards its centre. */
  home = { dist: 19, x: 0, z: 0 };
  /** Zoom by a factor, keeping whatever is under the pointer where it is. */
  zoom(factor: number, px: number, py: number) {
    const g = this.goal, d = Math.min(this.home.dist * 1.45, Math.max(5.5, g.dist * factor)), f = d / g.dist; if (Math.abs(f - 1) < 1e-4) return;
    const at = this.ground(px, py);
    if (at && Math.hypot(at.x, at.z) < 14) { g.x = at.x + (g.x - at.x) * f; g.z = at.z + (g.z - at.z) * f; }
    g.dist = d; this.settle(f > 1);
  }
  /** Keeps the board in sight: the wider the view, the closer its middle must be to the middle of the screen. */
  settle(out = false) {
    const g = this.goal, h = this.home, slack = Math.max(0, 1 - g.dist / h.dist), r = 0.9 + 4.6 * Math.min(1, slack * 1.8), dx = g.x - h.x, dz = g.z - h.z, n = Math.hypot(dx, dz), k = out && slack < 0.25 ? slack / 0.25 : 1, m = Math.min(n * Math.max(k, 0), r);
    if (n > 1e-6 && m < n) { g.x = h.x + (dx / n) * m; g.z = h.z + (dz / n) * m; }
  }
  update(dt: number) {
    shared.uTime.value += dt;
    const k = 1 - Math.exp(-dt * 8), v = this.view, g = this.goal;
    v.yaw += (g.yaw - v.yaw) * k; v.pitch += (g.pitch - v.pitch) * k; v.dist += (g.dist - v.dist) * k;
    v.x += (g.x - v.x) * k; v.y += (g.y - v.y) * k; v.z += (g.z - v.z) * k;
    const p = this.tilted(v.pitch, v.dist);
    this.camera.position.set(v.x + Math.sin(v.yaw) * Math.cos(p) * v.dist, v.y + Math.sin(p) * v.dist, v.z + Math.cos(v.yaw) * Math.cos(p) * v.dist);
    if (this.shake > 0.0005) { this.shakeT += dt; const s = this.shake * Math.exp(-this.shakeT * 9); this.camera.position.y += Math.sin(this.shakeT * 58) * s; this.camera.position.x += Math.sin(this.shakeT * 47 + 1) * s * 0.6; if (s < 0.0008) this.shake = 0; }
    this.camera.lookAt(v.x, v.y, v.z);
  }
  render(dt: number) { this.composer.render(dt); }
}
