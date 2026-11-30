// THE LAST SLICE · 2/5 — "The Roof" (~13s, silent for trending audio)
// Story: Lorraine is eating Randy's pizza on the Town Hall roof. He can't reach, so he uses the lamppost
// as a catapult, lands on the roof, wins a tug-of-war… and gets carried off over Bad Town.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, irisOut, endCard, hookText, seriesSticker, attach, Shots } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';

const st = new Stage();
const shots = new Shots(st);
const LR = shots.layer('roof'), LS = shots.layer('sky');
const SVGNS = 'http://www.w3.org/2000/svg';
const GROUND = 1700, EAVE = 1080, POLE_X = 270, POLE_H = 760;

// ---------- the roof scene: a close-up of Town Hall in the game's style ----------
const O = `stroke="${INK}" stroke-width="10" stroke-linejoin="round"`;
LR.appendChild(svgEl(`<svg class="prop" viewBox="-300 0 1700 2200" width="1700" height="2200" style="left:-300px;top:0">
  <rect x="-300" y="0" width="1700" height="2200" fill="#CFE3EE"/>
  <path d="M-300 1400 q500 -160 900 -40 q500 140 800 -60 v900 h-1700z" fill="#B5CFA3"/>
  <rect x="300" y="520" width="250" height="300" fill="#F2EBDD" ${O}/>
  <circle cx="425" cy="650" r="80" fill="#fff" ${O}/><path d="M425 650 v-50 M425 650 h34" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>
  <path d="M425 520 v-170 l150 50 l-150 50" fill="#C23B3B" ${O}/>
  <path d="M140 ${EAVE} L425 780 L1010 ${EAVE}z" fill="#C9B8A0" ${O}/>
  <rect x="190" y="${EAVE}" width="770" height="${GROUND - EAVE}" fill="#F2EBDD" ${O}/>
  ${[250, 400, 650, 800].map((x) => `<rect x="${x}" y="${EAVE + 60}" width="80" height="${GROUND - EAVE - 60}" fill="#fff" ${O}/>`).join('')}
  <rect x="500" y="${GROUND - 330}" width="150" height="330" fill="#5C3A2A" ${O}/>
  <rect x="440" y="${EAVE + 80}" width="270" height="70" rx="10" fill="#3B6FB6" ${O}/><text x="575" y="${EAVE + 130}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="46" fill="#FBF7EE">TOWN HALL</text>
  <rect x="-300" y="${GROUND}" width="1700" height="500" fill="#CFC6B4" stroke="${INK}" stroke-width="10"/>
</svg>`));
const pole = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <path class="pp" d="" stroke="${INK}" stroke-width="28" fill="none" stroke-linecap="round"/><path class="pp2" d="" stroke="#5E5648" stroke-width="15" fill="none" stroke-linecap="round"/>
  <g class="lamp"><path d="M-44 0 h88 l-13 36 h-62z" fill="#F7D774" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><rect x="-54" y="-18" width="108" height="20" rx="6" fill="#5E5648" stroke="${INK}" stroke-width="7"/></g></svg>`);
LR.appendChild(pole); pole.style.zIndex = 3;
const pp = pole.querySelector('.pp'), pp2 = pole.querySelector('.pp2'), lamp = pole.querySelector('.lamp');
const roofActors = el('div', 'ra', LR);

// pizza box (open on the roof; closed when it's being fought over / carried)
const BOX = (open) => `<svg class="prop" viewBox="-80 -${open ? 110 : 40} 160 ${open ? 150 : 80}" width="160" height="${open ? 150 : 80}" style="left:0;top:0;overflow:visible">
  ${open ? `<path d="M-50 -20 l20 -80 h120 l-20 80z" fill="#E8D2A6" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-70 10 l20 -30 h120 l-20 30z" fill="#3A322C" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  <ellipse cx="0" cy="-5" rx="52" ry="13" fill="#E8A54B" stroke="${INK}" stroke-width="5"/><ellipse cx="0" cy="-6" rx="42" ry="9" fill="#F2C14E"/><circle cx="-18" cy="-6" r="5" fill="#C23B3B"/><circle cx="10" cy="-9" r="5" fill="#C23B3B"/>`
  : `<path d="M-70 10 l20 -30 h120 l-20 30z" fill="#E8D2A6" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`}
  <path d="M-70 10 h120 l20 -30 v18 l-20 30 h-120z" fill="#D9BE8A" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  ${open ? '' : `<text x="2" y="-1" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="20" fill="#C23B3B" transform="skewX(-30)">PIZZA</text>`}</svg>`;
const boxO = svgEl(BOX(true)); LR.appendChild(boxO); boxO.style.zIndex = 9;
const boxC = svgEl(BOX(false)); LR.appendChild(boxC); boxC.style.zIndex = 9;
const feather = svgEl(`<svg class="prop" viewBox="-40 -100 80 200" width="80" height="200" style="left:0;top:0;overflow:visible"><path d="M0 90 q-30 -80 0 -180 q30 100 0 180z" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><path d="M0 90 v-170" stroke="${INK}" stroke-width="4"/></svg>`);
LR.appendChild(feather); feather.style.zIndex = 20;

// ---------- the sky shot: tiny figures over Bad Town ----------
const town = makeTown(st, { u: 2.6, ox: 540 - 211 * 2.6, oy: 1500 - 150 * 2.6 });
LS.appendChild(town.el);
const skyActors = el('div', 'sa', LS);
const boxSky = svgEl(BOX(false)); LS.appendChild(boxSky); boxSky.style.zIndex = 9;

// ---------- cast ----------
const C = (id, parent, o = {}) => Actor.load(st, id, { parent, calm: true, ...o });
const randy = await C('randy', roofActors);
const lorraine = await C('lorraine', roofActors);
const randy2 = await C('randy', skyActors);
const lorraine2 = await C('lorraine', skyActors);
for (const R of [randy, randy2]) { const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<path d="M-9 -36 h18 l-9 15z" fill="#FBF7EE" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/><path d="M-5 -33 l3 4 M1 -33 l3 4" stroke="#C23B3B" stroke-width="1.2"/>`; R.p.figure.insertBefore(g, R.p.legF); }
function addWings(L) {
  const back = document.createElementNS(SVGNS, 'g'); back.innerHTML = `<path d="M-2 -20 q-20 -26 -36 -24 q14 6 18 14 q-14 -4 -22 0 q14 6 20 14z" fill="#B8C2CC" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const front = document.createElementNS(SVGNS, 'g'); front.innerHTML = `<path d="M2 -20 q-14 -30 -30 -30 q12 6 14 14 q-12 -2 -18 2 q12 6 16 14z" fill="#CFD7DE" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
  L.p.figure.insertBefore(back, L.p.figure.firstChild); L.p.figure.appendChild(front);
  for (const w of [back, front]) { w.style.transformBox = 'fill-box'; w.style.transformOrigin = '100% 100%'; }
  return [back, front];
}
const [w1b, w1f] = addWings(lorraine), [w2b, w2f] = addWings(lorraine2);

