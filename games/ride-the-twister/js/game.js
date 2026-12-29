'use strict';
/* Rules and simulation. No drawing here.
   Everything orbits the funnel axis. A position is (th, y): angle round the storm and height.
   One input: tap to leap; tap again in the air to throw the lasso. */
const STRETCH = .72, envY = y => y < 20 ? y : 20 + (y - 20) * STRETCH; // the climb is longer than the storm is tall: the world sinks slower than you rise
const EYE = 20 + (345 - 20) / STRETCH, FT = 12000 / EYE;           // the eye is at world height 345, which is 12,000 ft
const GRAV = 29, JUMP = 25.6;
const sat = x => clamp(x, 0, 1);
function axisAt(y, t) { let k = sat(y / 200); k *= 1 - .75 * sat((y - 190) / 70); return [(Math.sin(y * .017 + t * .21) * 13 + Math.sin(y * .041 - t * .33) * 3) * k, (Math.cos(y * .013 + t * .17) * 9 - 9) * k]; }
const ringR = y => 17 + Math.max(envY(y), 0) * .045;

const KIND = {
  bus: { say: 'school bus', w: 5.6, top: 2.2, life: 7, tilt: .07, yaw: .22, boost: 1, snd: 'metal' },
  house: { say: 'farmhouse', w: 4.4, top: 3.03, life: 9, tilt: .05, yaw: .25, boost: 1, snd: 'wood' },
  truck: { say: 'pickup', w: 3.1, top: 1.6, life: 5.5, tilt: .1, yaw: .4, boost: 1, snd: 'metal' },
  tractor: { say: 'tractor', w: 2.1, top: 2.18, life: 5, tilt: .1, yaw: .5, boost: 1, snd: 'metal' },
  cow: { say: 'cow', w: 1.9, top: .86, life: 5, tilt: .13, yaw: .5, boost: 1.07, snd: 'cow', s: 1.12 },
  hay: { say: 'hay bale', w: 1.45, top: 1.3, life: 3.2, tilt: .12, yaw: .5, boost: 1, snd: 'soft' },
  barn: { say: 'barn roof', w: 4.7, top: .82, life: 5, tilt: .09, yaw: .3, boost: 1, snd: 'wood' },
  tree: { say: 'oak tree', w: 3.0, top: .5, life: 4.5, tilt: .09, yaw: .3, boost: 1, snd: 'wood' },
  tramp: { say: "trampoline", w: 2.6, top: .56, life: 6, tilt: .08, yaw: .4, boost: 1.4, snd: 'boing' },
  outhouse: { say: 'outhouse', w: 1.35, top: 1.72, life: 4, tilt: .1, yaw: .5, boost: 1, snd: 'wood' },
  /* the strange cargo: each one misbehaves in its own way */
  shark: { say: 'shark', w: 2.6, top: .78, life: 2.6, tilt: .12, yaw: .35, boost: 1, snd: 'soft', bucks: 1 },
  tub: { say: 'bathtub', w: 1.9, top: .7, life: 5, tilt: .1, yaw: .4, boost: 1, snd: 'metal' },
  piano: { say: 'piano', w: 1.8, top: 1.3, life: 4.5, tilt: .15, yaw: .35, boost: 1, snd: 'piano' },
  ufo: { say: 'flying saucer', w: 2.8, top: 1.28, life: 4.5, tilt: .08, yaw: .3, boost: 1, snd: 'ufo', lift: 3.4 },
  dino: { say: 'gas station dinosaur', w: 3.4, top: .97, life: 6, tilt: .08, yaw: .3, boost: 1, snd: 'soft' },
  donut: { say: 'giant donut', w: 1.9, top: 2.18, life: 5, tilt: .07, yaw: .3, boost: 1, snd: 'soft' },
  /* what storms really carry */
  sedan: { say: 'car', w: 2.9, top: .97, life: 5, tilt: .15, yaw: .4, boost: 1, snd: 'metal' },
  camper: { say: 'camper', w: 2.5, top: 1.26, life: 5, tilt: .1, yaw: .35, boost: 1, snd: 'metal' },
  boat: { say: 'fishing boat', w: 2.6, top: .42, life: 4.5, tilt: .16, yaw: .4, boost: 1, snd: 'metal' },
  tank: { say: 'propane tank', w: 2.5, top: .82, life: 4.5, tilt: .13, yaw: .4, boost: 1, snd: 'metal' },
  bin: { say: 'grain bin', w: 2.3, top: 1.57, life: 5, tilt: .1, yaw: .35, boost: 1, snd: 'metal' },
  fridge: { say: 'fridge', w: 1.35, top: .68, life: 4, tilt: .18, yaw: .5, boost: 1, snd: 'metal' },
  roof: { say: 'tin roof', w: 3, top: .13, life: 4, tilt: .16, yaw: .35, boost: 1, snd: 'metal' },
  table: { say: 'picnic table', w: 1.8, top: .77, life: 3.8, tilt: .16, yaw: .45, boost: 1, snd: 'wood' },
  dumpster: { say: 'dumpster', w: 1.9, top: .77, life: 5, tilt: .12, yaw: .4, boost: 1, snd: 'metal' },
  sign: { say: 'highway sign', w: 2.8, top: 1.27, life: 4, tilt: .12, yaw: .25, boost: 1, snd: 'metal' }
};
const ODD = ['shark', 'tub', 'piano', 'ufo', 'dino', 'donut'];
const MIX = [ // [kind, weight low, weight high]
  ['bus', 10, 3], ['house', 5, 2], ['truck', 12, 8], ['tractor', 6, 9], ['cow', 13, 14], ['hay', 6, 12], ['barn', 9, 5], ['tree', 6, 7], ['tramp', 4, 4], ['outhouse', 4, 11],
  ['sedan', 9, 8], ['camper', 8, 6], ['boat', 7, 8], ['tank', 7, 8], ['bin', 7, 6], ['fridge', 5, 10], ['roof', 8, 8], ['table', 5, 9], ['dumpster', 7, 8], ['sign', 7, 7],
  ['shark', 4, 4], ['tub', 5, 5], ['piano', 5, 5], ['ufo', 3, 4], ['dino', 4, 3], ['donut', 3, 3]].filter(m => STRANGE || !ODD.includes(m[0]));

