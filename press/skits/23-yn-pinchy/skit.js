// Ep 5 · The waiter (APPROVED). Randy is starving at the VIP seat. Pinchy can only walk sideways — along the table. Every dish lands on the wrong guest. Randy finally gets his: a tyre.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, endCard, hookText, attach } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const GROUND = 1500, U = 3.2, TABLE = 1355;
const SVGNS = 'http://www.w3.org/2000/svg';
const town = makeTown(st, { u: U, ox: 540 - 200 * U, oy: GROUND - 150 * U });
st.world.appendChild(svgEl(`<svg class="prop" viewBox="-200 0 1480 1920" width="1480" height="1920" style="left:-200px;top:0;overflow:visible">
  ${[[-200, 820, 1280, 780]].map(([x0, y0, x1, y1]) => `<path d="M${x0} ${y0} Q540 ${y0 + 110} ${x1} ${y1}" stroke="${INK}" stroke-width="5" fill="none"/>${Array.from({ length: 14 }, (_, i) => { const k = (i + 0.5) / 14, x = lerp(x0, x1, k), y = (1 - k) * (1 - k) * y0 + 2 * k * (1 - k) * (y0 + 110) + k * k * y1; return `<path d="M${x - 24} ${y} l24 50 l24 -50z" fill="${['#D9653B', '#F7D774', '#3B6FB6', '#3F8F5A'][i % 4]}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`; }).join('')}`).join('')}
  <g transform="translate(860 ${TABLE - 420})"><rect x="-70" y="-30" width="140" height="56" rx="10" fill="#F7D774" stroke="${INK}" stroke-width="7"/><text y="12" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="34" fill="${INK}">VIP</text><path d="M0 26 v60" stroke="${INK}" stroke-width="6"/></g>
</svg>`));
const guestsL = el('div', 'g', st.world);
const table = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <rect x="110" y="${TABLE}" width="880" height="34" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="8"/>
  <path d="M110 ${TABLE + 34} h880 l-16 240 h-848z" fill="#F6DAD3" stroke="${INK}" stroke-width="8"/>
  ${[230, 420, 610, 830].map((x) => `<ellipse cx="${x}" cy="${TABLE + 4}" rx="56" ry="12" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/>`).join('')}
  <g class="fork" transform="translate(930 ${TABLE - 120}) rotate(18)"><path d="M0 0 v110" stroke="#B8B1A4" stroke-width="12" stroke-linecap="round"/><path d="M-14 -40 v40 h28 v-40 M0 -40 v40" stroke="#B8B1A4" stroke-width="7" fill="none"/></g>