const E = (k, s) => new Emote(st.hud, k, { size: s });
const eIdea = E('sparkle', 1.0), eAnger = E('anger', 1.0), eBang = E('bang2', 1.1), eSweat = E('sweat', 0.9), eLines = E('lines', 1.0), eHeart = E('heart', 0.6), eDots = E('dots', 0.9);
const hook = hookText(st, { y: 1470 });
const sticker = seriesSticker(st, 'THE LAST SLICE · 2/5');
const iris = irisOut(st, '');
const end = endCard(st, { cast: ['randy', 'lorraine', 'gerald', 'finn'], next: 'Part 3 tomorrow →' });

// ---------- timing ----------
const T = { runIn: 0.15, stop: 0.9, hop1: 1.1, hop2: 1.6, idea: 2.15, toPole: 2.45, climb: 2.65, top: 3.5, lean: 3.6, fling: 4.25, land: 4.85,
  face: 5.05, grab: 5.4, tug: 5.55, takeoff: 6.75, out: 8.0, sky: 8.5, iris: 9.7, end: 11.0 };
const DURATION = T.end + 2.4;
const TEXT = [[0, 1.9, 'The thief took it to the <b>roof</b>.'], [8.55, 9.7, 'Randy is not good with heights.']];
const RS = 6.4, LS_ = 5.6, BOX_X = 890;

function poleTop(t) {
  let bx = 0, by = 0;
  if (t >= T.lean && t < T.fling) { const k = ease.inOut(seg(t, T.lean, T.fling)); bx = -170 * k; by = 90 * k; }
  if (t >= T.fling) { const r = ring(t, T.fling, { f: 2.3, d: 4.5 }); const k = seg(t, T.fling, T.fling + 0.12); bx = lerp(-170, 260, ease.out(k)) * (t < T.fling + 0.12 ? 1 : 0) + (t >= T.fling + 0.12 ? 260 * r : 0); by = 80 * (1 - k) + (t >= T.fling + 0.12 ? 60 * Math.abs(r) : 0); }
  return [POLE_X + bx, GROUND - POLE_H + by];
}
const toScreen = (c, x, y) => [(x - c.x) * c.zoom + 540, (y - c.y) * c.zoom + 960];

