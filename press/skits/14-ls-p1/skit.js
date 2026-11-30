// THE LAST SLICE · 1/5 — "Wrong Customer" (~13s, silent for trending audio)
// Story: Randy has waited ages for his pizza. Pinchy walks sideways, so he delivers it to Gerald.
// Randy charges; the Goose Union blocks him. Gerald opens the box — and a seagull steals it from above.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, irisOut, endCard, hookText, seriesSticker, attach } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';

const st = new Stage();
const GROUND = 1500, U = 4.6;
const town = makeTown(st, { u: U, ox: 540 - 211 * U, oy: GROUND - 150 * U });
const actors = el('div', 'actors', st.world);
const SVGNS = 'http://www.w3.org/2000/svg';

// ---------- props ----------
const BOX = (open) => `<svg class="prop" viewBox="-80 -${open ? 110 : 40} 160 ${open ? 150 : 80}" width="160" height="${open ? 150 : 80}" style="left:0;top:0;overflow:visible">
  ${open ? `<path d="M-50 -20 l20 -80 h120 l-20 80z" fill="#E8D2A6" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-70 10 l20 -30 h120 l-20 30z" fill="#3A322C" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  <ellipse cx="0" cy="-5" rx="52" ry="13" fill="#E8A54B" stroke="${INK}" stroke-width="5"/><ellipse cx="0" cy="-6" rx="42" ry="9" fill="#F2C14E"/>
  <circle cx="-18" cy="-6" r="5" fill="#C23B3B"/><circle cx="10" cy="-9" r="5" fill="#C23B3B"/><circle cx="24" cy="-3" r="4" fill="#C23B3B"/>` :
  `<path d="M-70 10 l20 -30 h120 l-20 30z" fill="#E8D2A6" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`}
  <path d="M-70 10 h120 l20 -30 v18 l-20 30 h-120z" fill="#D9BE8A" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  ${open ? '' : `<text x="2" y="-1" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="20" fill="#C23B3B" transform="skewX(-30)">PIZZA</text>`}</svg>`;
const box = svgEl(BOX(false)); st.world.appendChild(box); box.style.zIndex = 20; box.style.transformOrigin = '80px 40px';
const boxOpen = svgEl(BOX(true)); st.world.appendChild(boxOpen); boxOpen.style.zIndex = 20; boxOpen.style.transformOrigin = '80px 110px';
const shadow = svgEl(`<svg class="prop" viewBox="-200 -40 400 80" width="400" height="80" style="left:0;top:0;overflow:visible"><ellipse rx="180" ry="26" fill="${INK}" opacity=".28"/></svg>`);
st.world.appendChild(shadow); shadow.style.zIndex = 15;
const dust = el('div', '', st.world); dust.style.cssText = 'position:absolute;z-index:21';
dust.innerHTML = Array.from({ length: 5 }, (_, i) => `<div style="position:absolute;width:${50 + i * 10}px;height:${40 + i * 8}px;border-radius:50%;background:#E6DBC6;border:6px solid ${INK}"></div>`).join('');
const feather = svgEl(`<svg class="prop" viewBox="-40 -100 80 200" width="80" height="200" style="left:0;top:0;overflow:visible"><path d="M0 90 q-30 -80 0 -180 q30 100 0 180z" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><path d="M0 90 v-170" stroke="${INK}" stroke-width="4"/></svg>`);
st.world.appendChild(feather); feather.style.zIndex = 25;

