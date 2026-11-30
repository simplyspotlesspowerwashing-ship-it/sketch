// Ep 4 · The hedge (REJECTED). Upright Pebbles catches your answer and eats it like a sandwich. Then the sign, the door, the meter… not the hedge. Then the screen.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, endCard, hookText, rand } from '../engine/engine.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const GROUND = 1700, EAVE = 1080;
const O = `stroke="${INK}" stroke-width="10" stroke-linejoin="round"`;
// Town Hall close-up (same style as the roof episode) with a biteable sign and door
st.world.appendChild(svgEl(`<svg class="prop" viewBox="-300 0 1700 2400" width="1700" height="2400" style="left:-300px;top:0">
  <defs><mask id="signBite"><rect x="-300" y="0" width="1700" height="2400" fill="#fff"/><g class="sb" fill="#000"></g></mask>
    <mask id="doorBite"><rect x="-300" y="0" width="1700" height="2400" fill="#fff"/><g class="db" fill="#000"></g></mask></defs>
  <rect x="-300" y="0" width="1700" height="2400" fill="#CFE3EE"/>
  <path d="M-300 1400 q500 -160 900 -40 q500 140 800 -60 v900 h-1700z" fill="#B5CFA3"/>
  <rect x="300" y="520" width="250" height="300" fill="#F2EBDD" ${O}/><circle cx="425" cy="650" r="80" fill="#fff" ${O}/><path d="M425 650 v-50 M425 650 h34" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>
  <path d="M425 520 v-170 l150 50 l-150 50" fill="#C23B3B" ${O}/><path d="M140 ${EAVE} L425 780 L1010 ${EAVE}z" fill="#C9B8A0" ${O}/>
  <rect x="190" y="${EAVE}" width="770" height="${GROUND - EAVE}" fill="#F2EBDD" ${O}/>
  ${[250, 400, 650, 800].map((x) => `<rect x="${x}" y="${EAVE + 60}" width="80" height="${GROUND - EAVE - 60}" fill="#fff" ${O}/>`).join('')}
  <rect x="500" y="${GROUND - 330}" width="150" height="330" fill="#2B2420" ${O}/>
  <g mask="url(#doorBite)"><rect x="500" y="${GROUND - 330}" width="150" height="330" fill="#5C3A2A" ${O}/><circle cx="625" cy="${GROUND - 170}" r="10" fill="#E8C55A" stroke="${INK}" stroke-width="5"/></g>
  <g mask="url(#signBite)"><rect x="440" y="${EAVE + 80}" width="270" height="70" rx="10" fill="#3B6FB6" ${O}/><text x="575" y="${EAVE + 130}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="46" fill="#FBF7EE">TOWN HALL</text></g>
  <g class="hedge"><path d="M700 ${GROUND} q-20 -150 60 -170 q40 -60 110 -30 q70 -30 110 30 q70 20 50 170z" fill="#5FA77A" ${O}/><path d="M760 ${GROUND - 120} q20 -20 40 0 M880 ${GROUND - 150} q20 -20 40 0 M820 ${GROUND - 70} q20 -20 40 0" stroke="#3F8F5A" stroke-width="8" fill="none" stroke-linecap="round"/></g>
  <rect x="-300" y="${GROUND}" width="1700" height="700" fill="#CFC6B4" stroke="${INK}" stroke-width="10"/>
</svg>`));
const sb = st.world.querySelector('.sb'), db = st.world.querySelector('.db'), hedge = st.world.querySelector('.hedge');
const addBites = (g, cx, cy, n, r) => { g.innerHTML = Array.from({ length: n }, (_, i) => `<circle class="b" cx="${cx + (i - (n - 1) / 2) * r * 1.05}" cy="${cy + (i % 2) * r * 0.25}" r="${r}"/>`).join(''); return [...g.children]; };
const signBites = addBites(sb, 650, EAVE + 115, 3, 64), doorBites = addBites(db, 575, GROUND - 250, 3, 70).concat(addBites(db, 575, GROUND - 120, 3, 70));
const actors = el('div', 'actors', st.world);
const crumbs = el('div', '', st.world); crumbs.style.cssText = 'position:absolute;z-index:20';
crumbs.innerHTML = Array.from({ length: 10 }, (_, i) => `<div style="position:absolute;width:${16 + (i % 3) * 6}px;height:${14 + (i % 2) * 6}px;border-radius:30%;border:4px solid ${INK};background:${['#3B6FB6', '#FBF7EE', '#5C3A2A', '#FBF7EE'][i % 4]}"></div>`).join('');

