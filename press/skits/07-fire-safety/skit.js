// SKIT 07: "Pip's first fire safety class" (~28s)
import { Stage, Actor, Head, Captions, Title, say, endCard, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, GROUP, within, rand, twos, snap, take, Emote, Shots } from '../engine/engine.js';

const st = new Stage();
const shots = new Shots(st);
const LC = shots.layer('class'), LB = shots.layer('barb'), LL = shots.layer('letter');

// ---------- classroom ----------
LC.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <rect width="1080" height="1920" fill="#E6DBC6"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 135} 0 v1500" stroke="#DDD0B8" stroke-width="12"/>`).join('')}
  <rect y="1500" width="1080" height="420" fill="#B58D55" stroke="${INK}" stroke-width="10"/>
  <!-- door, left -->
  <rect x="-20" y="760" width="170" height="740" fill="#8C6A44" stroke="${INK}" stroke-width="10"/><circle cx="120" cy="1150" r="14" fill="#E8C55A" stroke="${INK}" stroke-width="5"/>
  <!-- bookshelf -->
  <g transform="translate(170 1040)"><rect width="190" height="460" fill="#9C7742" stroke="${INK}" stroke-width="9"/>${[0, 1, 2].map((r) => `<path d="M0 ${150 + r * 150} h190" stroke="${INK}" stroke-width="8"/>${[0, 1, 2, 3, 4].map((b) => `<rect x="${14 + b * 34}" y="${40 + r * 150}" width="26" height="108" fill="${['#D9653B', '#3B6FB6', '#3F8F5A', '#E8C55A', '#7A5C9C'][(b + r) % 5]}" stroke="${INK}" stroke-width="5"/>`).join('')}`).join('')}</g>
  <!-- whiteboard, right -->
  <g class="board"><rect x="600" y="430" width="460" height="440" rx="10" fill="#FBF7EE" stroke="${INK}" stroke-width="12"/>
    <rect class="soot" x="606" y="436" width="448" height="428" fill="#3A322C" opacity="0"/>
    <text x="830" y="510" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="50" fill="#C23B3B">FIRE SAFETY 101</text>
    <text class="r1" x="640" y="600" font-family="Fredoka" font-weight="600" font-size="40" fill="#3B6FB6">1. No open flames</text>
    <text class="r2" x="640" y="670" font-family="Fredoka" font-weight="600" font-size="40" fill="#3B6FB6">2. Stop, drop, roll</text>
    <text class="r3" x="640" y="740" font-family="Fredoka" font-weight="600" font-size="40" fill="#3B6FB6">3. Do not sneeze</text></g>
</svg>`));
const board = LC.querySelector('.board'), soot = LC.querySelector('.soot'), r1 = LC.querySelector('.r1'), r2 = LC.querySelector('.r2'), r3 = LC.querySelector('.r3');
const students = el('div', 'students', LC);
const desks = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  ${[[270, 1330, 0.85], [520, 1430, 1]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-170" y="0" width="340" height="40" rx="8" fill="#C8A26A" stroke="${INK}" stroke-width="9"/><rect x="-150" y="40" width="300" height="200" fill="#9C7742" stroke="${INK}" stroke-width="9"/></g>`).join('')}
</svg>`);
LC.appendChild(desks); desks.style.zIndex = 10;
// fire blast + board flames + smoke
const fx = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <g class="blast"><path d="M0 0 q200 -90 420 -60 q-60 60 0 120 q-220 30 -420 -60z" fill="#F29A3A" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/><path d="M20 0 q150 -50 300 -30 q-40 30 0 60 q-150 20 -300 -30z" fill="#F7D774"/></g>
  <g class="bflames">${[650, 760, 870, 980].map((x, i) => `<g transform="translate(${x} 440)"><g class="bf"><path d="M0 0 q-50 -10 -30 -80 q10 30 22 20 q-10 -50 30 -90 q-4 40 24 60 q26 40 -6 90z" fill="#F29A3A" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M0 -6 q-22 -6 -12 -40 q14 16 18 0 q20 22 -6 40z" fill="#F7D774"/></g></g>`).join('')}</g>
  <g class="smk">${Array.from({ length: 7 }, (_, i) => `<circle class="s" r="${50 + (i % 3) * 18}" fill="#8C8577" opacity=".7"/>`).join('')}</g>
