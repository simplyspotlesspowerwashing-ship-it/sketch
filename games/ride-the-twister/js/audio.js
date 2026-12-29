'use strict';
/* All sound is synthesised: wind, thunder, cattle, and a banjo that speeds up with altitude. */
class Sound {
  constructor() { this.on = true; this.ctx = null; }
  init(ctx) {
    if (this.ctx) { this.ctx.resume && this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!ctx && !AC) return; const c = this.ctx = ctx || new AC();
    this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .2; this.out.connect(lim); lim.connect(c.destination);
    const n = c.sampleRate * 4, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { q = (q + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = q * 3.2; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); }
    const w = this.white = c.createBuffer(1, c.sampleRate, c.sampleRate), e = w.getChannelData(0); for (let i = 0; i < e.length; i++) e[i] = Math.random() * 2 - 1;
    const loop = (buf, type, f, Q, g) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = Q; const a = c.createGain(); a.gain.value = g; s.connect(fl); fl.connect(a); a.connect(this.out); s.start(); return { fl, a }; };
    this.roar = loop(b, 'lowpass', 220, .4, .0); this.howl = loop(w, 'bandpass', 480, 7, .0); this.air = loop(w, 'bandpass', 1500, .8, .0);
    this.music = c.createGain(); this.music.gain.value = .0; this.music.connect(this.out); this.plucks = {}; this.next = 0; this.stepN = 0;
  }
  setOn(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .8 : 0, this.ctx.currentTime, .03); }
  /* Karplus-Strong string, cached by pitch */
  pluck(midi) {
    if (this.plucks[midi]) return this.plucks[midi]; const c = this.ctx, sr = c.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12), N = Math.round(sr / f), L = Math.floor(sr * .7), b = c.createBuffer(1, L, sr), d = b.getChannelData(0), z = new Float32Array(N); for (let i = 0; i < N; i++) z[i] = (Math.random() * 2 - 1) * (i < N * .5 ? 1 : .6); let p = 0, lp = 0; for (let i = 0; i < L; i++) { const a = z[p], q = z[(p + 1) % N]; z[p] = (a * .62 + q * .38) * .9945; lp += (a - lp) * .75; d[i] = lp * Math.min(1, i / 30) * Math.exp(-i / sr * 3.2); p = (p + 1) % N; } return this.plucks[midi] = b;
  }
  play(buf, t, g, rate = 1, out = this.out) { const c = this.ctx, s = c.createBufferSource(), a = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; a.gain.value = g; s.connect(a); a.connect(out); s.start(Math.max(t, c.currentTime)); return a; }
  burst(t, len, f0, f1, g, Q = .8, type = 'bandpass') { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.white; s.loop = true; fl.type = type; fl.Q.value = Q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + Math.min(.02, len * .2)); a.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(fl); fl.connect(a); a.connect(this.out); s.start(t); s.stop(t + len + .05); }
  tone(t, len, f0, f1, g, type = 'sine', out = this.out) { const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .006); a.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(a); a.connect(out); o.start(t); o.stop(t + len + .05); }
  moo() { const c = this.ctx, t = c.currentTime, len = .75 + Math.random() * .4, k = .9 + Math.random() * .3, o = c.createOscillator(), a = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(118 * k, t); o.frequency.linearRampToValueAtTime(172 * k, t + len * .3); o.frequency.linearRampToValueAtTime(128 * k, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.34, t + .09); a.gain.setValueAtTime(.34, t + len * .7); a.gain.linearRampToValueAtTime(0, t + len); for (const [f, f2, Q, g] of [[290, 620, 6, 1], [780, 1080, 8, .5], [2300, 2300, 9, .13]]) { const b = c.createBiquadFilter(), q = c.createGain(); b.type = 'bandpass'; b.Q.value = Q; b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f2, t + len * .35); b.frequency.linearRampToValueAtTime(f, t + len); q.gain.value = g * 1.7; o.connect(b); b.connect(q); q.connect(a); } a.connect(this.out); o.start(t); o.stop(t + len + .1); }
  thunder(g = 1) { const t = this.ctx.currentTime; this.burst(t, .22, 5200, 900, .7 * g, .5); this.tone(t, .9, 88, 26, .8 * g); const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(70, t + 2.6); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(2.2 * g, t + .03); a.gain.linearRampToValueAtTime(.8 * g, t + .5); a.gain.linearRampToValueAtTime(1.3 * g, t + .75); a.gain.exponentialRampToValueAtTime(.001, t + 2.7); s.connect(f); f.connect(a); a.connect(this.out); s.start(t, Math.random() * 1); s.stop(t + 2.8); }
  event(e) {
    if (!this.ctx || !this.on) return; const t = this.ctx.currentTime, r = Math.random();
    switch (e.type) {
      case 'leap': this.burst(t, .34, 500, 2400, .2, 1.4); break;
      case 'boing': for (let i = 0; i < 5; i++) this.tone(t + i * .055, .16, 170 + i * 42, 330 + i * 60, .2); break;
      case 'land': { const s = e.p.K.snd; this.tone(t, .17, 130, 46, .55 + .3 * e.hit); if (s === 'metal') { for (const f of [311, 733, 1170, 1873]) this.tone(t, .24 + 60 / f, f * (.96 + r * .08), f * .97, .075, 'triangle'); this.burst(t, .09, 2600, 900, .26); } else if (s === 'wood') { this.tone(t, .07, 420, 190, .34, 'triangle'); this.burst(t, .08, 1500, 500, .36); } else if (s === 'cow') this.moo(); else if (s === 'piano') { for (const m of [[48, 55, 61, 66, 71], [45, 52, 58, 63, 70], [50, 56, 60, 65, 69]][Math.floor(r * 3)]) this.tone(t + Math.random() * .03, 1.1, 440 * Math.pow(2, (m - 69) / 12), 440 * Math.pow(2, (m - 69) / 12) * .998, .13, 'triangle'); } else if (s === 'boing') { this.tone(t, .22, 900, 1500, .16, 'square'); this.tone(t + .1, .16, 1400, 800, .12, 'square'); } else if (s === 'ufo') { for (let i = 0; i < 5; i++) this.tone(t + i * .09, .12, 500 + 260 * (i % 2), 760 + 260 * (i % 2), .11); } else this.burst(t, .16, 900, 260, .4); break; }
      case 'rope': this.burst(t, .2, 900, 3800, .3, 2.4); this.burst(t + .15, .06, 3500, 1500, .4); break;
      case 'grab': this.burst(t, .07, 2200, 700, .45); this.tone(t, .1, 260, 120, .3, 'triangle'); break;
      case 'mantle': this.burst(t, .22, 500, 1500, .22, 1.6); this.tone(t, .2, 150, 260, .22, 'triangle'); break;
      case 'slip': this.tone(t, .3, 700, 260, .16, 'triangle'); break;
      case 'bucked': this.burst(t, .12, 1800, 400, .55); this.tone(t, .3, 95, 240, .5, 'sawtooth'); break;
      case 'splat': this.tone(t, .3, 95, 32, .9); this.burst(t, .3, 700, 160, .6); break;
      case 'catch': [79, 83, 86, 91].forEach((m, i) => this.play(this.pluck(m), t + i * .05, .6)); break;
      case 'reach': this.burst(t, .09, 900, 1700, .12); break;
      case 'norope': this.tone(t, .13, 150, 105, .26, 'square'); break;
      case 'gainrope': [74, 79, 83].forEach((m, i) => this.play(this.pluck(m), t + i * .06, .5)); break;
      case 'boot': this.burst(t, .1, 1200, 300, .6); this.tone(t, .13, 210, 60, .6); [67, 71, 74, 79].forEach((m, i) => this.play(this.pluck(m), t + .04 + i * .05, .5)); break;
      case 'shoved': this.tone(t, .16, 190, 50, .7); this.burst(t, .12, 1000, 300, .5); break;
      case 'rival': this.tone(t, .1, 620, 700, .13, 'square'); this.tone(t + .12, .15, 700, 930, .13, 'square'); break;
      case 'charge': for (let i = 0; i < 12; i++) this.burst(t + i * .12 + Math.random() * .05, .05, 3800 + 300 * i, 5200, .06 + i * .012, 3); break;
      case 'strike': this.thunder(.6); break; case 'far': this.thunder(.22); break;
      case 'break': for (let i = 0; i < 7; i++) this.burst(t + Math.random() * .22, .09, 700 + Math.random() * 1900, 260, .3); this.tone(t, .22, 110, 40, .5); break;
      case 'lost': this.tone(t, 1.5, 720, 130, .16, 'triangle'); this.burst(t, 1.4, 2400, 300, .26, 1); break;
      case 'win': [55, 62, 67, 71, 74, 79, 83, 86].forEach((m, i) => this.play(this.pluck(m), t + i * .085, .75)); break;
    }
  }
  /* call every frame */
  update(g, fall) {
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, y = envY(g.pl.y), play = g.mode === 'play', w = smooth(240, 300, y), set = (p, v) => p.setTargetAtTime(v, t, .12);
    set(this.roar.a.gain, (g.mode === 'title' ? .3 : .34) * (1 - w * .5) + fall * .25); set(this.roar.fl.frequency, 170 + y * .9 + fall * 260); set(this.howl.a.gain, .025 + .035 * Math.sin(g.t * .7) ** 2 + fall * .1); set(this.howl.fl.frequency, 380 + 160 * Math.sin(g.t * .43) + y * .8 + fall * 420); set(this.air.a.gain, .03 + fall * .15);
    set(this.music.gain, play ? .62 : g.mode === 'win' ? .4 : g.mode === 'title' ? .1 : .0);
    if (!play && g.mode !== 'win' && g.mode !== 'title') { this.next = t + .1; return; }
    const k = sat(y / 330), sp = 60 / lerp(132, 172, k) / 4; if (this.next < t) this.next = t + .05;
    while (this.next < t + .16) { this.beat(this.stepN++, this.next, k, sp, g.mode === 'title'); this.next += sp; }
  }
  beat(n, t, k, sp, soft) {
    const bar = Math.floor(n / 16) % 8, s = n % 16, root = [55, 55, 60, 55, 55, 52, 57, 62][bar], minor = bar === 5 || bar === 6; const ch = [0, minor ? 3 : 4, 7, 12, minor ? 15 : 16]; const roll = [3, 1, 4, 2, 1, 4, 3, 1, 4, 2, 3, 4, 1, 2, 4, 3]; const P = (m, g) => this.play(this.pluck(m), t, g, 1, this.music);
    if (soft) { if (s % 4 === 0) P(root + ch[roll[s]], .5); return; }
    P(root + 12 + ch[roll[(s + bar * 3) % 16]] - 12, (s % 4 === 0 ? .62 : .4)); if (s % 8 === 0) P(root - 12, .9); if (s % 8 === 4) P(root - 5, .7);
    if (s % 4 === 0) this.tone(t, .14, 108, 42, .75, 'sine', this.music);
    if (k > .16 && s % 4 === 2) { const g = this.play(this.white, t, .12, 1, this.music); g.gain.setTargetAtTime(0, t, .018); } if (k > .4 && s % 8 === 4) { const g = this.play(this.white, t, .32, .6, this.music); g.gain.setTargetAtTime(0, t, .05); } if (k > .62 && s % 2 === 0) P(root + 24 + [0, 2, 4, 7, 9, 7, 4, 2][(s / 2 + bar) % 8], .26);
  }
}
