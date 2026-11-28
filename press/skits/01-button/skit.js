// SKIT 01: "Never let the raccoon press the button" (~23s)
import { Stage, Actor, Portrait, Captions, Title, say, endCard, register, keys, seg, spring, ring, ease, clamp, lerp, tf, op, show, svgEl, fetchText, INK, GROUP, within } from '../engine/engine.js';

const st = new Stage();
const W = st.world;

// ---------- set: the treasury vault room ----------
const room = svgEl(`<svg class="prop" viewBox="-400 0 1880 2400" width="1880" height="2400" style="left:-400px;top:0">
  <defs>
    <radialGradient id="glow"><stop offset="0" stop-color="#FFF4C2"/><stop offset=".55" stop-color="#F7D774"/><stop offset="1" stop-color="#E8C55A" stop-opacity="0"/></radialGradient>
    <clipPath id="vaultHole"><circle cx="790" cy="1060" r="250"/></clipPath>
  </defs>
  <rect x="-400" y="0" width="1880" height="1560" fill="#E6DBC6"/>
  ${Array.from({ length: 14 }, (_, i) => `<path d="M${-400 + i * 140} 0 v1180" stroke="#D9CDB6" stroke-width="10"/>`).join('')}
  <rect x="-400" y="1180" width="1880" height="380" fill="#D2C3A6" stroke="${INK}" stroke-width="8"/>
  ${Array.from({ length: 12 }, (_, i) => `<rect x="${-370 + i * 160}" y="1215" width="120" height="300" rx="10" fill="none" stroke="#B8A98C" stroke-width="8"/>`).join('')}
  <rect x="-400" y="1560" width="1880" height="840" fill="#B58D55" stroke="${INK}" stroke-width="8"/>
  ${Array.from({ length: 6 }, (_, i) => `<path d="M-400 ${1640 + i * 120} h1880" stroke="#9C7742" stroke-width="6"/>`).join('')}
  <!-- plaque -->
  <g transform="translate(790 700)"><rect x="-230" y="-58" width="460" height="104" rx="18" fill="#7A5C9C" stroke="${INK}" stroke-width="9"/>
    <text y="16" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="58" fill="#FBF7EE">TREASURY</text></g>
  <!-- vault interior (behind the door) -->
  <g clip-path="url(#vaultHole)">
    <rect x="500" y="770" width="600" height="600" fill="#3A322C"/>
    <g class="rays" transform="translate(790 1080)">${Array.from({ length: 12 }, (_, i) => `<path d="M0 0 L${Math.cos(i * Math.PI / 6 - 0.12) * 420} ${Math.sin(i * Math.PI / 6 - 0.12) * 420} L${Math.cos(i * Math.PI / 6 + 0.12) * 420} ${Math.sin(i * Math.PI / 6 + 0.12) * 420}z" fill="#F7D774" opacity=".55"/>`).join('')}</g>
    <circle class="glow" cx="790" cy="1080" r="260" fill="url(#glow)"/>
    <g class="cheese"></g>
  </g>
  <!-- vault frame -->
  <circle cx="790" cy="1060" r="290" fill="none" stroke="#8C8577" stroke-width="64"/>
  <circle cx="790" cy="1060" r="322" fill="none" stroke="${INK}" stroke-width="9"/>
  <circle cx="790" cy="1060" r="258" fill="none" stroke="${INK}" stroke-width="9"/>
  ${Array.from({ length: 8 }, (_, i) => `<circle cx="${790 + Math.cos(i * Math.PI / 4) * 290}" cy="${1060 + Math.sin(i * Math.PI / 4) * 290}" r="11" fill="#5E5648" stroke="${INK}" stroke-width="5"/>`).join('')}
  <!-- hinge -->
  <rect x="512" y="900" width="34" height="80" rx="8" fill="#5E5648" stroke="${INK}" stroke-width="7"/>
  <rect x="512" y="1140" width="34" height="80" rx="8" fill="#5E5648" stroke="${INK}" stroke-width="7"/>
  <!-- the door (swings on its left hinge) -->
  <g class="door">
    <circle cx="790" cy="1060" r="254" fill="#B8B1A4" stroke="${INK}" stroke-width="9"/>
    <circle cx="790" cy="1060" r="205" fill="#A49C8E" stroke="${INK}" stroke-width="6"/>
    <circle cx="732" cy="990" rx="0" r="70" fill="#fff" opacity=".18"/>
    <g class="wheel" transform="translate(790 1060)">
      ${[0, 60, 120].map((r) => `<rect x="-118" y="-13" width="236" height="26" rx="13" fill="#5E5648" stroke="${INK}" stroke-width="7" transform="rotate(${r})"/>`).join('')}
      ${[0, 60, 120, 180, 240, 300].map((r) => `<circle cx="${Math.cos(r * Math.PI / 180) * 118}" cy="${Math.sin(r * Math.PI / 180) * 118}" r="20" fill="#C23B3B" stroke="${INK}" stroke-width="7"/>`).join('')}
      <circle r="44" fill="#8C8577" stroke="${INK}" stroke-width="8"/><circle r="14" fill="${INK}"/>
    </g>
    <g transform="translate(790 1250) rotate(-4)"><rect x="-120" y="-30" width="240" height="56" rx="8" fill="#F7D774" stroke="${INK}" stroke-width="6"/>
      <text y="12" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="34" fill="${INK}">DO NOT FEED</text></g>
  </g>
  <!-- pedestal + the button -->
  <g transform="translate(250 0)">
    <path d="M-95 1265 h190 l-14 295 h-162z" fill="#5E5648" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
    <rect x="-112" y="1230" width="224" height="42" rx="12" fill="#8C8577" stroke="${INK}" stroke-width="9"/>
    <g class="btn"><path d="M-74 1236 q0 -78 74 -78 q74 0 74 78z" fill="#C23B3B" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
      <ellipse cx="-26" cy="1196" rx="20" ry="12" fill="#fff" opacity=".45"/></g>
    <g transform="translate(0 1400) rotate(3)"><rect x="-70" y="-30" width="140" height="56" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/>
      <text y="11" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="32" fill="${INK}">VAULT</text></g>
  </g>
  <!-- flash lines when pressed -->
  <g class="impact" transform="translate(250 1180)">${Array.from({ length: 10 }, (_, i) => `<path d="M${Math.cos(i * Math.PI / 5) * 120} ${Math.sin(i * Math.PI / 5) * 120 - 20} L${Math.cos(i * Math.PI / 5) * 200} ${Math.sin(i * Math.PI / 5) * 200 - 20}" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>`).join('')}</g>
</svg>`);
W.appendChild(room);
const $ = (s) => room.querySelector(s);
const door = $('.door'), wheel = $('.wheel'), btn = $('.btn'), rays = $('.rays'), glow = $('.glow'), impact = $('.impact'), cheeseHost = $('.cheese');

