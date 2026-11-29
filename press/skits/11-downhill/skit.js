// VARIATION C: "Downhill" — one character, all motion, tracking camera (~10s).
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, endCard, Emote, take, keys, rand } from '../engine/engine.js';

const st = new Stage();
st.root.style.background = '#CFE3EE';
// ground: plateau, a long slope, flat bottom with the duck pond
const X0 = 100, X1 = 2500, YTOP = 700, YBOT = 2300, SLOPE = (YBOT - YTOP) / (X1 - X0);
const groundY = (x) => x < X0 ? YTOP : x < X1 ? YTOP + (x - X0) * SLOPE : YBOT;
const ANG = Math.atan(SLOPE) * 180 / Math.PI;
const POND = 3020;

st.world.appendChild(svgEl(`<svg class="prop" viewBox="-800 -400 4600 3400" width="4600" height="3400" style="left:-800px;top:-400px">
  <rect x="-800" y="-400" width="4600" height="3400" fill="#CFE3EE"/>
  ${[[-300, 200], [500, 0], [1500, 500], [2400, 900], [3200, 1300]].map(([x, y]) => `<g transform="translate(${x} ${y}) scale(9)"><path d="M0 0 q-10 0 -9 -8 q1 -7 9 -6 q4 -8 13 -5 q8 3 6 11 q6 2 3 8z" fill="#fff" opacity=".85"/></g>`).join('')}
  <path d="M-800 ${YTOP + 260} q900 -300 1800 200 q900 400 2800 900 v3000 h-4600z" fill="#B5CFA3"/>
  <path d="M-800 ${YTOP} H${X0} L${X1} ${YBOT} H3800 V3000 H-800z" fill="#9DBF8A" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>
  ${[300, 700, 1300, 1700, 2200].map((x, i) => `<g transform="translate(${x} ${groundY(x) + 40 + i * 6})"><circle cx="-20" r="9" fill="#F7D774"/><circle cx="16" cy="12" r="9" fill="#F2EBDD"/></g>`).join('')}
  <g transform="translate(-260 ${YTOP})"><rect x="-14" y="-260" width="28" height="260" fill="#7A5234" stroke="${INK}" stroke-width="8"/><circle cy="-300" r="120" fill="#5FA77A" stroke="${INK}" stroke-width="9"/></g>
  <g transform="translate(-60 ${YTOP})"><path d="M0 0 v-150" stroke="${INK}" stroke-width="10"/><rect x="-80" y="-230" width="160" height="80" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="8"/><text y="-178" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="36" fill="${INK}">BAD HILL</text></g>
  <ellipse cx="${POND}" cy="${YBOT + 20}" rx="330" ry="56" fill="#7FB7D9" stroke="${INK}" stroke-width="9"/>
  <path d="M2650 ${YBOT - 8} h120 v24 h-120z" fill="#B58D55" stroke="${INK}" stroke-width="7"/>
  <g transform="translate(3420 ${YBOT})"><path d="M0 0 v-120" stroke="#5FA77A" stroke-width="12"/><path d="M0 -60 q-40 -40 -10 -110 M0 -40 q40 -40 20 -100" stroke="#5FA77A" stroke-width="10" fill="none"/></g>
</svg>`));
const actors = el('div', 'actors', st.world);
const ripple = svgEl(`<svg class="prop" viewBox="-400 -100 800 200" width="800" height="200" style="left:${POND - 400}px;top:${YBOT + 20 - 100}px;overflow:visible"><ellipse class="r1" rx="80" ry="14" fill="none" stroke="#FBF7EE" stroke-width="8"/><ellipse class="r2" rx="80" ry="14" fill="none" stroke="#FBF7EE" stroke-width="6"/></svg>`);
st.world.appendChild(ripple); ripple.style.zIndex = 9;
const drops = el('div', '', st.world); drops.style.cssText = 'position:absolute;z-index:12';
drops.innerHTML = Array.from({ length: 12 }, () => `<div style="position:absolute;width:26px;height:34px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#7FB7D9;border:5px solid ${INK}"></div>`).join('');
// a stand-alone copy of the goldfish for the moment it leaves the bowl
const flyFish = svgEl(`<svg class="prop" viewBox="-12 -10 24 20" width="24" height="20" style="left:0;top:0;overflow:visible"><path d="M5 0 l6 -4 l-1 4 l1 4z" fill="#E8862A" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><ellipse cx="-1" rx="7" ry="5" fill="#F29A3A" stroke="${INK}" stroke-width="1.3"/><circle cx="-4" cy="-1" r="1.6" fill="#fff" stroke="${INK}" stroke-width=".6"/><circle cx="-4.3" cy="-1" r=".6" fill="${INK}"/><ellipse cx="-5.5" cy="2.2" rx="1.2" ry="1" fill="#5A2A22"/></svg>`);
st.world.appendChild(flyFish); flyFish.style.zIndex = 15; flyFish.style.transformOrigin = '0 0';

