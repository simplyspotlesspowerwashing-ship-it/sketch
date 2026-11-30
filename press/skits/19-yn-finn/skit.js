// Ep 4 · Clive merch (REJECTED). Finn's memory lasts 3 seconds, so he asks again. And again. Then the reveal: he did it anyway.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, endCard, hookText, rand } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const GROUND = 1500, U = 3.2;
const SVGNS = 'http://www.w3.org/2000/svg';
const town = makeTown(st, { u: U, ox: 540 - 200 * U, oy: GROUND - 150 * U });
const CONE = (s = 1) => `<g transform="scale(${s})"><path d="M-22 0 l16 -64 h12 l16 64z" fill="#E8862A" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-15 -26 h30 l-3 -12 h-24z" fill="#FBF7EE"/><rect x="-30" y="-4" width="60" height="10" rx="3" fill="#E8862A" stroke="${INK}" stroke-width="5"/></g>`;
// the merch stall and Clive himself
const stall = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="st" transform="translate(-30 0)"><rect x="620" y="${GROUND - 260}" width="380" height="40" rx="6" fill="#C8A26A" stroke="${INK}" stroke-width="8"/><path d="M640 ${GROUND - 220} v220 M980 ${GROUND - 220} v220" stroke="${INK}" stroke-width="10"/>
    <path d="M610 ${GROUND - 420} h400 l-20 60 h-360z" fill="#E8862A" stroke="${INK}" stroke-width="8"/><path d="M650 ${GROUND - 420} l-10 60 M730 ${GROUND - 420} v60 M810 ${GROUND - 420} v60 M890 ${GROUND - 420} v60 M970 ${GROUND - 420} l10 60" stroke="#FBF7EE" stroke-width="12"/>
    <rect x="680" y="${GROUND - 560}" width="260" height="90" rx="10" fill="#FBF7EE" stroke="${INK}" stroke-width="8"/><text x="810" y="${GROUND - 502}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="${INK}">CLIVE MERCH</text>
    ${[680, 750, 820, 890, 950].map((x) => `<g transform="translate(${x} ${GROUND - 262})">${CONE(0.9)}</g>`).join('')}</g>
  <g class="clive" transform="translate(330 ${GROUND + 10})"><path d="M-80 0 l50 -230 h60 l50 230z" fill="#E8862A" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/><path d="M-56 -100 h112 l-10 -44 h-92z" fill="#FBF7EE"/><path d="M-44 -170 h88 l-6 -26 h-76z" fill="#FBF7EE"/>
    <rect x="-110" y="-16" width="220" height="30" rx="8" fill="#E8862A" stroke="${INK}" stroke-width="10"/><circle cx="46" cy="-60" r="30" fill="#C23B3B" stroke="${INK}" stroke-width="6"/><text x="46" y="-52" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="20" fill="#FBF7EE">VOTE</text></g>
