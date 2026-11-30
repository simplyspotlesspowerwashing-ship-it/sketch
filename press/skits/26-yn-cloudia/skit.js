// Ep 6 · The picnic (REJECTED). Cloudia is a rain cloud with feelings. She tries not to cry → drizzle → downpour → flood. Gerald loves it. Randy drifts past, deadpan.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, Emote, take, endCard, hookText, rand } from '../engine/engine.js';
import { makeTown, mix } from '../engine/town.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const GROUND = 1500, U = 3.2;
const SVGNS = 'http://www.w3.org/2000/svg';
const town = makeTown(st, { u: U, ox: 540 - 200 * U, oy: GROUND - 180 * U, road: false });
const gloom = el('div', '', st.root); st.root.insertBefore(gloom, st.hud);
Object.assign(gloom.style, { position: 'absolute', inset: 0, background: '#4A5470', mixBlendMode: 'multiply', opacity: 0, pointerEvents: 'none' });
const sky = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="rainbow" opacity="0">${['#C23B3B', '#E8943A', '#F7D774', '#5FA77A', '#3B6FB6', '#7A5C9C'].map((c, i) => `<path d="M${40 + i * 30} 1200 a${500 - i * 30} ${500 - i * 30} 0 0 1 ${1000 - i * 60} 0" fill="none" stroke="${c}" stroke-width="30"/>`).join('')}</g></svg>`);
st.world.appendChild(sky); sky.style.zIndex = 1;
const rainbow = sky.querySelector('.rainbow');
// the picnic blanket (becomes a raft), the basket, a sandwich
const pic = svgEl(`<svg class="prop" viewBox="-260 -60 520 120" width="520" height="120" style="left:0;top:0;overflow:visible">
  <path d="M-240 0 l40 -40 h400 l40 40z" fill="#E86A5A" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
  ${[-160, -60, 40, 140].map((x) => `<path d="M${x} 0 l20 -40" stroke="#FBF7EE" stroke-width="16"/>`).join('')}<path d="M-220 -20 h440" stroke="#FBF7EE" stroke-width="12"/>
  <path d="M-240 0 h480 v14 h-480z" fill="#C8564A" stroke="${INK}" stroke-width="7"/></svg>`);
st.world.appendChild(pic); pic.style.zIndex = 3;
const basket = svgEl(`<svg class="prop" viewBox="-80 -110 160 120" width="160" height="120" style="left:0;top:0;overflow:visible"><path d="M-60 -60 q60 -70 120 0" stroke="${INK}" stroke-width="9" fill="none"/><path d="M-70 -60 h140 l-14 70 h-112z" fill="#C8A26A" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-60 -30 h120 M-56 -8 h112" stroke="#9C7742" stroke-width="7"/></svg>`);
st.world.appendChild(basket); basket.style.zIndex = 4;
const brolly = svgEl(`<svg class="prop" viewBox="-40 -60 80 90" width="80" height="90" style="left:0;top:0;overflow:visible"><path d="M-34 0 q34 -50 68 0 q-11 -8 -23 0 q-11 -8 -22 0 q-12 -8 -23 0z" fill="#F7D774" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M0 -4 v40" stroke="${INK}" stroke-width="5"/></svg>`);
st.world.appendChild(brolly); brolly.style.zIndex = 9;
const actors = el('div', 'actors', st.world);
// flood water (in front of everyone's legs)
const water = svgEl(`<svg class="prop" viewBox="-200 0 1480 1200" width="1480" height="1200" style="left:-200px;top:0;overflow:visible"><path class="wv" d="" fill="#7FB7D9" stroke="${INK}" stroke-width="8" opacity=".92"/><path class="wv2" d="" fill="none" stroke="#FBF7EE" stroke-width="8" stroke-linecap="round"/></svg>`);
st.world.appendChild(water); water.style.zIndex = 8;
const wv = water.querySelector('.wv'), wv2 = water.querySelector('.wv2');
const rain = el('div', '', st.world); rain.style.cssText = 'position:absolute;z-index:10';
rain.innerHTML = Array.from({ length: 110 }, (_, i) => `<div style="position:absolute;width:9px;height:${36 + (i % 3) * 12}px;border-radius:5px;background:#7FB7D9;border:3px solid ${INK}"></div>`).join('');
const drops = [...rain.children];
const plop = svgEl(`<svg class="prop" viewBox="-20 -30 40 50" width="40" height="50" style="left:0;top:0;overflow:visible"><path d="M0 -26 q16 20 16 30 a16 16 0 0 1 -32 0 q0 -10 16 -30z" fill="#9CC9E8" stroke="${INK}" stroke-width="5"/></svg>`);
st.world.appendChild(plop); plop.style.zIndex = 11;
const flash = el('div', '', st.hud); Object.assign(flash.style, { position: 'absolute', inset: 0, background: '#fff', opacity: 0 });

