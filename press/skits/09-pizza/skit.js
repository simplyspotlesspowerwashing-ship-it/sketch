// VARIATION A: "The Pizza" — dialogue-free street slapstick (~14s). Music + sound effects only.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, endCard, Emote, rand } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';

const st = new Stage();
const GROUND = 1500;
const town = makeTown(st, { u: 4.6, ox: 540 - 211 * 4.6, oy: GROUND - 150 * 4.6 });
const actors = el('div', 'actors', st.world);

// the pizza box
const box = svgEl(`<svg class="prop" viewBox="-80 -40 160 80" width="160" height="80" style="left:0;top:0;overflow:visible">
  <path d="M-70 10 l20 -30 h120 l-20 30z" fill="#E8D2A6" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-70 10 h120 l20 -30 v18 l-20 30 h-120z" fill="#D9BE8A" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  <text x="2" y="-1" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="20" fill="#C23B3B" transform="skewX(-30)">PIZZA</text></svg>`);
st.world.appendChild(box); box.style.zIndex = 20;
const dust = el('div', '', st.world); dust.style.cssText = 'position:absolute;z-index:21';
dust.innerHTML = Array.from({ length: 6 }, (_, i) => `<div style="position:absolute;width:${60 + i * 10}px;height:${46 + i * 8}px;border-radius:50%;background:#E6DBC6;border:6px solid ${INK}"></div>`).join('');
const puffs = [...dust.children];
const wind = el('div', '', st.world); wind.style.cssText = 'position:absolute;z-index:19';
wind.innerHTML = Array.from({ length: 5 }, () => `<svg class="prop" viewBox="0 0 300 40" width="300" height="40" style="overflow:visible"><path d="M0 20 q80 -20 160 0 t140 0" fill="none" stroke="#FBF7EE" stroke-width="8" stroke-linecap="round"/></svg>`).join('');
const gusts = [...wind.children];

// cast
const randy = await Actor.load(st, 'randy', { parent: actors, calm: true });
const gerald = await Actor.load(st, 'gerald', { parent: actors, calm: true });
const geese = await Promise.all([0, 1, 2, 3].map(() => Actor.load(st, 'gerald', { parent: actors, calm: true })));
const reg = await Actor.load(st, 'reginald', { parent: actors, calm: true });
const eBang = new Emote(st.hud, 'bang', { size: 1.2 }), eStars = new Emote(st.hud, 'sparkle', { size: 0.7 }), eSweat = new Emote(st.hud, 'sweat', { size: 0.9 });
const title = el('div', '', st.hud, 'The Pizza');
Object.assign(title.style, { position: 'absolute', left: 0, width: '1080px', top: '260px', textAlign: 'center', font: `700 96px Fredoka`, color: INK });
const end = endCard(st, { cast: ['randy', 'gerald', 'reginald', 'pip'] });

// ---------- choreography ----------
const RS = 7.8, GS = 7.2;
// Randy: runs in from the right, dives, faceplants, gets up, runs off left; then flees right, chased by geese
const randyPath = [[1.0, 1300, GROUND], [2.0, 800, GROUND], [2.0, 800, GROUND]];
const DIVE = 2.0, LAND = 2.45, UP = 3.9;
const randyRun2 = [[UP + 0.35, 520, GROUND], [UP + 1.0, -300, GROUND]];
const randyFlee = [[6.0, -300, GROUND], [7.1, 1400, GROUND]];
// box: tumbles in on the wind, lands, hops away from Randy's dive, Gerald takes it
function boxAt(t) {
  if (t < 0.2) return { x: 1300, y: GROUND - 300, r: 0 };
  if (t < 1.5) { const k = seg(t, 0.2, 1.5); return { x: lerp(1300, 470, k), y: GROUND - 40 - Math.abs(Math.sin(k * Math.PI * 3)) * 220 * (1 - k * 0.6), r: k * -720 }; }
  if (t < DIVE + 0.12) return { x: 470, y: GROUND - 40, r: 0 };
  if (t < DIVE + 0.5) { const k = seg(t, DIVE + 0.12, DIVE + 0.5); return { x: lerp(470, 170, k), y: GROUND - 40 - Math.sin(Math.PI * k) * 200, r: -k * 360 }; }
  return { x: 170, y: GROUND - 40, r: 0 };
}
const G_IN = 3.0, G_PICK = 3.65;
const geraldPath = [[G_IN, -250, GROUND], [G_PICK, 170, GROUND], [G_PICK + 0.35, 170, GROUND], [G_PICK + 1.4, -300, GROUND], [6.15, -300, GROUND], [7.3, 1450, GROUND]];
const R_IN = 8.0, R_SIT = 11.2;
const regPath = [[R_IN, -250, GROUND], [R_SIT, 540, GROUND]];