// the cheese, lifted from its portrait art
{
  const src = await fetchText('/press/cast/characters/cheese/cheese-pleased.svg');
  const inner = svgEl(src).querySelector('g[clip-path] > g');
  cheeseHost.innerHTML = `<g class="cz" transform="translate(790 1080) scale(8) translate(-22 -22)">${inner.innerHTML}</g>`;
}
const cheese = cheeseHost.firstElementChild;

// sweat drop for the close-up
const sweat = svgEl(`<svg class="prop" viewBox="0 0 60 90" width="60" height="90" style="left:0;top:0"><path d="M30 4 q24 40 24 56 a24 24 0 0 1 -48 0 q0 -16 24 -56z" fill="#9CC9E8" stroke="${INK}" stroke-width="6"/><ellipse cx="22" cy="58" rx="6" ry="10" fill="#fff" opacity=".7"/></svg>`);
W.appendChild(sweat);

// ---------- cast ----------
const randy = await Actor.load(st, 'randy', { mouth: { in: '.head > g', x: 0, y: 11.5, rx: 3.6, ry: 3.2, sw: 2.2, hide: 'path[d="M-5 10 q5 5 10 0"]' } });
// the pocket cousin: bigger copy over the tiny one, plus a very long arm
const fig = randy.p.figure;
const cousinG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
cousinG.innerHTML = `
  <path class="carm" pathLength="1" d="M8 -24 C 30 -96, -44 -104, -37.2 -46" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
  <path class="carm2" pathLength="1" d="M8 -24 C 30 -96, -44 -104, -37.2 -46" fill="none" stroke="#B8B1A4" stroke-width="1.8" stroke-linecap="round"/>
  <circle class="cpaw" cx="-37.2" cy="-46" r="2.2" fill="#8C8577" stroke="${INK}" stroke-width="1"/>
  <g class="cousin" transform="translate(6.5 -24)"><g class="chead">
    <path d="M-2.6 -1.8 l-0.9 -2.6 l2.4 1.2z M2.6 -1.8 l0.9 -2.6 l-2.4 1.2z" fill="#8C8577" stroke="${INK}" stroke-width=".6" stroke-linejoin="round"/>
    <ellipse rx="3.2" ry="2.6" fill="#B8B1A4" stroke="${INK}" stroke-width=".8"/>
    <path d="M-3 -0.4 q1.5 -1.4 2.6 0 q-0.8 1.3 -2.2 1z M3 -0.4 q-1.5 -1.4 -2.6 0 q0.8 1.3 2.2 1z" fill="#3A322C"/>
    <circle class="ceye" cx="-1.4" cy="-0.1" r=".55" fill="#fff"/><circle class="ceye" cx="1.4" cy="-0.1" r=".55" fill="#fff"/>
    <ellipse cx="0" cy="1.2" rx=".7" ry=".5" fill="${INK}"/>
    <g class="cwave" transform="translate(3 0.6)"><path d="M0 0 l2.6 -2.4" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><path d="M0 0 l2.6 -2.4" stroke="#8C8577" stroke-width=".8" stroke-linecap="round"/></g>
  </g></g>
  <rect x="3" y="-23" width="7" height="5" rx="1" fill="#3A322C" stroke="${INK}" stroke-width="1.3"/>`;