</svg>`);
LC.appendChild(fx); fx.style.zIndex = 12;
const blast = fx.querySelector('.blast'), bfl = [...fx.querySelectorAll('.bf')], smokes = [...fx.querySelectorAll('.s')];
for (const b of bfl) { b.style.transformBox = 'fill-box'; b.style.transformOrigin = '50% 100%'; }
// the certificate
const cert = svgEl(`<svg class="prop" viewBox="-130 -100 260 200" width="260" height="200" style="left:0;top:0;overflow:visible">
  <g class="paper"><rect x="-120" y="-90" width="240" height="170" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="8"/><text y="-36" text-anchor="middle" font-family="DM Serif Display" font-size="34" fill="${INK}">CERTIFICATE</text>
  <text y="2" text-anchor="middle" font-family="Fredoka" font-weight="600" font-size="22" fill="${INK}">Fire Safety · PASSED</text><circle cx="70" cy="44" r="22" fill="#C23B3B" stroke="${INK}" stroke-width="6"/><path d="M60 62 l-8 26 l14 -8 l8 12 l2 -26" fill="#C23B3B" stroke="${INK}" stroke-width="5"/></g>
  <rect class="char" x="-120" y="-90" width="240" height="170" rx="8" fill="${INK}" opacity="0"/>
  <g class="cf">${[-70, 0, 70].map((x) => `<g transform="translate(${x} -80)"><g class="cfl"><path d="M0 0 q-34 -6 -20 -54 q8 20 16 14 q-8 -34 20 -60 q-2 26 16 40 q18 28 -4 60z" fill="#F29A3A" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></g></g>`).join('')}</g>
</svg>`);
LC.appendChild(cert); cert.style.zIndex = 13;
const certChar = cert.querySelector('.char'), cfl = [...cert.querySelectorAll('.cfl')];
for (const b of cfl) { b.style.transformBox = 'fill-box'; b.style.transformOrigin = '50% 100%'; }
// a feather (Lorraine drops it)
const feather = svgEl(`<svg class="prop" viewBox="-40 -100 80 200" width="80" height="200" style="left:0;top:0;overflow:visible"><path d="M0 90 q-30 -80 0 -180 q30 100 0 180z" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><path d="M0 90 v-170" stroke="${INK}" stroke-width="4"/></svg>`);
LC.appendChild(feather); feather.style.zIndex = 14;

// ---------- Barb close-up ----------
LB.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0"><rect width="1080" height="1920" fill="#BFD3E8"/>
  <rect x="80" y="200" width="920" height="560" rx="14" fill="#3F5A47" stroke="${INK}" stroke-width="12"/>
  <rect y="1600" width="1080" height="320" fill="#B58D55" stroke="${INK}" stroke-width="10"/></svg>`));
const barb = await Head.load(st, 'barb', { parent: LB, size: 860, name: 'Chief Barb', color: GROUP.law });
const bSmoke = el('div', '', LB);
bSmoke.innerHTML = Array.from({ length: 5 }, (_, i) => `<div style="position:absolute;width:${80 + i * 14}px;height:${80 + i * 14}px;border-radius:50%;background:#8C8577;opacity:.6"></div>`).join('');