</svg>`);
st.world.appendChild(table); table.style.zIndex = 5;
const fork = table.querySelector('.fork');
const front = el('div', 'f', st.world);
// dishes + the messes they leave
const D = {
  soup: `<svg class="prop" viewBox="-70 -50 140 70" width="140" height="70" style="overflow:visible"><path d="M-60 -20 h120 q0 40 -60 40 q-60 0 -60 -40z" fill="#FBF7EE" stroke="${INK}" stroke-width="7"/><ellipse cy="-20" rx="60" ry="12" fill="#E8862A" stroke="${INK}" stroke-width="6"/></svg>`,
  cake: `<svg class="prop" viewBox="-70 -110 140 120" width="140" height="120" style="overflow:visible"><ellipse cy="0" rx="66" ry="12" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><rect x="-46" y="-80" width="92" height="76" rx="10" fill="#F2C9D8" stroke="${INK}" stroke-width="7"/><circle cy="-92" r="12" fill="#C23B3B" stroke="${INK}" stroke-width="5"/></svg>`,
  spag: `<svg class="prop" viewBox="-70 -70 140 80" width="140" height="80" style="overflow:visible"><ellipse cy="0" rx="66" ry="12" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><path d="M-40 -6 q10 -50 30 -20 q20 30 30 -30 q16 30 20 50" stroke="#F2C14E" stroke-width="12" fill="none" stroke-linecap="round"/><circle cx="-6" cy="-30" r="9" fill="#C23B3B" stroke="${INK}" stroke-width="4"/></svg>`,
  cloche: `<svg class="prop" viewBox="-90 -120 180 130" width="180" height="130" style="overflow:visible"><ellipse cy="0" rx="86" ry="14" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/>
    <g class="tyre"><ellipse cy="-40" rx="64" ry="40" fill="${INK}"/><ellipse cy="-42" rx="28" ry="16" fill="#8C8577" stroke="#5E5648" stroke-width="5"/><path d="M-50 -60 l8 8 M-30 -74 l6 10 M50 -60 l-8 8 M30 -74 l-6 10" stroke="#5E5648" stroke-width="5"/></g>
    <g class="lid"><path d="M-80 -6 q0 -96 80 -96 q80 0 80 96z" fill="#D8DDE0" stroke="${INK}" stroke-width="8"/><circle cy="-108" r="12" fill="#D8DDE0" stroke="${INK}" stroke-width="6"/><path d="M-40 -60 q10 -24 34 -30" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/></g></svg>`,
};
const dish = Object.fromEntries(Object.entries(D).map(([k, v]) => { const e = svgEl(v); st.world.appendChild(e); e.style.zIndex = 9; return [k, e]; }));
const lid = dish.cloche.querySelector('.lid'); lid.style.transformBox = 'fill-box'; lid.style.transformOrigin = '100% 100%';
const mess = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="m1"><path d="M0 0 q20 -14 40 0 q10 20 -4 50 q-6 -20 -12 0 q-6 -30 -14 0 q-14 -26 -10 -50z" fill="#E8862A" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>
  <g class="m2"><path d="M-40 0 q0 -34 40 -34 q40 0 40 34 q-10 12 -20 0 q-10 14 -20 0 q-10 14 -20 0 q-10 12 -20 0z" fill="#F2C9D8" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cy="-40" r="10" fill="#C23B3B" stroke="${INK}" stroke-width="4"/></g>
  <g class="m3"><path d="M-40 10 q0 -50 40 -50 q40 0 40 50 M-30 4 q4 30 0 50 M-10 0 q4 36 -2 56 M14 0 q-4 36 2 56 M32 6 q-2 30 2 46" stroke="#F2C14E" stroke-width="10" fill="none" stroke-linecap="round"/></g>
</svg>`);
st.world.appendChild(mess); mess.style.zIndex = 6;
const [m1, m2, m3] = ['.m1', '.m2', '.m3'].map((s) => mess.querySelector(s));

