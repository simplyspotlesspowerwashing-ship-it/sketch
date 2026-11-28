// SKIT 02: "Reginald's big day" (~25s)
import { Stage, Actor, Portrait, Captions, Title, say, endCard, register, keys, seg, spring, ring, ease, clamp, lerp, tf, op, show, svgEl, el, INK, GROUP, within, rand } from '../engine/engine.js';
import { makeTown, mix } from '../engine/town.js';

const st = new Stage();
const W = st.world;

// ---------- set ----------
const ROAD_Y = 1250, FEET_ROAD = 1470, FEET_PAVE = 1436, KERB_X = 900, LKERB_X = -700;
const town = makeTown(st, { u: 3.6, ox: 550 - 200 * 3.6, oy: ROAD_Y - 126 * 3.6, road: false });
const street = svgEl(`<svg class="prop" viewBox="-1400 1180 3600 900" width="3600" height="900" style="left:-1400px;top:1180px">
  <!-- road -->
  <rect x="${LKERB_X}" y="${ROAD_Y}" width="${KERB_X - LKERB_X}" height="700" fill="#6B6257"/>
  ${Array.from({ length: 13 }, (_, i) => `<rect x="${LKERB_X + 50 + i * 120}" y="${ROAD_Y + 40}" width="70" height="330" rx="6" fill="#F2EBDD" stroke="${INK}" stroke-width="5" transform="skewX(-10)" style="transform-box:fill-box;transform-origin:50% 50%"/>`).join('')}
  <path d="M${LKERB_X} ${ROAD_Y} h${KERB_X - LKERB_X}" stroke="${INK}" stroke-width="8"/>
  <!-- right pavement -->
  <rect x="${KERB_X}" y="${ROAD_Y - 34}" width="1400" height="760" fill="#CFC6B4" stroke="${INK}" stroke-width="8"/>
  <rect x="${KERB_X}" y="${ROAD_Y - 34}" width="26" height="760" fill="#B8A98C" stroke="${INK}" stroke-width="6"/>
  ${Array.from({ length: 10 }, (_, i) => `<path d="M${KERB_X + 140 + i * 150} ${ROAD_Y - 34} v760" stroke="#B8AE98" stroke-width="6"/>`).join('')}
  <!-- left pavement -->
  <rect x="-1500" y="${ROAD_Y - 34}" width="${LKERB_X + 1500}" height="760" fill="#CFC6B4" stroke="${INK}" stroke-width="8"/>
  <rect x="${LKERB_X - 26}" y="${ROAD_Y - 34}" width="26" height="760" fill="#B8A98C" stroke="${INK}" stroke-width="6"/>
  ${Array.from({ length: 5 }, (_, i) => `<path d="M${LKERB_X - 140 - i * 150} ${ROAD_Y - 34} v760" stroke="#B8AE98" stroke-width="6"/>`).join('')}
  <!-- belisha beacons -->
  ${[KERB_X + 60, LKERB_X - 60].map((x) => `<g transform="translate(${x} 0)"><rect x="-9" y="${ROAD_Y - 330}" width="18" height="300" fill="#F2EBDD" stroke="${INK}" stroke-width="6"/>${[0, 1, 2, 3, 4].map((k) => `<rect x="-9" y="${ROAD_Y - 300 + k * 56}" width="18" height="28" fill="${INK}"/>`).join('')}<circle class="beacon" cy="${ROAD_Y - 360}" r="34" fill="#E8943A" stroke="${INK}" stroke-width="7"/></g>`).join('')}
  <!-- the far side: his lettuce -->
  <g class="lettuce" transform="translate(${LKERB_X - 220} ${FEET_PAVE})">
    <ellipse cx="0" cy="0" rx="90" ry="14" fill="${INK}" opacity=".2"/>
    <path d="M-70 -10 q-20 -60 30 -80 q30 -40 70 -6 q50 -10 46 50 q20 30 -16 40z" fill="#7FB069" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M-40 -14 q0 -50 40 -60 M0 -12 q10 -40 40 -46" fill="none" stroke="#5E8F4A" stroke-width="7" stroke-linecap="round"/>
    <path d="M-50 -10 q10 -40 46 -36 q36 6 40 36z" fill="#A6CC8C" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  </g>
  <!-- the ribbon: near post and far post at the kerb -->
  <g class="ribbonset">
    <rect x="${KERB_X + 8}" y="${ROAD_Y - 120}" width="14" height="120" fill="#B0892A" stroke="${INK}" stroke-width="5"/>
    <rect x="${KERB_X + 40}" y="${FEET_ROAD - 60}" width="18" height="150" fill="#B0892A" stroke="${INK}" stroke-width="6"/>
    <g class="ribbon"><path class="rb" d="M${KERB_X + 15} ${ROAD_Y - 110} L${KERB_X + 49} ${FEET_ROAD - 50}" stroke="#C23B3B" stroke-width="22" stroke-linecap="round"/>
      <g class="bow" transform="translate(${KERB_X + 32} ${ROAD_Y + 30})"><path d="M0 0 l-40 -24 v48z M0 0 l40 -24 v48z" fill="#C23B3B" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle r="12" fill="#C23B3B" stroke="${INK}" stroke-width="6"/></g></g>
  </g>
  <!-- welcome banner on the far pavement -->
  <g transform="translate(${KERB_X + 380} ${ROAD_Y - 330})"><path d="M-260 0 v300 M260 0 v300" stroke="${INK}" stroke-width="12"/>
    <path d="M-280 -20 q280 40 560 0 v100 q-280 40 -560 0z" fill="#F7D774" stroke="${INK}" stroke-width="8"/>
    <text y="55" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="58" fill="${INK}">WELL DONE, REGINALD</text></g>
</svg>`);
W.appendChild(street);
const ribbon = street.querySelector('.ribbon'), rb = street.querySelector('.rb'), bow = street.querySelector('.bow');
const beacons = [...street.querySelectorAll('.beacon')];

