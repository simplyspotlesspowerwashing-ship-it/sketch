// STYLE TEST 08: "Randy explains bins" — quiet, still, every movement motivated.
// Rules: static camera, no idle wobble, only mouths move when talking, feet never slide, turns only when looking at someone.
import { Stage, Actor, Captions, say, endCard, register, seg, ease, lerp, tf, op, show, svgEl, el, INK, within, twos } from '../engine/engine.js';

const st = new Stage();
const W = st.world;
const WALL_TOP = 1435, FEET = 1560, RIM = 1290, BIN_X = 905;

// ---------- set: flat dusk, low wall, a bin, a lamp ----------
W.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <rect width="1080" height="1920" fill="#F2CFA0"/>
  <circle cx="820" cy="1170" r="150" fill="#F7E2B8"/>
  <path d="M0 1150 q270 -40 540 -10 q270 30 540 -20 v80 h-1080z" fill="#C9B08A"/>
  <rect y="1200" width="1080" height="1400" fill="#D9C79F"/>
  <path d="M0 1200 h1080" stroke="${INK}" stroke-width="6"/>
  <g transform="translate(1010 0)"><path d="M0 1560 v-640" stroke="${INK}" stroke-width="14"/><path d="M0 920 q-40 0 -50 30" stroke="${INK}" stroke-width="10" fill="none"/><path d="M-76 950 h52 l-8 26 h-36z" fill="#F7D774" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/></g>
</svg>`));
// bin back (inside of the bin, visible when the lid is open)
const binBack = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0"><ellipse cx="${BIN_X}" cy="${RIM}" rx="118" ry="18" fill="#2A3D30"/></svg>`);
W.appendChild(binBack);
const actors = el('div', 'actors', W);
// the wall (in front of the characters) and the bin body (in front of Randy)
const wall = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <rect x="-20" y="${WALL_TOP}" width="790" height="1200" fill="#C9BBA6" stroke="${INK}" stroke-width="8"/>
  <path d="M-20 ${WALL_TOP + 26} h790" stroke="#B3A48C" stroke-width="6"/>
  ${[0, 1, 2, 3].map((r) => `<path d="M-20 ${WALL_TOP + 110 + r * 100} h790" stroke="#B3A48C" stroke-width="5"/>`).join('')}
  ${Array.from({ length: 20 }, (_, i) => `<path d="M${(i % 4) * 200 + ((Math.floor(i / 4)) % 2) * 100 + 40} ${WALL_TOP + 26 + Math.floor(i / 4) * 100} v${i < 4 ? 84 : 100}" stroke="#B3A48C" stroke-width="5"/>`).join('')}
</svg>`);
W.appendChild(wall); wall.style.zIndex = 10;
const bin = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <path d="M${BIN_X - 120} ${RIM} l18 270 h204 l18 -270z" fill="#3F8F5A" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
  <path d="M${BIN_X - 90} ${RIM + 60} v200 M${BIN_X} ${RIM + 60} v200 M${BIN_X + 90} ${RIM + 60} v200" stroke="#357A4C" stroke-width="10" stroke-linecap="round"/>
  <circle cx="${BIN_X - 70}" cy="${RIM + 276}" r="24" fill="${INK}"/><circle cx="${BIN_X + 70}" cy="${RIM + 276}" r="24" fill="${INK}"/>
  <g class="lid"><rect x="${BIN_X - 130}" y="${RIM - 26}" width="260" height="30" rx="8" fill="#2F6E45" stroke="${INK}" stroke-width="9"/><rect x="${BIN_X - 34}" y="${RIM - 40}" width="68" height="16" rx="6" fill="#2F6E45" stroke="${INK}" stroke-width="7"/></g>
  <g class="paw" opacity="0"><path d="M${BIN_X - 10} ${RIM - 6} v-50" stroke="${INK}" stroke-width="20" stroke-linecap="round"/><path d="M${BIN_X - 10} ${RIM - 6} v-50" stroke="#8C8577" stroke-width="11" stroke-linecap="round"/><circle cx="${BIN_X - 10}" cy="${RIM - 62}" r="15" fill="#8C8577" stroke="${INK}" stroke-width="6"/></g>
</svg>`);
W.appendChild(bin); bin.style.zIndex = 11;
const lid = bin.querySelector('.lid'), paw = bin.querySelector('.paw');
lid.style.transformBox = 'fill-box'; lid.style.transformOrigin = '100% 100%';
paw.style.transformBox = 'fill-box'; paw.style.transformOrigin = '50% 100%';

// ---------- cast ----------
const randy = await Actor.load(st, 'randy', { parent: actors, calm: true, mouth: { in: '.head > g', x: 0, y: 11.5, rx: 3.6, ry: 3.2, sw: 2.2, hide: 'path[d="M-5 10 q5 5 10 0"]' } });
const pip = await Actor.load(st, 'pip', { parent: actors, calm: true, mouth: { in: '.head', x: 2, y: -28.4, rx: 2.3, ry: 2, sw: 1.1, hide: 'path[d="M0 -29 q2 2.4 4 0"]' } });
// keep the pocket cousin still and the tail resting
const cap = new Captions(st, { y: 1520, calm: true });
const hook = el('div', '', st.hud, 'Randy explains bins.');
Object.assign(hook.style, { position: 'absolute', left: '0', width: '1080px', top: '230px', textAlign: 'center', font: `500 72px Fredoka`, color: INK });
const end = endCard(st, { cast: ['randy', 'pip'], tagline: '20 problems a day. Yes or no.' });