st.cue(0.15, 'whoosh', { d: 1.2, gain: 1.3 }); st.cue(0.6, 'thud', { gain: 0.25 }); st.cue(1.0, 'thud', { gain: 0.25 }); st.cue(1.45, 'thud', { gain: 0.3 });
st.cue(1.0, 'skate', { d: 1.0, gain: 0.7 });
st.cue(DIVE, 'whoosh', { d: 0.4 }); st.cue(DIVE + 0.15, 'whoosh', { d: 0.4, gain: 0.8 }); st.cue(DIVE + 0.5, 'thud', { gain: 0.3 });
st.cue(LAND, 'slam'); st.cue(LAND + 0.05, 'boing', { vol: 0.5 });
st.cue(G_PICK, 'pop', { f: 700 }); st.cue(G_PICK + 0.2, 'honk', { vol: 0.5 });
st.cue(UP, 'boing', { vol: 0.4 }); st.cue(UP + 0.35, 'whoosh', { d: 0.35 });
st.cue(5.0, 'honk', { vol: 0.3 }); st.cue(5.4, 'honk', { vol: 0.45 }); st.cue(5.75, 'honk', { vol: 0.6 });
st.cue(6.0, 'whoosh', { d: 0.4 }); st.cue(6.2, 'honk', { f: 420 }); st.cue(6.4, 'honk', { f: 380 }); st.cue(6.6, 'honk', { f: 460 }); st.cue(6.8, 'honk', { f: 400 }); st.cue(7.0, 'honk', { f: 440 });
st.cue(7.7, 'whoosh', { d: 0.5, gain: 0.5 }); st.cue(8.0, 'thud', { gain: 0.4 });
st.cue(R_SIT, 'thud', { gain: 0.25 }); st.cue(R_SIT + 0.3, 'sparkle');
const END = 12.6;
st.cue(END + 0.1, 'ding', { f: 1046 });
const music = [
  { t0: 0.9, t1: LAND, style: 'startup', gain: 0.18, fo: 0.02 },
  { t0: UP + 0.3, t1: 7.6, style: 'startup', gain: 0.2, fo: 0.1 },
  { t0: R_IN, t1: END + 2.6, style: 'jazz', gain: 0.3, fi: 0.3, fo: 1.0, bpm: 84 },
];
const DURATION = END + 2.6;

function put(a, path, t, s, { amp = 1.25, gait = 'run', flipRight = false, ...o } = {}) {
  const p = travel(t, path);
  a.set(t, { x: p.x, y: p.y, s, flip: flipRight ? p.face > 0 : p.face < 0, gait: p.moving ? gait : null, phase: stridePhase(a, p.dist, s, amp), amp, rot: p.moving && gait === 'run' ? p.face * 7 : 0, ...o });
  return p;
}