fig.appendChild(cousinG);
const carm = cousinG.querySelector('.carm'), carm2 = cousinG.querySelector('.carm2'), cpaw = cousinG.querySelector('.cpaw');
const chead = cousinG.querySelector('.chead'), cwave = cousinG.querySelector('.cwave');
for (const e of [chead, cwave]) { e.style.transformBox = 'fill-box'; e.style.transformOrigin = '50% 100%'; }
cwave.style.transformOrigin = '0 100%';

const doug = await Portrait.load(st, 'doug', { name: 'Doug · Treasurer', color: GROUP.treasury, size: 400 });
const mayor = await Portrait.load(st, 'mayor', { name: 'You · the Mayor', color: INK, size: 400 });
const cap = new Captions(st, { y: 1420 });
const hook = new Title(st, 'Rule #1 of Bad Town:<br><em>Never let the raccoon<br>press the button.</em>', { y: 110, size: 80 });
const end = endCard(st, { cast: ['randy', 'doug', 'cheese', 'mayor'] });

// ---------- script ----------
const RANDY = { voice: 'randy', label: 'Deputy Randy', color: '#8C8577' };
const DOUG = { voice: 'doug', label: 'Doug', color: GROUP.treasury };
say(st, doug, 2.5, 'Mayor. That button opens the cheese vault.', DOUG);
say(st, doug, 5.0, 'Nobody presses it.', { ...DOUG, rate: 9 });
say(st, null, 6.9, '(The Mayor steps out. For one minute.)', { dir: true, hold: 0.9 });
say(st, randy, 9.0, 'Boss trusts me.', { ...RANDY, rate: 9, hold: 0.5 });
say(st, randy, 12.4, 'Not today, button.', { ...RANDY, rate: 10, hold: 0.6 });
say(st, randy, 18.3, 'Boss.', { ...RANDY, rate: 8, hold: 0.25 });
say(st, randy, 19.2, 'Technically… I didn’t press it.', { ...RANDY, rate: 11, hold: 0.9 });

