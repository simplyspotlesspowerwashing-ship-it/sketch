// "Would you approve it?" · Ep 1 — Pip lights the birthday candle (~12.9s, silent for trending audio)
// Format: a real-looking game card → a finger swipes YES → APPROVED stamp → the consequence plays out → meter drops → CTA.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, GROUP, within, twos, travel, stridePhase, Emote, take, endCard, hookText, rand } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';

const st = new Stage();
const GROUND = 1500, U = 4.6;
const town = makeTown(st, { u: U, ox: 540 - 211 * U, oy: GROUND - 150 * U });
const SVGNS = 'http://www.w3.org/2000/svg';

// ---------- party set dressing ----------
st.world.appendChild(svgEl(`<svg class="prop" viewBox="-200 0 1480 1920" width="1480" height="1920" style="left:-200px;top:0;overflow:visible">
  ${[[-200, 760, 1280, 700], [-200, 860, 1280, 820]].map(([x0, y0, x1, y1], r) => `<path d="M${x0} ${y0} Q540 ${y0 + 130} ${x1} ${y1}" stroke="${INK}" stroke-width="5" fill="none"/>
    ${Array.from({ length: 14 }, (_, i) => { const k = (i + 0.5) / 14, x = lerp(x0, x1, k), y = (1 - k) * (1 - k) * y0 + 2 * k * (1 - k) * (y0 + 130) + k * k * y1; return `<path d="M${x - 26} ${y} l26 54 l26 -54z" fill="${['#D9653B', '#F7D774', '#3B6FB6', '#3F8F5A'][(i + r) % 4]}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`; }).join('')}`).join('')}
</svg>`));
const actorsBack = el('div', 'ab', st.world);
// table + cake (the cake chars in the blast; the candle keeps burning)
const cake = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="tbl"><rect x="400" y="${GROUND - 250}" width="300" height="34" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="8"/><path d="M420 ${GROUND - 216} l-10 216 M680 ${GROUND - 216} l10 216" stroke="${INK}" stroke-width="12"/>
    <path d="M400 ${GROUND - 216} h300 l-14 60 h-272z" fill="#F6DAD3" stroke="${INK}" stroke-width="7"/></g>
  <g class="ck">
    <rect x="440" y="${GROUND - 400}" width="220" height="150" rx="14" fill="#F2C9D8" stroke="${INK}" stroke-width="8"/>
    <path d="M440 ${GROUND - 370} q27 30 55 0 t55 0 t55 0 t55 0" stroke="#FBF7EE" stroke-width="14" fill="none" stroke-linecap="round"/>
    <rect x="475" y="${GROUND - 500}" width="150" height="100" rx="12" fill="#F7E6B5" stroke="${INK}" stroke-width="8"/>
    <path d="M475 ${GROUND - 475} q19 22 37 0 t37 0 t37 0 t37 0" stroke="#FBF7EE" stroke-width="12" fill="none" stroke-linecap="round"/>
    ${[490, 540, 590, 610].map((x, i) => `<circle cx="${x}" cy="${GROUND - 330 + (i % 2) * 30}" r="8" fill="#C23B3B"/>`).join('')}</g>
  <rect x="542" y="${GROUND - 570}" width="16" height="70" rx="4" fill="#3B6FB6" stroke="${INK}" stroke-width="5"/>
  <g class="flame"><path d="M550 ${GROUND - 575} q-16 -22 0 -50 q16 28 0 50z" fill="#F7D774" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M550 ${GROUND - 582} q-6 -10 0 -22 q6 12 0 22z" fill="#F29A3A"/></g>
