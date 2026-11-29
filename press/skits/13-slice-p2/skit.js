// THE LAST SLICE · Part 2: "The Trail" (~14s, silent: made for trending audio)
// Randy and Inspector Biscuit follow the crumbs. The lamppost flings Randy into the Town Hall clock — right next to the thief.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, seriesCard, irisOut, rand } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';

const st = new Stage();
const GROUND = 1500, U = 4.6;
const town = makeTown(st, { u: U, ox: 540 - 211 * U, oy: GROUND - 150 * U });
const CLOCK = town.at(211, 47);            // Town Hall clock face (world px)
const ROOF = town.at(198, 63);             // where the thief perches
const POLE_X = 250, POLE_H = 640;

// ---------- props ----------
const pole = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <path class="pp" d="" stroke="${INK}" stroke-width="26" fill="none" stroke-linecap="round"/><path class="pp2" d="" stroke="#5E5648" stroke-width="14" fill="none" stroke-linecap="round"/>
  <g class="lamp"><path d="M-40 0 h80 l-12 34 h-56z" fill="#F7D774" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><rect x="-50" y="-16" width="100" height="18" rx="6" fill="#5E5648" stroke="${INK}" stroke-width="7"/></g>
  <g class="pcrumbs">${Array.from({ length: 6 }, (_, i) => `<circle class="pc" r="7" fill="#D9A35B" stroke="${INK}" stroke-width="4"/>`).join('')}</g>
</svg>`);
st.world.appendChild(pole); pole.style.zIndex = 3;
const pp = pole.querySelector('.pp'), pp2 = pole.querySelector('.pp2'), lamp = pole.querySelector('.lamp'), pcs = [...pole.querySelectorAll('.pc')];
const crumbs = el('div', '', st.world); crumbs.style.cssText = 'position:absolute;z-index:2';
crumbs.innerHTML = Array.from({ length: 12 }, (_, i) => `<div style="position:absolute;left:${1080 - i * 68}px;top:${GROUND - 14 + (i % 2) * 10}px;width:14px;height:12px;border-radius:40%;background:#D9A35B;border:4px solid ${INK}"></div>`).join('');
const actors = el('div', 'actors', st.world);
const feather = svgEl(`<svg class="prop" viewBox="-40 -100 80 200" width="80" height="200" style="left:0;top:0;overflow:visible"><path d="M0 90 q-30 -80 0 -180 q30 100 0 180z" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><path d="M0 90 v-170" stroke="${INK}" stroke-width="4"/></svg>`);
st.world.appendChild(feather); feather.style.zIndex = 30;
const glass = svgEl(`<svg class="prop" viewBox="-60 -60 200 120" width="200" height="120" style="left:0;top:0;overflow:visible"><path d="M36 30 l70 50" stroke="#7A5234" stroke-width="18" stroke-linecap="round"/><path d="M36 30 l70 50" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".3"/><circle r="48" fill="#CFE8F2" fill-opacity=".55" stroke="${INK}" stroke-width="10"/><path d="M-22 -16 q8 -16 26 -18" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`);
st.world.appendChild(glass); glass.style.zIndex = 31;
const slice = svgEl(`<svg class="prop" viewBox="-30 -20 60 40" width="60" height="40" style="left:0;top:0;overflow:visible"><path d="M-24 -10 l48 6 l-44 20z" fill="#F7D774" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-24 -10 l4 26" stroke="#D9A35B" stroke-width="7" stroke-linecap="round"/><circle cx="-4" cy="2" r="3.5" fill="#C23B3B"/><circle cx="8" cy="-1" r="3" fill="#C23B3B"/></svg>`);
st.world.appendChild(slice); slice.style.zIndex = 33;

// ---------- cast ----------
const randy = await Actor.load(st, 'randy', { parent: actors, calm: true });
const biscuit = await Actor.load(st, 'biscuit', { parent: actors, calm: true });
const lorraine = await Actor.load(st, 'lorraine', { parent: actors, calm: true });
lorraine.wrap.style.filter = 'brightness(0)';
const card = seriesCard(st, 'THE LAST SLICE', 2);
const iris = irisOut(st, 'Part 3 →');
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eAnger = E('anger', 1.1), eBang = E('bang', 1.0), eQ = E('question', 0.9), eStars = E('sparkle', 0.6), eStars2 = E('sparkle', 0.45), eDots = E('dots', 0.8), eLines = E('lines', 1.0);

// ---------- choreography ----------
const RS = 7.8, BS = 7.4;
const SNEAK = [[0.25, 1350, GROUND], [3.0, 430, GROUND]];
const SNIFF = [[1.5, 1500, GROUND], [3.05, 720, GROUND]];
const BUMP = 3.05, LOOKUP = 4.3, JUMP = 4.9, CLIMB = 5.1, TOP = 6.2, BEND = 6.75, FLING = 7.15, HIT = 7.95;
const FEATHER = 8.1, EXAMINE = 9.0, TILT = 10.0, TURN = 10.9, IRIS = 11.7;
const DURATION = IRIS + 2.5;