function render(t) {
  const q = twos(t);
  const sh = shots.pick(t, [[0, 'roof'], [T.sky, 'sky']]);
  let cam = { x: 540, y: 1250, zoom: 1.0 };
  if (sh.name === 'roof') {
    // follow the action up to the roof
    const up = ease.inOut(seg(t, T.top - 0.4, T.land));
    cam = { x: lerp(500, 640, up), y: lerp(1420, 1170, up), zoom: lerp(1.22, 1.38, up), shake: within(t, T.land, T.land + 0.25) ? 9 : 0 };
    if (t >= T.takeoff) { const k = ease.inOut(seg(t, T.takeoff, T.out)); cam.y = lerp(1170, 820, k); }
  } else cam = { x: 540, y: 1100, zoom: 1.0 };
  st.camera(t, cam);
  town.render(t, { color: '#CFE3EE', sunXY: [880, 260], hours: 19.3 });
  hook.render(t, TEXT);
  sticker.render(t, T.iris);

  // lamppost
  const [tx, ty] = poleTop(q);
  const d = `M${POLE_X} ${GROUND} Q${POLE_X} ${GROUND - POLE_H * 0.55} ${tx} ${ty}`;
  pp.setAttribute('d', d); pp2.setAttribute('d', d);
  lamp.setAttribute('transform', `translate(${tx} ${ty}) rotate(${Math.atan2(tx - POLE_X, GROUND - POLE_H * 0.55 - ty) * 180 / Math.PI})`);

  // ---- Randy (roof shot) ----
  let r = { x: 0, y: GROUND, s: RS, flip: false, hidden: false };
  if (q < T.stop) {
    const p = travel(q, [[T.runIn, -250, GROUND], [T.stop, 520, GROUND]]);
    r = { ...r, x: p.x, gait: 'run', phase: stridePhase(randy, p.dist, RS, 1.3), amp: 1.3, rot: 8 };
  } else if (q < T.toPole) {
    // looks up, jumps twice: nowhere near
    const h1 = within(q, T.hop1, T.hop1 + 0.36) ? Math.sin(Math.PI * seg(q, T.hop1, T.hop1 + 0.36)) * 150 : 0;
    const h2 = within(q, T.hop2, T.hop2 + 0.36) ? Math.sin(Math.PI * seg(q, T.hop2, T.hop2 + 0.36)) * 170 : 0;
    r = { ...r, x: 520, lift: h1 + h2, head: q < T.idea ? -28 : 0, armF: h1 + h2 > 0 ? -175 : -30, armB: h1 + h2 > 0 ? -165 : 0, flip: q >= T.idea };
  } else if (q < T.fling) {
    // jump onto the pole, climb hand over hand, pull it back like a catapult
    const k = seg(q, T.climb, T.top);
    let x = q < T.climb ? lerp(520, POLE_X + 60, ease.out(seg(q, T.toPole, T.climb))) : POLE_X + 60;
    let y = q < T.climb ? GROUND - Math.sin(Math.PI * seg(q, T.toPole, T.climb)) * 120 : lerp(GROUND - 40, GROUND - POLE_H + 380, k);
    if (q >= T.lean) { const [px, py] = poleTop(q); x = px + 60; y = py + 380; }
    const ph = k * 8 * Math.PI;
    r = { ...r, x, y, flip: true, armF: -168 + Math.sin(ph) * 16, armB: -152 - Math.sin(ph) * 16, legF: Math.sin(ph) * 22, legB: -Math.sin(ph) * 22, head: -10, rot: q >= T.lean ? -14 * seg(q, T.lean, T.fling) : 0 };
  } else if (q < T.land) {
    const k = seg(q, T.fling, T.land);
    r = { ...r, x: lerp(POLE_X + 60, 640, ease.out(k)), y: lerp(GROUND - POLE_H + 380, EAVE, k) - Math.sin(Math.PI * k) * 360, flip: false, rot: k * 360, armF: -170, armB: -160 };
  } else if (q < T.takeoff) {
    // on the roof: a stand-off, then the tug-of-war
    const tk = take(q, T.land, 1.2);
    const tug = q >= T.tug ? Math.sin((q - T.tug) * 9) : 0;
    r = { ...r, x: 640 - tug * 14, y: EAVE, flip: false, sx: tk.sx, sy: tk.sy, rot: q >= T.tug ? -10 + tug * 6 : 0, armF: q >= T.grab ? -95 : q >= T.face ? -80 : null, armB: q >= T.grab ? -90 : null, eyes: within(q, T.land, T.face) ? 0.15 : null };
  } else {
    // dangling from the box as Lorraine takes off
    const k = seg(q, T.takeoff, T.out);
    const bx = lerp(760, 1250, ease.in(k)), by = lerp(EAVE - 160, EAVE - 1500, ease.in(k));
    r = { ...r, x: bx - 10, y: by + 49 * RS + 20, flip: false, armF: -178, armB: -172, legF: Math.sin(q * 30) * 30, legB: -Math.sin(q * 30) * 30, rot: Math.sin(q * 5) * 6, eyes: 1.3, hidden: q >= T.out };
  }
  randy.set(q, { ...r, z: 6 });

  // ---- Lorraine (roof shot) ----
  let L = { x: 930, y: EAVE, s: LS_, flip: true, z: 5 };
  if (q < T.land) { L.head = 14 + Math.max(0, Math.sin(q * 9)) * 12; } // pecking at the pizza
  else if (q < T.takeoff) { const tug = q >= T.tug ? Math.sin((q - T.tug) * 9) : 0; L = { ...L, x: 930 - tug * 14, rot: q >= T.tug ? 10 + tug * 6 : 0, head: q < T.grab ? -4 : 6 }; }
  else { const k = seg(q, T.takeoff, T.out); L = { ...L, x: lerp(930, 1420, ease.in(k)), y: lerp(EAVE, EAVE - 1700, ease.in(k)), legF: -60, legB: -60, rot: 16, hidden: q >= T.out }; }
  lorraine.set(q, L);
  const flying = q >= T.takeoff - 0.15;
  const fl = flying ? Math.sin(q * 32) * 42 : 0;
  op(w1b, flying ? 1 : 0); op(w1f, flying ? 1 : 0); tf(w1b, `rotate(${fl}deg)`); tf(w1f, `rotate(${-fl * 0.8}deg)`);

  // ---- the box ----
  const open = q < T.grab;
  show(boxO, open); show(boxC, !open && q < T.out);
  if (open) tf(boxO, `translate(${BOX_X - 80 - 60}px, ${EAVE - 110}px) scale(1.15)`);
  else if (q < T.takeoff) { const tug = q >= T.tug ? Math.sin((q - T.tug) * 9) : 0; tf(boxC, `translate(${790 - 80 - tug * 14}px, ${EAVE - 230 - 40}px) rotate(${tug * 8}deg) scale(1.2)`); }
  else { const k = seg(q, T.takeoff, T.out); tf(boxC, `translate(${lerp(760, 1250, ease.in(k)) - 80}px, ${lerp(EAVE - 160, EAVE - 1500, ease.in(k)) - 40}px) rotate(${10 + Math.sin(q * 6) * 6}deg) scale(1.2)`); }
  const fk = seg(t, T.takeoff + 0.2, T.sky);
  show(feather, within(t, T.takeoff + 0.2, T.sky));
  tf(feather, `translate(${880 + Math.sin(fk * 7) * 50 - 40}px, ${lerp(EAVE - 700, EAVE - 220, fk) - 100}px) rotate(${Math.sin(fk * 7) * 40 + 60}deg)`);

  // ---- the sky shot ----
  if (sh.name === 'sky') {
    const k = seg(t, T.sky, T.iris + 1.2);
    const bx = lerp(-150, 700, k), by = 820 + Math.sin(k * 6) * 40;
    tf(boxSky, `translate(${bx - 80}px, ${by - 40}px) rotate(${Math.sin(t * 5) * 8}deg) scale(0.6)`);
    lorraine2.set(q, { x: bx + 40, y: by - 18, s: 3, flip: false, legF: -60, legB: -60, rot: -6, z: 5 });
    const f2 = Math.sin(q * 30) * 42; tf(w2b, `rotate(${f2}deg)`); tf(w2f, `rotate(${-f2 * 0.8}deg)`);
    randy2.set(q, { x: bx - 6, y: by + 22 + 49 * 3.2, s: 3.2, armF: -178, armB: -172, legF: Math.sin(q * 30) * 30, legB: -Math.sin(q * 30) * 30, rot: Math.sin(q * 4) * 10, z: 4 });
  }

  // emotes
  const S = (x, y) => toScreen(cam, x, y);
  const [a1, b1] = S(520, GROUND - 720); eIdea.render(t, T.idea, T.toPole + 0.1, a1, b1);
  const [a2, b2] = S(560, EAVE - 700); eAnger.render(t, T.face, T.grab + 0.1, a2, b2);
  const [a3, b3] = S(780, EAVE - 650); eBang.render(t, T.takeoff - 0.05, T.takeoff + 0.5, a3, b3);
  const [a4, b4] = S(350, GROUND - 900); eLines.render(t, T.fling, T.fling + 0.35, a4, b4);
  const [a5, b5] = S(1000, EAVE - 560); eHeart.render(t, 0.4, T.land, a5, b5);

  { const k = seg(t, T.sky, T.iris + 1.2);
    const [ix, iy] = toScreen(cam, lerp(-150, 700, k), 820 + Math.sin(k * 6) * 40 + 120);
    iris.render(t, T.iris, ix, iy, { rh: 240, hold: 0.35 }); }
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