// ---------- cast ----------
const C = (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const randy = await C('randy', { mouth: { in: '.head > g', x: 0, y: 11.5, rx: 3.6, ry: 3.2, sw: 2.2, hide: 'path[d="M-5 10 q5 5 10 0"]' } });
// Randy's napkin bib (he's ready to eat)
{ const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<path d="M-9 -36 h18 l-9 15z" fill="#FBF7EE" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/><path d="M-5 -33 l3 4 M1 -33 l3 4" stroke="#C23B3B" stroke-width="1.2"/>`; randy.p.figure.insertBefore(g, randy.p.legF); }
const pinchy = await C('pinchy');
const gerald = await C('gerald');
const geese = await Promise.all([0, 1, 2, 3].map(() => C('gerald')));
const lorraine = await C('lorraine');
// spread wings for flight, drawn in her style
const wings = document.createElementNS(SVGNS, 'g');
wings.innerHTML = `<g class="wl"><path d="M-2 -20 q-20 -26 -36 -24 q14 6 18 14 q-14 -4 -22 0 q14 6 20 14z" fill="#B8C2CC" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></g>`;
lorraine.p.figure.insertBefore(wings, lorraine.p.figure.firstChild);
const wl = wings.querySelector('.wl'); wl.style.transformBox = 'fill-box'; wl.style.transformOrigin = '100% 100%';
const wings2 = document.createElementNS(SVGNS, 'g');
wings2.innerHTML = `<g class="wr"><path d="M2 -20 q-14 -30 -30 -30 q12 6 14 14 q-12 -2 -18 2 q12 6 16 14z" fill="#CFD7DE" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></g>`;
lorraine.p.figure.appendChild(wings2);
const wr = wings2.querySelector('.wr'); wr.style.transformBox = 'fill-box'; wr.style.transformOrigin = '100% 100%';

const E = (k, s) => new Emote(st.hud, k, { size: s });
const eBang = E('bang', 1.1), eBang2 = E('bang2', 1.1), eSpark = E('sparkle', 0.9), eAnger = E('anger', 1.0), eSweat = E('sweat', 1.0), eLines = E('lines', 1.0), eQ = E('question', 1.0), eDots = E('dots', 0.9);
const hook = hookText(st, { y: 330 });
const sticker = seriesSticker(st, 'THE LAST SLICE · 1/5');
const iris = irisOut(st, '');
const end = endCard(st, { cast: ['randy', 'pinchy', 'gerald', 'lorraine'], next: 'Part 2 tomorrow →' });

// ---------- timing ----------
const T = {
  pinIn: 0.5, pinPass: 1.55, drop: 2.55, pinOut: 3.0,
  gLook: 3.0, gGrab: 3.55, charge: 4.0, honk: 4.3, wall: 4.35, skid: 4.65, back: 5.4, flee: 5.75,
  setDown: 6.8, open: 7.2, shadow: 7.7, swoop: 8.05, gone: 8.55, stare: 8.8, iris: 9.6, end: 10.9,
};
const DURATION = T.end + 2.4;
const TEXT = [
  [0, 1.5, 'Randy has waited <b>45 minutes</b> for his pizza.'],
  [2.6, 3.9, 'Wrong customer.'],
  [4.35, 5.6, 'Gerald is in a union.'],
];

// positions
const RX = 300, GX = 880, RS = 7.6, PS = 7.0, GS = 7.0;
const toScreen = (c, x, y) => [(x - c.x) * c.zoom + 540, (y - c.y) * c.zoom + 960];

function render(t) {
  const q = twos(t);
  const cam = { x: 580, y: 1180, zoom: 1.3, shake: within(t, T.skid, T.skid + 0.25) ? 8 : 0 };
  // gentle push-in on Gerald for the theft
  if (t >= T.setDown) { const k = ease.inOut(seg(t, T.setDown, T.open + 0.4)); cam.x = lerp(580, 760, k); cam.zoom = lerp(1.3, 1.6, k); cam.y = lerp(1180, 1200, k); }
  st.camera(t, cam);
  town.render(t, { color: '#CFE3EE', sunXY: [880, 240], hours: 19 });
  hook.render(t, TEXT);
  sticker.render(t, T.iris);

  // ---- Randy: impatient, perks up, charges, skids, backs off, flees; comes back to peek at the end ----
  let r = { x: RX, y: GROUND, s: RS, flip: false };
  if (q < T.pinIn + 0.6) {
    // tapping his foot, checking the road
    r.legF = Math.max(0, Math.sin(q * 14)) * -18; r.head = Math.floor(q * 1.4) % 2 ? -6 : 6;
  } else if (q < T.charge) {
    const tk = take(q, T.pinIn + 0.75, 0.8);
    r = { ...r, sx: tk.sx, sy: tk.sy, lift: tk.lift * 2, armF: q < T.pinPass + 0.3 ? -165 + Math.sin(q * 20) * 14 : -20, armB: q < T.pinPass + 0.3 ? -150 : 0,
      eyes: q > T.pinPass + 0.35 && q < T.drop + 0.5 ? 1.25 : null, head: q > T.pinPass ? 4 : 0 };
  } else if (q < T.back) {
    // anticipation crouch, then the dash, then a skid stop nose-to-beak with the geese
    const crouch = seg(q, T.charge, T.charge + 0.12);
    const p = travel(q, [[T.charge + 0.12, RX, GROUND], [T.skid, 470, GROUND]]);
    const skidding = q >= T.skid - 0.05;
    r = { ...r, x: p.x, gait: p.moving && !skidding ? 'run' : null, phase: stridePhase(randy, p.dist, RS, 1.3), amp: 1.3,
      rot: skidding ? -16 * Math.exp(-(q - T.skid) * 4) : q < T.charge + 0.12 ? -6 * crouch : 9, sy: q < T.charge + 0.12 ? 1 - crouch * 0.08 : 1,
      legF: skidding ? 30 : null, legB: skidding ? 30 : null, armF: skidding ? -120 : null, eyes: skidding ? 1.3 : null };
  } else if (q < T.flee) {
    // backs away slowly (feet planted: phase follows the distance)
    const p = travel(q, [[T.back, 470, GROUND], [T.flee, 430, GROUND]]);
    r = { ...r, x: p.x, gait: 'walk', phase: -stridePhase(randy, p.dist, RS, 0.6), amp: 0.6, armF: -60, armB: -50, eyes: 1.25 };
  } else {
    const p = travel(q, [[T.flee, 430, GROUND], [T.flee + 0.7, -320, GROUND]]);
    r = { ...r, x: p.x, flip: true, gait: p.moving ? 'run' : null, phase: stridePhase(randy, p.dist, RS, 1.4), amp: 1.4,
      rot: -9, armF: -165 + Math.sin(q * 30) * 15, armB: -150, hidden: q > T.flee + 0.75 };
  }
  randy.set(q, { ...r, z: 6 });

  // ---- Pinchy: scuttles in sideways with the box overhead, straight past Randy, drops it on Gerald ----
  const pp = travel(q, [[T.pinIn, -250, GROUND], [T.drop, GX - 150, GROUND], [T.pinOut, GX - 150, GROUND], [T.pinOut + 0.7, -300, GROUND]]);
  const carrying = q < T.drop;
  pinchy.set(q, { x: pp.x, y: GROUND, s: PS, gait: pp.moving ? 'scuttle' : null, phase: stridePhase(pinchy, pp.dist, PS, 0.8) * 1.6, amp: 0.8, flip: false,
    hidden: q < T.pinIn || q > T.pinOut + 0.7, head: within(q, T.drop, T.pinOut) ? -8 : 0, z: 7 });

  // ---- Gerald ----
  const gTk = take(q, T.honk, 0.9);
  const gFaceLeft = q >= T.gLook;
  const g = { x: GX, y: GROUND, s: GS, flip: gFaceLeft, head: within(q, T.gGrab - 0.15, T.gGrab + 0.1) ? 32 : within(q, T.setDown, T.open + 0.3) ? 24 : 0,
    sx: gTk.sx, sy: gTk.sy, wingRot: within(q, T.honk, T.honk + 0.5) ? -50 : null, z: 5 };
  if (q >= T.swoop && q < T.gone + 0.3) { g.head = -30; g.eyes = 1.3; }
  gerald.set(q, g);
  // the Goose Union steps in front of him
  geese.forEach((a, i) => {
    const gx0 = 1350 + i * 60, gx1 = 700 + i * 40;
    const p = travel(q, [[T.wall + i * 0.04, gx0, GROUND], [T.wall + 0.3 + i * 0.04, gx1, GROUND], [T.flee + 0.05, gx1, GROUND], [T.flee + 0.95, -300 - i * 80, GROUND]]);
    const hiss = within(q, T.skid, T.flee) ? 1 : 0;
    a.set(q, { x: p.x, y: GROUND + 24 + (i % 2) * 22, s: GS * 0.92, flip: true, gait: p.moving ? 'waddle' : null, phase: stridePhase(a, p.dist, GS, 1.3), amp: 1.3,
      head: hiss * (14 + Math.sin(q * 30 + i) * 4), rot: hiss * -6, wingRot: hiss ? -45 : null, hidden: q < T.wall + i * 0.04 || q > T.flee + 0.95, z: 8 + i });
  });

  // ---- the box ----
  let b = null, bOpen = false, bRot = 0;
  if (carrying && q >= T.pinIn) { const [bx, by] = attach(pinchy, { x: pp.x, y: GROUND, s: PS, flip: false }, 0, -86); b = [bx, by + Math.sin(q * 20) * 4]; }
  else if (q < T.gGrab) { const k = seg(q, T.drop, T.drop + 0.25); b = [lerp(GX - 150, GX - 120, k), lerp(GROUND - 600, GROUND - 40, ease.in(k))]; bRot = (1 - k) * -30; }
  else if (q < T.setDown) { const [bx, by] = attach(gerald, g, 24, -44); b = [bx, by]; bRot = -8; }
  else if (q < T.swoop) { b = [GX - 190, GROUND - 30]; bOpen = q >= T.open; }
  else if (q < T.gone + 0.6) { const k = seg(q, T.swoop, T.gone + 0.6); b = [lerp(GX - 190, -300, ease.in(k)), lerp(GROUND - 30, GROUND - 1300, ease.in(k))]; bOpen = true; bRot = -k * 40; }
  show(box, !!b && !bOpen); show(boxOpen, !!b && bOpen);
  if (b) { const el2 = bOpen ? boxOpen : box; const sc = 1.25 * (bOpen ? spring(t, T.open, { f: 3, d: 9 }) * 0.1 + 0.9 : 1); tf(el2, `translate(${b[0] - 80}px, ${b[1] - (bOpen ? 110 : 40)}px) rotate(${bRot}deg) scale(${sc})`); }

  // ---- the swoop: shadow first, then Lorraine dives, grabs, climbs away ----
  const shK = seg(q, T.shadow, T.swoop + 0.1);
  show(shadow, within(q, T.shadow, T.swoop + 0.1));
  tf(shadow, `translate(${lerp(1500, GX - 190, ease.out(shK)) - 200}px, ${GROUND - 40}px) scale(${lerp(1.6, 0.9, shK)}, 1)`);
  let lo = null;
  if (q >= T.swoop - 0.3 && q < T.gone + 0.6) {
    const k1 = seg(q, T.swoop - 0.3, T.swoop), k2 = seg(q, T.swoop, T.gone + 0.6);
    lo = q < T.swoop ? [lerp(1500, GX - 190, ease.out(k1)), lerp(GROUND - 1400, GROUND - 60, ease.in(k1))] : [lerp(GX - 190, -300, ease.in(k2)), lerp(GROUND - 60, GROUND - 1300, ease.in(k2))];
  }
  lorraine.set(q, { x: lo ? lo[0] : -999, y: lo ? lo[1] : 0, s: 6.2, flip: true, hidden: !lo, legF: -60, legB: -60, rot: q < T.swoop ? -24 : 18, z: 12 });
  const flap = Math.sin(q * 34) * 40;
  tf(wl, `rotate(${flap}deg)`); tf(wr, `rotate(${-flap * 0.8}deg)`);
  // a feather drifts down onto Gerald
  const fk = seg(t, T.gone - 0.2, T.iris);
  show(feather, t >= T.gone - 0.2 && t < T.iris + 1.3);
  tf(feather, `translate(${GX - 60 + Math.sin(fk * 7) * 50}px, ${lerp(GROUND - 1100, GROUND - 700, ease.out(fk)) - 100}px) rotate(${Math.sin(fk * 7) * 40 + 60}deg)`);

  // ---- dust on the skid ----
  show(dust, within(t, T.skid - 0.05, T.skid + 0.6));
  [...dust.children].forEach((d, i) => { const k = seg(t, T.skid - 0.05, T.skid + 0.6); tf(d, `translate(${600 - i * 40 - k * 80}px, ${GROUND - 40 - k * 40 - (i % 2) * 16}px) scale(${0.5 + k})`); op(d, 1 - k); });

  // ---- emotes (screen space) ----
  const S = (x, y) => toScreen(cam, x, y);
  const [ra, rb] = S(RX + 40, GROUND - 860);
  eBang.render(t, T.pinIn + 0.75, T.pinPass + 0.2, ra, rb);
  eQ.render(t, T.drop + 0.1, T.charge, ra + 10, rb);
  const [ga, gb] = S(GX - 20, GROUND - 780);
  eSpark.render(t, T.gLook + 0.15, T.gGrab, ga, gb);
  const [sa, sb] = S(470, GROUND - 860);
  eSweat.render(t, T.skid + 0.1, T.flee, sa - 60, sb);
  eLines.render(t, T.charge + 0.12, T.skid, sa - 300, sb + 300);
  const [ha, hb] = S(GX - 40, GROUND - 800);
  eBang2.render(t, T.swoop, T.gone + 0.3, ha, hb);
  eDots.render(t, T.stare, T.iris + 0.3, ha + 20, hb);

  const [ix, iy] = S(GX - 10, GROUND - 330);
  iris.render(t, T.iris, ix, iy, { rh: 260, hold: 0.35 });
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