</svg>`);
st.world.appendChild(stall); stall.style.zIndex = 2;
const stallG = stall.querySelector('.st'), clive = stall.querySelector('.clive');
const actors = el('div', 'actors', st.world);

const C = (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const finn = await C('finn', { mouth: { in: '.fish', x: -4.5, y: -17.8, rx: 1.7, ry: 1.4, sw: 0.7, hide: 'path[d="M-6 -18 q1.5 1.2 3 0"]' } });
const crowd = await Promise.all(['randy', 'pip', 'gerald', 'biscuit', 'bounce'].map((id) => C(id, id === 'bounce' ? { eyes: '.nothing' } : {})));
// cone hats on everyone in the reveal
const hatSpots = { randy: [1, -69, 0.22], pip: [0, -62, 0.2], gerald: [9, -66, 0.16], biscuit: [23, -50, 0.16], bounce: [0, -40, 0.22] };
const hats = crowd.map((a) => { const [x, y, s] = hatSpots[a.id]; const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<g transform="translate(${x} ${y})">${CONE(s)}</g>`; (a.p.head ?? a.p.figure).appendChild(g); return g; });
{ const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<g transform="translate(0 -33)">${CONE(0.14)}</g>`; finn.p.bowl.appendChild(g); finn._hat = g; }

const card = gameCard(st, { who: 'finn', name: 'FINN · GOLDFISH CEO', text: '“Big idea! Clive the traffic cone went viral. Can we sell Clive merch?”', pick: 'no', no: 'No merch', yes: 'Sure, why not', delay: 0.2 });
// extra stamps that pile up as he keeps asking
const extra = Array.from({ length: 5 }, (_, i) => { const s = el('div', 'gstamp rej', card.els.card, 'REJECTED'); s.style.fontSize = `${100 - i * 6}px`; return s; });
const meter = gameMeter(st, { label: 'Business', color: '#3F8F5A', from: 48, to: 71 });
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['finn', 'clive', 'randy', 'gerald'], next: 'Would <i>you</i> have said yes? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eDots = E('dots', 1.0), eSpark = E('sparkle', 1.0), eQ = E('question', 1.1), eBang = E('bang2', 1.1);

const S0 = card.T.scene;
// Finn's loop: rolls in, forgets, rolls out; the card comes back faster each time
const LOOPS = [S0 + 1.9, S0 + 2.85, S0 + 3.55, S0 + 4.05, S0 + 4.4];
const T = { finnIn: S0 + 0.1, forget: S0 + 0.8, idea: S0 + 1.3, finnOut: S0 + 1.45, reveal: S0 + 4.85, meter: S0 + 6.9, end: S0 + 8.1 };
const DURATION = T.end + 2.4;
const TEXT = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [T.forget, T.idea + 0.2, 'Finn has a 3-second memory.'], [LOOPS[1], T.reveal, 'He asked again.'], [T.reveal + 0.3, T.meter, 'He didn’t need a yes.'], [T.meter, T.end, 'You said no. Business is booming. 👇']];

function render(t) {
  const q = twos(t);
  st.camera(t, { x: 540, y: 1150, zoom: 1.12 });
  town.render(t, { color: '#CFE3EE', sunXY: [880, 260], hours: 11 });
  hook.render(t, TEXT);

  // ---- the card: first time normally, then it keeps coming back ----
  const loop = LOOPS.filter((a) => t >= a).length;
  if (t < LOOPS[0] || t >= T.reveal) card.render(t < T.reveal ? t : -1);
  else {
    const a = LOOPS[loop - 1], b = LOOPS[loop] ?? T.reveal, d = b - a;
    const inK = ease.out(seg(t, a, a + d * 0.25)), outK = ease.in(seg(t, b - d * 0.2, b));
    const { card: c, dim, choices, finger, stamp } = card.els;
    show(dim, true); op(dim, 1); show(c, true); show(choices, false); show(finger, false);
    tf(c, `translate(-50%, -50%) translateX(${(1 - inK) * 1100 - outK * 1100}px) rotate(${(1 - inK) * 25 - outK * 25}deg)`);
    op(stamp, 1); tf(stamp, 'translate(-50%, -50%) rotate(-12deg)');
    extra.forEach((s, i) => { const on = i < loop; op(s, on ? 1 : 0); const st0 = a + d * 0.3; const k = i === loop - 1 ? Math.exp(-Math.max(0, t - st0) * 16) * (t >= st0 ? 1 : 0) : 0;
      tf(s, `translate(-50%, -50%) translate(${[-60, 70, -30, 50, 0][i]}px, ${[-180, 150, 60, -60, 220][i]}px) rotate(${[18, -24, 8, -6, 14][i]}deg) scale(${1 + 1.2 * k})`); op(s, on && (i < loop - 1 || t >= st0) ? 1 : 0); });
  }
  if (t >= T.reveal) { show(card.els.card, false); show(card.els.dim, false); }

  // ---- Finn rolls in sad, forgets, has an idea, rolls off to ask again ----
  const fp = travel(q, [[T.finnIn, 1350, GROUND], [T.finnIn + 0.5, 560, GROUND], [T.finnOut, 560, GROUND], [T.finnOut + 0.4, -350, GROUND]]);
  const reveal = q >= T.reveal;
  finn.set(q, { x: reveal ? 440 : fp.x, y: reveal ? GROUND + 20 : GROUND, s: reveal ? 9 : 11, wheel: -fp.dist * 1.2, bowlRot: within(q, T.finnIn + 0.5, T.forget) ? -8 : Math.sin(q * 3) * 3,
    hidden: !reveal && (q < T.finnIn || q > T.finnOut + 0.4), z: 6 });
  op(finn._hat, reveal ? 1 : 0);
  eDots.render(t, T.forget, T.idea, 560, 900, { jiggle: false });
  eSpark.render(t, T.idea, T.finnOut + 0.2, 640, 860);

  // ---- the reveal: a merch stall, Clive in the middle, everyone in cone hats ----
  show(stall, reveal);
  tf(clive, '');
  clive.setAttribute('transform', `translate(200 ${GROUND + 10}) scale(${reveal ? 1 + ring(q, T.reveal, { f: 3, d: 6 }) * 0.08 : 1})`);
  const parade = [[-260, 1500], [-480, 1700], [-700, 1900], [-900, 2100], [-1100, 2300]];
  crowd.forEach((a, i) => {
    const p = travel(q, [[T.reveal + i * 0.18, parade[i][0], GROUND], [T.reveal + 3 + i * 0.18, parade[i][1], GROUND]]);
    op(hats[i], 1);
    a.set(q, { x: p.x, y: GROUND + (i % 2) * 30, s: 5.6, gait: a.id === 'bounce' ? 'hop' : a.id === 'gerald' ? 'waddle' : a.id === 'pip' || a.id === 'biscuit' ? 'trot' : 'walk', phase: a.id === 'bounce' ? p.dist / 80 : stridePhase(a, p.dist, 5.6, 1), amp: 1, hidden: !reveal, z: 8 + i });
  });
  eBang.render(t, T.reveal + 0.05, T.reveal + 0.6, 540, 520);

  meter.render(t, T.meter, T.end);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
