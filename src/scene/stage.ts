import * as THREE from 'three';
import { SQUARES, N, CHANCE, isLot, isChance, KNIGHT, ROOK, QUEEN, KING, sq, inside } from '../engine/board.ts';
import type { State } from '../engine/rules.ts';
import { World } from './world.ts';
import type { Quality } from './world.ts';
import { makeGround, makeLots, ChanceMarks, worldX, worldZ, YARD_X, PAD_Y, PAD_SIZE, BOARD_SCALE } from './lots.ts';
import { makePiece, SIDE_COLOR, GROW } from './pieces.ts';
import { makeWilds } from './nature.ts';
import { Life } from './life.ts';
import { shared } from './kit.ts';

import type { Mark, View } from '../view.ts';
const MARK_COLOR: Record<Mark, string> = { go: '#12b866', pick: '#ffffff', deal: '#ffd45e', last: '#9fc4ff', check: '#ff2f2f', set: '#ffffff' };
const HEIGHT = [0, 0.62, 0.8, 0.86, 0.68, 0.93, 1.12].map((h) => h * GROW);
const rippleGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export { worldX, worldZ };

/** The living board: owns every mesh, plays animations and turns pointer positions into squares. */
export class Stage implements View {
  readonly flat = false; private on = false;
  world: World; lots = makeLots(); chance = new ChanceMarks(); life = new Life();
  /** Holds everything measured in squares. */
  private board = new THREE.Group();
  private pieces = new Map<number, THREE.Mesh>(); private marks: THREE.Mesh[] = []; private tweens: { t: number; d: number; fn: (k: number) => void; done: () => void }[] = [];
  private lifted = -1; private hover = -1; speed = 1; private lift = new Map<THREE.Mesh, number>(); onFrame: (dt: number) => void = () => {};
  private last = 0; orbit = false; private coinGeo: THREE.BufferGeometry; private coinMat: THREE.Material;