const C = (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const cloudia = await C('cloudia'), randy = await C('randy'), pip = await C('pip'), gerald = await C('gerald');
const card = gameCard(st, { who: 'cloudia', name: 'CLOUDIA · NEWS & WEATHER', text: '“BREAKING. Can I do the weather at the town picnic? I promise to be happy.”', pick: 'no', no: 'Sorry, no', yes: 'Of course!', delay: 0 });
const meter = gameMeter(st, { label: 'People', color: '#D9653B', from: 66, to: 41 });
const hook = hookText(st, { y: 1560 }), hookTop = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['cloudia', 'randy', 'gerald', 'pip'], next: 'Would <i>you</i> have said yes? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eTear1 = E('sweat', 0.9), eTear2 = E('sweat', 0.8), eHeart = E('heart', 0.9), eHeart2 = E('heart', 0.6), eDots = E('dots', 0.9), eQ = E('question', 0.9);

// end button: the raft drifts past the camera (foreground, in the HUD), Randy deadpan
const endEl = [...st.hud.querySelectorAll('.endcard')].pop();
const fgWater = svgEl(`<svg viewBox="0 0 1080 400" width="1080" height="400" style="position:absolute;left:0;top:1520px;overflow:visible"><path class="w" d="" fill="#7FB7D9" stroke="${INK}" stroke-width="10"/></svg>`);
st.hud.insertBefore(fgWater, endEl);
const fgW = fgWater.querySelector('.w');
const fg = el('div', '', st.hud); Object.assign(fg.style, { position: 'absolute', left: 0, top: 0, transformOrigin: '0 0' });
st.hud.insertBefore(fg, endEl);
const picFg = pic.cloneNode(true), brollyFg = brolly.cloneNode(true); fg.appendChild(picFg); fg.appendChild(brollyFg);
const fgActors = el('div', '', fg);
const randyFg = await Actor.load(st, 'randy', { parent: fgActors, calm: true }), pipFg = await Actor.load(st, 'pip', { parent: fgActors, calm: true });
brollyFg.style.zIndex = 9; picFg.style.zIndex = 3;
const S0 = card.T.scene;
const T = { drift: S0, hold: S0 + 0.8, drop: S0 + 1.7, drizzle: S0 + 2.4, pour: S0 + 3.2, thunder: S0 + 3.7, flood: S0 + 3.8, full: S0 + 5.2, cheer: S0 + 5.5, sun: S0 + 6.0, meter: S0 + 6.9, button: S0 + 7.9, end: S0 + 9.9 };
const DURATION = T.end + 2.4;
const TEXT = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [S0 + 0.1, T.drop, 'Cloudia is fine. Totally fine.'], [T.drop + 0.1, T.pour + 0.4, 'Cloudia is not fine.'], [T.full, T.meter, 'Gerald has never been happier.'], [T.meter, T.button, 'Should’ve said yes. 👇']];
const TOP = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [T.button + 0.2, T.end, 'Randy is fine.']];
const BL = [500, GROUND + 40];

