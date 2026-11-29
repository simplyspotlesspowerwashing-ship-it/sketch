// SKIT 05: "Contract talks with the Goose Union" (~28s). Shot / reverse-shot negotiation.
import { Stage, Actor, Head, Captions, Title, say, endCard, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, GROUP, within, twos, snap, take, Emote, Shots } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';

const st = new Stage();
const shots = new Shots(st);
const LA = shots.layer('table'), LM = shots.layer('mayor'), LG = shots.layer('gerald'), LS = shots.layer('street');

// ---------- set A: the meeting room ----------
LA.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <rect width="1080" height="1920" fill="#D9CDB6"/>
  ${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 135} 0 v1400" stroke="#CFC2A8" stroke-width="12"/>`).join('')}
  <g transform="translate(540 250) rotate(-1.5)"><rect x="-430" y="-80" width="860" height="160" rx="18" fill="#3B6FB6" stroke="${INK}" stroke-width="10"/>
    <text y="-8" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="62" fill="#FBF7EE">GOOSE UNION</text>
    <text y="50" text-anchor="middle" font-family="Fredoka" font-weight="600" font-size="40" fill="#F7D774">CONTRACT TALKS · DAY 1</text></g>
  <g transform="translate(930 1080)"><path d="M-50 300 l14 -120 h72 l14 120z" fill="#B0892A" stroke="${INK}" stroke-width="8"/><path d="M0 180 q-80 -80 -40 -220 q30 90 40 220 q10 -160 60 -220 q30 130 -60 220" fill="#5FA77A" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/></g>
</svg>`));
const tableActors = el('div', 'ta', LA);
const table = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <path d="M-20 1600 h1120 v560 h-1120z" fill="#7A5234" stroke="${INK}" stroke-width="12"/>
  <path d="M-20 1600 h1120 v46 h-1120z" fill="#9C6B45" stroke="${INK}" stroke-width="10"/>
  <g transform="translate(120 1572)"><rect x="-70" y="-50" width="140" height="50" rx="6" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/></g>
  <g transform="translate(120 1572)"><path d="M-48 -50 h96 v-14 h-96z" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/></g>
</svg>`);
LA.appendChild(table); table.style.zIndex = 10;
// the loaf of bread (slides across the table)
const bread = svgEl(`<svg class="prop" viewBox="-120 -80 240 120" width="240" height="120" style="left:0;top:0;overflow:visible"><path d="M-100 20 q-10 -70 50 -80 h100 q60 10 50 80z" fill="#D9A35B" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="M-50 -40 l-14 30 M0 -44 l-14 34 M50 -40 l-14 30" stroke="#B5803D" stroke-width="8" stroke-linecap="round"/></svg>`);
LA.appendChild(bread); bread.style.zIndex = 11;
const crumbs = el('div', 'crumbs', LA); crumbs.style.cssText = 'position:absolute;z-index:11';
crumbs.innerHTML = Array.from({ length: 10 }, (_, i) => `<div style="position:absolute;width:${14 + (i % 3) * 6}px;height:${12 + (i % 2) * 6}px;border-radius:40%;background:#D9A35B;border:4px solid ${INK}"></div>`).join('');

// ---------- set B: Mayor close-up ----------
LM.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <rect width="1080" height="1920" fill="#C9B8E0"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${(i % 4) * 300 + 90}" cy="${Math.floor(i / 4) * 640 + 200}" r="70" fill="#BBA8D6"/>`).join('')}
  <rect x="0" y="1600" width="1080" height="400" fill="#7A5234" stroke="${INK}" stroke-width="12"/></svg>`));
const mayor = await Head.load(st, 'mayor', { parent: LM, size: 900, name: 'You · the Mayor', color: '#5B4B8A' });

// ---------- set C: Gerald close-up ----------
LG.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0"><rect width="1080" height="1920" fill="#3B6FB6"/>
  ${Array.from({ length: 16 }, (_, i) => `<path d="M540 900 L${540 + Math.cos(i * Math.PI / 8) * 1600} ${900 + Math.sin(i * Math.PI / 8) * 1600} L${540 + Math.cos(i * Math.PI / 8 + 0.1) * 1600} ${900 + Math.sin(i * Math.PI / 8 + 0.1) * 1600}z" fill="#3463A6"/>`).join('')}</svg>`));