// ---------- the letter insert ----------
const letter = el('div', '', LL);
Object.assign(letter.style, { position: 'absolute', left: '0', top: '0', width: '1080px', height: '1920px', background: '#3B4470' });
letter.innerHTML = `<div class="pg" style="position:absolute;left:110px;top:430px;width:860px;height:980px;background:#FBF7EE;border:10px solid ${INK};border-radius:20px;box-shadow:0 22px 0 rgba(0,0,0,.25);transform:rotate(-2deg);box-sizing:border-box;padding:70px 70px;font:italic 74px/1.25 'DM Serif Display',serif;color:${INK}">
  <div class="ln">Dear Mayor.</div><div class="ln" style="margin-top:40px">The whiteboard</div><div class="ln">is toast.</div><div class="ln" style="margin-top:40px">Love, Pip</div><div class="ln" style="font-size:48px;margin-top:10px">(not on fire)</div>
  <div class="scorch" style="position:absolute;right:40px;bottom:40px;width:170px;height:120px;border-radius:50%;background:radial-gradient(#3A322C,#8C6A44 60%,transparent 70%)"></div></div>`;
const lns = [...letter.querySelectorAll('.ln')];

// ---------- cast ----------
const pip = await Actor.load(st, 'pip', { parent: students, mouth: { in: '.head', x: 2, y: -28.4, rx: 2.3, ry: 2, sw: 1.1, hide: 'path[d="M0 -29 q2 2.4 4 0"]' } });
const bounce = await Actor.load(st, 'bounce', { parent: students, eyes: '.nothing', mouth: { in: '.figure', x: 0, y: -14.2, rx: 3.4, ry: 2.8, sw: 1.3, hide: 'path[d^="M-3 -15 q3 3.59"]' } });
const pebbles = await Actor.load(st, 'pebbles', { parent: students });
const lorraine = await Actor.load(st, 'lorraine', { parent: students });

const E = (k, s = 1) => new Emote(st.hud, k, { size: s });
const eSweat = E('sweat', 1.2), eBangB = E('bang', 1.2), eDots = E('dots', 1.1), eSpark = E('sparkle', 1), eSweat2 = E('sweat', 0.8), eQ = E('question', 0.9), eLines = E('lines', 1.2), eSteam = E('steam', 0.9);

const cap = new Captions(st, { y: 250 });
const hook = new Title(st, 'Pip’s first<br><em>fire safety class.</em>', { y: 230, size: 92 });
const end = endCard(st, { cast: ['pip', 'barb', 'bounce', 'pebbles'] });

// ---------- script ----------
const BA = { voice: 'barb', label: 'Chief Barb', color: GROUP.law };
const PI = { voice: 'pip', label: 'Pip', color: '#5FA77A' };
const BO = { voice: 'bounce', label: 'Coach Bounce', color: '#C23B3B' };
const S = [];
const at = (t, n) => S.push([t, n]);
at(0, 'class');
at(2.0, 'barb'); say(st, barb, 2.1, 'Rule one. No open flames.', { ...BA, hold: 0.3 });
at(4.0, 'class'); say(st, pip, 4.2, 'Even small ones?', { ...PI, hold: 0.25 });
at(5.45, 'barb'); say(st, barb, 5.55, 'Especially small ones.', { ...BA, hold: 0.35 });
at(7.15, 'pipcu'); say(st, pip, 7.3, 'Ah… ahh…', { ...PI, rate: 5, hold: 0.2 });
at(8.45, 'class'); // everyone leans away… Pip holds it
say(st, pip, 9.15, 'Phew.', { ...PI, rate: 6, hold: 0.25 });
const SNEEZE = 9.95;
at(10.85, 'letter');
at(13.3, 'barb'); say(st, barb, 13.45, 'Rule two. Stop, drop and roll.', { ...BA, hold: 0.3 });
at(15.5, 'class'); say(st, bounce, 15.75, 'WHEEEEE!', { ...BO, rate: 6, hold: 0.1 });
at(17.3, 'barb'); say(st, barb, 17.85, 'Final exam.', { ...BA, rate: 9, hold: 0.15 });
say(st, barb, 18.8, 'Don’t sneeze.', { ...BA, rate: 8, hold: 0.25 });
at(19.85, 'pipcu');
at(22.0, 'barb'); say(st, barb, 22.1, '…You pass.', { ...BA, rate: 8, hold: 0.3 });
at(23.15, 'class'); say(st, pip, 23.3, 'I passed!', { ...PI, rate: 10, hold: 0.2 });
const CERT_FIRE = 24.3;
say(st, pip, 25.3, 'Can I get a laminated one?', { ...PI, hold: 0.55 });
const END = 27.5;