// sound
st.cue(0.25, 'pop', { f: 420 }); st.cue(0.9, 'boing', { vol: 0.5 });
st.cue(2.4, 'pop', { f: 600 }); st.cue(6.8, 'pop', { f: 700 });
st.cue(8.2, 'whoosh'); st.cue(8.45, 'slam');
st.cue(10.4, 'whoosh', { d: 0.2, gain: 0.8 }); st.cue(10.45, 'sting', { gain: 0.9 });
st.cue(11.0, 'whoosh', { d: 0.2, gain: 0.8 }); st.cue(11.55, 'whoosh', { d: 0.2, gain: 0.8 });
st.cue(13.95, 'pop', { f: 900, vol: 0.7 }); st.cue(14.15, 'whoosh', { d: 0.45 });
st.cue(14.65, 'click', { gain: 1.3 }); st.cue(14.7, 'alarm', { d: 1.4 });
st.cue(15.0, 'rumble', { d: 1.4 }); st.cue(15.2, 'creak', { d: 1.0 });
st.cue(16.0, 'choir', { d: 2.4 }); st.cue(16.1, 'sparkle');
st.cue(17.6, 'pop', { f: 500 });
st.cue(20.9, 'pop', { f: 1100, vol: 0.6 });
st.cue(21.4, 'ding', { f: 1046 });
const music = [
  { t0: 0, t1: 8.3, style: 'sneaky', gain: 0.2, fo: 0.1 },
  { t0: 9.6, t1: 14.6, style: 'tense', gain: 0.32, fo: 0.02 },
  { t0: 21.3, t1: 24, style: 'bouncy', gain: 0.22, fo: 0.4 },
];
const DURATION = 24;