function render(t) {
  const q = twos(t);
  st.camera(t, { x: 520, y: 1200, zoom: 1.35, shake: within(t, LAND, LAND + 0.3) ? 14 * (1 - seg(t, LAND, LAND + 0.3)) : 0 });
  town.render(t, { color: '#CFE3EE', sunXY: [860, 260], hours: 13, cloudDrift: t * 40 });
  op(title, seg(t, 0.0, 0.2) * (1 - seg(t, 1.0, 1.3)));

  // wind gusts
  gusts.forEach((g, i) => { const on = within(t, 0.1 + i * 0.12, 1.4 + i * 0.1) || within(t, DIVE + 0.05, DIVE + 0.45); show(g, on); const k = ((t * 1.6 + i * 0.3) % 1); tf(g, `translate(${1200 - k * 1500}px, ${GROUND - 200 - i * 70}px)`); op(g, Math.sin(Math.PI * k) * 0.8); });

  // ---- Randy ----
  if (q < DIVE) put(randy, randyPath, q, RS, { hidden: q < 1.0 });
  else if (q < UP + 0.35) {
    // dive: a flat arc toward the box, faceplant, lie there, pop up
    const k = seg(q, DIVE, LAND);
    const x = lerp(800, 520, ease.out(k)), y = GROUND - Math.sin(Math.PI * k) * 150 + (k >= 1 ? 0 : 0);
    const flat = q >= LAND;
    const getUp = seg(q, UP - 0.25, UP);
    const sq = flat ? 1 - ring(q, LAND, { f: 4, d: 8 }) * 0.15 : 1;
    randy.set(q, { x, y: flat ? GROUND - lerp(0, 0, getUp) : y, s: RS, flip: true, rot: flat ? lerp(-88, 0, ease.back(getUp)) : lerp(-20, -80, k), armF: -170, armB: -160,
      sy: sq, sx: 2 - sq, legF: flat && q < UP - 0.25 ? Math.sin(q * 30) * 20 * (q > LAND + 0.6 ? 1 : 0) : null, eyes: flat && getUp < 0.5 ? 0.1 : null });
  } else if (q < 6.0) put(randy, randyRun2, q, RS, { hidden: q > UP + 1.0 });
  else put(randy, randyFlee, q, RS, { amp: 1.4, armF: -160 + Math.sin(q * 30) * 20, armB: -150, hidden: q > 7.1 });
  eStars.render(t, LAND + 0.1, UP - 0.3, 380, 1290);
  eBang.render(t, UP - 0.05, UP + 0.4, 470, 780);
  eSweat.render(t, 6.1, 7.1, lerp(-300, 1400, seg(t, 6.0, 7.1)) * 1.2 - 110, 900);

  // ---- dust puffs on landing ----
  show(dust, within(t, LAND, LAND + 0.8));
  puffs.forEach((p, i) => { const k = seg(t, LAND, LAND + 0.8); tf(p, `translate(${520 + (i - 2.5) * 60 * (1 + k)}px, ${GROUND - 40 - k * 60 - (i % 2) * 20}px) scale(${0.5 + k})`); op(p, 1 - k); });

  // ---- Gerald ----
  const gp = travel(q, geraldPath);
  const carrying = q >= G_PICK + 0.2 && q < 7.4;
  gerald.set(q, { x: gp.x, y: GROUND, s: GS, flip: gp.face < 0, gait: gp.moving ? 'waddle' : null, phase: stridePhase(gerald, gp.dist, GS, 1), amp: q > 6 ? 1.4 : 1,
    head: within(q, G_PICK, G_PICK + 0.25) ? 30 : 0, hidden: q < G_IN || (q > G_PICK + 1.4 && q < 6.15) || q > 7.3 });
  // the flock behind Gerald, chasing Randy
  geese.forEach((g, i) => {
    const p = travel(q, [[6.25 + i * 0.12, -300, GROUND], [7.5 + i * 0.12, 1450, GROUND]]);
    g.set(q, { x: p.x, y: GROUND + (i % 2) * 30, s: GS * (0.9 - (i % 2) * 0.08), gait: p.moving ? 'waddle' : null, phase: stridePhase(g, p.dist, GS, 1.4), amp: 1.4, rot: 6, hidden: q < 6.25 + i * 0.12 || q > 7.5 + i * 0.12, wingRot: -40 + Math.sin(q * 30 + i) * 20 });
  });

  // ---- the box ----
  let b = boxAt(q);
  if (carrying) { b = { x: gp.x + (gp.face < 0 ? -40 : 40) * 1, y: GROUND - 480, r: 0 }; }
  if (q >= 7.4) { const k = seg(q, 7.7, 8.0); b = { x: 540, y: lerp(-200, GROUND - 40, ease.in(k)), r: (1 - k) * 400 }; }
  show(box, !(q >= 7.3 && q < 7.7));
  tf(box, `translate(${b.x - 80}px, ${b.y - 40}px) rotate(${b.r}deg) scale(1.4)`);

  // ---- Reginald strolls in and sits on it ----
  const rp = travel(q, regPath);
  reg.set(q, { x: rp.x, y: q >= R_SIT ? GROUND - 60 : GROUND, s: 6.6, gait: rp.moving ? 'plod' : null, phase: stridePhase(reg, rp.dist, 6.6, 0.8), amp: 0.8, hidden: q < R_IN, eyes: q > R_SIT + 0.4 ? 0.1 : null, z: 22 });

  end.render(t, END);
}
register({ stage: st, duration: DURATION, render, music });