st.cue(0.1, 'bell', { d: 1.0, vol: 0.6 });
for (const [t, n] of S.slice(1)) if (n !== 'letter') st.cue(t, 'whoosh', { d: 0.12, gain: 0.4 });
st.cue(4.15, 'pop', { f: 700 });
st.cue(7.2, 'drone', { d: 1.6 }); st.cue(7.25, 'gasp', { vol: 0.4 }); st.cue(7.75, 'gasp', { vol: 0.6 });
st.cue(8.5, 'whoosh', { d: 0.2 }); st.cue(9.1, 'pop', { f: 300 });
st.cue(SNEEZE - 0.4, 'sneeze'); st.cue(SNEEZE + 0.05, 'fwoosh'); st.cue(SNEEZE + 0.2, 'crackle', { d: 0.7 });
st.cue(10.85, 'scratch', { vol: 0.5 });
st.cue(15.6, 'boing'); st.cue(15.9, 'skate', { d: 0.9, gain: 1.4 }); st.cue(16.75, 'burst', { vol: 0.6 }); st.cue(16.9, 'crackle', { d: 0.4 });
st.cue(17.35, 'tick', { gain: 0.5 });
st.cue(19.85, 'drone', { d: 2.1 }); st.cue(20.5, 'whoosh', { d: 0.6, gain: 0.3 }); st.cue(21.2, 'gasp', { vol: 0.5 });
st.cue(22.05, 'pop', { f: 600 }); st.cue(22.4, 'sparkle');
st.cue(23.2, 'cheer', { d: 1.0, gain: 0.5 });
st.cue(CERT_FIRE - 0.2, 'pop', { f: 250 }); st.cue(CERT_FIRE, 'fwoosh'); st.cue(CERT_FIRE + 0.1, 'crackle', { d: 0.9 });
st.cue(END + 0.1, 'ding', { f: 1046 });
const music = [
  { t0: 0.4, t1: 7.15, style: 'bouncy', gain: 0.14, fo: 0.05 },
  { t0: 10.85, t1: 17.3, style: 'bouncy', gain: 0.14, fo: 0.05 },
  { t0: 22.0, t1: 24.3, style: 'bouncy', gain: 0.16, fo: 0.02 },
  { t0: END, t1: END + 3, style: 'bouncy', gain: 0.2, fo: 0.4 },
];
const DURATION = END + 2.6;