// ---------- set D: Main Street ----------
const town = makeTown(st, { u: 4.6, ox: 540 - 211 * 4.6, oy: 1400 - 150 * 4.6 });
LS.appendChild(town.el);
const carActors = el('div', 'ca', LS);
const car = svgEl(`<svg class="prop" viewBox="-460 -300 920 420" width="920" height="420" style="left:0;top:0;overflow:visible">
  <path d="M200 -60 l70 -110" stroke="${INK}" stroke-width="22" stroke-linecap="round"/><path d="M200 -60 l70 -110" stroke="#CFE3EE" stroke-width="10" stroke-linecap="round"/>
  <path d="M-420 60 v-100 q0 -30 30 -36 h760 q50 6 50 46 v90z" fill="#D9653B" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
  <path d="M-420 0 h840" stroke="#B8532E" stroke-width="10"/>
  <g class="wh"><circle cx="-250" cy="70" r="66" fill="${INK}"/><circle cx="-250" cy="70" r="26" fill="#8C8577"/></g>
  <g class="wh"><circle cx="250" cy="70" r="66" fill="${INK}"/><circle cx="250" cy="70" r="26" fill="#8C8577"/></g>
  <rect x="370" y="-40" width="40" height="26" rx="6" fill="#F7D774" stroke="${INK}" stroke-width="6"/>
</svg>`);
LS.appendChild(car);
const wheels = [...car.querySelectorAll('.wh')];

// ---------- cast ----------
const whiskers = await Actor.load(st, 'whiskers', { parent: tableActors, mouth: { in: '.head', x: 1, y: -37.4, rx: 2.2, ry: 1.8, sw: 0.9, hide: 'path[d="M-1.5 -38 q2.5 3 5 0"]' } });
const gerald = await Actor.load(st, 'gerald', { parent: tableActors });
const gCU = await Actor.load(st, 'gerald', { parent: LG });
const driver = await Actor.load(st, 'gerald', { parent: carActors });
const pass1 = await Actor.load(st, 'gerald', { parent: carActors });
const pass2 = await Actor.load(st, 'lorraine', { parent: carActors });
const gEyes = [...gCU.svg.querySelectorAll('.head circle')].filter((c) => +c.getAttribute('r') < 2);
for (const e of gEyes) { e.style.transformBox = 'fill-box'; e.style.transformOrigin = '50% 50%'; }

const E = (k, s = 1) => new Emote(st.hud, k, { size: s });
const eBang = E('bang', 1.3), eAnger = E('anger', 1.4), eSweat = E('sweat', 1.2), eDots = E('dots', 1.2), eSpark = E('sparkle', 1), eHeart = E('heart', 0.8), eQ = E('question', 1.2), eWhisper = E('dots', 0.6);

const cap = new Captions(st, { y: 400 });
const hook = new Title(st, 'Contract talks with<br><em>the Goose Union.</em>', { y: 640, size: 86 });
const end = endCard(st, { cast: ['gerald', 'whiskers', 'mayor', 'lorraine'] });

// ---------- script ----------
const WH = { voice: 'whiskers', label: 'Mr Whiskers, Esq.', color: '#E8943A' };
const GE = { voice: 'gerald', label: 'Gerald', color: '#3B6FB6' };
const MA = { voice: 'mayor', label: 'You', color: '#5B4B8A' };
const S = []; // shot list
const at = (t, name) => S.push([t, name]);
let t = 0;
at(0, 'table');
say(st, whiskers, 1.9, 'My client has one demand.', { ...WH, hold: 0.25 });
at(3.75, 'gerald'); say(st, gCU, 3.85, 'HONK.', { ...GE, rate: 4, hold: 0.45 });
at(4.75, 'mayor'); say(st, mayor, 4.85, 'What does that mean?', { ...MA, hold: 0.3 });
at(6.35, 'table'); say(st, whiskers, 6.45, 'Bread.', { ...WH, rate: 7, hold: 0.45 });
at(7.35, 'mayor'); say(st, mayor, 7.45, 'Fine. Bread.', { ...MA, rate: 10, hold: 0.3 });
at(8.55, 'table'); // Gerald whispers to Whiskers
say(st, whiskers, 9.75, 'He’s withdrawn the bread. He wants your car.', { ...WH, hold: 0.3 });
at(12.4, 'mayor'); say(st, mayor, 13.25, 'No.', { ...MA, rate: 6, hold: 0.4 });
at(14.2, 'gerald'); say(st, gCU, 16.0, 'honk.', { ...GE, rate: 4, hold: 0.35, gain: 0.5 });
at(16.85, 'table'); say(st, whiskers, 16.95, 'He says “nice car”.', { ...WH, hold: 0.25 });
at(18.45, 'mayor'); // sweating, slides bread
at(19.3, 'table'); say(st, gerald, 20.55, 'HONK.', { ...GE, rate: 4, hold: 0.3 });
say(st, whiskers, 21.35, 'That was “thank you”.', { ...WH, hold: 0.45 });
say(st, whiskers, 23.0, 'He’s still taking the car.', { ...WH, hold: 0.3 });
at(24.6, 'mayor');
at(25.6, 'street'); say(st, null, 26.0, '(The car has not been returned.)', { dir: true, hold: 1.4, y: 300 });
const END = 28.6;