/* visible surface height along each piece, so boots meet the metal */
const PROFILE = { outhouse: x => 1.68 - .09 * x, shark: x => x > .9 ? .78 - (x - .9) * .12 : .78, tub: x => .7 - .02 * x * x, duck: x => 1.0 - .1 * (x + .1) * (x + .1), dino: x => .98 - .09 * x * x, donut: x => Math.sqrt(4.8 - x * x), truck: x => x < -.75 ? 1.12 : x < 1.0 ? 1.58 : x < 1.35 ? lerp(1.58, .62, (x - 1) / .35) : .54, bus: x => x < 3.6 ? 2.12 : x < 4.0 ? lerp(2.12, .72, (x - 3.6) / .4) : .6, cow: x => x > 1.5 ? .98 : .82, tree: x => x < -2.9 ? .72 : .42, hay: x => Math.sqrt(Math.max(.4, 1.66 - x * x)) };

/* how far the visible piece reaches behind and ahead of its centre, plus half a boot: if it looks like you hit it, you landed on it */
const REACH = { bus: [6.2, 6.7], house: [4.7, 5.2], truck: [3.9, 3.9], tractor: [2.8, 2.8], cow: [2.2, 3.8], hay: [2, 2], barn: [5.4, 5.4], tramp: [3.1, 3.1], outhouse: [1.9, 1.9], tree: [4.6, 4.3], shark: [3.6, 3.7], tub: [2.6, 2.6], duck: [2.7, 2.9], piano: [2.3, 2.3], ufo: [3.4, 3.4], dino: [3.6, 3.9], donut: [2.4, 2.4],
  sedan: [3.4, 3.4], camper: [2.9, 3.0], boat: [3.2, 3.2], tank: [3, 3], bin: [2.6, 3.2], fridge: [1.8, 1.8], roof: [3.6, 3.4], table: [2.25, 2.25], dumpster: [2.3, 2.3], sign: [3.3, 3.3] };
/* where boots can really stand along each piece, in its own space: landing nearer the end means shuffling in to here */
const STAND = { bus: [-5.5, 3.3], house: [-4.1, 4.1], tractor: [-1.75, .05], cow: [-1.25, 1.2], hay: [-.7, .7], barn: [-4.5, 4.5], tramp: [-2, 2], outhouse: [-1.1, 1.1], tree: [-2.7, .2], shark: [-.05, 1.6], tub: [-1.5, 1.5], duck: [-1.4, .35], piano: [-1.6, 1.6], ufo: [-.6, .6], dino: [-1.1, .9], donut: [-1, 1],
  sedan: [-1.0, .2], camper: [-2, 1.9], boat: [-2.2, 1.6], tank: [-1.9, .85], bin: [-1.8, 1.7], fridge: [-1.1, 1.1], roof: [-1.9, 1.7], table: [-1.6, 1.6], dumpster: [-1.6, 1.6], sign: [-2.6, 2.6] };
