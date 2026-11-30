// Ep 4 (remake) · The hedge (REJECTED). Pebbles eats your answer. Then the sign, the door, the meter… not the hedge. Then the screen.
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
const signBites = addBites(sb, 650, EAVE + 115, 3, 52), doorBites = addBites(db, 575, GROUND - 250, 3, 70).concat(addBites(db, 575, GROUND - 120, 3, 70));
const actors = el('div', 'actors', st.world);
const crumbs = el('div', '', st.world); crumbs.style.cssText = 'position:absolute;z-index:20';
crumbs.innerHTML = Array.from({ length: 10 }, (_, i) => `<div style="position:absolute;width:${16 + (i % 3) * 6}px;height:${14 + (i % 2) * 6}px;border-radius:30%;border:4px solid ${INK};background:${['#3B6FB6', '#FBF7EE', '#5C3A2A', '#FBF7EE'][i % 4]}"></div>`).join('');

const pebbles = await Actor.load(st, 'pebbles', { parent: actors, calm: true });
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
const T = { eatCard: CT.fly, cardGone: CT.fly + 0.55, stare: CT.fly + 1.3, sign: CT.fly + 2.0, signBite: CT.fly + 2.35, door: CT.fly + 3.0, doorBite: CT.fly + 3.4, hedge: CT.fly + 4.0, meter: CT.fly + 4.6, eatMeter: CT.fly + 5.2, approach: CT.fly + 5.9, chomp: CT.fly + 6.5, end: CT.fly + 6.9 };
const DURATION = T.end + 2.6;
const TEXT = [[0, CT.fly, 'POV: you’re the Mayor of Bad Town'], [T.cardGone, T.sign, 'He ate your answer.'], [T.hedge, T.meter, 'Not the hedge, though.']];
const PX = 300;
const toScreen = (c, x, y) => [(x - c.x) * c.zoom + 540, (y - c.y) * c.zoom + 960];
const chew = (q, a, b) => within(q, a, b) ? Math.sin((q - a) * 26) * 9 : 0;

function render(t) {
  const q = twos(t);
  const cam = { x: 560, y: 1400, zoom: 1.16, shake: within(t, T.signBite, T.signBite + 0.2) || within(t, T.doorBite, T.doorBite + 0.2) ? 8 : 0 };
  st.camera(t, cam);
  hook.render(t, TEXT);

  // ---- card: normal until the stamp, then Pebbles eats it ----
  if (t < T.eatCard) card.render(t);
  else {
    card.render(T.eatCard - 0.001);
    const k = ease.in(seg(t, T.eatCard, T.cardGone));
    const [mx, my] = toScreen(cam, PX + 150, GROUND - 260);
    tf(card.els.card, `translate(-50%, -50%) translate(${lerp(0, mx - 540, k)}px, ${lerp(0, my - 900, k)}px) rotate(${k * 40}deg) scale(${1 - k})`);
    op(card.els.dim, 1 - seg(t, T.eatCard, T.cardGone)); show(card.els.choices, false); show(card.els.finger, false);
    show(card.els.card, t < T.cardGone); show(card.els.dim, t < T.cardGone);
  }

  // ---- Pebbles ----
  let x = PX, y = GROUND, rot = 0, head = 0, lift = 0, s = 8, eyes = null;
  head = chew(q, T.eatCard + 0.3, T.stare) + chew(q, T.signBite, T.door) + chew(q, T.doorBite, T.hedge) + chew(q, T.eatMeter + 0.1, T.approach);
  if (within(q, T.stare, T.sign)) { eyes = 0.45; head = -4; }
  if (within(q, T.sign, T.door)) { const k = ease.out(seg(q, T.sign, T.signBite)); x = lerp(PX, 470, k); lift = k * 300; rot = -k * 26; if (q > T.signBite + 0.25) { const d = ease.in(seg(q, T.signBite + 0.25, T.door)); lift = lerp(300, 0, d); rot = lerp(-26, 0, d); } }
  if (within(q, T.door, T.hedge)) { const k = ease.inOut(seg(q, T.door, T.doorBite)); x = lerp(470, 430, k); rot = k * 8; }
  if (within(q, T.hedge, T.meter)) { x = 430; head = q < T.hedge + 0.5 ? 0 : -6; eyes = 0.45; }
  if (within(q, T.meter, T.approach)) { const k = ease.out(seg(q, T.eatMeter - 0.15, T.eatMeter)); x = 430; lift = k * 200 * (q < T.eatMeter + 0.3 ? 1 : 1 - seg(q, T.eatMeter + 0.3, T.approach)); rot = -k * 20; }
  if (q >= T.approach) { const k = ease.in(seg(q, T.approach, T.chomp)); x = lerp(430, 380, k); y = lerp(GROUND, GROUND + 1300, k); s = lerp(8, 48, k); }
  pebbles.set(q, { x, y, s, rot, head, lift, eyes, gait: within(q, T.door, T.doorBite) ? 'trot' : null, phase: q * 8, z: 5 });
  // bites appear
  signBites.forEach((b, i) => b.setAttribute('r', q >= T.signBite + i * 0.06 ? 52 : 0));
  doorBites.forEach((b, i) => b.setAttribute('r', q >= T.doorBite + (i % 3) * 0.06 + (i >= 3 ? 0.2 : 0) ? 70 : 0));
  // crumbs fly on each bite
  const bt = [T.signBite, T.doorBite].filter((a) => q >= a && q < a + 0.7).pop();
  show(crumbs, !!bt);
  if (bt) { const at = bt === T.signBite ? [650, EAVE + 115] : [575, GROUND - 200]; [...crumbs.children].forEach((c, i) => { const k = seg(q, bt, bt + 0.7); const a = (i / 10) * Math.PI * 2; tf(c, `translate(${at[0] + Math.cos(a) * 200 * k}px, ${at[1] + Math.sin(a) * 120 * k + k * k * 300}px) rotate(${k * 300}deg)`); op(c, 1 - k); }); }

  // ---- the meter appears… and gets eaten ----
  meter.render(t, T.meter, T.eatMeter + 0.4);
  if (t >= T.eatMeter - 0.1 && t < T.eatMeter + 0.4) { const k = ease.in(seg(t, T.eatMeter - 0.1, T.eatMeter + 0.3)); const [mx, my] = toScreen(cam, 430 + 150, GROUND - 460); tf(meterEl, `translateX(-50%) translate(${(mx - 540) * k}px, ${(my - 1260) * k}px) rotate(${k * 30}deg) scale(${1 - k})`); }

  // ---- chomp: black, then the bitten end card ----
  op(black, t >= T.chomp ? 1 : 0);
  eDots.render(t, T.stare, T.sign, 520, 860, { jiggle: false });
  eSpark.render(t, T.hedge + 0.3, T.meter, 840, 1050);
  eBang.render(t, T.approach, T.chomp, 820, 520);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
