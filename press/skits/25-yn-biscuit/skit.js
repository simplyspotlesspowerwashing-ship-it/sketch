// Ep 7 · The sausage thief (APPROVED). A police line-up. Biscuit sniffs every suspect — innocent. The scent trail leads to his own tail. He cuffs himself, gets in the car, eats the evidence.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, endCard, hookText, rand } from '../engine/engine.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const GROUND = 1560;
const SVGNS = 'http://www.w3.org/2000/svg';
// the police line-up room
st.world.appendChild(svgEl(`<svg class="prop" viewBox="-300 0 1680 2400" width="1680" height="2400" style="left:-300px;top:0">
  <rect x="-300" width="1680" height="2400" fill="#BFC6CC"/>
  ${Array.from({ length: 9 }, (_, i) => `<path d="M-300 ${GROUND - 120 - i * 110} h1680" stroke="#29231F" stroke-width="${i % 2 ? 3 : 6}" opacity=".55"/><text x="-40" y="${GROUND - 128 - i * 110}" font-family="Fredoka" font-weight="700" font-size="34" fill="#29231F" opacity=".6">${(i + 1) * 10}</text>`).join('')}
  <rect x="80" y="300" width="920" height="110" rx="14" fill="#3B6FB6" stroke="${INK}" stroke-width="9"/><text x="540" y="375" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="60" fill="#FBF7EE">BAD TOWN POLICE</text>
  <rect x="-300" y="${GROUND}" width="1680" height="900" fill="#8C8577" stroke="${INK}" stroke-width="10"/>
  ${[300, 540, 780].map((x, i) => `<rect x="${x - 34}" y="${GROUND + 30}" width="68" height="56" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><text x="${x}" y="${GROUND + 72}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="${INK}">${i + 1}</text>`).join('')}
</svg>`));
const actors = el('div', 'actors', st.world);
const props = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="plate"><ellipse rx="90" ry="18" fill="#FBF7EE" stroke="${INK}" stroke-width="7"/><circle cx="-30" cy="-6" r="6" fill="#B5803D"/><circle cx="20" cy="-4" r="5" fill="#B5803D"/>
    <g transform="translate(0 -110)"><rect x="-110" y="-30" width="220" height="56" rx="10" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><text y="12" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="32" fill="#C23B3B">EVIDENCE</text></g></g>
  <g class="car"><path fill-rule="evenodd" d="M-260 0 v-90 q0 -24 24 -28 l60 -8 l50 -130 h240 l70 130 h60 q30 4 30 34 v92z M-150 -136 l36 -100 h90 v100z M0 -136 v-100 h104 l36 100z" fill="#3B6FB6" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M-150 -136 l36 -100 h90 v100z M0 -136 v-100 h104 l36 100z" fill="#CFE3EE" fill-opacity=".25" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M-120 -220 l20 -10 M30 -220 l20 -10" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/>
    <rect x="-40" y="-284" width="80" height="28" rx="8" class="siren" fill="#C23B3B" stroke="${INK}" stroke-width="6"/>
    <text x="10" y="-50" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="#FBF7EE">POLICE</text>
    <circle cx="-160" cy="10" r="46" fill="${INK}"/><circle cx="160" cy="10" r="46" fill="${INK}"/><circle cx="-160" cy="10" r="18" fill="#8C8577"/><circle cx="160" cy="10" r="18" fill="#8C8577"/></g>
</svg>`);
st.world.appendChild(props); props.style.zIndex = 3;
const plate = props.querySelector('.plate'), car = props.querySelector('.car'), siren = props.querySelector('.siren');
// the scent trail (tail → nose) and the sausage he finally eats
const scent = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible"><path class="sc" d="" fill="none" stroke="#9BC46A" stroke-width="16" stroke-linecap="round" stroke-dasharray="20 22" opacity=".95"/><path class="sc2" d="" fill="none" stroke="#9BC46A" stroke-width="8" stroke-linecap="round" opacity=".6"/></svg>`);
st.world.appendChild(scent); scent.style.zIndex = 12;
const sc = scent.querySelector('.sc'), sc2 = scent.querySelector('.sc2');
const snack = svgEl(`<svg class="prop" viewBox="-60 -30 120 60" width="120" height="60" style="left:0;top:0;overflow:visible"><defs><mask id="snackBite"><rect x="-60" y="-30" width="120" height="60" fill="#fff"/><circle class="sb1" cx="56" cy="0" r="0" fill="#000"/><circle class="sb2" cx="22" cy="-4" r="0" fill="#000"/></mask></defs><g mask="url(#snackBite)"><rect x="-50" y="-16" width="100" height="32" rx="16" fill="#B5543A" stroke="${INK}" stroke-width="7"/><path d="M-24 -4 q12 6 24 0" stroke="#E8957A" stroke-width="5" fill="none"/></g></svg>`);
st.world.appendChild(snack); snack.style.zIndex = 4;
const snackBites = [snack.querySelector('.sb1'), snack.querySelector('.sb2')];

const C = (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const randy = await C('randy'), gerald = await C('gerald'), pip = await C('pip'), biscuit = await C('biscuit');
// the sausage stuck to Biscuit's tail, and the handcuffs
const sausage = document.createElementNS(SVGNS, 'g');
sausage.innerHTML = `<g transform="translate(-21 -33) rotate(-30)"><rect x="-7" y="-3" width="14" height="6" rx="3" fill="#B5543A" stroke="${INK}" stroke-width="1.2"/><path d="M-4 -1 q2 1 4 0" stroke="#E8957A" stroke-width=".8" fill="none"/></g>`;
biscuit.p.tail.appendChild(sausage);
const cuffs = document.createElementNS(SVGNS, 'g');
cuffs.innerHTML = `<g transform="translate(14 -6)"><circle r="3" fill="none" stroke="#B8B1A4" stroke-width="1.8"/><circle r="3" fill="none" stroke="${INK}" stroke-width=".6"/><path d="M3 0 h4" stroke="#B8B1A4" stroke-width="1.4"/><circle cx="10" r="3" fill="none" stroke="#B8B1A4" stroke-width="1.8"/></g>`;
biscuit.p.legF.appendChild(cuffs);

const card = gameCard(st, { who: 'biscuit', name: 'INSPECTOR BISCUIT · POLICE DOG', text: '<i style="color:#6B6257">(Someone ate the evidence sausages. Inspector Biscuit has found the thief. He’d like to make an arrest.)</i>', pick: 'yes', no: 'Let it go', yes: 'Arrest them', delay: 0.3 });
const meter = gameMeter(st, { label: 'Law', color: '#3B6FB6', from: 50, to: 62 });
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['biscuit', 'randy', 'gerald', 'pip'], next: 'Would <i>you</i> have let him? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eSweat = E('sweat', 1.0), eQ = E('question', 1.0), eBang = E('bang2', 1.2), eLines = E('lines', 1.0), eSpark = E('sparkle', 0.9), eDots = E('dots', 0.9);

const S0 = card.T.scene;
const SUS = [300, 540, 780];
const CAR = [800, GROUND + 330], CS = 1.1, WIN = [CAR[0] - 87 * CS, CAR[1] - 186 * CS];   // rear-window centre

const T = { walk: S0 + 0.2, s1: S0 + 0.75, s2: S0 + 1.45, s3: S0 + 2.15, trail: S0 + 2.85, spin: S0 + 3.25, found: S0 + 4.05, cuff: S0 + 4.75, car: S0 + 4.8, march: S0 + 5.15, hop: S0 + 5.75, munch: S0 + 6.15, bite1: S0 + 6.45, bite2: S0 + 6.85, meter: S0 + 7.3, drive: S0 + 7.5, end: S0 + 8.6 };
const DURATION = T.end + 2.4;
const TEXT = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [S0, T.s1, 'The usual suspects.'], [T.found + 0.2, T.march, 'The trail led back to the Inspector.'], [T.march, T.munch, 'Case closed.'], [T.munch, T.end, 'Justice was served. To himself. 👇']];
const BX = (q) => {
  // walks the line, stopping at each suspect, then wanders out front following the trail
  const p = travel(q, [[T.walk, 80, GROUND + 160], [T.s1, SUS[0] + 150, GROUND + 160], [T.s1 + 0.45, SUS[0] + 150, GROUND + 160], [T.s2, SUS[1] + 150, GROUND + 160], [T.s2 + 0.45, SUS[1] + 150, GROUND + 160], [T.s3, SUS[2] + 150, GROUND + 160], [T.s3 + 0.45, SUS[2] + 150, GROUND + 160], [T.spin, 560, GROUND + 240]]);
  return p;
};

function render(t) {
  const q = twos(t);
  st.camera(t, { x: 560, y: 1470, zoom: 1.38, shake: within(t, T.found, T.found + 0.25) ? 10 : 0 });
  hook.render(t, TEXT);
  card.render(t);

  // suspects: each reacts as Biscuit sniffs them
  const sniffing = (i) => within(q, [T.s1, T.s2, T.s3][i], [T.s1, T.s2, T.s3][i] + 0.45);
  const rTk = take(q, T.s1 + 0.05, 0.6);
  randy.set(q, { x: SUS[0], y: GROUND, s: 7.0, sx: rTk.sx, sy: rTk.sy, eyes: sniffing(0) ? 1.3 : null, armF: q >= T.drive ? -150 : null, head: q >= T.drive ? -6 : 0, z: 1 });
  const gTk = take(q, T.s2 + 0.15, 0.9);
  gerald.set(q, { x: SUS[1], y: GROUND, s: 6.6, sx: gTk.sx, sy: gTk.sy, wingRot: within(q, T.s2 + 0.15, T.s2 + 0.5) ? -50 : null, z: 1 });
  const pTk = take(q, T.s3 + 0.25, 0.8);
  pip.set(q, { x: SUS[2], y: GROUND, s: 6.6, sx: pTk.sx, sy: pTk.sy, head: within(q, T.s3, T.s3 + 0.25) ? -14 : 0, eyes: within(q, T.s3 + 0.05, T.s3 + 0.4) ? 0.15 : null, z: 1 });

  // Biscuit
  const p = BX(q);
  let b = { x: p.x, y: p.y, s: 6.6, flip: p.face < 0, gait: p.moving ? 'trot' : null, phase: stridePhase(biscuit, p.dist, 6.6, 1.1), amp: 1.1, head: [0, 1, 2].some(sniffing) ? 12 + Math.sin(q * 30) * 4 : 8, z: 8 };
  if (within(q, T.spin, T.found)) {
    // chasing his own scent in circles, faster and faster
    const k = seg(q, T.spin, T.found), rate = 4 + k * 10;
    const ph = (q - T.spin) * rate;
    b = { ...b, x: 560 + Math.sin(ph * Math.PI) * 90, y: GROUND + 240 + Math.cos(ph * Math.PI) * 20, flip: Math.cos(ph * Math.PI) < 0, gait: 'trot', phase: q * 14, head: 14, rot: Math.sin(ph * Math.PI) * 8 };
  }
  if (q >= T.found && q < T.march) { const tk = take(q, T.found, 1.4); b = { ...b, x: 560, y: GROUND + 240, flip: true, gait: null, sx: tk.sx, sy: tk.sy, lift: tk.lift * 2, head: q < T.cuff ? -30 : 10, eyes: q < T.cuff ? 1.35 : 0.3, tail: 30 }; }
  if (q >= T.march && q < T.hop) { const mp = travel(q, [[T.march, 560, GROUND + 240], [T.hop - 0.15, 640, GROUND + 240]]); const hk = seg(q, T.hop - 0.15, T.hop); b = { ...b, x: mp.x, y: GROUND + 240, flip: false, gait: mp.moving ? 'trot' : null, phase: stridePhase(biscuit, mp.dist, 6.6, 0.8), amp: 0.8, head: 16, lift: Math.sin(Math.PI * hk) * 160, eyes: 0.3 }; }
  const inCar = q >= T.hop;
  if (inCar) {   // in the back seat: only his head shows in the rear window, behind the glass
    const BS = 5.2, dx = q >= T.drive ? lerp(0, 900, ease.in(seg(q, T.drive, T.drive + 1.0))) : 0;
    const pop = take(q, T.hop, 0.5);
    b = { x: WIN[0] + 15 * BS + 30 + dx, y: CAR[1] - 256 * CS + 8 + 42 * BS, s: BS, flip: true, gait: null, sx: pop.sx, sy: pop.sy, head: q >= T.munch ? Math.sin(q * 26) * 7 : 0, eyes: q >= T.munch ? 0.3 : 1.2, tail: 0, shadow: 0, z: 2 };
  }
  biscuit.set(q, b);
  op(cuffs, q >= T.cuff && !inCar ? 1 : 0);
  op(sausage, q >= T.hop ? 0 : 1);
  // the sausage, now in his mouth, two bites
  show(snack, within(q, T.munch, T.bite2 + 0.35));
  if (q >= T.munch) { tf(snack, `translate(${b.x - 22 * b.s - 60}px, ${b.y - 21 * b.s - 30}px) rotate(${10 - b.head * 0.6}deg) scale(-.75, .75)`); snackBites[0].setAttribute('r', q >= T.bite1 ? 30 : 0); snackBites[1].setAttribute('r', q >= T.bite2 ? 40 : 0); }
  // scent trail: tail → over his back → nose, wobbling
  const scentOn = within(q, T.s3 + 0.45, T.found + 0.3);
  show(scent, scentOn);
  if (scentOn) {
    const f = b.flip ? -1 : 1, by = b.y - (b.lift ?? 0);
    const tx = b.x - f * 22 * b.s, ty = by - 34 * b.s, nx = b.x + f * 25 * b.s, ny = by - 27 * b.s;
    const wob = Math.sin(q * 9) * 30, gr = seg(q, T.s3 + 0.45, T.trail + 0.2);
    const ex = lerp(tx, nx, gr), ey = lerp(ty, ny, gr);
    sc.setAttribute('d', `M${tx} ${ty} C${tx - f * 60} ${ty - 150 + wob}, ${ex + f * 60} ${ey - 170 - wob}, ${ex} ${ey}`);
    sc2.setAttribute('d', `M${tx} ${ty - 10} C${tx - f * 30} ${ty - 110 - wob}, ${ex + f * 30} ${ey - 120 + wob}, ${ex} ${ey - 6}`);
    sc.setAttribute('stroke-dashoffset', -q * 120);
  }

  // crime scene + police car
  plate.setAttribute('transform', `translate(250 ${GROUND + 330}) scale(.8)`);
  // the car pulls up after the cuffs, waits, then drives off with him
  const ak = ease.out(seg(t, T.car, T.car + 0.45)), dk = ease.in(seg(t, T.drive, T.drive + 1.0));
  car.setAttribute('transform', `translate(${lerp(1700, CAR[0], ak) + dk * 900} ${CAR[1]}) scale(${CS})`);
  siren.setAttribute('fill', t >= T.drive && Math.floor(t * 6) % 2 ? '#3B6FB6' : '#C23B3B');

  eSweat.render(t, T.s1 + 0.05, T.s1 + 0.5, 400, 640);
  eQ.render(t, T.trail, T.spin + 0.4, 560, 1050);
  eLines.render(t, T.spin + 0.3, T.found, 760, 1250);
  eBang.render(t, T.found, T.cuff, 560, 1000);
  eDots.render(t, T.cuff, T.march, 560, 1040, { jiggle: false });
  eSpark.render(t, T.munch + 0.1, T.drive, 470, 1530);
  meter.render(t, T.meter, T.end);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
