// Ep 3 · The giant duck (APPROVED). Barb's helicopter pokes it with a giant pin. It doesn't pop. It leaves — with the helicopter.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, Emote, take, endCard, hookText } from '../engine/engine.js';
import { makeTown, mix } from '../engine/town.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const GROUND = 1500, U = 3.2;
const town = makeTown(st, { u: U, ox: 540 - 200 * U, oy: GROUND - 150 * U });
const shade = el('div', '', st.root); st.root.insertBefore(shade, st.hud);
Object.assign(shade.style, { position: 'absolute', inset: 0, background: '#4A5470', mixBlendMode: 'multiply', opacity: 0, pointerEvents: 'none' });

// the giant inflatable duck
const duck = svgEl(`<svg class="prop" viewBox="-400 -330 800 620" width="800" height="620" style="left:0;top:0;overflow:visible">
  <ellipse cx="20" cy="120" rx="330" ry="150" fill="#F7D774" stroke="${INK}" stroke-width="14"/>
  <path d="M260 60 q90 -40 110 40 q-40 50 -110 40z" fill="#F7D774" stroke="${INK}" stroke-width="14" stroke-linejoin="round"/>
  <circle cx="-170" cy="-60" r="150" fill="#F7D774" stroke="${INK}" stroke-width="14"/>
  <path d="M-310 -50 q-90 -10 -100 30 q40 40 110 20z" fill="#E8862A" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
  <circle cx="-210" cy="-100" r="22" fill="${INK}"/><circle cx="-218" cy="-108" r="7" fill="#fff"/>
  <path d="M-40 80 q80 -60 170 0 q-80 50 -170 0z" fill="#F2C14E" stroke="${INK}" stroke-width="10"/>
  <ellipse cx="-110" cy="-140" rx="40" ry="20" fill="#fff" opacity=".5"/><ellipse cx="60" cy="40" rx="70" ry="22" fill="#fff" opacity=".4"/>
  <path d="M-20 270 v70" stroke="${INK}" stroke-width="6"/></svg>`);
st.world.appendChild(duck); duck.style.zIndex = 4; duck.style.transformOrigin = '400px 330px';
// Barb's police helicopter, Barb in the window
const heli = svgEl(`<svg class="prop" viewBox="-260 -170 520 300" width="520" height="300" style="left:0;top:0;overflow:visible">
  <g class="pin"><path d="M-170 10 h-330" stroke="#B8B1A4" stroke-width="14" stroke-linecap="round"/><path d="M-170 10 h-330" stroke="${INK}" stroke-width="3" opacity=".5"/><circle cx="-160" cy="10" r="26" fill="#C23B3B" stroke="${INK}" stroke-width="8"/></g>
  <path d="M120 -10 l140 -30 v40 l-140 30z" fill="#3B6FB6" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="M250 -60 v80" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>
  <ellipse cx="0" cy="0" rx="170" ry="100" fill="#3B6FB6" stroke="${INK}" stroke-width="10"/>
  <circle cx="-70" cy="-10" r="62" fill="#CFE3EE" stroke="${INK}" stroke-width="9"/>
  <clipPath id="bw"><circle cx="-70" cy="-10" r="56"/></clipPath>
  <image class="bn" href="/press/cast/characters/barb/barb-neutral.svg" x="-140" y="-80" width="140" height="140" clip-path="url(#bw)"/>
  <image class="ba" href="/press/cast/characters/barb/barb-annoyed.svg" x="-140" y="-80" width="140" height="140" clip-path="url(#bw)" opacity="0"/>
  <text x="70" y="30" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="#FBF7EE">POLICE</text>
  <path d="M-80 100 v30 M80 100 v30 M-140 130 h280" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
  <path d="M0 -100 v-30" stroke="${INK}" stroke-width="12"/><g class="rotor"><rect x="-240" y="-146" width="480" height="18" rx="9" fill="${INK}"/></g></svg>`);
st.world.appendChild(heli); heli.style.zIndex = 6;
const pin = heli.querySelector('.pin'), rotor = heli.querySelector('.rotor'), bN = heli.querySelector('.bn'), bA = heli.querySelector('.ba');
pin.style.transformBox = 'fill-box'; pin.style.transformOrigin = '100% 50%'; rotor.style.transformBox = 'fill-box'; rotor.style.transformOrigin = '50% 50%';
const tether = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible"><path class="tl" d="" stroke="${INK}" stroke-width="6" fill="none"/></svg>`);
st.world.appendChild(tether); tether.style.zIndex = 5; const tl = tether.querySelector('.tl');
const actors = el('div', 'actors', st.world);