// camera: street wide; push-in on Biscuit; tilt up to the clock tower
function camAt(t) {
  let c = { x: 560, y: 1200, zoom: 1.35, shake: 0 };
  if (t >= EXAMINE && t < TILT) { const k = ease.inOut(seg(t, EXAMINE, EXAMINE + 0.5)); c = { x: lerp(560, 640, k), y: lerp(1200, 1250, k), zoom: lerp(1.35, 2.1, k) }; }
  if (t >= TILT) { const k = ease.inOut(seg(t, TILT, TILT + 0.9)); c = { x: lerp(640, CLOCK[0] - 20, k), y: lerp(1250, CLOCK[1] - 40, k), zoom: lerp(2.1, 5.2, k) }; }
  if (within(t, BUMP, BUMP + 0.3)) c.shake = 10 * (1 - seg(t, BUMP, BUMP + 0.3));
  if (within(t, HIT, HIT + 0.25)) c.shake = 6;
  return c;
}
const toScreen = (c, x, y) => [(x - c.x) * c.zoom + 540, (y - c.y) * c.zoom + 960];

// pole top position (it bends under Randy, then springs back and flings him)
function poleTop(t) {
  let bx = 0, by = 0;
  if (t >= BEND && t < FLING) { const k = ease.out(seg(t, BEND, FLING)); bx = 260 * k; by = 230 * k; }
  if (t >= FLING) { const r = ring(t, FLING, { f: 2.2, d: 4 }); bx = -200 * r; by = 80 * Math.abs(r); }
  return [POLE_X + bx, GROUND - POLE_H + by];
}