st.cue(0.1, 'pop', { f: 420 }); st.cue(0.2, 'jingle', { vol: 0.5 });
for (const [tt] of S.slice(1)) st.cue(tt, 'whoosh', { d: 0.14, gain: 0.45 });
st.cue(3.8, 'sting', { gain: 0.45 });
st.cue(8.7, 'honk', { f: 520, d: 0.12, vol: 0.4 }); st.cue(8.95, 'honk', { f: 560, d: 0.12, vol: 0.4 }); st.cue(9.2, 'honk', { f: 500, d: 0.18, vol: 0.4 });
st.cue(12.5, 'gasp'); st.cue(12.6, 'boing', { vol: 0.5 });
st.cue(14.2, 'drone', { d: 2.7 });
st.cue(18.6, 'gasp', { vol: 0.6 });
st.cue(19.45, 'whoosh', { d: 0.35 }); st.cue(19.85, 'thud', { gain: 0.4 }); st.cue(19.95, 'munch', { d: 0.7 });
st.cue(24.65, 'tick', { gain: 0.6 });
st.cue(25.6, 'engine', { d: 2.6 }); st.cue(26.0, 'horn'); st.cue(26.9, 'honk', { vol: 0.7 });
st.cue(END + 0.1, 'ding', { f: 1046 });
const music = [
  { t0: 0, t1: 14.2, style: 'sneaky', gain: 0.14, fo: 0.05 },
  { t0: 16.85, t1: 25.5, style: 'sneaky', gain: 0.14, fo: 0.1 },
  { t0: END, t1: END + 3, style: 'bouncy', gain: 0.2, fo: 0.4 },
];
const DURATION = END + 2.6;

