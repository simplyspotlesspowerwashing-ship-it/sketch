// Ep 6 · No ceremony (REJECTED). Reginald walks back into the middle of Main Street and goes into his shell. Day 9: still there.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, endCard, hookText, rand } from '../engine/engine.js';
import { makeTown, mix } from '../engine/town.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const U = 3.2, GROUND = 1500;
const town = makeTown(st, { u: U, ox: 540 - 200 * U, oy: GROUND - 150 * U });
const ROAD = town.at(0, 141)[1];
const CAR = (c, flip = false) => `<svg class="prop" viewBox="-130 -110 260 140" width="260" height="140" style="left:0;top:0;overflow:visible"><g transform="scale(${flip ? -9 : 9} 9)">
  <path d="M-13 0 v-6 l5 -6 h13 l6 6 h4 v6z" fill="${c}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M-6 -6 l3 -4 h4 v4z M3 -6 v-4 h3 l3 4z" fill="#CFE3EE" stroke="${INK}" stroke-width=".9"/><circle cx="-7" cy="1" r="3" fill="${INK}"/><circle cx="8" cy="1" r="3" fill="${INK}"/></g></svg>`;
const COLS = ['#D9653B', '#3F8F5A', '#E8C55A', '#F2EBDD', '#3B6FB6', '#7A5C9C', '#C23B3B', '#8C8577'];
const carsL = COLS.map((c, i) => { const e = svgEl(CAR(c)); st.world.appendChild(e); e.style.zIndex = 3; return e; });
const carsR = COLS.map((c, i) => { const e = svgEl(CAR(COLS[(i + 3) % 8], true)); st.world.appendChild(e); e.style.zIndex = 3; return e; });
const props = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="banner"><path d="M560 ${GROUND - 300} v300 M1040 ${GROUND - 300} v300" stroke="${INK}" stroke-width="10"/><path d="M540 ${GROUND - 320} q260 30 520 0 v90 q-260 30 -520 0z" fill="#F7D774" stroke="${INK}" stroke-width="8"/>
    <text x="800" y="${GROUND - 258}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="46" fill="${INK}">WELL DONE REGINALD</text>
    <g class="cancel" transform="translate(800 ${GROUND - 270}) rotate(-8)"><rect x="-200" y="-34" width="400" height="64" rx="10" fill="#FBF7EE" stroke="#C23B3B" stroke-width="9"/><text y="16" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="44" fill="#C23B3B">CANCELLED</text></g></g>
  <g class="tent"><path d="M-90 0 l90 -110 l90 110z" fill="#3F8F5A" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M0 -110 v110" stroke="${INK}" stroke-width="6"/></g>
  <g class="stand"><rect x="-80" y="-60" width="160" height="60" fill="#C8A26A" stroke="${INK}" stroke-width="7"/><rect x="-90" y="-130" width="180" height="46" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="7"/><text y="-97" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="30" fill="${INK}">BREAD £9</text><path d="M-80 -84 v24 M80 -84 v24" stroke="${INK}" stroke-width="6"/></g>
  <g class="fire"><path d="M-40 0 h80" stroke="#7A5234" stroke-width="14" stroke-linecap="round"/><path d="M0 -6 q-30 -10 -14 -50 q8 18 14 10 q-4 -30 18 -48 q0 30 14 40 q14 30 -32 48z" fill="#F29A3A" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></g>