</svg>`);
st.world.appendChild(cake); cake.style.zIndex = 5;
const ck = cake.querySelector('.ck'), tbl = cake.querySelector('.tbl'), flame = cake.querySelector('.flame');
flame.style.transformBox = 'fill-box'; flame.style.transformOrigin = '50% 100%';
const actorsFront = el('div', 'af', st.world);
const starPath = (r1, r2, n = 14, rot = 0) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i * Math.PI) / n, r = i % 2 ? r2 : r1; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join(' L') + 'z';
// Pip's careful little flame, the fireball, smoke, confetti, the sugar flake
const fx = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="tiny"><path d="M0 0 q40 -16 70 -4 q-30 14 -70 4z" fill="#F29A3A" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>
  <g class="ball"><path d="${starPath(330, 210, 14)}" fill="#E8652A" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/><path d="${starPath(230, 150, 12, 0.2)}" fill="#F29A3A" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/><path d="${starPath(140, 95, 10, 0.4)}" fill="#F7D774" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><circle r="60" fill="#FBF7EE"/></g>
  <g class="smk">${Array.from({ length: 6 }, () => `<circle class="s" r="40" fill="#8C8577" stroke="${INK}" stroke-width="6"/>`).join('')}</g>
  <rect class="flake" x="-9" y="-9" width="18" height="18" rx="3" fill="#FBF7EE" stroke="${INK}" stroke-width="4"/>
  <g class="hatfire"><path d="M0 0 q-16 -20 0 -46 q16 26 0 46z" fill="#F29A3A" stroke="${INK}" stroke-width="5"/></g>
  <g class="puff"><circle r="22" fill="#F2EBDD" stroke="${INK}" stroke-width="5"/><circle cx="26" cy="-6" r="16" fill="#F2EBDD" stroke="${INK}" stroke-width="5"/></g>
</svg>`);
st.world.appendChild(fx); fx.style.zIndex = 30;
const tiny = fx.querySelector('.tiny'), ball = fx.querySelector('.ball'), smokes = [...fx.querySelectorAll('.s')], flake = fx.querySelector('.flake'), hatfire = fx.querySelector('.hatfire'), puff = fx.querySelector('.puff');
const conf = el('div', '', st.hud);
conf.innerHTML = Array.from({ length: 40 }, (_, i) => `<div style="position:absolute;width:${18 + (i % 3) * 6}px;height:${28 + (i % 4) * 6}px;border-radius:4px;border:4px solid ${INK};background:${['#D9653B', '#3F8F5A', '#3B6FB6', '#E8C55A', '#F2EBDD'][i % 5]}"></div>`).join('');
const confs = [...conf.children];