function render(t) {
  const q = twos(t);
  st.camera(t, { x: 540, y: 1180, zoom: 1.12, shake: within(t, T.thunder, T.thunder + 0.4) ? 14 : 0 });
  const sad = t < T.drop ? 0 : t < T.drizzle ? 0.3 : t < T.pour ? 0.6 : t < T.sun ? 1 : 0;
  op(gloom, (t < T.sun ? sad : 1 - seg(t, T.sun, T.sun + 0.6)) * 0.55);
  town.render(t, { color: mix('#CFE3EE', '#7C8796', t < T.sun ? sad : 1 - seg(t, T.sun, T.sun + 0.6)), sunXY: sad > 0.5 ? [-300, -300] : [880, 300], hours: 13 });
  hook.render(t, TEXT.slice(1)); hookTop.render(t, TOP);
  card.render(t);
  op(flash, within(t, T.thunder, T.thunder + 0.12) ? 0.8 : 0);
  op(rainbow, t >= T.sun ? ease.out(seg(t, T.sun, T.sun + 0.8)) * 0.9 : 0);

  // ---- Cloudia: drifts over, sulks, sobs, then cheers up seeing Gerald ----
  const sob = t >= T.pour && t < T.sun ? Math.sin(t * 18) * 0.05 : 0;
  const shiver = within(t, T.drop, T.pour) ? Math.sin(t * 40) * 3 : 0;
  const inBtn = t >= T.button;
  const happy = t >= T.cheer;
  const cx = lerp(1300, 560, ease.out(seg(t, T.drift, T.drift + 0.8)));
  const hold = within(t, T.hold, T.drop) ? ease.inOut(seg(t, T.hold, T.drop - 0.15)) : 0;   // holding it in: puffs up, trembles
  const dTk = take(q, T.drop, 0.5);
  const tremble = hold ? Math.sin(t * 60) * 2 + Math.sin(t * 60) * 5 * hold : 0;
  cloudia.set(q, { x: cx + shiver + tremble, y: 1010 + Math.sin(q * 2) * 12, s: 8.4, sx: (1 + sob - hold * 0.07) * dTk.sx, sy: (1 - sob + hold * 0.1) * dTk.sy, eyes: hold > 0.2 ? 0.25 : null, rot: happy ? Math.sin(q * 8) * 4 : 0, shadow: 0, z: 2 });
  const f = happy ? 'saturate(1.2) sepia(.35) hue-rotate(-30deg)' : `brightness(${1 - sad * 0.45}) saturate(${1 - sad * 0.7})`;
  if (cloudia.wrap._f !== f) { cloudia.wrap.style.filter = f; cloudia.wrap._f = f; }

  // ---- rain: one drop, drizzle, downpour, stops ----
  const amount = t < T.drizzle ? 0 : t < T.pour ? 0.2 : t < T.sun ? 1 : 0;
  drops.forEach((d, i) => { const on = i < amount * drops.length; show(d, on); if (!on) return; const sp = 1100 + rand(i) * 500; const y = ((t * sp + rand(i + 7) * 900) % 900) + 1000; const x = amount < 0.5 ? 360 + rand(i + 3) * 400 : -100 + rand(i + 3) * 1300; tf(d, `translate(${x}px, ${y}px) rotate(10deg)`); });
  const pk = seg(t, T.drop, T.drop + 0.4);
  show(plop, within(t, T.drop, T.drop + 0.45));
  tf(plop, `translate(${640 - 20}px, ${lerp(1000, GROUND - 330, ease.in(pk)) - 30}px) scale(1.2)`);

  // ---- flood rises; the blanket becomes a raft ----
  const lvl = ease.inOut(seg(t, T.flood, T.full));
  const wy = lerp(GROUND + 260, GROUND - 120, lvl);
  const wave = (x) => wy + Math.sin(x / 70 + t * 4) * 14;
  const pts = Array.from({ length: 31 }, (_, i) => -200 + i * 50);
  wv.setAttribute('d', `M-200 1920 L${pts.map((x) => `${x} ${wave(x).toFixed(1)}`).join(' L')} L1280 1920z`);
  wv2.setAttribute('d', `M60 ${wave(60) + 30} q40 -14 80 0 M560 ${wave(560) + 40} q40 -14 80 0 M900 ${wave(900) + 26} q40 -14 80 0`);
  show(water, t >= T.flood);
  const floating = lvl > 0.55;
  const drift = floating ? (t - (T.flood + 0.9)) * 70 : 0;
  const by = floating ? wave(BL[0] + drift) - 6 : BL[1];
  const bob = floating ? Math.sin(t * 3) * 4 : 0;
  tf(pic, `translate(${BL[0] + drift - 260}px, ${by - 60}px) rotate(${bob}deg)`);
  tf(basket, `translate(${BL[0] + drift + 190 - 80 + (floating ? Math.sin(t * 2) * 40 : 0)}px, ${(floating ? wave(BL[0] + drift + 190) - 20 : BL[1] - 40) - 110}px) rotate(${floating ? Math.sin(t * 2.4) * 14 : 0}deg)`);

  // ---- Randy + Pip on the blanket; Gerald swims happily ----
  const rTk = take(q, T.drop + 0.4, 0.6);
  const lookUp = q >= T.drop + 0.4 && q < T.pour;
  randy.set(q, { x: BL[0] + drift + 90, y: by - 30, s: 6.8, flip: true, sx: rTk.sx, sy: rTk.sy, head: lookUp ? -20 : 0, armF: q >= T.drizzle ? -150 : null, eyes: q >= T.full ? 0.4 : null, rot: bob, z: 6, hidden: inBtn });
  pip.set(q, { x: BL[0] + drift - 110, y: by - 20, s: 6.2, head: lookUp ? -18 : 0, eyes: q >= T.thunder ? 1.3 : null, armF: q >= T.flood ? -170 : null, rot: bob, z: 6, hidden: inBtn });
  show(brolly, q >= T.drizzle && !inBtn); show(pic, !inBtn); show(basket, !inBtn);
  tf(brolly, `translate(${BL[0] + drift + 90 - 8 - 40}px, ${by - 30 - 6.8 * 70 - 60}px) rotate(${bob - 8}deg) scale(1.5)`);
  const gx = 860 + (floating ? Math.sin(t * 1.6) * 160 - 120 : 0);
  gerald.set(q, { x: gx, y: floating ? wave(gx) + 120 : GROUND + 60, s: 6.6, flip: floating && Math.cos(t * 1.6) < 0, wingRot: q >= T.pour ? -50 + Math.sin(q * 20) * 25 : null, head: q >= T.pour ? -10 : 0, z: 7 });

  // ---- end button: foreground raft drifts across, Randy deadpan with his umbrella ----
  show(fg, inBtn && t < T.end); show(fgWater, inBtn && t < T.end);
  if (inBtn && t < T.end) {
    const k = seg(t, T.button, T.end), F = 1.9, sxp = lerp(-650, 1750, k), bobF = Math.sin(t * 3) * 3;
    tf(fg, `translate(${sxp - 500 * F}px, ${1640 - BL[1] * F}px) scale(${F})`);
    fgW.setAttribute('d', `M0 400 L${Array.from({ length: 23 }, (_, i) => `${i * 50} ${(60 + Math.sin(i * 0.9 + t * 4) * 14).toFixed(1)}`).join(' L')} L1080 400z`);
    tf(picFg, `translate(${500 - 260}px, ${BL[1] - 60}px) rotate(${bobF}deg)`);
    randyFg.set(q, { x: 590, y: BL[1] - 30, s: 6.8, flip: true, armF: -150, eyes: 0.4, rot: bobF, z: 6 });
    pipFg.set(q, { x: 390, y: BL[1] - 20, s: 6.2, eyes: 0.4, rot: bobF, z: 6 });
    tf(brollyFg, `translate(${590 - 8 - 40}px, ${BL[1] - 30 - 6.8 * 70 - 60}px) rotate(${bobF - 8}deg) scale(1.5)`);
  }
  eTear1.render(t, T.drop - 0.1, T.pour, 470, 820); eTear2.render(t, T.drizzle, T.sun, 650, 830);
  eQ.render(t, T.drop + 0.5, T.drizzle, 700, 820);
  eHeart.render(t, T.pour + 0.2, T.button, 940, 1040); eHeart2.render(t, T.cheer, T.button, 720, 420);
  eDots.render(t, T.sun + 0.4, T.meter, 690, 840, { jiggle: false });
  meter.render(t, T.meter, T.button);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