const finn = await Actor.load(st, 'finn', { parent: actors, calm: true });
const reg = await Actor.load(st, 'reginald', { parent: actors, calm: true });
const gerald = await Actor.load(st, 'gerald', { parent: actors, calm: true });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eBang = E('bang2', 1.1), eDots = E('dots', 0.9), eSpark = E('sparkle', 1), eHeart = E('heart', 0.7), eLines = E('lines', 1.1);
const title = el('div', '', st.hud, 'Downhill');
Object.assign(title.style, { position: 'absolute', left: 0, width: '1080px', top: '300px', textAlign: 'center', font: `700 96px Fredoka`, color: INK });
const end = endCard(st, { cast: ['finn', 'reginald', 'gerald', 'randy'] });

// ---------- Finn's run ----------
const START = 0.9, BUMP = 2.75, LAND_T = 3.5, GERALD_T = 4.05, DOCK = 4.8, SPLASH = 5.45, END = 7.6;
const BUMP_X = 1050, LAND_X = 1520;
function finnState(t) {
  if (t < START) return { x: X0 - 40, y: YTOP, rot: 0, air: false };
  if (t < BUMP) { const k = seg(t, START, BUMP); const x = lerp(X0 - 40, BUMP_X, k * k); return { x, y: groundY(x), rot: x > X0 ? ANG : ANG * seg(x, X0 - 40, X0), air: false }; }
  if (t < LAND_T) { const k = seg(t, BUMP, LAND_T); const x = lerp(BUMP_X, LAND_X, k); return { x, y: lerp(groundY(BUMP_X), groundY(LAND_X), k) - Math.sin(Math.PI * k) * 420, rot: ANG - 30 + k * 400 * (k < 0.9 ? 1 : 0) + (k >= 0.9 ? 360 + 30 : 0), air: true }; }
  if (t < DOCK) { const k = seg(t, LAND_T, DOCK); const x = lerp(LAND_X, 2760, k * (2 - k * 0.6) / 1.4); return { x, y: groundY(x), rot: x < X1 ? ANG : 0, air: false }; }
  return { x: 2760, y: YBOT, rot: 0, air: false };
}

st.cue(0.1, 'pop', { f: 420 }); st.cue(START - 0.2, 'creak', { d: 0.4 });
st.cue(START, 'skate', { d: BUMP - START, gain: 1.3 }); st.cue(1.8, 'whoosh', { d: 0.9, gain: 0.6 });
st.cue(BUMP, 'boing'); st.cue(BUMP + 0.02, 'thud', { gain: 0.4 }); st.cue(BUMP + 0.1, 'whoosh', { d: 0.6 });
st.cue(2.95, 'bubble', { f: 900 }); st.cue(3.3, 'splash', { vol: 0.35 });
st.cue(LAND_T, 'thud', { gain: 0.5 }); st.cue(LAND_T, 'skate', { d: DOCK - LAND_T, gain: 1.4 });
st.cue(GERALD_T - 0.1, 'honk', { f: 460 }); st.cue(GERALD_T + 0.05, 'whoosh', { d: 0.3 });
st.cue(DOCK, 'thud', { gain: 0.7 }); st.cue(DOCK + 0.05, 'whoosh', { d: 0.6 });
st.cue(SPLASH, 'splash'); st.cue(SPLASH + 0.05, 'splash', { vol: 0.6 });
st.cue(6.4, 'bubble', { f: 700 }); st.cue(6.55, 'sparkle');
st.cue(END + 0.1, 'ding', { f: 1046 });
const music = [{ t0: START - 0.1, t1: DOCK + 0.1, style: 'startup', gain: 0.2, fo: 0.03 }, { t0: 6.2, t1: END + 2.6, style: 'jazz', gain: 0.3, fi: 0.2, fo: 1.0, bpm: 92 }];
const DURATION = END + 2.6;