/* the lip you hang from: height and distance out from the centre line */
const LIP = { bus: [2.05, 1.5], house: [.35, 3.7], truck: [1.5, 1.15], tractor: [2.1, .9], cow: [.7, .62], hay: [1.1, 1.05], barn: [.75, 2], tramp: [.5, 2.5], outhouse: [1.62, 1.35], tree: [.35, .45], shark: [.5, .6], tub: [.45, .9], duck: [.65, 1.1], piano: [1.28, .4], ufo: [.3, 2.4], dino: [.6, .85], donut: [1.9, .5],
  sedan: [.9, .95], camper: [1.1, 1.1], boat: [.1, .75], tank: [.55, .65], bin: [1.08, 1.12], fridge: [.6, .68], roof: [.05, 1.9], table: [.72, .75], dumpster: [.66, 1.12], sign: [1.2, .5] };
const CALM = .2; // turned off every orbit alike: the ground and sky wheel past slower, the jumps are the same
/* underside of each piece: anything from here to the deck can be grabbed from below */
const UNDER = { cow: -.7, bus: -1.5, house: -3.7, truck: -1, tractor: -1.2, hay: -1.35, barn: -2.2, tramp: -.9, outhouse: -1.9, tree: -.8, shark: -.8, tub: -.86, piano: -1.25, ufo: -.6, dino: -1.2, donut: -2.05,
  sedan: -.7, camper: -1.2, boat: -.6, tank: -.95, bin: -1.5, fridge: -.6, roof: -.4, table: -.7, dumpster: -1.1, sign: -.9 };
const EARLY = .16, NEAR = .36, LATE = .14; // a press this early still grabs; while an edge is this close ahead or just behind, a press never costs a lasso (seconds)
const MAXROPES = 5; // lassos you can carry
const GRAB = .3, SIDE = .95, ARM = .35; // fingertips past the end of a piece, sideways to a place you can climb, and stretch above the hands
const HOLD = -23; // falling faster than this, a hand will not close on its own: press for it
const HANG = 3.36, MANTLE = [.44, .64]; // boots hang this far below the lip; seconds to climb over it, short pull and long
/* clear air between a rider at offset x and the piece; negative when touching */
const gapTo = (p, x) => { const R = REACH[p.kind], q = Math.cos(p.yaw0) < 0 ? -x : x; return Math.max(q - R[1], -q - R[0]); };
const SPACE = [42, 51]; // clear distance between pieces on one level, low and high

