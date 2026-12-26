/** All sound is synthesised, so there is nothing to download. */
let ctx: AudioContext | null = null, master: GainNode, music: GainNode, verb: ConvolverNode, noiseBuf: AudioBuffer;
let sfxOn = true, musicOn = true, timer = 0;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  setup(ctx); startAmbience(); schedule();
}
function setup(c: BaseAudioContext) {
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(c.destination);
  master = c.createGain(); master.gain.value = sfxOn ? 0.8 : 0; master.connect(comp);
  music = c.createGain(); music.gain.value = musicOn ? 0.42 : 0; music.connect(comp);
  noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = c.createBuffer(2, c.sampleRate * 1.9, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; }
  verb = c.createConvolver(); verb.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.22; verb.connect(wet); wet.connect(comp);
}
export function setSfx(on: boolean) { sfxOn = on; if (ctx) master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05); }
export function setMusic(on: boolean) { musicOn = on; if (ctx) music.gain.setTargetAtTime(on ? 0.42 : 0, ctx.currentTime, 0.3); }

function tone(f: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', slide = 1, out: AudioNode = master) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); if (vol > 0.03) g.connect(verb); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(at: number, dur: number, vol: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass') {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
const bell = (f: number, at: number, vol: number, dur = 1.4) => { [[1, 1], [2.76, 0.4], [5.4, 0.18]].forEach(([m, v]) => tone(f * m, at, dur / Math.sqrt(m), vol * v)); };
const SOUND = {
  tick() { tone(1250, 0, 0.035, 0.05, 'triangle'); },
  lift() { hiss(0, 0.06, 0.09, 1900, 1.4); tone(420, 0, 0.07, 0.05, 'sine', 1.4); },
  place() { hiss(0, 0.045, 0.5, 1500, 0.9); hiss(0.004, 0.09, 0.32, 420, 1.2); tone(190, 0, 0.13, 0.32, 'sine', 0.55); tone(870, 0, 0.05, 0.07, 'triangle'); },
  capture() { hiss(0, 0.08, 0.7, 1100, 0.7); tone(150, 0, 0.28, 0.5, 'sine', 0.4); [0.09, 0.17, 0.23, 0.31].forEach((t, i) => { hiss(t, 0.04, 0.26 - i * 0.05, 1700 + i * 260, 2); tone(520 + i * 70, t, 0.05, 0.06, 'triangle'); }); },
  card() { hiss(0, 0.09, 0.35, 2600, 0.8); hiss(0.16, 0.05, 0.4, 1700, 1.2); [784, 988, 1175].forEach((f, i) => bell(f, 0.2 + i * 0.09, 0.08, 1.1)); },
  coin() { bell(1568, 0, 0.07, 0.5); bell(2093, 0.07, 0.08, 0.7); },
  pay() { for (let i = 0; i < 5; i++) bell(1318 - i * 95, i * 0.06, 0.05, 0.35); },
  buy() { hiss(0, 0.06, 0.6, 300, 0.7, 'lowpass'); tone(110, 0, 0.16, 0.42, 'sine', 0.5); [659, 880, 1109].forEach((f, i) => bell(f, 0.13 + i * 0.075, 0.09, 0.9)); },
  build() { [0, 0.13, 0.27].forEach((t, i) => { hiss(t, 0.035, 0.45, 2300, 1.5); tone(340 + i * 45, t, 0.07, 0.2, 'triangle', 0.7); }); [523, 784, 1047].forEach((f, i) => bell(f, 0.52 + i * 0.06, 0.08, 1)); },
  landmark() { SOUND.build(); [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, 0.75 + i * 0.09, 0.11, 1.8)); },
  check() { bell(311, 0, 0.26, 1.8); bell(466, 0.02, 0.12, 1.6); },
  no() { tone(210, 0, 0.12, 0.13, 'triangle', 0.8); tone(168, 0.09, 0.16, 0.13, 'triangle', 0.8); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { bell(f, i * 0.14, 0.15, 1.9); tone(f / 2, i * 0.14, 0.4, 0.07, 'triangle'); }); },
  lose() { [440, 392, 330, 262].forEach((f, i) => bell(f, i * 0.24, 0.14, 2)); },
};
export type Sound = keyof typeof SOUND;
export function play(s: Sound) { if (ctx && sfxOn && ctx.state === 'running') SOUND[s](); }

function startAmbience() {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 460; g.gain.value = 0.045; l.frequency.value = 0.11; lg.gain.value = 0.026; l.connect(lg); lg.connect(g.gain);
  s.connect(f); f.connect(g); g.connect(master); s.start(); l.start();
}
// Slow plucked pattern over four warm chords; notes are chosen from the chord so it never clashes.
const CHORDS = [[196, 246.9, 293.7, 370], [164.8, 246.9, 329.6, 392], [130.8, 261.6, 329.6, 493.9], [146.8, 220, 293.7, 440]];
let bar = 0;
function schedule() {
  if (!ctx) return;
  if (musicOn && ctx.state === 'running' && !document.hidden) {
    const ch = CHORDS[bar % 4]; tone(ch[0] / 2, 0, 4.6, 0.12, 'sine', 1, music);
    for (let i = 0; i < 8; i++) if (i % 2 === 0 || Math.random() < 0.38) { const f = ch[(Math.random() * 4) | 0] * (Math.random() < 0.3 ? 2 : 1), t = i * 0.6 + Math.random() * 0.02; tone(f, t, 1.8, 0.085, 'triangle', 1, music); tone(f * 2, t, 0.7, 0.022, 'sine', 1, music); }
    bar++;
  }
  clearTimeout(timer); timer = setTimeout(schedule, 4800) as unknown as number;
}