function render(t) {
  const q = twos(t);
  const cam = camAt(t);
  st.camera(t, cam);
  town.render(t, { color: '#CFE3EE', sunXY: [860, 260], hours: 15.7 + Math.min(t, TILT) * 0.002 });
  card.render(t, 0.05, 1.5);

  // pole
  const [tx, ty] = poleTop(q);
  const d = `M${POLE_X} ${GROUND} Q${POLE_X} ${GROUND - POLE_H * 0.55} ${tx} ${ty}`;
  pp.setAttribute('d', d); pp2.setAttribute('d', d);
  const ang = Math.atan2(tx - POLE_X, GROUND - POLE_H * 0.55 - ty) * 180 / Math.PI;
  lamp.setAttribute('transform', `translate(${tx} ${ty}) rotate(${ang})`);
  pcs.forEach((c, i) => { c.setAttribute('cx', POLE_X + 2); c.setAttribute('cy', GROUND - 60 - i * 95); c.setAttribute('opacity', q < CLIMB + i * 0.18 ? 1 : 0); });

  // ---- Randy ----
  if (q < BUMP) {
    const p = travel(q, SNEAK);
    // tiptoe: big slow steps, crouched, nose to the ground
    randy.set(q, { x: p.x, y: GROUND, s: RS, flip: true, gait: p.moving ? 'walk' : null, phase: stridePhase(randy, p.dist, RS, 1.5), amp: 1.5, rot: -12, head: 22, armF: -70, armB: -60, hidden: q < 0.25 });
  } else if (q < JUMP) {
    const tk = take(q, BUMP + 0.02, 1.6);
    const facingBiscuit = q >= BUMP + 0.45 && q < LOOKUP;
    randy.set(q, { x: 430, y: GROUND, s: RS, flip: !facingBiscuit, lift: tk.lift * 6, sx: tk.sx, sy: tk.sy, armF: q < BUMP + 0.4 ? -170 : facingBiscuit ? -40 : null, armB: q < BUMP + 0.4 ? -160 : null,
      eyes: q < BUMP + 0.4 ? 1.3 : null, head: q >= LOOKUP ? -26 : 0 });
  } else if (q < FLING) {
    // jump onto the pole, climb hand over hand, ride the bend
    const k = seg(q, CLIMB, TOP);
    const climbY = q < CLIMB ? lerp(GROUND, GROUND - 120, ease.out(seg(q, JUMP, CLIMB))) : lerp(GROUND - 120, GROUND - POLE_H + 330, k);
    let x = q < CLIMB ? lerp(430, POLE_X + 70, ease.out(seg(q, JUMP, CLIMB))) : POLE_X + 70, y = climbY;
    if (q >= BEND) { const [px, py] = poleTop(q); x = px + 70; y = py + 330; }
    const ph = k * 8 * Math.PI;
    randy.set(q, { x, y, s: RS, flip: true, armF: -165 + Math.sin(ph) * 18, armB: -150 - Math.sin(ph) * 18, legF: Math.sin(ph) * 20, legB: -Math.sin(ph) * 20,
      head: within(q, TOP, BEND) ? (Math.floor(q * 4) % 2 ? -10 : 10) : -14, rot: q >= BEND ? 18 * seg(q, BEND, FLING) : 0, eyes: q >= BEND ? 1.3 : null });
  } else if (q < HIT) {
    // flung: shrinks into the distance and hits the clock
    const k = seg(q, FLING, HIT);
    const x = lerp(POLE_X + 70, CLOCK[0] + 6, ease.inOut(k)), y = lerp(GROUND - POLE_H + 330, CLOCK[1] + 26, k) - Math.sin(Math.PI * k) * 700;
    randy.set(q, { x, y, s: lerp(RS, 1.15, ease.in(k)), flip: true, rot: k * 720, armF: -170, armB: -160, z: 4 });
  } else {
    // stuck on the clock, dangling from the minute hand
    const sw = Math.sin((q - HIT) * 3) * 8 * Math.exp(-(q - HIT) * 0.8);
    randy.set(q, { x: CLOCK[0] + 6, y: CLOCK[1] + 26, s: 1.15, flip: true, rot: sw, armF: -175, armB: -170, eyes: 0.15, z: 4 });
  }
  const [rx, ry] = toScreen(cam, 430, GROUND - 860);
  eBang.render(t, BUMP + 0.02, BUMP + 0.5, rx + 60, ry);
  eAnger.render(t, BUMP + 0.55, LOOKUP, rx + 140, ry + 40);
  const [lx, ly] = toScreen(cam, 560, GROUND - 900);
  eLines.render(t, FLING, FLING + 0.35, lx, ly);

  // ---- Biscuit ----
  if (q < BUMP + 0.02) {
    const p = travel(q, SNIFF);
    biscuit.set(q, { x: p.x, y: GROUND, s: BS, flip: true, gait: p.moving ? 'trot' : null, phase: stridePhase(biscuit, p.dist, BS, 1.2), amp: 1.2, head: 16, hidden: q < 1.5 });
  } else {
    const tk = take(q, BUMP + 0.02, 0.7);
    const watchUp = q >= LOOKUP && q < EXAMINE;
    const follow = q >= FLING && q < HIT ? -30 - seg(q, FLING, HIT) * 20 : watchUp ? -24 : q >= EXAMINE ? 10 : 0;
    biscuit.set(q, { x: 720, y: GROUND, s: BS, flip: true, sx: tk.sx, sy: tk.sy, head: follow, eyes: within(q, BUMP + 0.4, LOOKUP) ? 0.15 : null });
  }
  // the feather drifts down onto Biscuit's nose
  const fk = seg(t, FEATHER, EXAMINE);
  show(feather, t >= FEATHER && t < TILT);
  const fx = t < EXAMINE ? 520 + Math.sin(fk * 8) * 60 : 520, fy = t < EXAMINE ? lerp(GROUND - 1150, GROUND - 330, fk) : GROUND - 330;
  tf(feather, `translate(${fx - 40}px, ${fy - 100}px) rotate(${t < EXAMINE ? Math.sin(fk * 8) * 40 + 70 : 80}deg)`);
  // magnifying glass
  const gOn = t >= EXAMINE && t < TILT;
  show(glass, gOn);
  if (gOn) tf(glass, `translate(${560 - 60 + Math.sin(t * 2) * 6}px, ${GROUND - 340 - 60}px) scale(${spring(t, EXAMINE, { f: 2.4, d: 7 }) * 1.25})`);
  const [qx, qy] = toScreen(cam, 760, GROUND - 650);
  eQ.render(t, EXAMINE + 0.3, TILT, qx, qy);

  // ---- the thief, on the Town Hall roof ----
  const turned = q >= TURN;
  lorraine.set(q, { x: ROOF[0], y: ROOF[1], s: 0.95, flip: !turned, head: turned ? -6 : 0, z: 5 });
  const sx = ROOF[0] + (turned ? 20 : -20), sy = ROOF[1] - 30;
  tf(slice, `translate(${sx - 30}px, ${sy - 20}px) scale(${turned ? -0.5 : 0.5}, 0.5)`);
  // dazed stars around Randy on the clock
  const [cx, cy] = toScreen(cam, CLOCK[0] + 6, CLOCK[1] - 90);
  eStars.render(t, TILT + 0.6, DURATION, cx - 90 + Math.cos(t * 5) * 60, cy + Math.sin(t * 5) * 20);
  eStars2.render(t, TILT + 0.7, DURATION, cx - 90 + Math.cos(t * 5 + 3) * 60, cy + Math.sin(t * 5 + 3) * 20);

  const [ix, iy] = toScreen(cam, ROOF[0], ROOF[1] - 20);
  iris.render(t, IRIS, ix, iy, { rh: 220, hold: 0.5 });
}
register({ stage: st, duration: DURATION, render });