// ---------- script ----------
const R = { voice: 'randy', gain: 0.7, rate: 9 };
const P = { voice: 'pip', gain: 0.6, rate: 9 };
say(st, pip, 2.0, 'Randy… why do you love bins?', { ...P, hold: 0.6 });
say(st, randy, 5.4, 'A bin never judges you.', { ...R, hold: 0.9 });
say(st, randy, 8.4, 'It takes whatever you give it.', { ...R, hold: 0.9 });
say(st, pip, 11.5, 'That’s beautiful.', { ...P, hold: 1.0 });
say(st, randy, 13.9, 'Also, there’s pizza in it.', { ...R, hold: 0.8 });
say(st, pip, 20.0, 'Goodnight, Randy.', { ...P, hold: 1.0 });
const T = { turnToPip: 4.9, turnBack: 8.0, walk: 16.0, hop: 17.35, lidShut: 18.25, wave: 21.6, end: 23.6 };

st.cue(T.hop, 'boing', { vol: 0.25 }); st.cue(T.hop + 0.5, 'thud', { gain: 0.3 });
st.cue(T.lidShut, 'thud', { gain: 0.55 });
st.cue(T.wave, 'creak', { d: 0.4, vol: 0.4 }); st.cue(T.wave + 0.9, 'thud', { gain: 0.25 });
const music = [{ t0: 0, t1: T.end + 2.8, style: 'jazz', gain: 0.32, fi: 1.2, fo: 1.5 }];
const DURATION = T.end + 2.8;

// Randy's path: stands at 600 behind the wall, walks right past its end to the bin, hops in.
const RS = 8.4, STRIDE = 9.1 * RS; // px per step at amp 0.8 (legs 13 units, ±21°)
const WALK_SPEED = 290;               // px/s
function randyX(t) {
  if (t < T.walk) return 640;
  const d = Math.min((t - T.walk) * WALK_SPEED, 790 - 640);
  return 640 + d;
}

function render(t) {
  const q = twos(t);
  st.camera(t, { x: 640, y: 1240, zoom: 1.3 });
  op(hook, 1 - seg(t, 1.4, 1.9));

  // ---- Pip: stands, looks up at Randy, looks at the bin at the end ----
  const lookUp = within(q, 1.8, 4.8) || within(q, 11.3, 13.2);
  pip.set(q, { x: 410, y: FEET - 20, s: 8.2, head: lookUp ? -10 : 0, z: 1 });

  // ---- Randy ----
  const rx = randyX(q);
  const walking = q >= T.walk && rx < 790;
  const phase = (rx - 640) / STRIDE; // feet stay planted: phase follows distance
  // the hop: from (790, FEET) up over the rim and down into the bin
  let x = rx, y = FEET, inBin = false;
  if (q >= T.hop) {
    const k = seg(q, T.hop, T.hop + 0.55);
    x = lerp(790, BIN_X, ease.inOut(k));
    y = lerp(FEET, FEET + 560, ease.in(k)) - Math.sin(Math.PI * Math.min(1, k * 1.15)) * 360;
    inBin = k > 0.25;
  }
  const facingPip = within(q, T.turnToPip, T.turnBack);
  randy.set(q, {
    x, y, s: RS, z: 2, flip: facingPip, gait: walking ? 'walk' : null, phase, amp: 0.8,
    head: within(q, 13.5, 15.6) ? 6 : 0, // a small sheepish nod on the pizza line
    armF: q >= T.hop && q < T.hop + 0.6 ? -150 : null, armB: q >= T.hop && q < T.hop + 0.6 ? -140 : null,
    hidden: q >= T.hop + 0.55,
  });
  // mask Randy below the bin rim once he's going in
  const clip = inBin ? `polygon(-3000px -4000px, 3000px -4000px, 3000px ${RIM - y}px, -3000px ${RIM - y}px)` : 'none';
  if (randy.wrap._clip !== clip) { randy.wrap.style.clipPath = clip; randy.wrap._clip = clip; }
  if (inBin && randy.wrap.style.zIndex !== '12') randy.wrap.style.zIndex = 12;

  // ---- the bin lid: opens as he hops, shuts after ----
  const open = q < T.hop - 0.1 ? 0 : q < T.lidShut ? ease.out(seg(q, T.hop - 0.1, T.hop + 0.1)) : 0;
  const peek = within(q, T.wave, T.wave + 1.0) ? Math.sin(Math.PI * seg(q, T.wave, T.wave + 1.0)) : 0;
  tf(lid, `rotate(${open * 100 + peek * 22}deg)`);
  paw.setAttribute('opacity', peek > 0.4 ? 1 : 0);
  tf(paw, `rotate(${Math.sin(q * 10) * 14}deg)`);

  cap.render(t);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render, music });