const pebbles = await Actor.load(st, 'pebbles', { parent: actors, calm: true, src: '/press/skits/assets/pebbles-upright.svg' });
// the REJECTED card, small, held in his hooves like a sandwich (bites come out of the top)
const sand = svgEl(`<svg class="prop" viewBox="0 0 240 170" width="240" height="170" style="left:0;top:0;z-index:7;transform-origin:50% 50%">
  <defs><mask id="sandBite"><rect width="240" height="170" fill="#fff"/><g class="sw" fill="#000"><circle cx="205" cy="10" r="0"/><circle cx="120" cy="0" r="0"/><circle cx="40" cy="20" r="0"/></g></mask></defs>
  <g mask="url(#sandBite)"><rect x="6" y="6" width="228" height="158" rx="16" fill="#FBF7EE" stroke="${INK}" stroke-width="9"/>
  <path d="M30 40 h120 M30 62 h160 M30 84 h90" stroke="#C9BFAE" stroke-width="9" stroke-linecap="round"/>
  <g transform="translate(130 122) rotate(-12)"><rect x="-90" y="-26" width="180" height="52" rx="8" fill="none" stroke="#C23B3B" stroke-width="7"/><text y="13" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="38" fill="#C23B3B">REJECTED</text></g></g></svg>`);
st.world.appendChild(sand);
const sandBites = [...sand.querySelectorAll('.sw circle')];
const card = gameCard(st, { who: 'pebbles', name: 'COUNCILLOR PEBBLES · GOAT', text: '<i style="color:#6B6257">(Councillor Pebbles is hungry. He would like to eat the hedge outside Town Hall.)</i>', pick: 'no', no: 'Not the hedge', yes: 'Go on then', delay: 0.2 });
const meter = gameMeter(st, { label: 'People', color: '#D9653B', from: 64, to: 49 });
const meterEl = [...st.hud.querySelectorAll('.gmeter')].pop();
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['pebbles', 'randy', 'gerald', 'pip'], next: 'Would <i>you</i> have let him eat the hedge? 👇' });
const endEl = [...st.hud.querySelectorAll('.endcard')].pop();
// the end card has a bite out of it
const bite = ['circle 170px at 1030px 60px', 'circle 130px at 860px -10px', 'circle 120px at 1100px 260px'].map((c) => `radial-gradient(${c}, transparent 99%, #000 100%)`).join(', ');
endEl.style.webkitMaskImage = bite; endEl.style.maskImage = bite; endEl.style.webkitMaskComposite = 'source-in'; endEl.style.maskComposite = 'intersect';
const black = el('div', '', st.hud); Object.assign(black.style, { position: 'absolute', inset: 0, background: INK, opacity: 0 });
st.hud.insertBefore(black, endEl);
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eDots = E('dots', 1.0), eSpark = E('sparkle', 0.9), eBang = E('bang2', 1.1);

