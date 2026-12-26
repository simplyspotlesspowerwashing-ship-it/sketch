import * as THREE from 'three';
import { SQUARES, N, KNIGHT, isLot, sq, inside } from '../engine/board.ts';
import type { State } from '../engine/rules.ts';
import { World } from './world.ts';
import type { Quality } from './world.ts';
import { makeGround, makeLots, worldX, worldZ, PAD_X, PAD_Y, PAD_SIZE } from './lots.ts';
import { makePiece, SIDE_COLOR } from './pieces.ts';
import { makeWilds } from './nature.ts';
import { Life } from './life.ts';
import { shared } from './kit.ts';

export type Mark = 'free' | 'buy' | 'rent' | 'take' | 'pick' | 'deal' | 'last' | 'check' | 'set';
const MARK_COLOR: Record<Mark, string> = { free: '#12b866', buy: '#ffd45e', rent: '#ff9a3c', take: '#ff4a3a', pick: '#ffffff', deal: '#ffd45e', last: '#9fc4ff', check: '#ff2f2f', set: '#ff7a1f' };
const HEIGHT = [0, 0.62, 0.8, 0.86, 0.68, 0.93, 1.12];
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export const padX = (s: number) => worldX(s) + (isLot(s) ? PAD_X : 0);
export { worldX, worldZ };

/** The living board: owns every mesh, plays animations and turns pointer positions into squares. */
export class Stage {
  world: World; lots = makeLots(); life = new Life();
  private pieces = new Map<number, THREE.Mesh>(); private marks: THREE.Mesh[] = []; private tweens: { t: number; d: number; fn: (k: number) => void; done: () => void }[] = [];
  private lifted = -1; private hover = -1; speed = 1; private lift = new Map<THREE.Mesh, number>(); private timeGoal = 0; onFrame: (dt: number) => void = () => {};
  private last = 0; private slow = 0; private frames = 0; onSlow: () => void = () => {}; orbit = false; private coinGeo: THREE.BufferGeometry; private coinMat: THREE.Material;

