// VARIATION B: "The Corridor" — dialogue-free door chase (~12.8s).
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, endCard, Emote, take } from '../engine/engine.js';

const st = new Stage();
const FLOOR = 1500, DOOR_TOP = 960;
const DX = [170, 420, 670, 920];
const DCOL = ['#D9653B', '#3B6FB6', '#3F8F5A', '#B0892A'];

// ---------- set ----------
st.world.appendChild(svgEl(`<svg class="prop" viewBox="-200 0 1480 2400" width="1480" height="2400" style="left:-200px;top:0">
  <rect x="-200" width="1480" height="${FLOOR}" fill="#E6DBC6"/>
  <rect x="-200" y="${FLOOR - 230}" width="1480" height="230" fill="#D2C3A6" stroke="${INK}" stroke-width="8"/>
  <rect x="-200" y="${FLOOR}" width="1480" height="900" fill="#B58D55" stroke="${INK}" stroke-width="8"/>
  ${Array.from({ length: 6 }, (_, i) => `<path d="M-200 ${FLOOR + 80 + i * 110} h1480" stroke="#9C7742" stroke-width="6"/>`).join('')}
  ${DX.map((x, i) => `<g transform="translate(${x} 0)">
    <rect x="-112" y="${DOOR_TOP - 22}" width="224" height="${FLOOR - DOOR_TOP + 22}" fill="#F2EBDD" stroke="${INK}" stroke-width="10"/>
    <rect x="-90" y="${DOOR_TOP}" width="180" height="${FLOOR - DOOR_TOP}" fill="#2B2420"/>
    <g transform="translate(0 ${DOOR_TOP - 90})"><circle r="42" fill="#FBF7EE" stroke="${INK}" stroke-width="8"/><text y="16" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="48" fill="${INK}">${i + 1}</text></g></g>`).join('')}
</svg>`));
const actors = el('div', 'actors', st.world);
// door panels sit in front of the doorway, hinged on the left; characters behind them vanish
const panels = DX.map((x, i) => {
  const p = svgEl(`<svg class="prop" viewBox="0 0 180 ${FLOOR - DOOR_TOP}" width="180" height="${FLOOR - DOOR_TOP}" style="left:${x - 90}px;top:${DOOR_TOP}px;overflow:visible">
    <rect width="180" height="${FLOOR - DOOR_TOP}" fill="${DCOL[i]}" stroke="${INK}" stroke-width="9"/><rect x="24" y="30" width="132" height="200" rx="8" fill="none" stroke="${INK}" stroke-width="6" opacity=".35"/><rect x="24" y="290" width="132" height="200" rx="8" fill="none" stroke="${INK}" stroke-width="6" opacity=".35"/><circle cx="150" cy="${(FLOOR - DOOR_TOP) / 2}" r="12" fill="#E8C55A" stroke="${INK}" stroke-width="5"/></svg>`);
  st.world.appendChild(p); p.style.transformOrigin = '0 50%'; p.style.zIndex = 1; return p;
});