const CT = card.T;
const T = { eatCard: CT.fly, cardGone: CT.fly + 0.45, bite1: CT.fly + 0.85, bite2: CT.fly + 1.15, bite3: CT.fly + 1.45, stare: CT.fly + 1.85, sign: CT.fly + 2.55, signBite: CT.fly + 2.9, door: CT.fly + 3.5, doorBite: CT.fly + 3.9, hedge: CT.fly + 4.45, pat: CT.fly + 5.2, meter: CT.fly + 5.75, eatMeter: CT.fly + 6.35, approach: CT.fly + 6.95, chomp: CT.fly + 7.55, end: CT.fly + 7.95 };
const DURATION = T.end + 2.6;
const TEXT = [[0, CT.fly, 'POV: you’re the Mayor of Bad Town'], [T.bite1, T.sign, 'He ate your answer.'], [T.hedge + 0.3, T.meter, 'Not the hedge, though.']];
const PX = 400;
const toScreen = (c, x, y) => [(x - c.x) * c.zoom + 540, (y - c.y) * c.zoom + 960];
const chew = (q, a, b) => within(q, a, b) ? Math.sin((q - a) * 26) * 9 : 0;

function render(t) {
  const q = twos(t);
  const cam = { x: 610, y: 1490, zoom: 1.5, shake: within(t, T.signBite, T.signBite + 0.2) || within(t, T.doorBite, T.doorBite + 0.2) ? 8 : 0 };
  st.camera(t, cam);
  hook.render(t, TEXT);

  // ---- card: normal until the stamp, then Pebbles eats it ----
  if (t < T.eatCard) card.render(t);
  else {
    card.render(T.eatCard - 0.001);
    const k = ease.in(seg(t, T.eatCard, T.cardGone));
    const [mx, my] = toScreen(cam, PX, GROUND - 36 * 6.4);
    tf(card.els.card, `translate(-50%, -50%) translate(${lerp(0, mx - 540, k)}px, ${lerp(0, my - 900, k)}px) rotate(${k * 40}deg) scale(${1 - k})`);
    op(card.els.dim, 1 - seg(t, T.eatCard, T.cardGone)); show(card.els.choices, false); show(card.els.finger, false);
    show(card.els.card, t < T.cardGone); show(card.els.dim, t < T.cardGone);
  }

  // ---- Pebbles (upright) ----
  const S = 6.4;
  let x = PX, y = GROUND, rot = 0, head = 0, lift = 0, s = S, eyes = null, armF = null, armB = null, gait = null, flip = false;
  const munch = (a, b) => within(q, a, b) ? Math.sin((q - a) * 30) * 6 : 0;
  // catch the card, then eat it like a sandwich
  if (within(q, T.eatCard, T.stare)) {
    const up = ease.out(seg(q, T.eatCard + 0.2, T.cardGone + 0.2));
    armF = lerp(0, 118, up); armB = -armF;
    if (q < T.cardGone + 0.3) eyes = 1.15;           // wide: “oh, a snack”
    head = munch(T.bite1, T.bite1 + 0.25) + munch(T.bite2, T.bite2 + 0.25) + munch(T.bite3, T.stare);
    if (q > T.bite3 + 0.15) { const d = ease.inOut(seg(q, T.bite3 + 0.15, T.stare)); armF = lerp(118, 0, d); armB = -armF; }
  }
  if (within(q, T.stare, T.sign)) { eyes = 0.45; head = munch(T.stare, T.stare + 0.3) * 0.5; }
  if (within(q, T.sign, T.door)) { const k = ease.out(seg(q, T.sign, T.signBite)); x = lerp(PX, 600, k); lift = k * 280; rot = k * 10; armF = k * 160; armB = -k * 160;
    if (q > T.signBite + 0.25) { const d = ease.in(seg(q, T.signBite + 0.25, T.door)); lift = lerp(280, 0, d); rot = lerp(10, 0, d); armF = lerp(160, 0, d); armB = -armF; }
    head += chew(q, T.signBite, T.door) * 0.6; }
  if (within(q, T.door, T.hedge)) { const k = ease.inOut(seg(q, T.door, T.doorBite)); x = lerp(600, 560, k); gait = q < T.doorBite ? 'walk' : null; head = chew(q, T.doorBite, T.hedge) * 0.6; }
  if (within(q, T.hedge, T.meter)) {
    const k = ease.inOut(seg(q, T.hedge, T.hedge + 0.5)); x = lerp(560, 700, k); gait = k < 1 ? 'walk' : null;
    eyes = 0.45; head = q < T.hedge + 0.6 ? 0 : 6;               // looks at the hedge… considers it
    if (within(q, T.pat, T.meter)) { armF = -70 + Math.sin((q - T.pat) * 16) * 14; head = 4; }   // two polite pats
  }
  if (within(q, T.meter, T.approach)) { x = 700; head = -5; const k = ease.out(seg(q, T.eatMeter - 0.2, T.eatMeter)); lift = k * 120 * (q < T.eatMeter + 0.3 ? 1 : 1 - seg(q, T.eatMeter + 0.3, T.approach)); armF = k * 150; armB = -armF; head += chew(q, T.eatMeter, T.approach) * 0.6; }
  if (q >= T.approach) { const k = ease.in(seg(q, T.approach, T.chomp)); x = lerp(700, 610, k); y = lerp(GROUND, GROUND + 700, k); s = lerp(S, 26, k); gait = 'walk'; eyes = 0.45; }
  pebbles.set(q, { x, y, s, rot, head, lift, eyes, armF, armB, gait, phase: q * 4, flip, z: 5 });
  // the card in his hooves
  const held = within(q, T.cardGone, T.bite3 + 0.05);
  show(sand, held);
  if (held) {
    const [hx, hy] = [x, y - 36 * s - lift];
    tf(sand, `translate(${hx - 120}px, ${hy - 85}px) scale(${s / 9}) rotate(${head * 0.4}deg)`);
    sandBites.forEach((c, i) => c.setAttribute('r', q >= [T.bite1, T.bite2, T.bite3][i] ? 95 : 0));
  }
  // bites appear
  signBites.forEach((b, i) => b.setAttribute('r', q >= T.signBite + i * 0.06 ? 64 : 0));
  doorBites.forEach((b, i) => b.setAttribute('r', q >= T.doorBite + (i % 3) * 0.06 + (i >= 3 ? 0.2 : 0) ? 70 : 0));
  // crumbs fly on each bite
  const bt = [T.bite1, T.bite2, T.bite3, T.signBite, T.doorBite].filter((a) => q >= a && q < a + 0.6).pop();
  show(crumbs, !!bt);
  if (bt) { const at = bt === T.signBite ? [650, EAVE + 115] : bt === T.doorBite ? [575, GROUND - 200] : [PX, GROUND - 40 * S]; const sc = bt < T.signBite ? 0.5 : 1; [...crumbs.children].forEach((c, i) => { const k = seg(q, bt, bt + 0.6); const a = (i / 10) * Math.PI * 2; tf(c, `translate(${at[0] + Math.cos(a) * 200 * k * sc}px, ${at[1] + Math.sin(a) * 120 * k * sc + k * k * 300}px) rotate(${k * 300}deg) scale(${sc + 0.3})`); op(c, 1 - k); }); }

  // ---- the meter appears… and gets eaten ----
  meter.render(t, T.meter, T.eatMeter + 0.4);
  if (t >= T.eatMeter - 0.1 && t < T.eatMeter + 0.4) { const k = ease.in(seg(t, T.eatMeter - 0.1, T.eatMeter + 0.3)); const [mx, my] = toScreen(cam, 700, GROUND - 38 * S - 120); tf(meterEl, `translateX(-50%) translate(${(mx - 540) * k}px, ${(my - 1260) * k}px) rotate(${k * 30}deg) scale(${1 - k})`); }

  // ---- chomp: black, then the bitten end card ----
  op(black, t >= T.chomp ? 1 : 0);
  { const [ex, ey] = toScreen(cam, PX + 60, GROUND - 92 * S); eDots.render(t, T.stare + 0.3, T.sign, ex, ey, { jiggle: false }); }
  { const [ex, ey] = toScreen(cam, 860, GROUND - 200); eSpark.render(t, T.hedge + 0.5, T.pat, ex, ey); }
  eBang.render(t, T.approach, T.chomp, 820, 420);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