  constructor(canvas: HTMLCanvasElement, quality: Quality) {
    this.world = new World(canvas, quality);
    const s = this.world.scene;
    s.add(makeGround(), makeWilds(), this.life.group);
    for (const l of this.lots) if (l) s.add(l.group);
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < SQUARES; i++) {
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 }, uFill: { value: 0.2 }, uTime: shared.uTime, uNight: shared.uNight },
        vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 vU; uniform vec3 uC; uniform float uA, uFill, uTime, uNight;
          void main(){ vec2 q=abs(vU)-.80; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.10; float w=fwidth(d);
          float edge=smoothstep(w,-w,abs(d+.045)-.045); float fill=smoothstep(w,-w,d)*(uFill*(.75+.35*length(vU)));
          float glow=exp(-max(d,0.)*16.)*.30*step(0.,d); float p=.88+.12*sin(uTime*3.2);
          gl_FragColor=vec4(uC*mix(1.15,.62,uNight), max(max(edge*.95,fill),glow)*uA*p); }`,
      });
      const q = new THREE.Mesh(g, m), home = !isLot(i); q.position.set(padX(i), home ? 0.056 : PAD_Y + 0.006, worldZ(i)); q.scale.setScalar(home ? 0.86 : PAD_SIZE + 0.03); q.visible = false; q.renderOrder = 5;
      this.marks.push(q); s.add(q);
    }
    this.coinGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.014, 20).rotateX(Math.PI / 2); this.coinMat = new THREE.MeshStandardMaterial({ color: '#ffc84a', metalness: 1, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.5 });
    addEventListener('resize', () => this.resize());
    this.resize(); requestAnimationFrame((t) => { this.last = t; this.loop(t); });
  }
  resize() { this.world.resize(); }
  private loop = (now: number) => {
    requestAnimationFrame(this.loop);
    const raw = (now - this.last) / 1000; this.last = now;
    if (raw > 0.6) { this.step(0.05); return; }
    // Drop to a lighter renderer if the first seconds run badly.
    this.frames++;
    if (this.frames > 40) { this.slow = this.slow * 0.97 + raw * 0.03; if (this.frames > 170 && this.slow > 0.034) { this.frames = 0; this.slow = 0; this.onSlow(); } } else this.slow = 0.016;
    this.step(Math.min(raw, 0.05));
  };
  step(dt: number) {
    const w = this.world;
    // A callback may start another tween, so the running list is taken first and survivors are put back in front of any newcomers.
    const running = this.tweens; this.tweens = [];
    const left = running.filter((t) => { t.t += (dt * this.speed) / t.d; const k = Math.min(1, t.t); t.fn(k); if (k >= 1) t.done(); return k < 1; });
    this.tweens = left.concat(this.tweens);
    if (this.orbit) w.goal.yaw += dt * 0.045;
    if (Math.abs(this.timeGoal - w.time) > 0.0004) w.setTime(w.time + (this.timeGoal - w.time) * (1 - Math.exp(-dt * 1.3)));
    for (const [s, m] of this.pieces) {
      const goal = s === this.lifted ? 0.13 : s === this.hover ? 0.045 : 0, y = this.lift.get(m) ?? 0, n = y + (goal - y) * (1 - Math.exp(-dt * 13));
      this.lift.set(m, n); if (!m.userData.busy) m.position.y = PAD_Y + n;
    }
    for (const l of this.lots) l?.update(dt);
    this.life.update(dt, this.lots, w.canvas.height, w.camera.fov);
    w.update(dt); this.onFrame(dt); w.render(dt);
  }
  tween(d: number, fn: (k: number) => void): Promise<void> { return new Promise((done) => this.tweens.push({ t: 0, d, fn, done })); }
  wait(d: number) { return this.tween(d, () => {}); }

  /** Match the scene to a state without animation. */
  sync(s: State, animate = false) {
    for (const m of this.pieces.values()) m.removeFromParent();
    this.pieces.clear(); this.lift.clear();
    s.board.forEach((p, i) => { if (p) this.addPiece(p, i); });
    this.syncLots(s, animate);
  }
  syncLots(s: State, animate = true) { this.lots.forEach((l, i) => l?.set(s.owner[i], s.level[i], animate)); this.life.refreshLights(this.lots); }
  private addPiece(p: number, at: number) { const m = makePiece(p); m.position.set(padX(at), PAD_Y, worldZ(at)); this.world.scene.add(m); this.pieces.set(at, m); m.userData.p = p; return m; }
  setTime(t: number, now = false) { this.timeGoal = t; if (now) this.world.setTime(t, true); }

  async move(from: number, to: number, promotedTo: number, onHit: () => void) {
    const m = this.pieces.get(from)!, victim = this.pieces.get(to); this.lifted = -1; this.hover = -1;
    const p = m.userData.p as number, jump = Math.abs(p) === KNIGHT, x0 = m.position.x, z0 = m.position.z, y0 = m.position.y - PAD_Y, x1 = padX(to), z1 = worldZ(to), dist = Math.hypot(x1 - x0, z1 - z0);
    m.userData.busy = true; this.pieces.delete(from);
    const h = jump ? 0.95 : 0.2 + dist * 0.035;
    let hit = false;
    await this.tween(jump ? 0.55 : 0.36 + dist * 0.045, (t) => {
      const k = ease(t); m.position.set(x0 + (x1 - x0) * k, PAD_Y + y0 * (1 - t) + Math.sin(Math.PI * Math.min(1, t)) * h, z0 + (z1 - z0) * k);
      const tilt = Math.sin(Math.PI * 2 * k) * 0.1 * Math.min(1, dist / 2); m.rotation.x = ((z1 - z0) / (dist || 1)) * -tilt; m.rotation.z = ((x1 - x0) / (dist || 1)) * tilt;
      if (t > (victim ? 0.7 : 0.86) && !hit) { hit = true; onHit(); if (victim) this.topple(victim, x1 - x0, z1 - z0); }
    });
    m.position.y = PAD_Y; m.rotation.x = m.rotation.z = 0; m.userData.busy = false; this.lift.set(m, 0);
    this.life.dust(x1, PAD_Y, z1, victim ? 22 : 10, 0.36);
    if (promotedTo && promotedTo !== p) { this.life.spark(x1, 0.7, z1, '#ffd45e', 40); m.removeFromParent(); this.addPiece(promotedTo, to); } else this.pieces.set(to, m);
  }
  private topple(m: THREE.Mesh, dx: number, dz: number) {
    const l = Math.hypot(dx, dz) || 1, x = m.position.x, z = m.position.z, q0 = m.quaternion.clone(), axis = new THREE.Vector3(dz / l, 0, -dx / l), q = new THREE.Quaternion();
    m.userData.busy = true;
    this.life.spark(x, 0.35, z, m.userData.p > 0 ? '#fff0d0' : '#8fa8e0', 14);
    // Knocked clear of the square before the attacker settles on it, tumbling away, gone before it lands anywhere.
    void this.tween(0.7, (t) => {
      const out = 1.05 * (1 - (1 - t) ** 2.2);
      q.setFromAxisAngle(axis, t * 2.5); m.quaternion.copy(q).multiply(q0);
      m.position.set(x + (dx / l) * out, PAD_Y + 0.95 * Math.sin(Math.PI * Math.min(1, t * 0.92)), z + (dz / l) * out);
      m.scale.setScalar(1 - Math.max(0, t - 0.5) * 2);
    }).then(() => m.removeFromParent());
  }
  async hire(p: number, at: number) {
    const m = this.addPiece(p, at); m.userData.busy = true;
    await this.tween(0.5, (t) => { const k = 1 - (1 - t) ** 3; m.position.y = PAD_Y + (1 - k) * 1.6; m.scale.setScalar(0.6 + 0.4 * k); });
    m.scale.setScalar(1); m.userData.busy = false; this.life.dust(padX(at), PAD_Y, worldZ(at), 16);
  }
  built(at: number) { const x = worldX(at) - 0.3, z = worldZ(at); this.life.dust(x, 0.06, z - 0.2, 12, 0.3); this.life.dust(x, 0.06, z + 0.2, 12, 0.3); void this.wait(0.6).then(() => this.life.spark(x, 0.6, z, '#ffd45e', 16)); }
  /** A coin pops out of every lot that pays. */
  coins(at: number[], delay = 0.045) {
    at.forEach((s, i) => void this.wait(i * delay + 0.001).then(() => {
      const c = new THREE.Mesh(this.coinGeo, this.coinMat), x = worldX(s) - 0.15, z = worldZ(s); c.castShadow = true; this.world.scene.add(c);
      return this.tween(0.75, (t) => { c.position.set(x, 0.35 + 0.75 * Math.sin(t * Math.PI * 0.62), z); c.rotation.y = t * 11; c.scale.setScalar(Math.min(1, t * 7) * (t > 0.8 ? (1 - t) * 5 : 1) + 0.001); }).then(() => c.removeFromParent());
    }));
  }
  /** Rent flies from the visitor to the rival's castle, or the other way. */
  pay(at: number, toSide: number, n: number) {
    const x0 = padX(at), z0 = worldZ(at), z1 = toSide ? -3.5 : 3.5;
    for (let i = 0; i < Math.min(9, n); i++) void this.wait(i * 0.06 + 0.001).then(() => { const c = new THREE.Mesh(this.coinGeo, this.coinMat), x1 = (Math.random() - 0.5) * 1.6; this.world.scene.add(c); return this.tween(0.8, (t) => { const k = ease(t); c.position.set(x0 + (x1 - x0) * k, 0.4 + Math.sin(Math.PI * t) * 1.5, z0 + (z1 - z0) * k); c.rotation.set(t * 9, t * 7, 0); c.scale.setScalar(Math.min(1, (1 - t) * 6)); }).then(() => c.removeFromParent()); });
  }
  fireworks(side: number, seconds = 9) { const go = (n: number) => { if (n <= 0) return; this.life.spark((Math.random() - 0.5) * 6, 1.7 + Math.random() * 1.3, (Math.random() - 0.5) * 5, [SIDE_COLOR[side], '#ffd45e', '#ffffff'][(Math.random() * 3) | 0], 46); void this.wait(0.28 + Math.random() * 0.3).then(() => go(n - 0.45)); }; go(seconds); }

  mark(list: Iterable<[number, Mark]>) {
    for (const q of this.marks) q.visible = false;
    for (const [s, k] of list) { const q = this.marks[s], u = (q.material as THREE.ShaderMaterial).uniforms; u.uC.value.set(MARK_COLOR[k]); u.uA.value = k === 'last' ? 0.55 : 1; u.uFill.value = k === 'pick' ? 0.12 : k === 'last' ? 0.1 : k === 'free' ? 0.36 : k === 'take' || k === 'check' ? 0.42 : 0.26; q.visible = true; }
  }
  setLift(s: number) { this.lifted = s; }
  setHover(s: number) { this.hover = s; }

  /** Square under the pointer. `prefer` wins when a tall piece hides the square meant. */
  pick(px: number, py: number, prefer?: (s: number) => boolean): number {
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), this.world.camera);
    const { origin: o, direction: d } = r.ray;
    let hit = -1, best = 1e9;
    for (const [s, m] of this.pieces) {
      const h = HEIGHT[Math.abs(m.userData.p)], x = m.position.x, z = m.position.z, rad = 0.2, ox = o.x - x, oz = o.z - z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - rad * rad, q = b * b - a * c;
      if (q < 0) continue; const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t, t2 = (h - o.y) / d.y, tx = o.x + d.x * t2 - x, tz = o.z + d.z * t2 - z, T = y >= 0 && y <= h ? t : tx * tx + tz * tz < rad * rad ? t2 : -1;
      if (T > 0 && T < best) { best = T; hit = s; }
    }
    const t = (PAD_Y - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t, c = Math.round(x + (N - 1) / 2), rr = Math.round((N - 1) / 2 - z), ground = t > 0 && inside(c, rr) ? sq(c, rr) : -1;
    if (prefer) { if (hit >= 0 && prefer(hit)) return hit; if (ground >= 0 && prefer(ground)) return ground; }
    return hit >= 0 ? hit : ground;
  }
  private v = new THREE.Vector3();
  project(x: number, y: number, z: number): [number, number] { this.v.set(x, y, z).project(this.world.camera); return [(this.v.x * 0.5 + 0.5) * innerWidth, (-this.v.y * 0.5 + 0.5) * innerHeight]; }
}