// fire + smoke + ash for the ribbon
const fx = svgEl(`<svg class="prop" viewBox="0 0 400 600" width="400" height="600" style="left:${KERB_X - 170}px;top:${ROAD_Y - 290}px">
  <g class="fire">${[[200, 330, 1.2], [160, 380, 0.9], [240, 400, 1.0], [200, 460, 0.8]].map(([x, y, s], i) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="fl"><path d="M0 40 q-50 -10 -30 -70 q10 30 22 20 q-10 -50 30 -80 q-4 40 24 56 q26 34 -6 74z" fill="#F29A3A" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M0 34 q-22 -6 -12 -36 q14 16 18 0 q20 20 -6 36z" fill="#F7D774"/></g></g>`).join('')}</g>
  <g class="smoke">${[0, 1, 2, 3, 4].map((i) => `<circle class="sm" cx="${180 + (i % 2) * 50}" cy="300" r="${40 + i * 6}" fill="#8C8577" opacity=".7"/>`).join('')}</g>
  <g class="ash">${Array.from({ length: 10 }, (_, i) => `<rect class="as" x="${170 + (i % 5) * 14}" y="${280 + i * 22}" width="18" height="12" rx="3" fill="${INK}"/>`).join('')}</g>
</svg>`);
W.appendChild(fx);
const flames = [...fx.querySelectorAll('.fl')], smokes = [...fx.querySelectorAll('.sm')], ashes = [...fx.querySelectorAll('.as')];

// ---------- cast ----------
const reg = await Actor.load(st, 'reginald');
const pip = await Actor.load(st, 'pip', { mouth: { in: '.head', x: 2, y: -28.4, rx: 2.3, ry: 2, sw: 1.1, hide: 'path[d="M0 -29 q2 2.4 4 0"]' } });
const bounce = await Actor.load(st, 'bounce', { eyes: '.nothing', mouth: { in: '.figure', x: 0, y: -14.2, rx: 3.4, ry: 2.8, sw: 1.3, hide: 'path[d^="M-3 -15 q3 3.59"]' } });
const gerald = await Actor.load(st, 'gerald');
const biscuit = await Actor.load(st, 'biscuit');
const lorraine = await Actor.load(st, 'lorraine');
const pebbles = await Actor.load(st, 'pebbles');
const barb = await Portrait.load(st, 'barb', { name: 'Chief Barb', color: GROUP.law, size: 400 });
const crowd = [
  { a: lorraine, x: 1175, y: FEET_PAVE - 75, s: 4.2, z: 1 },
  { a: gerald, x: 1290, y: FEET_PAVE - 50, s: 4.8, z: 2 },
  { a: pebbles, x: 1400, y: FEET_PAVE - 70, s: 4.6, z: 1 },
  { a: biscuit, x: 1330, y: FEET_PAVE + 40, s: 4.8, z: 6 },
];
// Z's for the time-lapse nap
const zzz = el('div', 'zzz', W);
zzz.innerHTML = [0, 1, 2, 3, 4, 5].map((i) => `<div class="z" style="position:absolute;font:700 ${60 + (i % 3) * 14}px Fredoka;color:#FBF7EE;-webkit-text-stroke:10px ${INK};paint-order:stroke fill">Z</div>`).join('');
const zs = [...zzz.children];
const ZPOS = [[1000, 1150], [1110, 1170], [1190, 1050], [1290, 1080], [1400, 1060], [1330, 1180]];

// confetti (screen space)
const conf = el('div', 'confetti', st.hud);
conf.innerHTML = Array.from({ length: 46 }, (_, i) => `<div style="position:absolute;width:${18 + (i % 3) * 6}px;height:${30 + (i % 4) * 6}px;border-radius:4px;border:4px solid ${INK};background:${['#D9653B', '#3F8F5A', '#3B6FB6', '#E8C55A', '#F2EBDD'][i % 5]}"></div>`).join('');
const confs = [...conf.children];

const cap = new Captions(st, { y: 1420 });
const hook = new Title(st, 'Reginald has been<br>crossing this road<br><em>since 1987.</em>', { y: 110, size: 84 });
const outro = new Title(st, 'See you in <em>2065.</em>', { y: 300, size: 96, rot: 2 });
const end = endCard(st, { cast: ['reginald', 'pip', 'bounce', 'barb'] });

// ---------- script ----------
const BARB = { voice: 'barb', label: 'Chief Barb', color: GROUP.law };
const PIP = { voice: 'pip', label: 'Pip', color: '#5FA77A' };
const BOUNCE = { voice: 'bounce', label: 'Coach Bounce', color: '#C23B3B' };
say(st, barb, 2.9, 'Mayor. EMERGENCY.', { ...BARB, rate: 10, hold: 0.25 });
say(st, barb, 4.2, 'Reginald is two metres from the kerb.', { ...BARB, hold: 0.6 });
say(st, bounce, 6.75, 'COUNTDOWN! FROM… A LOT!', { ...BOUNCE, rate: 12, hold: 0.5 });
say(st, null, 9.2, '(Nine days later.)', { dir: true, hold: 1.6, y: 300 });
say(st, pip, 12.5, 'I’ll cut the ribbon!', { ...PIP, hold: 0.4 });
say(st, null, 14.5, '(The ribbon is now toast.)', { dir: true, hold: 1.2, y: 300 });
say(st, pip, 15.4, 'Sorry.', { ...PIP, rate: 8, hold: 0.5 });
say(st, null, 18.6, '(He has left his lettuce on the other side.)', { dir: true, hold: 1.5, y: 300 });

st.cue(0.2, 'pop', { f: 420 });
st.cue(2.8, 'pop', { f: 600 }); st.cue(2.85, 'alarm', { d: 0.5, vol: 0.6 });
st.cue(6.6, 'boing'); st.cue(7.4, 'boing', { vol: 0.6 });
st.cue(8.3, 'drumroll', { d: 0.9 });
st.cue(9.0, 'timelapse', { d: 3.0 }); st.cue(9.4, 'snore', { d: 1.6, vol: 0.5 }); st.cue(10.5, 'honk', { vol: 0.6 });
st.cue(12.1, 'ding', { f: 1568, d: 0.8 });
st.cue(13.55, 'sneeze'); st.cue(14.1, 'fwoosh'); st.cue(14.3, 'crackle', { d: 1.2 });
st.cue(16.6, 'thud', { gain: 0.5 }); st.cue(16.7, 'cheer', { d: 1.7 }); st.cue(16.75, 'clap', { d: 1.5 }); st.cue(16.8, 'sparkle');
st.cue(18.0, 'scratch'); st.cue(18.15, 'whoosh', { d: 0.3 });
st.cue(20.25, 'whoosh', { d: 0.3 });
st.cue(20.7, 'aww', { d: 1.6 }); st.cue(21.0, 'hiss', { d: 1.4 });
st.cue(21.6, 'pop', { f: 500 });
st.cue(23.35, 'ding', { f: 1046 });
const music = [
  { t0: 0, t1: 8.3, style: 'bouncy', gain: 0.18, fo: 0.2 },
  { t0: 12.1, t1: 18.0, style: 'bouncy', gain: 0.18, fo: 0.02 },
  { t0: 23.3, t1: 26, style: 'bouncy', gain: 0.22, fo: 0.4 },
];
const DURATION = 26;

// ---------- sky over nine days (9.0 → 12.0) ----------
const SKY = ['#CFE3EE', '#EBA97C', '#2B3355', '#F6D9A8'];
function skyAt(t) {
  if (t < 9.0 || t >= 12.0) return { color: '#CFE3EE', sun: [860, 260], moon: [-300, -300], stars: 0, hours: 10 + t * 0.02 };
  const k = (t - 9.0) / 3.0 * 3; // three day cycles
  const ph = k % 1;
  const col = ph < 0.35 ? mix('#CFE3EE', '#EBA97C', ph / 0.35) : ph < 0.5 ? mix('#EBA97C', '#2B3355', (ph - 0.35) / 0.15) : ph < 0.85 ? '#2B3355' : mix('#2B3355', '#CFE3EE', (ph - 0.85) / 0.15);
  const sa = ph * 2 * Math.PI; // sun goes round
  const sun = ph < 0.5 ? [lerp(100, 980, ph / 0.5), 560 - Math.sin(ph / 0.5 * Math.PI) * 420] : [-300, -300];
  const moon = ph >= 0.5 ? [lerp(100, 980, (ph - 0.5) / 0.5), 560 - Math.sin((ph - 0.5) / 0.5 * Math.PI) * 400] : [-300, -300];
  const stars = ph > 0.45 && ph < 0.9 ? 1 : 0;
  return { color: col, sun, moon, stars, hours: 10 + k * 24 };
}

// Reginald's position over time (very slow, faster in the time-lapse)
function regX(t) {
  if (t < 9.0) return lerp(360, 400, t / 9.0);
  if (t < 12.0) return lerp(400, 742, ease.inOut(seg(t, 9.0, 12.0)));
  if (t < 16.2) return 742;
  if (t < 17.4) return lerp(742, 905, ease.out(seg(t, 16.2, 17.4)));
  if (t < 20.6) return 905;
  return 905 - (t - 20.6) * 8;
}

function render(t) {
  // ---- camera ----
  let cam = { x: 640, y: 1100, zoom: 1 };
  cam.x = keys(t, [[0, 640], [2.6, 640], [6.4, 700], [6.8, 1000], [8.6, 1000], [9.0, 880], [12.0, 880], [12.4, 900], [16.4, 920], [17.6, 900]]);
  cam.zoom = keys(t, [[0, 1.15], [2.6, 1.15], [6.4, 1.2], [6.8, 1.45], [8.6, 1.5], [9.0, 1.08], [12.0, 1.08], [12.4, 1.45], [14.0, 1.55], [16.4, 1.3]]);
  cam.y = keys(t, [[0, 1130], [6.4, 1130], [6.8, 1150], [9.0, 1140], [12.0, 1140], [12.4, 1170], [16.4, 1150]]);
  // whip-pan to the lettuce and back
  if (t >= 18.0 && t < 20.6) {
    const go = ease.inOut(seg(t, 18.0, 18.45)), back = ease.inOut(seg(t, 20.2, 20.6));
    cam.x = lerp(900, LKERB_X - 220, go * (1 - back));
    cam.zoom = lerp(1.3, 2.0, go * (1 - back));
    cam.y = lerp(1150, 1330, go * (1 - back));
    if (back > 0) { cam.x = lerp(LKERB_X - 220, 880, back); cam.zoom = lerp(2.0, 1.3, back); cam.y = lerp(1330, 1150, back); }
  }
  if (t >= 20.6) { cam.x = 880; cam.zoom = keys(t, [[20.6, 1.3], [23.3, 1.4]]); cam.y = 1150; }
  st.camera(t, cam);

  // ---- sky ----
  const sk = skyAt(t);
  const night = sk.color === '#2B3355';
  town.render(t, { color: sk.color, sunXY: sk.sun, moonXY: sk.moon, starA: sk.stars, hours: sk.hours, cloudDrift: t >= 9 && t < 12 ? (t - 9) * 600 : t >= 12 ? 1800 : 0 });
  beacons.forEach((b, i) => op(b, 0.75 + 0.25 * (Math.sin(t * 6 + i) > 0 ? 1 : 0)));

  // ---- Reginald ----
  const rx = regX(t);
  const stepUp = ease.out(seg(t, 16.3, 16.8));
  const back = t >= 17.6 && t < 18.0 ? 0 : 0;
  const lookBack = t >= 17.5; // head turn → full turn
  const turned = t >= 20.6;
  const walking = (t < 12 || within(t, 16.2, 17.4) || t >= 20.6);
  const regPhase = t < 9 ? t * 0.9 : t < 12 ? 9 * 0.9 + (t - 9) * 7 : t * 1.0;
  reg.set(t, {
    x: rx, y: lerp(FEET_ROAD, FEET_PAVE, stepUp) - Math.sin(Math.PI * seg(t, 16.3, 16.8)) * 34, s: 6.2,
    flip: turned || within(t, 17.8, 20.6), gait: walking ? 'plod' : null, phase: regPhase, amp: t >= 9 && t < 12 ? 1 : 0.8,
    head: t >= 16.6 && t < 17.5 ? -8 + Math.sin(t * 6) * 2 : 0, z: 3,
    sx: 1 + ring(t, 17.8, { f: 3, d: 8 }) * 0.12 + ring(t, 20.6, { f: 3, d: 8 }) * 0.12, sy: 1 - ring(t, 17.8, { f: 3, d: 8 }) * 0.1,
  });

  // ---- Pip ----
  const pipIn = t >= 12.0;
  const sneeze = seg(t, 13.1, 13.6), choo = within(t, 13.6, 13.95);
  pip.set(t, {
    x: (pipIn ? lerp(1100, 1000, ease.out(seg(t, 12.0, 12.5))) : 1100) + ease.inOut(seg(t, 16.0, 16.7)) * 90, y: FEET_PAVE + 15, s: 5.2, flip: true, z: 5,
    gait: within(t, 12.0, 12.5) ? 'trot' : null, phase: t * 8,
    head: t < 13.6 ? -sneeze * 18 : choo ? 14 : 0,
    sy: 1 + sneeze * 0.08 - (choo ? 0.12 : 0), sx: 1 - sneeze * 0.04 + (choo ? 0.1 : 0),
    eyes: within(t, 13.3, 14.0) ? 0.1 : (t >= 15.3 && t < 16.4 ? 1 : null),
    armF: t >= 15.3 && t < 16.4 ? -30 : null,
    mouth: choo ? 1 : undefined,
    hidden: t < 8.9 && false,
  });

  // ---- Bounce ----
  const bIn = spring(t, 6.5, { f: 2, d: 6 });
  const deflate = ease.inOut(seg(t, 21.0, 22.3));
  const bHop = t >= 6.5 && t < 8.7 || within(t, 16.6, 18.0);
  bounce.set(t, {
    x: lerp(1400, 1105, bIn) + ease.inOut(seg(t, 16.1, 16.8)) * 70, y: FEET_PAVE + 25, s: 5.6, flip: true, z: 4,
    gait: bHop ? 'hop' : null, phase: t * 3.2, amp: 1,
    sx: 1 + deflate * 0.25, sy: 1 - deflate * 0.55, eyes: within(t, 9.2, 12.0) ? 0.1 : null,
  });
  // ---- crowd ----
  for (const c of crowd) {
    const sleep = within(t, 9.4, 12.0);
    const cheer = within(t, 16.6, 18.0);
    const sad = t >= 20.7;
    c.a.set(t, {
      x: c.x, y: c.y - (cheer ? Math.abs(Math.sin((t + c.x) * 9)) * 26 : 0), s: c.s, flip: true, z: c.z,
      head: sleep ? 16 + Math.sin(t * 2 + c.x) * 3 : sad ? 10 : 0, eyes: sleep ? 0.1 : null,
      sy: sleep ? 0.97 : 1,
    });
  }
  // zzz
  const napping = within(t, 9.4, 12.0);
  show(zzz, napping);
  if (napping) zs.forEach((z, i) => {
    const ph = ((t - 9.4) * 0.8 + i * 0.37) % 1;
    const [zx, zy] = ZPOS[i];
    tf(z, `translate(${zx + ph * 50 + Math.sin(ph * 6) * 12}px, ${zy - ph * 140}px) rotate(${-12 + ph * 20}deg) scale(${0.6 + ph * 0.6})`);
    op(z, Math.sin(Math.PI * ph));
  });

  // ---- ribbon & fire ----
  const burn = seg(t, 13.9, 14.6);
  rb.setAttribute('stroke', mix('#C23B3B', '#29231F', burn));
  bow.querySelectorAll('path,circle').forEach((e) => e.setAttribute('fill', mix('#C23B3B', '#29231F', burn)));
  op(ribbon, t < 14.6 ? 1 : 1 - seg(t, 14.6, 14.75));
  flames.forEach((f, i) => {
    const a = within(t, 13.75 + i * 0.05, 15.0) ? spring(t, 13.75 + i * 0.05, { f: 3, d: 6 }) * (1 - seg(t, 14.6, 15.0)) : 0;
    f.style.transformBox = 'fill-box'; f.style.transformOrigin = '50% 100%';
    f.style.transform = `scale(${a * (1 + 0.12 * Math.sin(t * 30 + i))}, ${a * (1 + 0.18 * Math.sin(t * 24 + i * 2))})`;
  });
  smokes.forEach((s, i) => { const k = seg(t, 14.4 + i * 0.08, 16.0 + i * 0.1); s.setAttribute('cy', 300 - k * 380); s.setAttribute('cx', 180 + (i % 2) * 50 + Math.sin(k * 5 + i) * 30); op(s, k > 0 && k < 1 ? 0.7 * (1 - k) : 0); });
  ashes.forEach((a, i) => { const k = seg(t, 14.6, 15.6 + i * 0.05); a.setAttribute('transform', `translate(${Math.sin(i * 2.3) * 60 * k} ${k * k * (480 - i * 22)}) rotate(${k * 300 * (i % 2 ? 1 : -1)})`); op(a, t >= 14.6 && k < 1 ? 1 : 0); });

  // ---- confetti ----
  const cf = within(t, 16.6, 18.1);
  show(conf, cf);
  if (cf) confs.forEach((c, i) => {
    const t0 = 16.6 + (i % 7) * 0.06, k = t - t0;
    const x = 540 + (rand(i) - 0.5) * 1100 + Math.sin(k * 3 + i) * 40;
    const y = -80 + k * (480 + rand(i + 9) * 300) + (rand(i + 3) * 200 - 300);
    tf(c, `translate(${x}px, ${y}px) rotate(${k * (200 + i * 13)}deg) scaleX(${Math.cos(k * 8 + i)})`);
  });

  // ---- portraits / titles ----
  barb.set(t, { x: 270, y: 560, enter: 2.75, exit: 6.3, mood: t > 4.0 ? 'annoyed' : 'neutral' });
  hook.render(t, 0.1, 2.75);
  outro.render(t, 21.3, 23.3);
  cap.render(t);
  end.render(t, 23.3);
}

register({ stage: st, duration: DURATION, render, music });