const PIP = { x: 470, y: 1560, s: 10.5 };
function render(t) {
  const q = twos(t);
  const sh = shots.pick(t, S.map(([a, n]) => [a, n === 'pipcu' ? 'class' : n]));
  const name = S.filter(([a]) => t >= a).pop()[1];
  // camera
  let cam = { x: 600, y: 1060, zoom: 1.3 };
  if (name === 'pipcu') {
    const t0 = S.filter(([a]) => t >= a).pop()[0];
    cam = { x: 500, y: 1150, zoom: lerp(2.6, 3.2, ease.inOut(seg(t, t0, t0 + 2.0))), shake: t0 > 19 ? 3 : 0 };
  }
  if (name === 'barb') cam = { x: 540, y: 960, zoom: 1 + (t - sh.t0) * 0.01 };
  if (name === 'letter') cam = { x: 540, y: 960, zoom: 1 };
  if (within(t, SNEEZE, SNEEZE + 0.6)) cam.shake = 26 * (1 - seg(t, SNEEZE, SNEEZE + 0.6));
  if (within(t, CERT_FIRE, CERT_FIRE + 0.4)) cam.shake = 10;
  st.camera(t, cam);

  // ---- classroom ----
  // students lean away before the sneeze
  const away = snap(q, [[0, 0], [8.5, 1, 0.12], [9.15, 0.3, 0.2], [SNEEZE + 0.3, 1, 0.1], [11, 0, 0.1], [19.85, 0.6, 0.2], [22, 0, 0.2]]);
  // Pip
  const ah = within(q, 7.2, 8.4) ? seg(q, 7.2, 8.4) : 0;
  const pre = seg(q, SNEEZE - 0.4, SNEEZE), recoil = q >= SNEEZE ? Math.exp(-(q - SNEEZE) * 6) : 0;
  const hold = within(q, 19.85, 22) ? 1 : 0;
  const ptk = take(q, 23.3, 1.0);
  const handUp = within(q, 4.15, 5.4) ? -160 : q >= 23.2 ? -120 : null;
  pip.set(q, {
    x: PIP.x - recoil * 60, y: PIP.y - ptk.lift, s: PIP.s, z: 2,
    head: -ah * 20 - pre * 22 + recoil * 26 + hold * Math.sin(q * 30) * 3,
    sy: (1 + ah * 0.06 + pre * 0.1 - recoil * 0.15) * ptk.sy, sx: (1 - pre * 0.05 + recoil * 0.12) * ptk.sx,
    eyes: ah > 0 || pre > 0 || within(q, SNEEZE, SNEEZE + 0.5) || hold ? 0.15 : null,
    armF: handUp, mouth: within(q, SNEEZE, SNEEZE + 0.5) ? 1 : undefined,
  });
  // Bounce: drop and roll out the door
  const roll = seg(q, 15.75, 16.75);
  bounce.set(q, { x: lerp(255, -300, ease.in(roll)), y: 1355 + (q >= 15.6 && roll < 1 ? 70 : 0), s: 9, z: 1, rot: -roll * 900, hidden: q >= 16.8 && q < 22, sy: q >= 15.6 && q < 15.75 ? 0.8 : 1 });
  pebbles.set(q, { x: 760 - away * 0, y: 1500, s: 0.01, hidden: true });
  // Pebbles at the back desk with Bounce; Lorraine on the bookshelf
  lorraine.set(q, { x: 265, y: 1040, s: 6.5, z: 0, head: away * 15, flip: false, wingRot: within(q, 20.2, 20.7) ? -40 : null });
  // whiteboard rules appear as Barb says them
  op(r1, t >= 3.0 ? 1 : 0); op(r2, t >= 14.3 ? 1 : 0); op(r3, t >= 19.2 ? 1 : 0);
  // the blast
  const bl = within(t, SNEEZE, SNEEZE + 0.55);
  show(blast, bl);
  if (bl) { const k = ease.out(seg(t, SNEEZE, SNEEZE + 0.15)) * (1 - seg(t, SNEEZE + 0.35, SNEEZE + 0.55)); blast.setAttribute('transform', `translate(${PIP.x + 70} ${PIP.y - 300}) rotate(-22) scale(${k * 1.1} ${k})`); }
  bfl.forEach((f, i) => { const a = t >= SNEEZE + 0.15 + i * 0.04 && t < 13.3 ? spring(t, SNEEZE + 0.15 + i * 0.04, { f: 3, d: 6 }) : (t >= 13.3 ? 0 : 0); f.style.transform = `scale(${a * (1 + 0.1 * Math.sin(t * 28 + i))}, ${a * (1 + 0.16 * Math.sin(t * 23 + i * 2))})`; });
  soot.setAttribute('opacity', t >= SNEEZE + 0.3 ? 0.85 : 0);
  smokes.forEach((s, i) => { const k = seg(t, SNEEZE + 0.3 + i * 0.07, SNEEZE + 1.6 + i * 0.1); s.setAttribute('cx', 700 + i * 50 + Math.sin(k * 4 + i) * 30); s.setAttribute('cy', 470 - k * 380); s.setAttribute('opacity', k > 0 && k < 1 ? 0.65 * (1 - k) : 0); });
  // feather drifts down towards Pip's nose in the final exam
  const fk = seg(t, 20.3, 21.4);
  show(feather, within(t, 20.3, 22.0));
  tf(feather, `translate(${480 + Math.sin(fk * 9) * 40 - 40}px, ${880 + fk * 230 - 100}px) rotate(${Math.sin(fk * 9) * 30 + 60}deg)`);
  // certificate in Pip's hand, then ablaze
  const cOn = t >= 23.2;
  show(cert, cOn);
  if (cOn) {
    tf(cert, `translate(${PIP.x + 30}px, ${PIP.y - 680 - ptk.lift + Math.sin(q * 3) * 6}px) rotate(-6deg) scale(${spring(t, 23.2, { f: 3, d: 8 })})`);
    certChar.setAttribute('opacity', seg(t, CERT_FIRE + 0.2, CERT_FIRE + 0.7) * 0.9);
    cfl.forEach((f, i) => { const a = t >= CERT_FIRE ? spring(t, CERT_FIRE + i * 0.05, { f: 3, d: 6 }) * (1 - seg(t, CERT_FIRE + 0.8, CERT_FIRE + 1.0) * 0.4) : 0; f.style.transform = `scale(${a * (1 + 0.12 * Math.sin(t * 30 + i))})`; });
  }

  // ---- Barb ----
  if (sh.name === 'barb') {
    let f = { brow: 'angry', mouth: 'flat' }, sx = 1, sy = 1;
    if (within(t, 5.45, 7.15)) f = { brow: 'skeptic', mouth: 'flat', eyes: 'half' };
    if (within(t, 13.3, 15.5)) f = { brow: 'flat', mouth: 'flat', eyes: 'half' };
    if (within(t, 17.3, 19.85)) f = t < 17.8 ? { brow: 'up', mouth: 'flat', eyes: 'dot' } : { brow: 'angry', mouth: 'flat', eyes: 'dot' };
    if (within(t, 22, 23.15)) f = { brow: 'up', mouth: 'smile', eyes: 'closed' };
    barb.set(t, { x: 540, y: 1180, face: f, sx, sy });
    const sooty = t >= 13.3;
    const fl = sooty ? 'brightness(.72) saturate(.7)' : 'none';
    if (barb.wrap._f !== fl) { barb.wrap.style.filter = fl; barb.wrap._f = fl; }
  }
  show(bSmoke, sh.name === 'barb' && within(t, 13.3, 15.5));
  [...bSmoke.children].forEach((c, i) => { const k = ((t - 13.3) * 0.5 + i * 0.2) % 1; tf(c, `translate(${300 + i * 110 + Math.sin(k * 6 + i) * 30}px, ${820 - k * 500}px) scale(${0.6 + k})`); op(c, 0.6 * Math.sin(Math.PI * k)); });

  // ---- letter ----
  if (sh.name === 'letter') lns.forEach((l, i) => { const a = seg(t, 11.0 + i * 0.38, 11.25 + i * 0.38); op(l, a); tf(l, `translateY(${(1 - ease.out(a)) * 20}px)`); });

  // emotes
  eSweat.render(t, 7.3, 8.45, 640, 900);
  eQ.render(t, 4.3, 5.4, 650, 900);
  eBangB.render(t, 8.5, 9.1, 300, 820);
  eLines.render(t, 15.8, 16.7, 420, 1250);
  eDots.render(t, 17.35, 17.85, 540, 420, { jiggle: false });
  eSweat2.render(t, 19.95, 22.0, 620, 930);
  eSpark.render(t, 22.3, 23.1, 860, 520);
  eSteam.render(t, CERT_FIRE - 0.3, CERT_FIRE + 0.4, 640, 1000);

  hook.render(t, 0.05, 1.95);
  cap.render(t);
  end.render(t, END);
}
register({ stage: st, duration: DURATION, render, music });