</svg>`);
st.world.appendChild(props); props.style.zIndex = 4;
const banner = props.querySelector('.banner'), cancel = props.querySelector('.cancel'), tent = props.querySelector('.tent'), stand = props.querySelector('.stand'), fire = props.querySelector('.fire');
const actors = el('div', 'actors', st.world);
const dayChip = el('div', 'speaker', st.hud, 'DAY 1');
Object.assign(dayChip.style, { position: 'absolute', left: '60px', top: '330px', background: INK, fontSize: '64px', padding: '6px 30px 12px', borderRadius: '20px', transform: 'rotate(-4deg)' });

const C = (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const reg = await C('reginald');
const crowd = await Promise.all(['pip', 'bounce', 'gerald'].map((id) => C(id, id === 'bounce' ? { eyes: '.nothing' } : {})));
const randy = await C('randy');
const card = gameCard(st, { who: 'reginald', name: 'REGINALD · TORTOISE', text: '<i style="color:#6B6257">(Reginald has finally reached the other side of Main Street. It took nine days. The town has gathered.)</i><br>Hold a ceremony?', pick: 'no', no: 'No ceremony', yes: 'Ceremony!', delay: 0.5 });
const meter = gameMeter(st, { label: 'Business', color: '#3F8F5A', from: 57, to: 33 });
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['reginald', 'gerald', 'randy', 'pip'], next: 'Would <i>you</i> have said yes? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eDots = E('dots', 1.0), eAnger = E('anger', 1.1), eSpark = E('sparkle', 0.9), eLines = E('lines', 1.0), eLinesR = E('lines', 1.0);

const S0 = card.T.scene;
const T = { cancel: S0 + 0.15, leave: S0 + 0.6, stare: S0 + 1.2, back: S0 + 1.6, sit: S0 + 2.7, cars: S0 + 2.9, lapse: S0 + 3.6, day9: S0 + 6.3, peek: S0 + 6.6, meter: S0 + 7.6, end: S0 + 8.8 };
const DURATION = T.end + 2.4;
const TEXT = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [T.stare, T.lapse, 'Reginald is protesting.'], [T.day9, T.meter, 'He can do this all year.'], [T.meter, T.end, 'Main Street is closed. 👇']];
const RX0 = 640, RX = 540;
const DAYS = [[T.lapse, 2], [T.lapse + 0.9, 5], [T.lapse + 1.8, 7], [T.day9 - 0.3, 9]];

function render(t) {
  const q = twos(t);
  const pull = ease.inOut(seg(t, T.cars + 0.4, T.day9));
  st.camera(t, { x: 540, y: lerp(1250, 1290, pull), zoom: lerp(1.25, 0.76, pull) });
  // time-lapse sky: quick day/night flicker between the day chips
  const lapsing = within(t, T.lapse, T.day9);
  const ph = lapsing ? ((t - T.lapse) * 1.4) % 1 : 0;
  const col = lapsing ? (ph < 0.4 ? '#CFE3EE' : ph < 0.5 ? mix('#CFE3EE', '#2B3355', (ph - 0.4) / 0.1) : ph < 0.9 ? '#2B3355' : mix('#2B3355', '#CFE3EE', (ph - 0.9) / 0.1)) : '#CFE3EE';
  town.render(t, { color: col, sunXY: lapsing && ph >= 0.5 ? [-300, -300] : [lerp(100, 980, lapsing ? ph / 0.5 : 0.85), 300], moonXY: lapsing && ph >= 0.5 ? [lerp(100, 980, (ph - 0.5) / 0.5), 300] : [-300, -300], starA: lapsing && ph >= 0.5 && ph < 0.9 ? 1 : 0, hours: 12 });
  hook.render(t, TEXT);
  card.render(t);
  const day = DAYS.filter(([a]) => t >= a).pop();
  show(dayChip, !!day && t < T.meter); if (day) dayChip.textContent = `DAY ${day[1]}`;

  // banner + CANCELLED
  show(banner, t < T.cars); show(cancel, t >= T.cancel);
  cancel.setAttribute('transform', `translate(800 ${GROUND - 270}) rotate(-8) scale(${t >= T.cancel ? 1 + 1.2 * Math.exp(-(t - T.cancel) * 14) : 1})`);

  // the crowd leaves, deflated
  crowd.forEach((a, i) => {
    const x0 = [700, 860, 980][i];
    const p = travel(q, [[T.leave + i * 0.1, x0, GROUND], [T.leave + 1.1 + i * 0.1, 1400, GROUND]]);
    a.set(q, { x: p.x, y: GROUND + 30, s: 5.2, flip: false, gait: p.moving ? (a.id === 'bounce' ? null : a.id === 'gerald' ? 'waddle' : 'trot') : null, phase: stridePhase(a, p.dist, 5.2, 0.7), amp: 0.7,
      head: q > T.cancel ? 16 : 0, sy: a.id === 'bounce' && q > T.cancel ? 0.85 : 1, hidden: q < S0 || q > T.leave + 1.2 + i * 0.1, z: 6 + i });
  });

  // Reginald: stares, turns round, plods into the middle of the road, retracts
  const rp = travel(q, [[T.back, RX0, GROUND], [T.sit, RX, ROAD + 10]]);
  const inShell = q >= T.sit && !(within(q, T.peek, T.peek + 0.9));
  reg.set(q, { x: rp.x, y: rp.y, s: 7, flip: q >= T.back, gait: rp.moving ? 'plod' : null, phase: stridePhase(reg, rp.dist, 7, 0.8), amp: 0.8, eyes: within(q, T.stare, T.back) ? 0.3 : null, z: 5, hidden: q < S0,
    sy: q >= T.sit ? 1 - 0.06 * Math.exp(-(q - T.sit) * 8) : 1 });
  for (const part of [reg.p.head, reg.p.legF, reg.p.legB]) op(part, inShell ? 0 : 1);

  // traffic builds from both sides
  const nVis = t < T.cars ? 0 : Math.min(8, 1 + Math.floor((t - T.cars) * 2.4));
  carsL.forEach((c, i) => { const target = RX - 300 - i * 235; const k = ease.out(seg(t, T.cars + i * 0.4, T.cars + i * 0.4 + 0.35)); show(c, i < nVis); tf(c, `translate(${lerp(-1800, target, k) - 130}px, ${ROAD - 110 + 30}px)`); });
  carsR.forEach((c, i) => { const target = RX + 330 + i * 235; const k = ease.out(seg(t, T.cars + 0.2 + i * 0.4, T.cars + 0.2 + i * 0.4 + 0.35)); show(c, i < nVis); tf(c, `translate(${lerp(2900, target, k) - 130}px, ${ROAD - 110 + 30}px)`); });
  // life in the queue: a tent (day 2), Gerald's bread stand (day 5), a campfire (day 7)
  show(tent, t >= DAYS[0][0]); tent.setAttribute('transform', `translate(${RX - 300} ${ROAD - 110}) scale(${spring(t, DAYS[0][0], { f: 3, d: 8 })})`);
  show(stand, t >= DAYS[1][0]); stand.setAttribute('transform', `translate(${RX + 360} ${ROAD + 140}) scale(${spring(t, DAYS[1][0], { f: 3, d: 8 })})`);
  show(fire, t >= DAYS[2][0]); fire.setAttribute('transform', `translate(${RX - 260} ${ROAD + 150}) scale(${spring(t, DAYS[2][0], { f: 3, d: 8 }) * (1 + Math.sin(t * 20) * 0.05)})`);
  // Randy asleep on a car roof from day 5
  randy.set(q, { hidden: true });

  eDots.render(t, T.stare, T.back, 620, 860, { jiggle: false });
  eAnger.render(t, T.back + 0.2, T.sit, 640, 860);
  eLines.render(t, T.cars + 0.1, T.lapse, 200, 1120); eLinesR.render(t, T.cars + 0.3, T.lapse, 900, 1120);
  eSpark.render(t, T.peek + 0.2, T.peek + 0.9, 640, 1080);
  meter.render(t, T.meter, T.end);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