// ---------- cast ----------
const C = (id, parent, o = {}) => Actor.load(st, id, { parent, calm: true, ...o });
const randy = await C('randy', actorsBack, { mouth: { in: '.head > g', x: 0, y: 11.5, rx: 3.6, ry: 3.2, sw: 2.2, hide: 'path[d="M-5 10 q5 5 10 0"]' } });
const gerald = await C('gerald', actorsBack), biscuit = await C('biscuit', actorsBack), bounce = await C('bounce', actorsBack, { eyes: '.nothing' });
const pip = await C('pip', actorsFront, { mouth: { in: '.head', x: 2, y: -28.4, rx: 2.3, ry: 2, sw: 1.1, hide: 'path[d="M0 -29 q2 2.4 4 0"]' } });
// party hats
const hatOn = (a, x, y, s = 1, c = '#3B6FB6') => { const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-7 0 l7 -20 l7 20z" fill="${c}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M-4 -8 l8 0 M-2 -14 l4 0" stroke="#F7D774" stroke-width="1.6"/><circle cy="-21" r="2.4" fill="#F7D774" stroke="${INK}" stroke-width="1.2"/></g>`; (a.p.head ?? a.p.figure).appendChild(g); return g; };
hatOn(randy, 1, -73, 1, '#C23B3B'); hatOn(gerald, 9, -60, 0.8, '#3F8F5A'); hatOn(biscuit, 23, -44, 0.8, '#7A5C9C');
// soot layer: everyone but Pip goes charcoal after the sneeze
const sooty = [randy, gerald, biscuit, bounce];

// ---------- the game card (HUD) ----------
const card = el('div', 'gcard', st.hud, `
  <div class="gwho"><img src="/press/cast/characters/pip/pip-neutral.svg"><span>PIP, A BABY DRAGON</span></div>
  <p class="gtext">“Dear Mayor. Can I light the candles on Randy’s birthday cake? Love, Pip”</p>
  <p class="ghint">← no · yes →</p>
  <div class="gstamp">APPROVED</div>`);
const choices = el('div', 'gchoices', st.hud, `<div class="gchip no"><b>✗</b><span>Absolutely not</span></div><div class="gchip yes"><span>Go on then</span><b>✓</b></div>`);
const chipYes = choices.querySelector('.yes'), stamp = card.querySelector('.gstamp');
const finger = svgEl(`<svg class="prop" viewBox="-60 -20 120 200" width="120" height="200" style="left:0;top:0;overflow:visible;z-index:60">
  <path d="M-14 0 q14 -18 28 0 v70 q30 -10 40 14 q20 0 22 24 v40 q0 40 -40 52 h-46 q-30 -10 -40 -50 l-14 -50 q-4 -16 10 -18 q12 0 18 16 l8 18z" fill="#FBF7EE" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
  <path d="M14 74 v34 M50 92 v26" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></svg>`);
st.hud.appendChild(finger);
const tapRing = el('div', '', st.hud); Object.assign(tapRing.style, { position: 'absolute', width: '60px', height: '60px', borderRadius: '50%', border: `8px solid ${INK}` });
const dim = el('div', '', st.hud); Object.assign(dim.style, { position: 'absolute', inset: 0, background: 'rgba(41,35,31,.45)' });
st.hud.insertBefore(dim, card);

// meter (game style)
const meter = el('div', 'gmeter', st.hud, `<div class="mt"><span>People</span><b class="mv">62</b></div><div class="bar"><div class="fill"></div></div><div class="delta">−20</div>`);
const mFill = meter.querySelector('.fill'), mVal = meter.querySelector('.mv'), mDelta = meter.querySelector('.delta');
const hook = hookText(st, { y: 210 }); 
const end = endCard(st, { cast: ['pip', 'randy', 'gerald', 'bounce'], tagline: '20 problems a day. Yes or no.', next: 'What would <i>you</i> pick? 👇' });

const E = (k, s) => new Emote(st.hud, k, { size: s });
const eHeart = E('heart', 0.7), eBang = E('bang2', 1.1), eSweat = E('sweat', 1.0), eDots = E('dots', 0.9);

// ---------- timing ----------
const T = { finger: 1.55, touch: 2.15, drag: 2.2, stamp: 2.6, fly: 2.95, scene: 3.15, pipIn: 3.15, pipStop: 3.85, breathe: 4.0, lit: 4.6, cheer: 4.85,
  flake: 5.75, ah1: 6.0, ah2: 6.45, choo: 7.0, after: 7.35, blow: 8.45, meter: 9.2, end: 10.6 };
const DURATION = T.end + 2.4;
const TEXT = [[0, T.scene, 'POV: you’re the Mayor of Bad Town'], [T.meter, T.end, 'Would you have said <b>NO</b>? 👇']];
const PIP_X = 300, RX = 790;

function render(t) {
  const q = twos(t);
  const shake = within(t, T.choo, T.choo + 0.6) ? 26 * (1 - seg(t, T.choo, T.choo + 0.6)) : 0;
  const push = ease.inOut(seg(t, T.ah1, T.choo));
  st.camera(t, { x: lerp(540, 470, push), y: lerp(1170, 1150, push), zoom: lerp(1.28, 1.5, push) * (t >= T.after ? 1 : 1), shake });
  town.render(t, { color: '#CFE3EE', sunXY: [880, 260], hours: 16 });
  hook.render(t, TEXT);

  // ---- the card phase ----
  const inCard = t < T.scene;
  show(dim, inCard); op(dim, 1 - seg(t, T.fly, T.scene));
  show(card, inCard); show(choices, inCard && t < T.fly);
  const pop = spring(t, 0, { f: 2.5, d: 9 });
  const dragK = ease.out(seg(t, T.drag, T.stamp));
  const flyK = ease.in(seg(t, T.fly, T.scene));
  tf(card, `translate(-50%, -50%) translateX(${dragK * 90 + flyK * 1100}px) rotate(${dragK * 6 + flyK * 25}deg) scale(${0.85 + 0.15 * pop})`);
  op(stamp, t >= T.stamp ? 1 : 0); tf(stamp, `translate(-50%, -50%) rotate(-12deg) scale(${t >= T.stamp ? 1 + 1.2 * Math.exp(-(t - T.stamp) * 16) : 1})`);
  chipYes.classList.toggle('on', t >= T.drag);
  // finger: comes in from the bottom right, touches the card, drags right, leaves
  const fIn = ease.out(seg(t, T.finger, T.touch)), fOut = ease.in(seg(t, T.stamp + 0.05, T.fly + 0.1));
  const fx0 = lerp(1000, 560, fIn) + dragK * 90 + fOut * 500, fy0 = lerp(1900, 1000, fIn) + fOut * 400;
  show(finger, t >= T.finger && t < T.scene);
  tf(finger, `translate(${fx0 - 60}px, ${fy0 + 20}px) rotate(${-14 + dragK * 8}deg) scale(${within(t, T.touch, T.stamp) ? 0.94 : 1})`);
  const tr = seg(t, T.touch, T.touch + 0.35);
  show(tapRing, within(t, T.touch, T.touch + 0.35));
  tf(tapRing, `translate(${fx0 - 30}px, ${fy0 - 30}px) scale(${0.6 + tr * 1.6})`); op(tapRing, 1 - tr);

  // ---- the party ----
  const soot = t >= T.after;
  const sf = soot ? 'brightness(.5) saturate(.25) contrast(1.15)' : 'none';
  for (const a of sooty) if (a.wrap._f !== sf) { a.wrap.style.filter = sf; a.wrap._f = sf; }
  if (ck._f !== soot) { ck.style.filter = soot ? 'brightness(.42) saturate(.4)' : ''; tbl.style.filter = soot ? 'brightness(.5) saturate(.4)' : ''; ck._f = soot; }
  const lean = snap2(q);
  const cheer = within(q, T.cheer, T.flake);
  const hop = (i) => cheer ? Math.abs(Math.sin((q - T.cheer) * 9 + i)) * 60 : 0;
  // Randy (birthday boy) on the right of the cake
  const blowing = within(q, T.blow, T.blow + 0.5);
  randy.set(q, { x: RX, y: GROUND, s: 7.4, flip: true, lift: hop(0), head: soot ? 0 : -lean * 10, rot: lean * 14, armF: cheer ? -170 : soot ? -10 : null, armB: cheer ? -160 : null,
    eyes: within(q, T.choo - 0.4, T.choo) ? 1.3 : soot ? (Math.floor((q - T.after) * 2.2) % 3 === 0 ? 0.15 : 1) : null, mouth: blowing ? 1 : undefined, z: 2 });
  gerald.set(q, { x: 120, y: GROUND + 20, s: 6.4, lift: hop(1), rot: -lean * 16, head: -lean * 20, z: 1 });
  bounce.set(q, { x: 930, y: GROUND + 40, s: 6.6, flip: true, lift: hop(2), rot: lean * 18, z: 3 });
  biscuit.set(q, { x: 1060, y: GROUND - 10, s: 6.0, flip: true, lift: hop(3), rot: lean * 12, head: lean * -10, z: 0 });
  // Pip trots in, breathes a careful flame, then the flake, the hitches, the sneeze
  const pp = travel(q, [[T.pipIn, -200, GROUND], [T.pipStop, PIP_X, GROUND]]);
  const breathe = within(q, T.breathe, T.lit) ? Math.sin(Math.PI * seg(q, T.breathe, T.lit)) : 0;
  const hitch = Math.max(within(q, T.ah1, T.ah1 + 0.35) ? Math.sin(Math.PI * seg(q, T.ah1, T.ah1 + 0.35)) : 0, within(q, T.ah2, T.choo) ? seg(q, T.ah2, T.choo) : 0);
  const choo = within(q, T.choo, T.choo + 0.4);
  pip.set(q, { x: pp.x - (choo ? 40 : 0), y: GROUND + 20, s: 7.0, gait: pp.moving ? 'trot' : null, phase: stridePhase(pip, pp.dist, 7, 1.2), amp: 1.2, hidden: q < T.pipIn,
    sy: 1 + breathe * 0.06 + hitch * 0.08 - (choo ? 0.14 : 0), sx: 1 - hitch * 0.03 + (choo ? 0.12 : 0), head: -hitch * 22 + (choo ? 22 : 0) + (cheer ? -8 : 0),
    eyes: hitch > 0.2 || choo ? 0.12 : null, mouth: within(q, T.lit - 0.25, T.lit) || choo ? 1 : undefined, lift: cheer ? hop(4) : 0, z: 4 });
  // careful flame from Pip to the candle
  show(tiny, within(q, T.lit - 0.25, T.lit + 0.05));
  tiny.setAttribute('transform', `translate(${PIP_X + 150} ${GROUND - 560}) rotate(-6) scale(${1 + Math.sin(q * 40) * 0.1})`);
  op(flame, q >= T.lit ? 1 : 0);
  tf(flame, `scale(${(q >= T.lit ? spring(q, T.lit, { f: 3, d: 8 }) : 0) * (1 + Math.sin(t * 26) * 0.08)}) ${blowing ? `skewX(${-seg(q, T.blow, T.blow + 0.2) * 40}deg)` : ''}`);
  if (q >= T.blow + 0.2) op(flame, 0);
  // the sugar flake drifts onto Pip's nose
  const fk = seg(q, T.flake, T.ah1);
  show(flake, within(q, T.flake, T.choo));
  flake.setAttribute('transform', `translate(${lerp(560, PIP_X + 70, fk) + Math.sin(fk * 9) * 20} ${lerp(GROUND - 900, GROUND - 470, fk)}) rotate(${fk * 200})`);
  // the fireball
  const bk = seg(t, T.choo, T.after + 0.1);
  show(ball, within(t, T.choo, T.after + 0.1));
  ball.setAttribute('transform', `translate(${PIP_X + 330} ${GROUND - 470}) rotate(${bk * 30}) scale(${ease.back(Math.min(1, bk * 1.6)) * 2.0})`);
  op(st.flash, within(t, T.after - 0.05, T.after + 0.25) ? 1 - seg(t, T.after - 0.05, T.after + 0.25) : 0);
  // smoke, Randy's smouldering hat, the final puff
  smokes.forEach((s, i) => { const k = soot ? ((t - T.after) * 0.5 + i / 6) % 1 : 0; s.setAttribute('opacity', soot ? 0.85 * Math.sin(Math.PI * k) : 0); s.setAttribute('cx', [790, 560, 930, 200, 680, 820][i] + Math.sin(k * 5 + i) * 24); s.setAttribute('cy', [GROUND - 760, GROUND - 600, GROUND - 520, GROUND - 600, GROUND - 640, GROUND - 700][i] - k * 260); s.setAttribute('r', 18 + k * 34); });
  show(hatfire, soot && q < T.blow + 0.6);
  hatfire.setAttribute('transform', `translate(${RX + 10} ${GROUND - 7.4 * 96}) scale(${1 + Math.sin(t * 24) * 0.12})`);
  const pk = seg(q, T.blow, T.blow + 0.5);
  show(puff, within(q, T.blow, T.blow + 0.5));
  puff.setAttribute('transform', `translate(${lerp(RX - 90, 600, pk)} ${GROUND - 600}) scale(${0.6 + pk})`);
  op(puff, 1 - pk);

  // confetti on the cheer
  show(conf, within(t, T.cheer, T.flake + 0.6));
  confs.forEach((c, i) => { const k = t - T.cheer - (i % 6) * 0.04; tf(c, `translate(${540 + (rand(i) - 0.5) * 1000 + Math.sin(k * 3 + i) * 30}px, ${-60 + k * (520 + rand(i + 4) * 260)}px) rotate(${k * (220 + i * 9)}deg) scaleX(${Math.cos(k * 8 + i)})`); });

  // emotes
  eHeart.render(t, T.lit + 0.1, T.flake, 560, 820);
  eBang.render(t, T.ah1, T.choo, 760, 560);
  eSweat.render(t, T.after + 0.4, T.meter + 0.5, 300, 800);
  eDots.render(t, T.blow + 0.6, T.end, 760, 520, { jiggle: false });

  // meter drops
  const mk = seg(t, T.meter + 0.15, T.meter + 0.7);
  show(meter, t >= T.meter && t < T.end);
  tf(meter, `translateX(-50%) scale(${spring(t, T.meter, { f: 2.6, d: 9 })})`);
  const v = Math.round(lerp(62, 42, ease.out(mk)));
  mFill.style.width = `${v}%`; mVal.textContent = v; mVal.style.color = v < 50 ? '#C23B3B' : INK;
  op(mDelta, t >= T.meter + 0.15 ? 1 : 0); tf(mDelta, `translateY(${-seg(t, T.meter + 0.15, T.end) * 40}px)`);

  end.render(t, T.end);
}
// guests lean away from Pip during the "ah… ah…" (pose-to-pose)
function snap2(q) { if (q < T.ah1) return 0; if (q < T.choo) return ease.back(seg(q, T.ah1, T.ah1 + 0.15)) * (0.6 + 0.4 * seg(q, T.ah2, T.choo)); if (q < T.after) return 1; return 0; }
register({ stage: st, duration: DURATION, render });