// ---------- animation ----------
const RX = 560, RY = 1580, RS = 8.2;
function render(t) {
  // camera
  let cam = { x: 540, y: 1250, zoom: 1, shake: 0 };
  cam.zoom = keys(t, [[0, 1.1], [2.1, 1.1], [2.7, 1.28], [7.5, 1.32], [8.3, 1.32], [9.8, 1.6]]);
  cam.x = keys(t, [[0, 560], [8.3, 560], [9.8, 450]]);
  cam.y = keys(t, [[0, 1250], [2.1, 1250], [2.7, 1291], [8.3, 1291], [9.8, 1200]]);
  // dramatic cuts
  if (within(t, 10.4, 11.0)) cam = { x: 250, y: 1200, zoom: 2.5 + (t - 10.4) * 0.3 };
  else if (within(t, 11.0, 11.55)) cam = { x: 548, y: 1175, zoom: 3.2 + (t - 11.0) * 0.4 };
  else if (within(t, 11.55, 12.1)) cam = { x: 250, y: 1200, zoom: 3.1 + (t - 11.55) * 0.4 };
  else if (t >= 12.1 && t < 14.6) cam = { x: lerp(470, 430, seg(t, 12.1, 14.6)), y: lerp(1230, 1250, seg(t, 12.1, 14.6)), zoom: lerp(1.55, 1.38, ease.out(seg(t, 12.1, 13))) };
  else if (t >= 14.6 && t < 17.7) cam = { x: lerp(430, 640, ease.inOut(seg(t, 14.9, 16.2))), y: lerp(1250, 1280, ease.inOut(seg(t, 14.9, 16.2))), zoom: 1.38 + ring(t, 14.62, { f: 6, d: 9 }) * 0.1, shake: (t < 15.8 ? 10 * (1 - seg(t, 14.6, 15.8)) : 0) };
  else if (t >= 17.7) cam = { x: lerp(640, 600, seg(t, 17.7, 21)), y: 1290, zoom: lerp(1.38, 1.5, seg(t, 17.7, 21)) };
  st.camera(t, cam);

  // flash on press
  op(st.flash, t >= 14.62 ? Math.max(0, 0.7 - (t - 14.62) * 4) : 0);

  // ---- Randy ----
  const facingLeft = t < 11.9 || (t >= 16.4 && t < 17.7);
  const turn = ring(t, 11.9, { f: 3, d: 9 }) + ring(t, 16.4, { f: 3, d: 9 }) + ring(t, 17.7, { f: 3, d: 9 });
  const pose = { x: RX, y: RY, s: RS, flip: facingLeft, sx: 1 + turn * 0.1, sy: 1 - turn * 0.08 };
  // wave hello at the start
  if (t < 2.2) { const w = seg(t, 0.6, 0.9) * (1 - seg(t, 1.9, 2.2)); pose.armF = lerp(0, -150, ease.out(w)) + Math.sin(t * 16) * 18 * w; }
  // looking at the button, tempted: lean in
  if (t >= 8.6 && t < 11.9) { pose.head = -6 + Math.sin(t * 1.5) * 3; pose.rot = keys(t, [[8.6, 0], [9.8, -4], [11.8, -6]]); pose.armF = keys(t, [[9.6, 0], [10.6, -38], [11.8, -52]]) + Math.sin(t * 9) * 3; }
  // proud: arms folded, eyes shut, chin up
  if (t >= 11.9 && t < 16.4) { pose.armF = -100 + Math.sin(t * 2) * 3; pose.armB = 8; pose.head = -9; pose.eyes = t > 12.2 ? 0.12 : 1; pose.sy *= 1.03; }
  // shock when the vault opens
  if (t >= 16.4 && t < 17.7) { pose.armF = -120; pose.armB = -110; pose.eyes = 1.25; pose.lift = 6 * Math.exp(-(t - 16.4) * 4); }
  // sheepish to the Mayor
  if (t >= 17.7) { pose.head = 6 + Math.sin(t * 2) * 2; pose.armF = -25 + Math.sin(t * 3) * 4; pose.armB = -20; }
  randy.set(t, pose);

  // cousin: hidden in pocket until 13.9, pops, arm stretches to the button 14.1-14.6, retracts after
  const up = t < 13.9 ? 0 : t < 17.4 ? spring(t, 13.9, { f: 3, d: 8 }) : t < 20.6 ? 1 : 1;
  tf(chead, `translateY(${(1 - up) * 4 - up * 2.2}px)`);
  const reach = t < 14.1 ? 0 : t < 14.6 ? ease.in(seg(t, 14.1, 14.6)) : t < 15.2 ? 1 : 1 - ease.out(seg(t, 15.2, 15.6));
  for (const a of [carm, carm2]) { a.style.strokeDasharray = '1 1'; a.style.strokeDashoffset = String(1 - reach); a.style.opacity = reach > 0.01 ? 1 : 0; }
  op(cpaw, reach > 0.97 ? 1 : 0);
  // cousin waves at the end
  const wv = t > 20.8 ? Math.sin((t - 20.8) * 14) * 30 - 30 : 0;
  op(cwave, t > 20.8 ? 1 : 0); tf(cwave, `rotate(${wv}deg)`);

  // ---- button ----
  const press = t >= 14.6 ? Math.max(0, 1 - (t - 14.75) * 3) : 0;
  tf(btn, `translateY(${press * 18}px)`);
  op(impact, t >= 14.6 && t < 15.0 ? 1 - seg(t, 14.6, 15.0) : 0);
  tf(impact, `scale(${0.8 + seg(t, 14.6, 15.0) * 0.6})`); impact.style.transformBox = 'fill-box'; impact.style.transformOrigin = '50% 50%';

  // ---- vault ----
  const spin = keys(t, [[14.8, 0], [15.6, 300, ease.inOut]]);
  wheel.setAttribute('transform', `translate(790 1060) rotate(${spin})`);
  const open = ease.inOut(seg(t, 15.5, 16.4));
  // hinge at x=536: squash horizontally toward the hinge, darken slightly
  door.setAttribute('transform', `translate(536 0) scale(${1 - open * 1.22} 1) translate(-536 0)`);
  op(door, 1);
  rays.setAttribute('transform', `translate(790 1080) rotate(${t * 20})`);
  op(rays, seg(t, 15.9, 16.6)); op(glow, seg(t, 15.7, 16.3));
  const bob = Math.sin(t * 2.4) * 12;
  cheese.setAttribute('transform', `translate(790 ${1080 + bob}) scale(${8 * (0.9 + 0.1 * spring(t, 16, { f: 1.5, d: 4 }))}) translate(-22 -22)`);

  // sweat drop in the face close-up
  const sw = within(t, 10.9, 12.0);
  show(sweat, sw);
  if (sw) tf(sweat, `translate(${RX - 150}px, ${1085 + (t - 10.9) * 40}px) scale(.55)`);

  // ---- portraits ----
  doug.set(t, { x: 250, y: 470, enter: 2.3, exit: 8.1, mood: t > 4.9 ? 'annoyed' : 'neutral' });
  mayor.set(t, { x: 830, y: 470, enter: 6.75, exit: 8.1, mood: 'neutral' });
  if (t >= 17.5) mayor.set(t, { x: 840, y: 470, enter: 17.5, mood: 'annoyed' });

  hook.render(t, 0.15, 2.25);
  cap.render(t);
  end.render(t, 21.3);
}

register({ stage: st, duration: DURATION, render, music });