const C = (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const gerald = await C('gerald'), randy = await C('randy'), pip = await C('pip');
const card = gameCard(st, { who: 'barb', name: 'CHIEF BARB · POLICE', text: '“The giant inflatable duck from the carnival has broken loose. It’s blocking the sun. Shoot it down?”', pick: 'yes', no: 'Leave it', yes: 'Take it down', delay: 0.4 });
const meter = gameMeter(st, { label: 'Law', color: '#3B6FB6', from: 61, to: 44 });
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['barb', 'gerald', 'randy', 'pip'], next: 'Would <i>you</i> have said no? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eBang = E('bang2', 1.2), eQ = E('question', 1.0), eH1 = E('heart', 0.8), eH2 = E('heart', 0.6), eSweat = E('sweat', 1.0), eLines = E('lines', 1.1);

const S0 = card.T.scene;
const T = { heliIn: S0 + 0.2, aim: S0 + 1.2, poke: S0 + 1.7, bend: S0 + 1.9, honk: S0 + 2.45, lift: S0 + 2.7, gone: S0 + 4.6, sad: S0 + 4.6, meter: S0 + 5.6, end: S0 + 6.8 };
const DURATION = T.end + 2.4;
const TEXT = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [T.lift + 0.6, T.meter, 'The duck has left town.'], [T.meter, T.end, 'Lost: one (1) police helicopter. 👇']];
const DUCK = [360, 640], DS = 0.78;

function render(t) {
  const q = twos(t);
  st.camera(t, { x: 540, y: 1100, zoom: 1.0, shake: within(t, T.poke, T.poke + 0.25) ? 8 : 0 });
  const lifting = seg(t, T.lift, T.gone);
  const shadeK = t < T.lift ? 1 : 1 - ease.inOut(seg(t, T.lift + 0.6, T.gone));
  op(shade, shadeK * 0.55);
  town.render(t, { color: mix('#CFE3EE', '#8C97A3', shadeK), sunXY: [560, lerp(560, 260, ease.out(seg(t, T.lift + 0.6, T.gone)))], hours: 13 });
  hook.render(t, TEXT);
  card.render(t);

  // duck: bobbing, squashes on the poke, honks, rises away
  const bob = Math.sin(t * 1.3) * 16;
  const squash = ring(t, T.poke, { f: 3, d: 5 });
  const honk = ring(t, T.honk, { f: 4, d: 7 });
  const dx = DUCK[0] + lerp(0, -260, ease.in(lifting)), dy = DUCK[1] + bob - ease.in(lifting) * 1200;
  tf(duck, `translate(${dx - 400}px, ${dy - 330}px) rotate(${Math.sin(t * 0.9) * 3 - lifting * 12}deg) scale(${DS * (1 + squash * 0.06 + honk * 0.05)}, ${DS * (1 - squash * 0.05 + honk * 0.08)})`);

  // helicopter: flies in, aims, pokes, pin bends, gets carried off on its own pin
  let hx, hy, hr = 0;
  if (t < T.lift) { const k = ease.out(seg(t, T.heliIn, T.aim)); hx = lerp(1500, DUCK[0] + 560, k); hy = lerp(500, DUCK[1] + 90, k) + Math.sin(t * 3) * 10; hr = (1 - k) * -10; }
  else { const k = ease.in(lifting); hx = dx + 520 + Math.sin(t * 6) * 30; hy = dy + 360 + Math.sin(t * 5) * 20; hr = Math.sin(t * 7) * 18; }
  tf(heli, `translate(${hx - 260}px, ${hy - 170}px) rotate(${hr}deg) scale(.85)`);
  tf(rotor, `scaleX(${Math.cos(t * 40)})`);
  const reach = ease.out(seg(t, T.aim, T.poke)) * (t < T.lift ? 1 : 0.2);
  const bend = seg(t, T.bend, T.bend + 0.25);
  tf(pin, `scaleX(${0.1 + reach * 0.9}) rotate(${bend * 28}deg)`);
  bN.setAttribute('opacity', t >= T.bend ? 0 : 1); bA.setAttribute('opacity', t >= T.bend ? 1 : 0);
  show(tether, t >= T.lift);
  tl.setAttribute('d', `M${hx - 120} ${hy - 60} Q${(hx + dx) / 2} ${(hy + dy) / 2 + 80} ${dx + 220} ${dy + 100}`);

  // the town below: Gerald is in love, Randy shivers in the shade, Pip waves goodbye
  const love = t >= T.sad;
  gerald.set(q, { x: 330, y: GROUND, s: 6.4, head: -30, wingRot: love ? -60 + Math.sin(q * 14) * 20 : null, z: 3 });
  randy.set(q, { x: 760, y: GROUND, s: 6.6, flip: true, head: -24, armF: t < T.lift ? -80 + Math.sin(q * 50) * 4 : -20, armB: t < T.lift ? -70 : 0, rot: t < T.lift ? Math.sin(q * 60) * 1.5 : 0, z: 3 });
  pip.set(q, { x: 560, y: GROUND + 40, s: 6.2, head: -26, armF: love ? -160 + Math.sin(q * 16) * 25 : null, eyes: within(t, T.poke, T.honk) ? 1.3 : null, z: 4 });

  eLines.render(t, T.heliIn, T.aim, 980, 700);
  eQ.render(t, T.bend + 0.1, T.honk, 860, 480);
  eBang.render(t, T.honk, T.lift + 0.4, 300, 320);
  eH1.render(t, T.sad, T.end, 300, 880); eH2.render(t, T.sad + 0.25, T.end, 390, 800);
  eSweat.render(t, T.lift + 0.8, T.meter, 830, 870);
  meter.render(t, T.meter, T.end);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