  constructor(canvas: HTMLCanvasElement, quality: Quality) {
    this.world = new World(canvas, quality);
    const s = this.world.scene;
    this.board.scale.setScalar(BOARD_SCALE); s.add(this.board, makeWilds(), this.life.group); this.board.add(makeGround(), this.life.local, this.chance.group);
    for (const l of this.lots) if (l) this.board.add(l.group);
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
      const q = new THREE.Mesh(g, m), home = !isLot(i) && !isChance(i); q.position.set(worldX(i), home ? 0.056 : PAD_Y + 0.0095, worldZ(i)); q.scale.setScalar(home ? 0.86 : PAD_SIZE + 0.03); q.visible = false; q.renderOrder = 5;
      this.marks.push(q); this.board.add(q);
    }
    this.coinGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.014, 20).rotateX(Math.PI / 2); this.coinMat = new THREE.MeshStandardMaterial({ color: '#ffc84a', metalness: 1, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.5 });
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  show(on: boolean) {
    if (on === this.on) return; this.on = on;
    if (!on) { const t = this.tweens; this.tweens = []; for (const q of t) { q.fn(1); q.done(); } return; }
    this.resize(); requestAnimationFrame((t) => { this.last = t; this.loop(t); });
  }
  resize() { this.world.resize(); }
  private loop = (now: number) => {
    if (!this.on) return; requestAnimationFrame(this.loop);
    const raw = (now - this.last) / 1000; this.last = now;
    if (raw > 0.6) { this.step(0.05, 0.3); return; }
    this.step(Math.min(raw, 0.05), Math.min(raw, 0.3));
  };
  /** `dt` drives water, smoke and springs, which misbehave in big steps; `real` drives the game's own pace, so a slow machine drops frames but never plays slower. */
  step(dt: number, real = dt) {
    const w = this.world;
    // A callback may start another tween, so the running list is taken first and survivors are put back in front of any newcomers.
    const running = this.tweens; this.tweens = [];
    const left = running.filter((t) => { t.t += (real * this.speed) / t.d; const k = Math.min(1, t.t); try { t.fn(k); } catch (e) { console.warn(e); } if (k >= 1) t.done(); return k < 1; });
    this.tweens = left.concat(this.tweens);
    if (this.orbit) w.goal.yaw += dt * 0.045;
    for (const [s, m] of this.pieces) {
      const goal = s === this.lifted ? 0.17 + 0.022 * Math.sin(shared.uTime.value * 3.4) : s === this.hover ? 0.045 : 0, y = this.lift.get(m) ?? 0, n = y + (goal - y) * (1 - Math.exp(-dt * 13));
      this.lift.set(m, n); if (!m.userData.busy) m.position.y = PAD_Y + n;
    }
    this.lots.forEach((l, i) => { if (l) { l.update(real); l.figure.mesh.visible = !this.pieces.has(i); } }); CHANCE.forEach((s, i) => { this.chance.figures[i].mesh.visible = !this.pieces.has(s); });
    this.chance.update(dt);
    this.life.update(dt, this.lots, w.canvas.height, w.camera.fov);
    w.update(dt); this.onFrame(dt); w.render(dt);
  }
  tween(d: number, fn: (k: number) => void): Promise<void> { if (!this.on) { fn(1); return Promise.resolve(); } return new Promise((done) => {
      // Phones can draw slowly, or stop drawing altogether. A timer sees the step through either way, so the game never waits on a frame.
      const q = { t: 0, d, fn, done: () => { clearTimeout(late); done(); } }, late = setTimeout(() => { const i = this.tweens.indexOf(q); if (i < 0) return; this.tweens.splice(i, 1); try { fn(1); } catch (e) { console.warn(e); } done(); }, (d / this.speed) * 1000 + 150); this.tweens.push(q);
    });
  }
  wait(d: number) { return this.tween(d, () => {}); }

  /** Match the scene to a state without animation. */
  sync(s: State, animate = false) {
    for (const m of this.pieces.values()) m.removeFromParent();
    this.pieces.clear(); this.lift.clear();
    s.board.forEach((p, i) => { if (p) this.addPiece(p, i); });
    this.syncLots(s, animate);
  }
  syncLots(s: State, animate = true) { this.lots.forEach((l, i) => l?.set(s.owner[i], s.level[i], animate)); this.life.refreshLights(this.lots); }
  private addPiece(p: number, at: number) { const m = makePiece(p); m.position.set(worldX(at), PAD_Y, worldZ(at)); this.board.add(m); this.pieces.set(at, m); m.userData.p = p; return m; }

  async move(from: number, to: number, promotedTo: number, onHit: () => void, victimAt = to) {
    const m = this.pieces.get(from)!, victim = this.pieces.get(victimAt); this.lifted = -1; this.hover = -1;
    const p = m.userData.p as number, jump = Math.abs(p) === KNIGHT, x0 = m.position.x, z0 = m.position.z, y0 = m.position.y - PAD_Y, x1 = worldX(to), z1 = worldZ(to), dist = Math.hypot(x1 - x0, z1 - z0);
    m.userData.busy = true; this.pieces.delete(from); if (victimAt !== to) this.pieces.delete(victimAt); m.renderOrder = 0;
    const type = Math.abs(p), heavy = type === ROOK || type === QUEEN || type === KING, ux = (x1 - x0) / (dist || 1), uz = (z1 - z0) / (dist || 1);
    // Lean about the ground axis at right angles to the travel, whatever way the piece itself faces.
    const axis = new THREE.Vector3(uz, 0, -ux), q0 = m.quaternion.clone(), q = new THREE.Quaternion(), lean = (a: number, turn = 0) => { q.setFromAxisAngle(axis, a); m.quaternion.copy(q).multiply(q0); if (turn) m.rotateY(turn); };
    const squash = (k: number) => m.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5);
    const h = jump ? 0.85 + dist * 0.12 : heavy ? 0.1 + dist * 0.012 : 0.17 + dist * 0.03, air = jump ? 0.56 : 0.34 + dist * (heavy ? 0.055 : 0.045);
    // Gather, travel, strike, settle.
    await this.tween(jump ? 0.15 : 0.1, (t) => { const k = Math.sin(t * Math.PI / 2); squash((jump ? 0.1 : 0.03) * k); lean(-0.1 * k); m.position.y = PAD_Y + y0 * (1 - k * 0.6); });
    const y1 = m.position.y - PAD_Y; let hit = false, trail = 0;
    await this.tween(air, (t) => {
      const k = jump ? t * t * (3 - 2 * t) : ease(t), up = Math.sin(Math.PI * t);
      m.position.set(x0 + (x1 - x0) * k, PAD_Y + y1 * (1 - t) + up * h, z0 + (z1 - z0) * k);
      squash(-0.05 * up); lean((jump ? 0.42 : 0.2 * Math.min(1, dist / 2)) * Math.sin(Math.PI * 2 * t) * (t < 0.5 ? 0.7 : 1) - 0.1 * Math.max(0, 1 - t * 5));
      if (heavy && t - trail > 0.16 && t < 0.85) { trail = t; this.life.dust(m.position.x, PAD_Y, m.position.z, 3, 0.2); }
      if (victim && t > 0.8 && !hit) { hit = true; onHit(); this.topple(victim, ux, uz); this.world.jolt(heavy ? 0.05 : 0.035); }
    });
    if (!hit) onHit();
    m.position.set(x1, PAD_Y, z1); this.lift.set(m, 0);
    this.life.dust(x1, PAD_Y, z1, victim ? 24 : heavy || jump ? 15 : 9, 0.36); this.ripple(x1, z1, victim ? '#ff6a4a' : '#ffffff', victim ? 1.5 : 0.9); if (heavy && !victim) this.world.jolt(0.012);
    const land = this.tween(0.3, (t) => { const f = (1 - t) ** 2; squash(Math.cos(t * 9) * 0.085 * f * (jump ? 1.3 : 1)); lean(Math.sin(t * 13) * 0.075 * f); }).then(() => { m.scale.setScalar(1); m.quaternion.copy(q0); m.userData.busy = false; });
    this.pieces.set(to, m); await land;
    if (promotedTo && promotedTo !== p && this.pieces.get(to) === m) await this.crown(m, promotedTo, to);
  }
  /** A pawn reaches the far row: it spins up and comes down as what it was made into. */
  private async crown(m: THREE.Mesh, p: number, at: number) {
    const x = worldX(at), z = worldZ(at), yaw = m.rotation.y; m.userData.busy = true;
    await this.tween(0.35, (t) => { m.position.y = PAD_Y + 0.5 * ease(t); m.rotation.y = yaw + t * t * 9; m.scale.setScalar(1 - 0.55 * t * t); });
    m.removeFromParent(); if (this.pieces.get(at) !== m) return;
    const n = this.addPiece(p, at), r = n.rotation.y; n.userData.busy = true; this.life.spark(x, 0.8, z, '#ffd45e', 46);
    await this.tween(0.55, (t) => { const k = 1 - (1 - t) ** 3; n.scale.setScalar(0.5 + 0.5 * k); n.rotation.y = r - (1 - k) * 7; n.position.y = PAD_Y + 0.5 * (1 - ease(t)); });
    n.scale.setScalar(1); n.userData.busy = false; this.life.dust(x, PAD_Y, z, 18); this.ripple(x, z, '#ffd45e', 1.6);
  }
  private topple(m: THREE.Mesh, ux: number, uz: number) {
    const x = m.position.x, z = m.position.z, q0 = m.quaternion.clone(), axis = new THREE.Vector3(uz, 0, -ux), q = new THREE.Quaternion(), spin = new THREE.Quaternion(), upv = new THREE.Vector3(0, 1, 0), side = Math.random() < 0.5 ? -1 : 1;
    m.userData.busy = true;
    this.life.spark(x, 0.35, z, m.userData.p > 0 ? '#fff0d0' : '#8fa8e0', 20);
    // Knocked over, bounces once on its side, rolls, then drops out of sight. It clears the square before the attacker settles.
    let bounced = false;
    void this.tween(1.05, (t) => {
      const out = 1.25 * (1 - (1 - t) ** 2.4), a = t < 0.42 ? Math.sin((t / 0.42) * Math.PI) * 0.62 : t < 0.68 ? Math.sin(((t - 0.42) / 0.26) * Math.PI) * 0.16 : 0, fall = 1.62 * Math.min(1, t / 0.42), gone = Math.max(0, (t - 0.76) / 0.24);
      if (t >= 0.42 && !bounced) { bounced = true; this.life.dust(m.position.x, PAD_Y, m.position.z, 12, 0.3); }
      q.setFromAxisAngle(axis, fall); spin.setFromAxisAngle(upv, side * t * 1.3); m.quaternion.copy(spin).multiply(q).multiply(q0);
      m.position.set(x + ux * out, PAD_Y + a + 0.16 * Math.min(1, t / 0.42) - gone * gone * 0.2, z + uz * out);
      m.scale.setScalar(Math.max(0.001, 1 - gone * gone));
    }).then(() => m.removeFromParent());
  }
  /** A piece sold to pay a debt: it bows, turns and is lifted off the board. */
  async leave(at: number) {
    const m = this.pieces.get(at); if (!m) return; this.pieces.delete(at); const x = m.position.x, z = m.position.z, r = m.rotation.y; m.userData.busy = true;
    this.life.dust(x, PAD_Y, z, 14); this.ripple(x, z, '#ffd45e', 1.3);
    await this.tween(0.75, (t) => { const k = t * t; m.position.y = PAD_Y + 1.5 * k; m.rotation.y = r + k * 7; m.scale.setScalar(Math.max(0.001, 1 - k ** 1.6)); });
    m.removeFromParent();
  }
  /** A ring that runs out across the ground. */
  ripple(x: number, z: number, color: string, size = 1) {
    const m = new THREE.Mesh(rippleGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform vec3 uC; uniform float uK; void main(){ float r=length(vU), w=.05+.16*(1.-uK), a=smoothstep(w,0.,abs(r-uK*.84))*(1.-uK)*(1.-uK); gl_FragColor=vec4(uC*1.2,a*.85); }' }));
    m.position.set(x, PAD_Y + 0.02, z); m.scale.setScalar(size * 1.5); m.renderOrder = 6; this.board.add(m);
    void this.tween(0.6, (t) => { (m.material as THREE.ShaderMaterial).uniforms.uK.value = 1 - (1 - t) ** 2.2; }).then(() => { m.removeFromParent(); (m.material as THREE.Material).dispose(); });
  }
  /** A deed changes from nobody's to somebody's: colour runs out from the piece, the flag is driven in, sparks fly. */
  async claimed(at: number, side: number) {
    const x = worldX(at), z = worldZ(at), c = side ? '#5b9bff' : '#ff7a55';
    this.ripple(worldX(at), z, c, 1.7); await this.wait(0.5); this.life.dust(x + 0.435, 0.05, z - 0.435, 9, 0.14); this.life.spark(x + 0.435, 0.12, z - 0.435, c, 12); this.world.jolt(0.012); this.life.spark(worldX(at), 0.5, z, '#ffd45e', 22);
  }
  /** A Chance card is turned over. */
  chanceAt(at: number) { if (at < 0) return; this.chance.draw(at); const x = worldX(at) + YARD_X, z = worldZ(at); this.life.spark(x, 0.4, z, '#ffd45e', 34); this.ripple(worldX(at), z, '#c9a2ff', 1.7); }
  built(at: number) {
    const x = worldX(at) + YARD_X, z = worldZ(at);
    for (const [t, dz] of [[0.02, 0.14], [0.3, -0.17], [0.6, 0.07], [0.9, -0.03]]) void this.wait(t + 0.001).then(() => this.life.dust(x, 0.06, z + dz, 9, 0.3));
    void this.wait(1.06).then(() => { this.life.spark(x, 0.55, z, '#ffd45e', 24); this.life.dust(x, 0.05, z, 16, 0.42); this.world.jolt(0.012); });
  }
  /** Rent flies from the visitor to the rival's castle, or the other way. */
  pay(at: number, toSide: number, n: number) {
    const x0 = worldX(at), z0 = worldZ(at), z1 = toSide ? -4 : 4;
    for (let i = 0; i < Math.min(9, n); i++) void this.wait(i * 0.06 + 0.001).then(() => { const c = new THREE.Mesh(this.coinGeo, this.coinMat), x1 = (Math.random() - 0.5) * 1.6; this.board.add(c); return this.tween(0.8, (t) => { const k = ease(t); c.position.set(x0 + (x1 - x0) * k, 0.4 + Math.sin(Math.PI * t) * 1.5, z0 + (z1 - z0) * k); c.rotation.set(t * 9, t * 7, 0); c.scale.setScalar(Math.min(1, (1 - t) * 6)); }).then(() => c.removeFromParent()); });
  }
  fireworks(side: number, seconds = 9) { const go = (n: number) => { if (n <= 0) return; this.life.spark((Math.random() - 0.5) * 6, 1.7 + Math.random() * 1.3, (Math.random() - 0.5) * 5, [SIDE_COLOR[side], '#ffd45e', '#ffffff'][(Math.random() * 3) | 0], 46); void this.wait(0.28 + Math.random() * 0.3).then(() => go(n - 0.45)); }; go(seconds); }

  mark(list: Iterable<[number, Mark]>) {
    for (const q of this.marks) q.visible = false;
    for (const [s, k] of list) { const q = this.marks[s], u = (q.material as THREE.ShaderMaterial).uniforms; u.uC.value.set(MARK_COLOR[k]); u.uA.value = k === 'last' ? 0.55 : 1; u.uFill.value = k === 'pick' ? 0.12 : k === 'last' ? 0.1 : k === 'go' ? 0.36 : k === 'check' ? 0.42 : 0.26; q.visible = true; }
  }
  setLift(s: number) { this.lifted = s; }
  setHover(s: number) { this.hover = s; }

  /** Square under the pointer. `prefer` wins when a tall piece hides the square meant. */
  pick(px: number, py: number, prefer?: (s: number) => boolean): number {
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), this.world.camera);
    const { origin: o, direction: d } = r.ray; o.divideScalar(BOARD_SCALE);
    let hit = -1, best = 1e9;
    for (const [s, m] of this.pieces) {
      const h = HEIGHT[Math.abs(m.userData.p)], x = m.position.x, z = m.position.z, rad = 0.22, ox = o.x - x, oz = o.z - z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - rad * rad, q = b * b - a * c;
      if (q < 0) continue; const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t, t2 = (h - o.y) / d.y, tx = o.x + d.x * t2 - x, tz = o.z + d.z * t2 - z, T = y >= 0 && y <= h ? t : tx * tx + tz * tz < rad * rad ? t2 : -1;
      if (T > 0 && T < best) { best = T; hit = s; }
    }
    const t = (PAD_Y - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t, c = Math.round(x + (N - 1) / 2), rr = Math.round((N - 1) / 2 - z), ground = t > 0 && inside(c, rr) ? sq(c, rr) : -1;
    if (prefer) { if (hit >= 0 && prefer(hit)) return hit; if (ground >= 0 && prefer(ground)) return ground; }
    return hit >= 0 ? hit : ground;
  }
  private v = new THREE.Vector3();
  drag() {}
  labelAt(s: number) { return this.project(worldX(s), 0.05, worldZ(s) + 0.25); }
  floatAt(s: number, k: number) { return this.project(worldX(s), 0.9 + k * 0.7, worldZ(s)); }
  /** Where a square's centre is on screen. */
  screenOf(s: number) { return this.project(worldX(s), 0.06, worldZ(s)); }
  project(x: number, y: number, z: number): [number, number] { this.v.set(x, y, z).multiplyScalar(BOARD_SCALE).project(this.world.camera); return [(this.v.x * 0.5 + 0.5) * innerWidth, (-this.v.y * 0.5 + 0.5) * innerHeight]; }
}