const FS = 9;
function render(t) {
  const q = twos(t);
  // tracking camera with a little lag; stops at the pond
  const lagT = Math.max(0, t - 0.18);
  const f = finnState(t), fl = finnState(lagT);
  let cx = fl.x + 120, cy = (fl.air ? lerp(groundY(fl.x), fl.y, 0.5) : fl.y) - 260;
  if (t >= DOCK) { const k = ease.inOut(seg(t, DOCK, SPLASH)); cx = lerp(2880, 2960, k); cy = lerp(YBOT - 260, YBOT - 220, k); }
  st.camera(t, { x: cx, y: cy, zoom: 1.15, shake: within(t, SPLASH, SPLASH + 0.35) ? 12 : within(t, BUMP, BUMP + 0.2) ? 8 : 0 });
  op(title, seg(t, 0, 0.2) * (1 - seg(t, 0.6, 0.9)));

  // ---- Finn ----
  // at the dock the board stops dead and the bowl flies on into the pond
  const fly = seg(q, DOCK, SPLASH);
  const fishOut = within(q, 2.9, 3.35);
  if (q < DOCK) {
    const wob = q < START ? Math.sin(q * 14) * 4 * seg(q, 0.3, START) : 0;
    finn.set(q, { x: f.x, y: f.y, s: FS, flip: false, rot: f.rot + wob, wheel: f.x * 1.6, bowlRot: f.air ? -10 : Math.sin(q * 20) * 3, fishX: q > START ? -2 : 0, blink: false, z: 5 });
  } else if (q < SPLASH) {
    const bx = lerp(2760, POND, fly), by = lerp(YBOT, YBOT + 40, fly) - Math.sin(Math.PI * fly) * 360;
    finn.set(q, { x: bx, y: by, s: FS, flip: false, rot: fly * 300, wheel: 0, z: 5 });
  } else {
    const bob = Math.sin(q * 3) * 6;
    finn.set(q, { x: POND, y: YBOT + 46 + bob, s: FS, flip: false, rot: Math.sin(q * 2) * 5, z: 8 });
  }
  op(finn.p.fish, fishOut ? 0 : 1);
  // board left on the dock after the stop
  // (the actor's board goes with the bowl; it reads as one object in flight)
  show(flyFish, fishOut);
  if (fishOut) {
    const k = seg(q, 2.9, 3.35);
    const fx = f.x + Math.sin(f.rot * Math.PI / 180) * 20 * FS, fy = f.y - Math.cos(f.rot * Math.PI / 180) * 20 * FS - Math.sin(Math.PI * k) * 260;
    tf(flyFish, `translate(${fx}px, ${fy}px) scale(${FS}, ${FS}) rotate(${k * 360}deg)`);
  }
  eBang.render(t, 2.95, 3.4, 620, 560);

  // ---- Reginald, plodding up the hill: the ramp ----
  const rx = BUMP_X + 70 - Math.min(q, BUMP) * 4;
  const spin = seg(q, BUMP, BUMP + 0.6);
  reg.set(q, { x: rx, y: groundY(rx), s: 6.4, flip: true, rot: ANG, gait: q < BUMP ? 'plod' : null, phase: q * 0.8, amp: 0.7, sx: Math.cos(spin * Math.PI * 4), z: 4, eyes: within(q, BUMP, BUMP + 1.4) ? 1.3 : null });
  eDots.render(t, BUMP + 0.6, BUMP + 1.5, 300, 900, { jiggle: false });

  // ---- Gerald leaps out of the way ----
  const gx = 2080;
  const jump = within(q, GERALD_T - 0.08, GERALD_T + 0.6) ? Math.sin(Math.PI * seg(q, GERALD_T - 0.08, GERALD_T + 0.6)) * 300 : 0;
  gerald.set(q, { x: gx, y: groundY(gx), s: 7, flip: true, rot: ANG * (jump > 0 ? 0.3 : 1), lift: jump, wingRot: jump > 0 ? -60 + Math.sin(q * 40) * 30 : null, z: 4 });
  eLines.render(t, GERALD_T, GERALD_T + 0.4, 360, 1000);

  // ---- splash ----
  const sp = seg(t, SPLASH, SPLASH + 0.9);
  show(drops, within(t, SPLASH, SPLASH + 0.9));
  [...drops.children].forEach((d, i) => { const a = (i / 12) * Math.PI; tf(d, `translate(${POND + Math.cos(a) * 260 * sp - 13}px, ${YBOT + 10 - Math.sin(a) * 420 * Math.sin(Math.PI * Math.min(1, sp * 1.1)) * (0.6 + rand(i) * 0.6)}px)`); op(d, 1 - seg(t, SPLASH + 0.6, SPLASH + 0.9)); });
  const r1 = ripple.querySelector('.r1'), r2 = ripple.querySelector('.r2');
  const rk = Math.max(0, ((t - SPLASH) * 0.8) % 1);
  show(ripple, t >= SPLASH);
  r1.setAttribute('rx', 80 + rk * 220); r1.setAttribute('ry', 14 + rk * 30); r1.setAttribute('opacity', 1 - rk);
  const rk2 = Math.max(0, ((t - SPLASH) * 0.8 + 0.5) % 1);
  r2.setAttribute('rx', 80 + rk2 * 220); r2.setAttribute('ry', 14 + rk2 * 30); r2.setAttribute('opacity', 1 - rk2);
  eSpark.render(t, 6.5, END, 640, 640);
  eHeart.render(t, 6.7, END, 760, 560);

  end.render(t, END);
}
register({ stage: st, duration: DURATION, render, music });