function render(t) {
  const q = twos(t);
  const sh = shots.pick(t, S);
  let cam = { x: 540, y: 960, zoom: 1 };
  if (sh.name === 'table') cam = { x: 540, y: 960, zoom: 1 + sh.local * 0.006 };
  if (sh.name === 'mayor') cam = { x: 540, y: 960, zoom: 1 + sh.local * 0.01 };
  if (sh.name === 'gerald') cam = { x: 600, y: 900, zoom: sh.t0 > 14 ? lerp(1, 1.5, ease.inOut(seg(t, 14.3, 16.8))) : 1.05 };
  if (sh.name === 'street') cam = { x: 540, y: 960, zoom: 1 };
  if (within(t, 12.5, 12.9)) cam.shake = 16 * (1 - seg(t, 12.5, 12.9));
  if (within(t, 3.85, 4.3)) cam.shake = 14 * (1 - seg(t, 3.85, 4.3));
  st.camera(t, cam);

  // ---- table shot ----
  if (sh.name === 'table') {
    const whisper = within(q, 8.6, 9.6);
    const lean = snap(q, [[0, 0], [8.6, 1, 0.12], [9.6, 0, 0.14]]);
    const tkG = take(q, 20.55, 0.8);
    gerald.set(q, { x: 250 + lean * 150, y: 1800, s: 15, head: lean * 22 - (within(q, 1.9, 3.7) ? -4 : 0), rot: lean * 6, sx: tkG.sx, sy: tkG.sy, lift: tkG.lift,
      wingRot: within(q, 20.55, 21.2) ? -30 : null, z: 2 });
    const listen = snap(q, [[0, 0], [8.7, 1, 0.14], [9.6, 0, 0.14]]);
    whiskers.set(q, { x: 800, y: 1830, s: 15, head: -listen * 16, rot: -listen * 3, z: 1,
      armF: within(q, 1.9, 3.6) ? -100 : within(q, 9.75, 12.3) ? -70 : null });
    // bread: slides in from the right edge at 19.45, stops at Gerald, gets eaten
    const bx = snap(q, [[0, 1300], [19.45, 520, 0.35, ease.out]]);
    const eat = seg(q, 19.95, 20.45);
    show(bread, q >= 19.4 && eat < 1);
    tf(bread, `translate(${bx - 120 - eat * 60}px, ${1510}px) scale(${1 - eat}, ${1 - eat * 0.6}) rotate(${(1 - seg(q, 19.45, 19.8)) * -8}deg)`);
    const cr = within(q, 19.95, 21.0);
    show(crumbs, cr);
    if (cr) [...crumbs.children].forEach((c, i) => { const k = seg(t, 19.95 + i * 0.03, 20.9); tf(c, `translate(${450 + Math.sin(i * 2.1) * 120 * k}px, ${1470 - Math.sin(Math.PI * k) * (150 + i * 12) + k * 120}px) rotate(${k * 400}deg)`); op(c, 1 - seg(t, 20.7, 21.0)); });
  }
  eWhisper.render(t, 8.7, 9.6, 520, 760);
  eSpark.render(t, 20.6, 21.3, 180, 760);

  // ---- Mayor close-up ----
  if (sh.name === 'mayor') {
    let f = { brow: 'flat', mouth: 'smile' }, sx = 1, sy = 1, shake = 0, rot = 0;
    if (within(t, 4.75, 6.35)) f = { brow: 'skeptic', mouth: 'flat', look: [1, 0] };
    if (within(t, 7.35, 8.55)) f = { brow: 'up', mouth: 'smile', eyes: t > 8.0 ? 'closed' : 'dot' };
    if (within(t, 12.4, 14.2)) {
      const tk = take(t, 12.5, 1.2); sx = tk.sx; sy = tk.sy;
      f = t < 13.2 ? { brow: 'up', eyes: 'wide', mouth: 'O', noBlink: true } : { brow: 'angry', eyes: 'half', mouth: 'flat' };
    }
    if (within(t, 18.45, 19.3)) { f = { brow: 'worried', eyes: 'wide', mouth: 'wobble', look: [-2, 1], noBlink: true }; shake = 5; }
    if (within(t, 24.6, 25.6)) f = { brow: 'flat', eyes: 'half', mouth: 'flat', look: [0, 0] };
    mayor.set(t, { x: 540, y: 1120, s: 1, face: f, sx, sy, shake, rot });
  }
  eBang.render(t, 12.5, 13.2, 880, 640);
  eAnger.render(t, 13.25, 14.2, 840, 700);
  eSweat.render(t, 18.55, 19.3, 240, 740);
  eDots.render(t, 24.75, 25.6, 540, 600, { jiggle: false });

  // ---- Gerald close-up ----
  if (sh.name === 'gerald') {
    const honkTk = take(t, 3.85, 1.0);
    const stare = sh.t0 > 14;
    gCU.set(q, { x: 380, y: 2400, s: 26, head: stare ? Math.sin(t * 0.8) * 2 - 4 : 0, sx: honkTk.sx, sy: honkTk.sy, blink: false, wingRot: within(t, 3.85, 4.6) ? -50 : null });
    for (const e of gEyes) tf(e, `scale(${stare ? 1.7 : 1})`);
  }

  // ---- street: the geese drive off in the car ----
  if (sh.name === 'street') {
    town.render(t, { color: '#CFE3EE', sunXY: [860, 300], hours: 11 });
    const cx = lerp(-700, 1800, seg(t, 25.7, 28.2));
    const bump = Math.abs(Math.sin(t * 14)) * 6;
    tf(car, `translate(${cx - 460}px, ${1300 - 300 - bump}px) scale(1.25)`); car.style.transformOrigin = '460px 300px';
    wheels.forEach((w, i) => { w.style.transformBox = 'fill-box'; w.style.transformOrigin = '50% 50%'; w.style.transform = `rotate(${cx * 0.9}deg)`; });
    driver.set(q, { x: cx + 110, y: 1380 - bump, s: 7, head: Math.sin(t * 5) * 3 });
    pass1.set(q, { x: cx - 140, y: 1380 - bump, s: 6, head: Math.sin(t * 6 + 1) * 5 });
    pass2.set(q, { x: cx - 360, y: 1360 - bump, s: 6, head: Math.sin(t * 7 + 2) * 5 });
  }

  hook.render(t, 0.1, 1.85);
  cap.render(t);
  end.render(t, END);
}
register({ stage: st, duration: DURATION, render, music });