// ---------- cast ----------
const C = async (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const randy = await C('randy'), biscuit = await C('biscuit'), bounce = await C('bounce', { eyes: '.nothing' }), finn = await C('finn'), reg = await C('reginald'), pip = await C('pip');
const title = el('div', '', st.hud, 'The Corridor');
Object.assign(title.style, { position: 'absolute', left: 0, width: '1080px', top: '300px', textAlign: 'center', font: `700 96px Fredoka`, color: INK });
const eBang = new Emote(st.hud, 'bang', { size: 1.1 }), eDots = new Emote(st.hud, 'dots', { size: 1 }), eLines = new Emote(st.hud, 'lines', { size: 1 });
const smoke = el('div', '', st.world); smoke.style.cssText = 'position:absolute;z-index:31';
smoke.innerHTML = Array.from({ length: 5 }, (_, i) => `<div style="position:absolute;width:${60 + i * 12}px;height:${60 + i * 12}px;border-radius:50%;background:#8C8577;opacity:.7"></div>`).join('');
const end = endCard(st, { cast: ['randy', 'biscuit', 'bounce', 'reginald'] });

// ---------- choreography: legs of travel; a leg can start from a door (exit) and/or end in one (enter) ----------
// [t0, x0, t1, x1, {exit: door, enter: door}]
const D = (n) => DX[n - 1];
const LEGS = {
  randy: [[0.6, -260, 1.3, D(2), { enter: 2 }], [2.0, D(4), 3.0, D(1), { exit: 4, enter: 1 }], [4.0, D(3), 4.6, 1360, { exit: 3 }], [6.6, D(4), 7.6, -300, { exit: 4 }]],
  biscuit: [[1.1, -260, 1.8, D(2), { enter: 2 }], [2.6, D(3), 3.3, D(1), { exit: 3, enter: 1 }], [4.9, D(1), 5.8, 1360, { exit: 1 }], [6.75, D(4), 7.8, -300, { exit: 4 }]],
  bounce: [[3.6, D(2), 4.4, D(4), { exit: 2, enter: 4 }], [6.9, D(4), 8.0, -300, { exit: 4 }]],
  finn: [[5.0, D(3), 5.6, -320, { exit: 3 }], [7.05, D(4), 7.95, -320, { exit: 4 }]],
};
const REG = [[5.9, D(4), 6.6, 830], [7.6, 830, 8.4, 790]];
const PIP_PEEK = 8.6, SNEEZE = 9.0, SLAM = 9.2, END = 10.4;
// door opening windows
const OPEN = [[], [], [], []];
for (const legs of Object.values(LEGS)) for (const [t0, , t1, , o] of legs) {
  if (o.exit) OPEN[o.exit - 1].push([t0 - 0.12, t0 + 0.2]);
  if (o.enter) OPEN[o.enter - 1].push([t1 - 0.14, t1 + 0.12]);
}
OPEN[3].push([5.8, 6.2]); OPEN[3].push([6.5, 7.2]); OPEN[0].push([PIP_PEEK - 0.1, SLAM]);
for (let i = 1; i < 4; i++) OPEN[i].push([SLAM - 0.2, SLAM]);
const doorOpen = (i, t) => OPEN[i].some(([a, b]) => t >= a && t < b);

// sounds: door bangs on every open/close, footsteps via whooshes
for (let i = 0; i < 4; i++) for (const [a, b] of OPEN[i]) { st.cue(a, 'creak', { d: 0.2, vol: 0.3 }); if (b !== SLAM) st.cue(b, 'thud', { gain: 0.35 }); }
for (const legs of Object.values(LEGS)) for (const [t0] of legs) st.cue(t0, 'whoosh', { d: 0.3, gain: 0.6 });
st.cue(3.6, 'boing', { vol: 0.5 }); st.cue(5.0, 'skate', { d: 0.6 }); st.cue(5.05, 'boing', { vol: 0.4 });
st.cue(6.6, 'rumble', { d: 1.3 }); st.cue(6.7, 'whoosh', { d: 0.8, gain: 1.2 });
st.cue(SNEEZE - 0.3, 'sneeze', { vol: 0.8 }); st.cue(SNEEZE + 0.1, 'fwoosh', { vol: 0.6 });
st.cue(SLAM, 'slam'); st.cue(SLAM + 0.03, 'slam'); st.cue(SLAM + 0.06, 'burst', { vol: 0.6 });
st.cue(END + 0.1, 'ding', { f: 1046 });
const music = [{ t0: 0.4, t1: 8.4, style: 'startup', gain: 0.2, fo: 0.05 }, { t0: END, t1: END + 2.6, style: 'bouncy', gain: 0.2, fo: 0.4 }];
const DURATION = END + 2.6;

function placeLegs(a, legs, t, s, gait, { amp = 1.3, flipWhenRight = false, extra = () => ({}) } = {}) {
  for (const [t0, x0, t1, x1, o] of legs) if (t >= t0 && t < t1) {
    const p = travel(t, [[t0, x0, FLOOR], [t1, x1, FLOOR]]);
    const right = x1 > x0;
    a.set(t, { x: p.x, y: FLOOR, s, flip: flipWhenRight ? right : !right, gait, phase: stridePhase(a, p.dist, s, amp), amp, rot: gait === 'run' ? (right ? 7 : -7) : 0, z: 5, ...extra(t, p) });
    return p;
  }
  a.set(t, { hidden: true });
  return null;
}

function render(t) {
  const q = twos(t);
  st.camera(t, { x: 545, y: 1200, zoom: 1.22, shake: within(t, SLAM, SLAM + 0.4) ? 16 * (1 - seg(t, SLAM, SLAM + 0.4)) : 0 });
  op(title, seg(t, 0, 0.2) * (1 - seg(t, 0.5, 0.8)));

  placeLegs(randy, LEGS.randy, q, 7.2, 'run', { extra: (t) => ({ armF: t > 6.5 ? -160 : -70, armB: t > 6.5 ? -150 : 40 }) });
  placeLegs(biscuit, LEGS.biscuit, q, 7.4, 'trot', { amp: 1.4, extra: (t) => ({ lift: within(t, 4.97, 5.17) ? Math.sin(Math.PI * seg(t, 4.97, 5.17)) * 200 : 0, head: -8 }) });
  placeLegs(bounce, LEGS.bounce, q, 7.6, 'hop', { amp: 1.0, extra: (t, p) => ({ phase: p.dist / 95 }) });
  placeLegs(finn, LEGS.finn, q, 9, null, { flipWhenRight: true, extra: (t, p) => ({ wheel: -p.dist * 1.2, rot: -6 }) });

  // Reginald: steps out of door 4, gets spun by the stampede, keeps plodding
  let rp = null;
  for (const [t0, x0, t1, x1] of REG) if (q >= t0 && q < t1) rp = travel(q, [[t0, x0, FLOOR], [t1, x1, FLOOR]]);
  const rx = q < 5.9 ? null : rp ? rp.x : q < 7.6 ? 830 : 790;
  const spin = seg(q, 6.65, 7.45);
  const rtk = take(q, SLAM, 1.2);
  if (rx == null) reg.set(q, { hidden: true });
  else reg.set(q, { x: rx, y: FLOOR - rtk.lift, s: 6.4, flip: true, gait: rp ? 'plod' : null, phase: rp ? stridePhase(reg, rp.dist, 6.4, 0.8) : 0, amp: 0.8, z: 6,
    sx: Math.cos(spin * Math.PI * 6) * rtk.sx, sy: rtk.sy, eyes: q > SLAM ? 1.3 : null });
  eDots.render(t, 8.4, 8.9, 790, 1030, { jiggle: false });
  eBang.render(t, SLAM + 0.02, SLAM + 0.8, 860, 940);
  eLines.render(t, 6.7, 7.5, 1010, 1300);

  // Pip peeks out of door 1, sneezes, the doors slam
  const peek = within(q, PIP_PEEK, SLAM);
  pip.set(q, { x: D(1) + 30, y: FLOOR, s: 6.8, z: 4, hidden: !peek, head: within(q, SNEEZE - 0.3, SNEEZE) ? -18 : within(q, SNEEZE, SLAM) ? 18 : 0, eyes: q > SNEEZE - 0.3 ? 0.15 : null });
  const sm = within(t, SLAM, END);
  show(smoke, sm);
  [...smoke.children].forEach((c, i) => { const k = ((t - SLAM) * 0.7 + i * 0.2) % 1; tf(c, `translate(${D(1) - 50 + i * 22 + Math.sin(k * 6) * 20}px, ${FLOOR - 20 - k * 260}px) scale(${0.4 + k})`); op(c, 0.7 * Math.sin(Math.PI * k)); });

  // doors
  panels.forEach((p, i) => {
    const o = doorOpen(i, t);
    const k = o ? 1 : 0;
    const slam = i < 4 && t >= SLAM && t < SLAM + 0.3 ? ring(t, SLAM, { f: 6, d: 10 }) * 0.06 : 0;
    tf(p, `scaleX(${o ? -0.55 : 1 - slam})`);
  });

  end.render(t, END);
}
register({ stage: st, duration: DURATION, render, music });
