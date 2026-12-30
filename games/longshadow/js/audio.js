// Everything you hear is synthesised: motor, tyres, wind, impacts, and a slow pad tuned per biome.
let ac, M, n = {}, on = true, pad;
const noiseBuf = () => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
export function startAudio() {
  if (ac) { ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  M = ac.createGain(); M.gain.value = on ? .8 : 0; const c = ac.createDynamicsCompressor(); M.connect(c); c.connect(ac.destination); const nb = noiseBuf();
  const noise = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = .9 + Math.random() * .2; const F = ac.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(M); s.start(); return { F, g }; };
  n.wind = noise('bandpass', 500, .5); n.tyre = noise('lowpass', 240, .8); n.grit = noise('bandpass', 2400, .7); n.squeal = noise('bandpass', 1150, 9);
  n.mot = [1, 2.02, 5.9, 11.8].map((r, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = i < 2 ? 'sawtooth' : 'sine'; g.gain.value = 0; const F = ac.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 900 + i * 900; o.connect(F); F.connect(g); g.connect(M); o.start(); return { o, g, r }; });
  n.boost = ac.createOscillator(); n.boost.type = 'triangle'; n.bg = ac.createGain(); n.bg.gain.value = 0; n.boost.connect(n.bg); n.bg.connect(M); n.boost.start();
  pad = ac.createGain(); pad.gain.value = 0; const d = ac.createDelay(1); d.delayTime.value = .43; const fb = ac.createGain(); fb.gain.value = .5; pad.connect(d); d.connect(fb); fb.connect(d); d.connect(M); pad.connect(M);
  n.pad = [0, 7, 12, 16, 19].map((s, i) => { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = i % 2 ? 'triangle' : 'sine'; g.gain.value = .05 / (1 + i * .25); l.frequency.value = .05 + i * .031; lg.gain.value = .03 / (1 + i * .3); l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(pad); o.start(); l.start(); return { o, s }; }); setKey(key);
}
let key = 0; export function setKey(k) { key = k; if (!ac) return; const f = 98 * Math.pow(2, k / 12); n.pad.forEach(p => p.o.frequency.setTargetAtTime(f * Math.pow(2, p.s / 12), ac.currentTime, .8)); }
const S = (p, v, t = .06) => p.setTargetAtTime(v, ac.currentTime, t);
export function audioFrame(s) {
  if (!ac) return; const v = s.v / 70, a = s.active ? 1 : 0; const f = 52 + s.v * 6.4; n.mot.forEach((m, i) => { S(m.o.frequency, f * m.r); S(m.g.gain, a * [.028, .02, .018, .008][i] * (.35 + .65 * s.throttle) * Math.min(1, .25 + v)); });
  S(n.wind.g.gain, a * .22 * v * v); S(n.wind.F.frequency, 380 + 900 * v); S(n.tyre.g.gain, a * .28 * Math.min(v * 1.2, 1) * (s.air ? 0 : 1)); S(n.tyre.F.frequency, 160 + 260 * v); S(n.grit.g.gain, a * (s.off ? .2 : .03) * v * (s.air ? 0 : 1)); S(n.squeal.g.gain, a * Math.min(s.slip, 1) * .12);
  S(n.boost.frequency, 180 + 420 * v); S(n.bg.gain, a * (s.boost ? .05 : 0), .12); S(pad.gain, s.menu ? .5 : .16 + .25 * s.dusk, 1.2);
}
export function thump(k) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, ac.currentTime); o.frequency.exponentialRampToValueAtTime(36, ac.currentTime + .22); g.gain.setValueAtTime(.8 * k, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .35); o.connect(g); g.connect(M); o.start(); o.stop(ac.currentTime + .4); const b = ac.createBufferSource(); b.buffer = noiseBuf(); const h = ac.createGain(); h.gain.setValueAtTime(.35 * k, ac.currentTime); h.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .25); const F = ac.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 1800; b.connect(F); F.connect(h); h.connect(M); b.start(); b.stop(ac.currentTime + .3); }
export function beep(f, d = .14) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.18, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g); g.connect(M); o.start(); o.stop(ac.currentTime + d); }
export function setSound(v) { on = v; if (ac) S(M.gain, v ? .8 : 0); }
export const pauseAudio = p => ac && (p ? ac.suspend() : ac.resume());
