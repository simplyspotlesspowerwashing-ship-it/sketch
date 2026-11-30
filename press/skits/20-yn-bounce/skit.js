// Ep 5 · The mascot (APPROVED). Bounce keeps Gerald. Gerald chases the whole team. Then he looks at Bounce. Bounce is a beach ball.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, endCard, hookText, rand } from '../engine/engine.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const GROUND = 1500;
const SVGNS = 'http://www.w3.org/2000/svg';
st.root.style.background = '#CFE3EE';
// the pitch
st.world.appendChild(svgEl(`<svg class="prop" viewBox="-300 0 1680 2400" width="1680" height="2400" style="left:-300px;top:0">
  <rect x="-300" width="1680" height="2400" fill="#CFE3EE"/>
  ${[[100, 300], [700, 200], [1100, 380]].map(([x, y]) => `<g transform="translate(${x} ${y}) scale(7)"><path d="M0 0 q-10 0 -9 -8 q1 -7 9 -6 q4 -8 13 -5 q8 3 6 11 q6 2 3 8z" fill="#fff" opacity=".85"/></g>`).join('')}
  <circle cx="880" cy="300" r="80" fill="#F7D774" stroke="${INK}" stroke-width="9"/>
  <path d="M-300 1000 q500 -120 900 -20 q500 100 780 -40 v400 h-1680z" fill="#B5CFA3"/>
  ${Array.from({ length: 12 }, (_, i) => `<g transform="translate(${-200 + i * 130} 1080)"><circle r="34" fill="${['#D9653B', '#3B6FB6', '#E8C55A', '#3F8F5A'][i % 4]}" stroke="${INK}" stroke-width="6"/><circle cy="-50" r="24" fill="${['#F0C4A0', '#B9794E', '#E2A878', '#8A5A3C'][i % 4]}" stroke="${INK}" stroke-width="6"/></g>`).join('')}
  <rect x="-300" y="1100" width="1680" height="30" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/>
  <rect x="-300" y="1130" width="1680" height="1300" fill="#7FB069"/>
  ${Array.from({ length: 8 }, (_, i) => `<rect x="${-300 + i * 220}" y="1130" width="110" height="1300" fill="#76A862"/>`).join('')}
  <path d="M-300 1180 h1680 M540 1130 v1300" stroke="#FBF7EE" stroke-width="12"/><ellipse cx="540" cy="1500" rx="260" ry="70" fill="none" stroke="#FBF7EE" stroke-width="12"/>
  <g transform="translate(1180 1500)"><path d="M0 0 v-360 h-200 v360" fill="none" stroke="#FBF7EE" stroke-width="18"/><path d="M0 0 v-360 h-200 v360" fill="none" stroke="${INK}" stroke-width="5"/></g>
</svg>`));
const actors = el('div', 'actors', st.world);
const fx = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="pop">${Array.from({ length: 10 }, (_, i) => `<path d="M${Math.cos(i * 0.63) * 70} ${Math.sin(i * 0.63) * 70} L${Math.cos(i * 0.63) * 150} ${Math.sin(i * 0.63) * 150}" stroke="${INK}" stroke-width="14" stroke-linecap="round"/>`).join('')}</g>
  <path class="trail" d="" stroke="#FBF7EE" stroke-width="16" fill="none" stroke-linecap="round" stroke-dasharray="4 30"/></svg>`);
st.world.appendChild(fx); fx.style.zIndex = 30;
const popFx = fx.querySelector('.pop'), trail = fx.querySelector('.trail');

const C = (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const bounce = await C('bounce', { eyes: '.nothing', mouth: { in: '.figure', x: 0, y: -14.2, rx: 3.4, ry: 2.8, sw: 1.3, hide: 'path[d^="M-3 -15 q3 3.59"]' } });
const gerald = await C('gerald'), randy = await C('randy'), pip = await C('pip'), biscuit = await C('biscuit');
// Gerald's mascot scarf
{ const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<path d="M2 -30 q8 4 14 -2 l2 6 q-8 6 -16 2z" fill="#3B6FB6" stroke="${INK}" stroke-width="1.4"/><path d="M14 -26 l4 14 l4 -2 l-4 -12z" fill="#D9653B" stroke="${INK}" stroke-width="1.2"/>`; gerald.p.figure.appendChild(g); }
// Bounce's whistle
{ const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<path d="M-6 -10 q6 8 12 0" stroke="${INK}" stroke-width="1" fill="none"/><rect x="2" y="-6" width="6" height="3.6" rx="1.4" fill="#B8B1A4" stroke="${INK}" stroke-width="1"/>`; bounce.p.figure.appendChild(g); }

const card = gameCard(st, { who: 'bounce', name: 'COACH BOUNCE · SPORTS', text: '“MAYOR! I caught a fish! It’s Gerald! He bit the line! And me! Do I keep him?!”', pick: 'yes', no: 'Release the goose', yes: 'Keep him!', delay: 0.3 });
const meter = gameMeter(st, { label: 'Press', color: '#B0892A', from: 44, to: 63 });
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['bounce', 'gerald', 'randy', 'pip'], next: 'Would <i>you</i> have kept him? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eBang = E('bang2', 1.1), eSweat = E('sweat', 1.2), eLines = E('lines', 1.2), eSpark = E('sparkle', 1.0), eQ = E('question', 1.0);

const S0 = card.T.scene;
const T = { kick: S0 + 0.7, bite: S0 + 1.6, back: S0 + 2.2, cheer: S0 + 2.6, turn: S0 + 3.0, beak: S0 + 3.2, peck: S0 + 4.0, flatK: S0 + 5.5, meter: S0 + 6.3, end: S0 + 7.5 };
const DURATION = T.end + 2.4;
const TEXT = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [S0, T.kick + 0.4, 'Gerald is the team mascot now.'], [T.beak, T.peck, 'Coach Bounce is a beach ball.'], [T.meter, T.end, 'The Bugle loved it. Bounce did not. 👇']];
const BX = 330, GX = 560;
// the deflating zoom path (screen-wide loop-the-loops)
const zoom = (k) => { const a = k * Math.PI * 5; const r = 360 * (1 - k * 0.6); return [540 + Math.sin(a) * r * 1.1, 1050 - Math.cos(a * 0.8) * r - k * 120 + Math.sin(k * 30) * 30]; };

function render(t) {
  const q = twos(t);
  let cam = { x: 540, y: 1180, zoom: 1.1 };
  if (t >= T.beak && t < T.peck) { const k = ease.inOut(seg(t, T.beak, T.beak + 0.4)); cam = { x: lerp(540, 470, k), y: lerp(1180, 1180, k), zoom: lerp(1.1, 2.0, k) }; }
  if (within(t, T.peck, T.peck + 0.25)) cam.shake = 16;
  st.camera(t, cam);
  hook.render(t, TEXT);
  card.render(t);

  // ---- the team: kick-off, Gerald chases them right, then back left ----
  const players = [[randy, 7.0, 0, 'run'], [pip, 6.4, 1, 'trot'], [biscuit, 6.4, 2, 'trot']];
  players.forEach(([a, s, i, gait]) => {
    const p = travel(q, [[T.kick + i * 0.08, 700 + i * 90, GROUND + i * 20], [T.bite - 0.1, 960 + i * 70, GROUND + i * 20], [T.bite + 0.1, 960 + i * 70, GROUND + i * 20], [T.back + 0.8, -350 - i * 90, GROUND + i * 20]]);
    a.set(q, { x: p.x, y: p.y, s, flip: p.face < 0, gait: p.moving ? gait : null, phase: stridePhase(a, p.dist, s, 1.3), amp: 1.3, rot: p.moving && gait === 'run' ? p.face * 8 : 0,
      armF: a === randy && q > T.bite ? -165 + Math.sin(q * 30) * 15 : null, eyes: q > T.bite ? 1.3 : null, hidden: q > T.back + 0.8 || q < S0, z: 4 + i });
  });
  // Gerald: chases out, chases back, stops by Bounce, turns, the beak
  const gp = travel(q, [[T.kick + 0.3, GX, GROUND], [T.bite, 860, GROUND], [T.bite + 0.25, 860, GROUND], [T.back + 0.9, GX, GROUND]]);
  const lunge = within(q, T.peck - 0.12, T.peck + 0.15) ? 1 : 0;
  gerald.set(q, { x: gp.x - lunge * 60, y: GROUND, s: 6.6, flip: q < T.bite ? false : q < T.turn ? true : true, gait: gp.moving ? 'waddle' : null, phase: stridePhase(gerald, gp.dist, 6.6, 1.4), amp: 1.4,
    head: q >= T.turn && q < T.peck ? -6 : lunge ? 30 : 0, wingRot: gp.moving ? -40 : null, hidden: q < S0, z: 6 });

  // ---- Bounce: cheers, sees the beak, POP, zooms round the pitch deflating, lands flat ----
  const sc = (k) => [1, 1];
  if (q < T.peck) {
    const hopping = within(q, T.cheer, T.turn) || within(q, S0, T.kick);
    const scared = q >= T.beak;
    bounce.set(q, { x: BX, y: GROUND, s: 7.4, gait: hopping ? 'hop' : null, phase: q * 3.4, sx: scared ? 0.92 + Math.sin(q * 60) * 0.02 : 1, sy: scared ? 0.9 : 1, rot: scared ? Math.sin(q * 50) * 3 : 0, mouth: scared ? 0.7 : undefined, hidden: q < S0, z: 5 });
  } else if (q < T.flatK) {
    const k = seg(q, T.peck + 0.1, T.flatK);
    const [x, y] = zoom(k);
    const shrink = 1 - k * 0.45;
    bounce.set(q, { x, y, s: 7.4 * shrink, rot: k * 1440, sx: 1 + Math.sin(q * 40) * 0.08, sy: 1 - Math.sin(q * 40) * 0.08, mouth: 1, z: 12 });
    const pts = Array.from({ length: 12 }, (_, i) => zoom(Math.max(0, k - i * 0.02)));
    trail.setAttribute('d', 'M' + pts.map(([a, b]) => `${a.toFixed(0)} ${b.toFixed(0)}`).join(' L'));
  } else {
    const f = ease.out(seg(q, T.flatK, T.flatK + 0.2));
    bounce.set(q, { x: 360, y: GROUND + 40, s: 6.6, sx: lerp(1, 1.9, f), sy: lerp(1, 0.22, f), rot: 0, z: 5 });
  }
  show(trail, within(q, T.peck + 0.1, T.flatK));
  const pk = seg(t, T.peck, T.peck + 0.3);
  show(popFx, within(t, T.peck, T.peck + 0.3));
  popFx.setAttribute('transform', `translate(${BX + 60} ${GROUND - 260}) scale(${0.6 + pk * 0.9})`); op(popFx, 1 - pk);

  eLines.render(t, T.kick + 0.3, T.bite, 640, 1200);
  eBang.render(t, T.bite, T.back + 0.2, 920, 720);
  eSweat.render(t, T.beak + 0.2, T.peck, 330, 740);
  eSpark.render(t, T.flatK + 0.2, T.end, 360, 1150);
  meter.render(t, T.meter, T.end);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