class Game {
  constructor(seed) { this.ev = []; this.reset(seed || 1); }
  emit(type, o) { this.ev.push(Object.assign({ type }, o)); }
  reset(seed) {
    this.r = rngFrom(seed); this.t = 0; this.mode = 'title'; this.pieces = []; this.loops = []; this.rungs = 0; this.ry = 13; this.dir = 1; this.lastKind = '';
    this.stats = { leaps: 0, cows: 0, booted: 0, ropes: 0, best: 0 }; this.ropes = 1; this.streak = 0; this.chain = 0; this.chainT = 0;
    this.bolt = null; this.boltT = 7; this.riderT = 0; this.runT = 0; this.near = null; this.hintsOff = false; this.fallFrom = 0; this.last = 0;
    const p = this.add("truck", 0, 13, 9.5); p.life = 1e9;
    this.pl = { state: 'ride', on: p, off: 0, th: 0, y: 13 + KIND.truck.top, vy: 0, om: p.om, vx: 0, R: ringR(13), pose: 0, stateT: 0, face: 1, down: 0 };
    this.fill(150);
  }
  diff(y) { return clamp((envY(y) - 16) / 185, 0, 1.08); }
  add(kind, th, y, v, extra) {
    const K = KIND[kind], r = this.r;
    const p = Object.assign({ kind, K, th, y0: y, y, R: ringR(y), om: v / ringR(y) - CALM, ph: r() * TAU, ph2: r() * TAU, yaw0: (r() - .5) * 2 * K.yaw + (kind === 'cow' && r() < .4 ? Math.PI : 0), life: K.life, max: K.life, used: 0, kick: 0, seed: r() * 50, id: Game.nid = (Game.nid || 0) + 1, hit: 0, pvy: 0, rider: null, burn: 0, hi: 0, sag: 0, rollv: 0, roll: 0 }, extra);
    this.pieces.push(p); return p;
  }
  fill(to) {
    const r = this.r;
    while (this.ry < to && this.ry < EYE - 6) {
      const d = this.diff(this.ry); this.rungs++;
      this.ry += lerp(7.2, 7.8, d) + r() * lerp(.9, 1.7, d); this.dir = -this.dir;
      const R = ringR(this.ry), space = lerp(SPACE[0], SPACE[1], d) * (.9 + r() * .2), n = Math.max(2, Math.round(TAU * R / space));
      const v = 9.5 + envY(this.ry) * .022 + this.dir * (3.8 + r() * 1.8) * (1 + 1.55 * d), a0 = r() * TAU;
      if (this.rungs % 3 === 1) { const m = 2, b0 = r() * TAU; for (let i = 0; i < m; i++) this.loops.push({ th: b0 + i / m * TAU, y: this.ry + 3.6 + r() * 2.5, om: (9.5 + envY(this.ry) * .022 + (r() - .5) * 7) / R - CALM, ph: r() * TAU, pull: 0 }); }
      const rivalAt = this.ry > 78 && this.rungs % 3 === 0 ? Math.floor(r() * n) : -1;
      for (let i = 0; i < n; i++) {
        let k; do { let tot = 0; for (const m of MIX) tot += lerp(m[1], m[2], d); let q = r() * tot; for (const m of MIX) { q -= lerp(m[1], m[2], d); if (q <= 0) { k = m[0]; break; } } k = k || 'cow'; } while (k === this.lastKind);
        if (this.rungs === 1) k = ['cow', 'bus'][i % 2]; if (this.rungs === 2) k = ['bus', 'barn', 'cow'][i % 3];
        this.lastKind = k;
        const p = this.add(k, a0 + (i + (r() - .5) * .35) / n * TAU, this.ry + (r() - .5) * .5, v);
        if (i === rivalAt && ['bus', 'house', 'truck', 'tractor', 'cow', 'barn', 'tramp', 'dino', 'camper', 'sedan', 'dumpster', 'sign'].includes(k)) p.rider = { t: 0, st: 'idle', seed: r() * 9 };
      }
    }
  }
  topOf(p) { return p.y + p.K.top * (p.K.s || 1); }
  /* seconds until a leap from (y,v) comes down to height h; -1 when it never gets there */
  fallTime(y, v, h) { const q = v * v - 2 * GRAV * (h - y); return q < 0 ? -1 : (v + Math.sqrt(q)) / GRAV; }
  /* which piece would a leap started right now land on? */
  predict(y, v, th, om, skip) {
    let best = null, bt = 1e9;
    for (const p of this.pieces) { if (p === skip || p.kick) continue; const h = this.topOf(p); if (h > y + 26 || h < y - 26) continue; const t = this.fallTime(y, v, h); if (t < 0 || v - GRAV * t > 0) continue; const dx = wrapA(p.th + p.om * t - th - om * t) * p.R; if (gapTo(p, -dx) < this.assist() * .5 && t < bt) { bt = t; best = p; } }
    return best && { p: best, t: bt };
  }
  assist() { return lerp(.45, 0, this.diff(this.pl.y)); }
  /* the arrow teaches the first leaps, then you are on your own */
  guided() { return this.stats.leaps < 5; }
  start() { this.mode = "play";
    /* line the first cow up so the opening leap is on within a second of arriving */
    const p0 = this.pl.on, f = this.pieces.filter(p => p !== p0 && p.y0 < p0.y0 + 11.5); if (f.length && !this.runT) { const q = f[0], T = 1.9, a = wrapA(p0.th + (p0.om - q.om) * (T + 1.0 + 1.1) - q.th); for (const p of f) p.th += a; }
    this.pl.on.life = 1e9; this.pl.stateT = 0; }
  tap() {
    if (this.mode !== 'play') return; const pl = this.pl;
    if (pl.state === 'ride') {
      const p = pl.on, b = p.K.boost; pl.state = 'air'; pl.stateT = 0; pl.vy = JUMP * b; pl.want = 0; pl.on = null; pl.from = p; pl.vx = 0; p.kick = .001; p.pvy = -5; p.rollv = (this.r() - .5) * 2.4; p.th -= 0;
      this.stats.leaps++; if (this.chainT > 0) this.chain++; else this.chain = 1; this.near = null; this.fallFrom = pl.y; this.emit('leap', { p, b }); if (b > 1.2) this.emit('boing', { p });
    } else if (pl.state === 'hang') { this.mantle(); } else if (pl.state === 'air') { const p = pl.stateT > .12 && this.under(); if (p) { this.grab(p); this.mantle(); } else if (this.edgeNear()) { pl.want = EARLY; this.emit('reach'); } else this.rope(); }
  }
  rope() {
    const pl = this.pl; if (this.ropes <= 0) { this.emit('norope'); return; }
    let b = null, bs = 1e9;
    for (const p of this.pieces) { if (p.kick || p.rider && p.rider.st !== 'idle') continue; const dx = wrapA(p.th - pl.th) * p.R, dy = this.topOf(p) - pl.y, d = Math.hypot(dx, dy); if (d > 17) continue; const s = d - dy * .75; if (s < bs) { bs = s; b = p; } }
    if (!b) { this.emit('norope'); return; }
    this.ropes--; this.stats.ropes++; pl.state = 'rope'; pl.stateT = 0; pl.on = b; pl.from0 = { th: pl.th, y: pl.y }; pl.off = 0; this.streak = 0; this.emit('rope', { p: b });
  }
  land(p, dx, roped) { this.pl.climbed = false;
    const pl = this.pl; pl.state = 'ride'; pl.stateT = 0; pl.on = p; pl.off = clamp(-dx, -p.K.w + .35, p.K.w - .35); if (roped) pl.off = 0; pl.hit = Math.min(1, Math.abs(pl.vy) / 26); p.sag = -pl.hit * 1.1 - .25; p.used++; pl.vy = 0; pl.vx = 0;
    const up = this.topOf(p) > this.last + 1; this.last = this.topOf(p); this.chainT = 1.5; if (!roped && up) this.streak++; pl.slide = 0; pl.slideDir = p.seed % 2 < 1 ? -1 : 1;
    if (p.kind === 'cow') this.stats.cows++;
    if (p.rider) { this.throwRider(p, 1); this.stats.booted++; if (this.ropes < MAXROPES) { this.ropes++; this.emit('gainrope'); } this.emit('boot', { p }); }
    this.emit('land', { p, hit: pl.hit, roped });
  }
  throwRider(p, s) { this.fallers = this.fallers || []; this.fallers.push({ th: p.th, y: this.topOf(p), vy: 9, om: p.om + s * .35, t: 0 }); p.rider = null; }
  breakPiece(p, why) { if (p.dead) return; p.dead = 1; this.emit('break', { p, why }); if (this.pl.on === p && this.pl.state !== 'air') { const pl = this.pl; pl.state = 'air'; pl.stateT = 0; pl.on = null; pl.vy = why === 'bolt' ? 15 : 7.5; pl.om = p.om; this.streak = 0; this.near = null; this.emit('thrown', { why, p }); } if (p.rider) this.throwRider(p, -1); }
  step(dt) {
    this.t += dt; const pl = this.pl, playing = this.mode === 'play'; if (playing) this.runT += dt; pl.stateT += dt; this.chainT -= dt; const d = this.diff(pl.y);
    if (this.mode !== 'title') this.fill(pl.y + 62);
    for (const p of this.pieces) {
      p.th += p.om * dt; if (p.kick) { p.kick += dt; p.pvy -= 11 * dt; p.y0 += p.pvy * dt; p.roll += p.rollv * dt; if (p.y0 < 1.6) this.breakPiece(p, 'ground'); }
      p.sag = p.sag * Math.exp(-5 * dt); p.y = p.y0 + Math.sin(this.t * .9 + p.ph) * .42 + p.sag * Math.cos(Math.min(p.stag = p.sag ? (p.stag || 0) + dt : 0, .5) * 6);
      p.R = ringR(p.y); p.hi = damp(p.hi, p.want ? 1 : 0, 16, dt); p.want = 0;
      if (p.burn) { p.burn += dt; if (p.burn > this.fuse()) { this.emit('strike', { p }); this.breakPiece(p, 'bolt'); this.bolt = null; } }
      if (pl.on === p && playing && (pl.state !== 'ride' || pl.stateT > .2)) {
        p.life -= dt * lerp(1.25, 2.35, d) * (pl.state === 'ride' ? 1 : .4); if (p.K.lift && pl.state === 'ride') p.y0 += p.K.lift * dt * sat(pl.stateT * 2);
        if (p.life <= 0) { if (p.K.bucks && pl.state === 'ride') { p.life = p.max * .6; pl.state = 'air'; pl.stateT = 0; pl.on = null; pl.from = p; pl.vy = 13; pl.vx = 3; this.near = null; this.streak = 0; this.emit('bucked', { p }); } else this.breakPiece(p, 'worn'); }
      }
      const rd = p.rider; if (rd && playing) this.rival(p, rd, dt);
    }
    this.pieces = this.pieces.filter(p => !p.dead && p.kick < 2.6 && (p.y0 > pl.y - 40 || this.mode === 'title') && p.y0 > -8);
    for (const f of this.fallers || []) { f.t += dt; f.vy -= GRAV * dt * .8; f.y = Math.max(f.y + f.vy * dt, .5); f.th += f.om * dt; } if (this.fallers) this.fallers = this.fallers.filter(f => f.t < 3);
    if (this.jumpers) for (const j of this.jumpers) this.jumper(j, dt); if (this.jumpers) this.jumpers = this.jumpers.filter(j => !j.done);

    if (playing) this.catchLoops(dt);
    if (pl.state === 'ride') { const p = pl.on; pl.om = p.om; if (p.K.slick && playing) this.slip(p, dt); pl.th = p.th + pl.off / p.R; pl.y = this.topOf(p); if (!p.kick && p.roll) p.roll *= Math.exp(-4 * dt); }
    else if (pl.state === 'air') this.air(dt);
    else if (pl.state === 'hang' || pl.state === 'mantle') this.climb(dt);
    else if (pl.state === 'rope') { const p = pl.on, T = .16, k = sat((pl.stateT - T) / .34), e = k * k * (3 - 2 * k); pl.th = pl.from0.th + p.om * pl.stateT + wrapA(p.th - pl.from0.th - p.om * pl.stateT) * e; pl.y = lerp(pl.from0.y, this.topOf(p), e) + Math.sin(e * Math.PI) * 2.1; if (k >= 1) { pl.vy = -9; this.land(p, 0, true); } }
    else if (pl.state === 'lost') { pl.vy = Math.max(pl.vy - GRAV * dt * .55, -24); pl.y = Math.max(pl.y + pl.vy * dt, .3); if (pl.y > .3) pl.th += (pl.om + pl.stateT * .5) * dt; else if (!pl.down) { pl.down = pl.stateT; this.emit('splat'); } }
    else if (pl.state === 'fly') { pl.vy = damp(pl.vy, 7, .8, dt); pl.y += pl.vy * dt; pl.th += pl.om * dt * Math.exp(-pl.stateT * .5); }
    pl.R = pl.state === 'lost' ? damp(pl.R, 6, .9, dt) : damp(pl.R, ringR(pl.y), 9, dt);
    if (playing) {
      this.stats.best = Math.max(this.stats.best, pl.y - 14.6);
      if (pl.state === 'ride' && !pl.on.burn) { const q = this.predict(pl.y, JUMP * pl.on.K.boost, pl.th, pl.om, pl.on); this.aim = q; if (q && this.guided()) q.p.want = 1; }
      else if (pl.state === 'air') { const q = this.predict(pl.y, pl.vy, pl.th, pl.om, pl.from); this.aim = q; if (q && this.guided()) q.p.want = 1; } else this.aim = null;
      this.weather(dt, d);
      if (pl.y > EYE - 9 && (pl.state === 'ride' ? pl.stateT > .35 : pl.y > EYE)) { this.mode = 'win'; pl.state = 'fly'; pl.stateT = 0; pl.on = null; pl.vy = 34; this.aim = null; this.emit('win'); }
    }
  }
  air(dt) {
    const pl = this.pl, y0 = pl.y; pl.vy = Math.max(pl.vy - GRAV * dt, -33); pl.y += pl.vy * dt; pl.th += (pl.om + pl.vx / pl.R) * dt; pl.vx *= Math.exp(-1.5 * dt);
    if (pl.want > 0) { pl.want -= dt; const p = pl.stateT > .12 && this.under(); if (p) { pl.want = 0; this.grab(p); return this.mantle(); } }
    if (pl.vy < 0) for (const p of this.pieces) {
      if (p.dead || p === pl.from && p.kick < 1.2) continue; const h = this.topOf(p);
      if (y0 < h - .3) { /* below the deck: get a hand on the edge if the edge is there */
        if (pl.stateT > .12 && pl.vy > HOLD && this.reach(p)) return this.grab(p); continue; }
      if (pl.y > h) continue;
      const dx = wrapA(p.th - pl.th) * p.R, miss = gapTo(p, -dx) - this.assist();
      if (miss <= 0) { if (p.kick) { p.kick = 0; p.pvy = 0; p.rollv = 0; p.life = Math.min(p.life, 2); } pl.y = h; this.land(p, dx); return; }
      if (!this.near || miss < this.near.miss) this.near = { p, miss };
    }
    if (this.mode === 'play' && (pl.y < this.last - 27 || pl.y < 1.2)) { this.mode = 'dead'; pl.state = 'lost'; pl.stateT = 0; this.aim = null; if (!this.near) { let b = 1e9; for (const p of this.pieces) if (!p.kick) { const q = Math.hypot(wrapA(p.th - pl.th) * p.R, p.y - this.last); if (q < b) { b = q; this.near = { p, miss: q }; } } } this.emit('lost'); }
  }
  lip(p) { return p.y + LIP[p.kind][0] * (p.K.s || 1); }
  /* is the edge itself within arm's length? not the belly, not the far end: the edge you would climb over */
  reach(p) {
    const pl = this.pl; if (p.dead || p === pl.from && p.kick < 1.2) return false;
    const h = this.lip(p) - pl.y; if (h > HANG + ARM || h < .7 || pl.y > this.topOf(p) - .5) return false;
    const x = wrapA(pl.th - p.th) * p.R; if (gapTo(p, x) > GRAB) return false;
    const q = Math.cos(p.yaw0) < 0 ? -x : x, s = STAND[p.kind] || [-2.6, .7]; return q > s[0] - SIDE && q < s[1] + SIDE;
  }
  /* will an edge be within arm's length in a moment, or was it a moment ago? */
  edgeNear() {
    const pl = this.pl, y = pl.y, th = pl.th; let hit = false;
    for (const p of this.pieces) { if (p.dead || p === pl.from || Math.abs(p.y - y) > 16 || Math.abs(wrapA(p.th - th)) * p.R > 14) continue; const pt = p.th;
      for (let t = -LATE; t <= NEAR && !hit; t += .02) { if (pl.stateT + t < .1) continue; pl.y = y + pl.vy * t - GRAV * t * t / 2; pl.th = th + (pl.om + pl.vx / pl.R) * t; p.th = pt + p.om * t; hit = this.reach(p); }
      p.th = pt; if (hit) break; }
    pl.y = y; pl.th = th; return hit;
  }
  under() { let b = null, bd = 1e9; for (const p of this.pieces) if (this.reach(p)) { const d = Math.abs(this.lip(p) - HANG - this.pl.y); if (d < bd) { bd = d; b = p; } } return b; }
  /* one pull, from wherever the hands are to standing on top */
  mantle() { const pl = this.pl, h = this.lip(pl.on) - pl.y; pl.state = 'mantle'; pl.stateT = 0; pl.y1 = pl.y; pl.dur = lerp(MANTLE[0], MANTLE[1], sat((h - 1) / 2.4)); this.emit('mantle', { p: pl.on }); }
  grab(p) {
    const pl = this.pl; pl.want = 0; pl.state = 'hang'; pl.stateT = 0; pl.on = p; pl.off = clamp(wrapA(pl.th - p.th) * p.R, -p.K.w * .95, p.K.w * .95); pl.y0 = pl.y; pl.vy = 0; pl.vx = 0; this.near = null; this.streak = 0; pl.haul = clamp((p.y + LIP[p.kind][0] * (p.K.s || 1) - HANG - pl.y) / 12, .1, .2);
    if (p.kick) { p.kick = 0; p.pvy = 0; p.rollv = 0; p.life = Math.min(p.life, 2); } this.emit('grab', { p });
  }
  grip() { return lerp(2.1, 1.05, this.diff(this.pl.y)); }
  climb(dt) {
    const pl = this.pl, p = pl.on, k = p.K.s || 1, lip = p.y + LIP[p.kind][0] * k - HANG; pl.om = p.om; pl.th = p.th + pl.off / p.R;
    if (pl.state === 'hang') { pl.y = lerp(pl.y0, lip, smooth(pl.haul * .25, pl.haul, pl.stateT)); if (this.mode === 'play' && pl.stateT > this.grip() + pl.haul) { pl.state = 'air'; pl.stateT = 0; pl.on = null; pl.from = p; pl.vy = -3; this.emit('slip', { p }); } return; }
    const e = sat(pl.stateT / pl.dur); pl.y = lerp(pl.y1, this.topOf(p), e * e * (3 - 2 * e)); if (e >= 1) { pl.vy = -5; this.stats.mantles = (this.stats.mantles || 0) + 1; this.land(p, -pl.off); pl.climbed = true; }
  }
  /* wet enamel and rolling icing carry you to the edge; you end up hanging from it */
  slip(p, dt) {
    const pl = this.pl; if (pl.stateT < .35) return; pl.slide = Math.min((pl.slide || 0) + dt * 2.6 * p.K.slick, 3.2); pl.off += (pl.slideDir || 1) * pl.slide * dt; if (Math.abs(pl.off) > p.K.w * .92) { pl.th = p.th + pl.off / p.R; this.grab(p); this.emit('slid', { p }); }
  }
  catchLoops(dt) {
    const pl = this.pl; for (const q of this.loops) {
      q.th += q.om * dt; const R = ringR(q.y), dx = wrapA(q.th - pl.th) * R, dy = q.y - pl.y - 1.5, d = Math.hypot(dx, dy); if (this.ropes >= MAXROPES || pl.state === 'lost') continue;
      if (d < 5.5) { const a = Math.min(1, dt * lerp(9, 2, d / 5.5)); q.th -= dx / R * a; q.y -= dy * a; }
      if (d < 1.9) { q.got = 1; this.ropes++; this.stats.caught = (this.stats.caught || 0) + 1; this.emit('catch', { q }); }
    }
    this.loops = this.loops.filter(q => !q.got && q.y > pl.y - 35);
  }
  fuse() { return lerp(1.5, 1.05, this.diff(this.pl.y)); }
  weather(dt, d) {
    const pl = this.pl; if (pl.y < 58 || pl.y > EYE - 27) return; this.boltT -= dt; if (this.boltT > 0 || this.bolt) return;
    this.boltT = lerp(5, 2.7, d) + this.r() * 1.6;
    const c = this.pieces.filter(p => !p.kick && !p.burn && p.y > pl.y - 3 && p.y < pl.y + 11 && Math.abs(wrapA(p.th - pl.th) * p.R) < 15 && (p !== pl.on || (d > .15 && this.r() < .75))); if (!c.length) return;
    const p = c[Math.floor(this.r() * c.length)]; p.burn = .001; this.bolt = p; this.emit('charge', { p });
  }
  rival(p, rd, dt) {
    const pl = this.pl; rd.t += dt; if (pl.state !== 'ride') { if (rd.st === 'aim') rd.st = 'idle'; return; }
    const dx = wrapA(p.th - pl.th) * p.R, dy = this.topOf(p) - pl.y;
    if (rd.st === 'idle' && pl.stateT > .35 && Math.hypot(dx, dy) < 19 && dy > -5 && p !== pl.on && rd.t > 2) { rd.st = 'aim'; rd.t = 0; this.emit('rival', { p }); }
    if (rd.st === 'aim' && rd.t > .6) { p.rider = null; (this.jumpers = this.jumpers || []).push({ th: p.th, y: this.topOf(p), to: pl.on, om: p.om, t: 0, s: { th: p.th, y: this.topOf(p) } }); }
  }
  jumper(j, dt) {
    j.t += dt; const T = .62, k = sat(j.t / T), q = j.to; j.th = lerp(j.s.th + j.om * j.t, j.s.th + j.om * j.t + wrapA(q.th - j.s.th - j.om * j.t), k); j.y = lerp(j.s.y, this.topOf(q), k) + Math.sin(k * Math.PI) * 5;
    if (k >= 1) { j.done = 1; const pl = this.pl; if (!q.dead && !q.kick) { q.rider = { t: 0, st: 'idle', seed: 3 }; if (pl.on === q && pl.state === 'ride') { pl.state = 'air'; pl.stateT = 0; pl.on = null; pl.vy = 11; pl.vx = (this.r() < .5 ? -1 : 1) * 6; this.near = null; this.streak = 0; this.emit('shoved', { p: q }); } } else (this.fallers = this.fallers || []).push({ th: j.th, y: j.y, vy: 0, om: j.om, t: 0 }); }
  }
}
/* plays the game for tests and for the demo loop */
function autopilot(g, skill = 1) {
  const pl = g.pl; if (g.mode !== 'play') return false;
  if (pl.state === 'hang') return pl.stateT > .1; if (pl.state === 'ride') { if (pl.stateT < .28) return false; const q = g.aim; if (!q || q.p.burn) return false; const up = g.topOf(q.p) - pl.y, dx = Math.abs(wrapA(q.p.th + q.p.om * q.t - pl.th - pl.om * q.t) * q.p.R); return up > 1 && gapTo(q.p, -wrapA(q.p.th + q.p.om * q.t - pl.th - pl.om * q.t) * q.p.R) < -.25 * q.p.K.w || pl.on.life < .7 || pl.on.K.slick && Math.abs(pl.off) > pl.on.K.w * .75 || pl.on.burn > 1.1; }
  return pl.state === 'air' && pl.vy < -13 && !g.aim && g.ropes > 0;
}