const C = (id, parent, o = {}) => Actor.load(st, id, { parent, calm: true, ...o });
const gerald = await C('gerald', guestsL), biscuit = await C('bounce', guestsL, { eyes: '.nothing' }), pip = await C('pip', guestsL);
const randy = await C('randy', guestsL, { mouth: { in: '.head > g', x: 0, y: 11.5, rx: 3.6, ry: 3.2, sw: 2.2, hide: 'path[d="M-5 10 q5 5 10 0"]' } });
{ const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<path d="M-9 -36 h18 l-9 15z" fill="#FBF7EE" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`; randy.p.figure.insertBefore(g, randy.p.legF); }
const pinchy = await C('pinchy', front);
// no ladle: that claw is carrying the plate now
pinchy.p.clawF.querySelectorAll('[stroke="#B9B2A6"], [fill="#B9B2A6"]').forEach((n) => n.remove());
const card = gameCard(st, { who: 'pinchy', name: 'CHEF PINCHY · A CRAB', text: '“MAYOR! Can I be the waiter at the town banquet? <i>*clack clack*</i>”', pick: 'yes', no: 'Absolutely not', yes: 'You’re hired', delay: 0 });
const meter = gameMeter(st, { label: 'People', color: '#D9653B', from: 60, to: 41 });
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['pinchy', 'randy', 'gerald', 'bounce'], next: 'Would <i>you</i> have hired him? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eAnger = E('anger', 1.1), eHeart = E('heart', 0.8), eDots = E('dots', 0.9), eBang = E('bang2', 1.2), eLines = E('lines', 1.0), eSpark = E('sparkle', 0.9), eSweat = E('sweat', 1.0), eGrowl = E('lines', 0.9);

const S0 = card.T.scene, S1 = S0 + 1.1;   // S0..S1: Randy starving at the VIP seat
const PS = 6.0, PY = TABLE + 6, CLAW = [20 * PS, -31 * PS];   // Pinchy walks ON the table; the plate rides on his right claw
// guest seats (feet behind the table)
const SEAT = { gerald: 230, biscuit: 430, pip: 620, randy: 830 };
// where each wrong dish ends up (the mess)
const HIT = { gerald: [SEAT.gerald - 30 + 76, GROUND - 7.6 * 58], biscuit: [SEAT.biscuit, GROUND - 120 - 7.2 * 40], pip: [SEAT.pip + 6, GROUND - 40 - 7.4 * 58], randy: [SEAT.randy, TABLE + 6] };
const stopFor = (n) => HIT[n][0] - CLAW[0];
// Pinchy's runs: in, (overshoot), stop with the plate over the wrong guest, toss, out
const RUNS = [
  { dish: 'soup', at: S1, path: [[S1, -160], [S1 + 0.85, 1250], [S1 + 1.0, 1250], [S1 + 1.65, stopFor('gerald')], [S1 + 1.9, stopFor('gerald')], [S1 + 2.05, -160]], arrive: S1 + 1.65, drop: S1 + 1.8, on: 'gerald' },
  { dish: 'cake', at: S1 + 2.1, path: [[S1 + 2.1, -160], [S1 + 2.4, stopFor('biscuit')], [S1 + 2.6, stopFor('biscuit')], [S1 + 2.85, -160]], arrive: S1 + 2.4, drop: S1 + 2.52, on: 'biscuit' },
  { dish: 'spag', at: S1 + 2.9, path: [[S1 + 2.9, 1200], [S1 + 3.3, stopFor('pip')], [S1 + 3.5, stopFor('pip')], [S1 + 3.9, 1200]], arrive: S1 + 3.3, drop: S1 + 3.42, on: 'pip' },
  { dish: 'cloche', at: S1 + 3.95, path: [[S1 + 3.95, -160], [S1 + 4.55, stopFor('randy')], [S1 + 4.8, stopFor('randy')], [S1 + 5.1, -160]], arrive: S1 + 4.55, drop: S1 + 4.65, on: 'randy' },
];
const T = { reveal: S1 + 5.15, bite: S1 + 6.05, meter: S1 + 6.9, end: S1 + 8.1 };
const DURATION = T.end + 2.4;
const TEXT = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [S0 + 0.1, S1 + 0.6, 'VIP table. Starving.'], [S1 + 1.9, S1 + 3.4, 'Pinchy can only walk sideways.'], [T.reveal + 0.1, T.meter, 'Pinchy’s Fine Dining <b>& Tyres</b>.'], [T.meter, T.end, 'Randy waited all night for this. 👇']];

function render(t) {
  const q = twos(t);
  st.camera(t, { x: 545, y: 1250, zoom: 1.32, shake: within(t, T.bite, T.bite + 0.3) ? 10 : 0 });
  town.render(t, { color: '#EBA97C', sunXY: [880, 420], hours: 19 });
  hook.render(t, TEXT);
  card.render(t);

  // guests: each reacts when their wrong dish lands
  const hit = (n) => RUNS.find((r) => r.on === n).drop;
  eGrowl.render(t, S0 + 0.2, S1 - 0.2, 900, 1010);
  const gTk = take(q, hit('gerald'), 0.6), bTk = take(q, hit('biscuit'), 0.6), pTk = take(q, hit('pip'), 0.6);
  gerald.set(q, { x: SEAT.gerald - 30, y: GROUND, s: 7.6, sx: gTk.sx, sy: gTk.sy, eyes: q > hit('gerald') ? 0.4 : null, z: 1 });
  biscuit.set(q, { x: SEAT.biscuit, y: GROUND - 120, s: 7.2, sx: bTk.sx, sy: bTk.sy, rot: q > hit('biscuit') + 0.3 ? Math.sin(q * 14) * 4 : 0, z: 1 });
  pip.set(q, { x: SEAT.pip, y: GROUND - 40, s: 7.4, sx: pTk.sx, sy: pTk.sy, eyes: within(q, hit('pip'), hit('pip') + 0.8) ? 0.15 : null, z: 1 });
  // Randy: hopeful, follows every dish going past, gets the cloche, bites the tyre, bounces
  const rTk = take(q, T.reveal, 1.0), boing = within(q, T.bite, T.bite + 0.6) ? Math.sin(Math.PI * seg(q, T.bite, T.bite + 0.6)) * 220 : 0;
  const passing = RUNS.find((r) => q >= r.at && q < r.arrive);
  randy.set(q, { x: SEAT.randy + 30, y: GROUND + 10, s: 7.4, flip: true, lift: boing, sx: rTk.sx, sy: rTk.sy, rot: boing ? -20 * Math.sin(Math.PI * seg(q, T.bite, T.bite + 0.6)) : 0,
    head: within(q, S0, S1 - 0.15) ? 14 : passing && q < RUNS[3].arrive ? (Math.sin(q * 4) > 0 ? -8 : 8) : within(q, T.bite - 0.3, T.bite) ? 22 : 0,
    armF: within(q, S0 + 0.15, S1 - 0.15) ? -70 + (Math.sin((q - S0) * 22) > 0 ? 18 : 0) : within(q, RUNS[3].drop, T.reveal) ? -160 : null,
    eyes: q >= T.reveal ? 1.3 : within(q, S0, S1 - 0.15) ? 0.4 : within(q, S1 - 0.15, S1 + 0.5) ? 1.25 : null, mouth: within(q, T.bite - 0.2, T.bite) ? 1 : undefined, z: 1 });
  tf(fork, `translate(${0}px, ${-boing}px)`);

  // Pinchy (on the table) + the plate on his claw
  const run = [...RUNS].reverse().find((r) => q >= r.at && (r.stay || q < r.path[r.path.length - 1][0]));
  let px = null;
  if (run) {
    const p = travel(q, run.path.map(([a, x]) => [a, x, PY])); px = p.x;
    const tk = take(q, run.drop, 0.35);
    pinchy.set(q, { x: p.x, y: PY, s: PS, sx: tk.sx, sy: tk.sy, gait: p.moving ? 'scuttle' : null, phase: stridePhase(pinchy, p.dist, 6.2, 0.8) * 1.6, amp: 0.8, z: 10,
      eyes: within(q, run.drop, run.drop + 0.4) ? 0.3 : null });
  } else pinchy.set(q, { hidden: true });
  for (const r of RUNS) {
    const e = dish[r.dish], vb = e.viewBox.baseVal;
    e.style.transformOrigin = `${-vb.x}px ${-vb.y}px`;
    const place = (x, y, sc = 1.2, rot = 0) => tf(e, `translate(${x + vb.x}px, ${y + vb.y}px) rotate(${rot}deg) scale(${sc})`);
    if (q < r.at || (q >= r.drop && r.dish !== 'cloche')) { show(e, false); continue; }
    show(e, true);
    if (q < r.arrive && run === r) { place(px + CLAW[0], PY + CLAW[1] + Math.abs(Math.sin(q * 26)) * -6); continue; }   // riding on the claw
    // toss: claw → the wrong guest (or, at last, set down in front of Randy)
    const k = seg(q, r.arrive, r.drop), [hx, hy] = HIT[r.on], cx = stopFor(r.on) + CLAW[0], cy = PY + CLAW[1];
    if (r.dish === 'cloche') place(lerp(cx, hx, ease.inOut(k)), lerp(cy, hy, ease.inOut(k)));
    else place(lerp(cx, hx, k), lerp(cy, hy, k) - Math.sin(Math.PI * k) * 120, 1.2, -k * 160);
  }
  // messes on the wrong guests
  const M = (g, x, y, s, at) => { show(g, q >= at); g.setAttribute('transform', `translate(${x} ${y}) scale(${s * (1 + 0.3 * Math.exp(-(q - at) * 12))})`); };
  M(m1, SEAT.gerald - 30 + 76, GROUND - 7.6 * 58, 1.7, hit('gerald'));
  M(m2, SEAT.biscuit, GROUND - 120 - 7.2 * 40, 1.6, hit('biscuit'));
  M(m3, SEAT.pip + 6, GROUND - 40 - 7.4 * 58, 1.9, hit('pip'));
  // the reveal: the lid lifts off — a tyre
  tf(lid, `translate(${q >= T.reveal ? ease.back(seg(q, T.reveal, T.reveal + 0.3)) * 40 : 0}px, ${q >= T.reveal ? -ease.out(seg(q, T.reveal, T.reveal + 0.3)) * 60 : 0}px) rotate(${q >= T.reveal ? ease.back(seg(q, T.reveal, T.reveal + 0.3)) * 50 : 0}deg)`);

  eAnger.render(t, hit('gerald') + 0.15, hit('gerald') + 1.4, 300, 880);
  eHeart.render(t, hit('biscuit') + 0.2, hit('biscuit') + 1.0, 560, 820);
  eDots.render(t, hit('pip') + 0.2, hit('pip') + 1.0, 640, 860, { jiggle: false });
  eBang.render(t, T.reveal, T.reveal + 0.7, 880, 720);
  eSpark.render(t, T.reveal + 0.2, T.bite, 760, 1180);
  eLines.render(t, T.bite, T.bite + 0.5, 760, 880);
  eSweat.render(t, T.bite + 0.6, T.meter, 820, 780);
  meter.render(t, T.meter, T.end);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
