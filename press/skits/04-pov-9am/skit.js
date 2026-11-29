// SKIT 04: "POV: You're the Mayor. It's 9am." (~25s)
// First-person at the Mayor's desk. The town queues up; YES/NO stamp; it escalates until the stamp is arrested.
import { Stage, Actor, Captions, Title, say, endCard, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, GROUP, within, rand, twos, snap, take, Emote } from '../engine/engine.js';

const st = new Stage();
const W = st.world;
const DESK_Y = 1330, FEET = 1520;

// ---------- the office ----------
const office = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <rect width="1080" height="1920" fill="#E6DBC6"/>
  ${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 135} 0 v1330" stroke="#DDD0B8" stroke-width="12"/>`).join('')}
  <rect x="0" y="1180" width="1080" height="150" fill="#D2C3A6"/>
  <!-- window with the bins outside -->
  <g transform="translate(70 560)">
    <rect width="250" height="330" rx="10" fill="#CFE3EE" stroke="${INK}" stroke-width="10"/>
    <path d="M0 230 q60 -30 125 -6 q60 -20 125 0 v106 h-250z" fill="#9DBF8A"/>
    <g class="bins">
      ${[[70, 300], [175, 300]].map(([x, y], i) => `<g class="bin" transform="translate(${x} ${y})"><g class="binb"><path d="M-36 0 l6 -78 h60 l6 78z" fill="#3F8F5A" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <g class="lid"><rect x="-42" y="-92" width="84" height="16" rx="5" fill="#2F6E45" stroke="${INK}" stroke-width="7"/></g>
        <g class="peep" opacity="0"><circle cx="-12" cy="-82" r="5" fill="#F7D774"/><circle cx="12" cy="-82" r="5" fill="#F7D774"/></g></g></g>`).join('')}
    </g>
    <path d="M125 0 v330 M0 165 h250" stroke="${INK}" stroke-width="9"/>
  </g>
  <!-- wall clock -->
  <g transform="translate(925 640) scale(.8)"><circle r="86" fill="#FBF7EE" stroke="${INK}" stroke-width="10"/>
    ${Array.from({ length: 12 }, (_, i) => `<path d="M0 -70 v12" stroke="${INK}" stroke-width="6" transform="rotate(${i * 30})"/>`).join('')}
    <path class="hh" d="M0 0 v-42" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path class="mh" d="M0 0 v-62" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><circle r="8" fill="${INK}"/></g>
  <!-- door -->
  <g transform="translate(540 0)">
    <rect x="-250" y="470" width="500" height="870" fill="#F2EBDD" stroke="${INK}" stroke-width="12"/>
    <rect x="-220" y="500" width="440" height="840" fill="#BFB09A"/>
    <path d="M-220 1100 h440" stroke="#AFA08A" stroke-width="8"/>
    <rect x="-90" y="410" width="180" height="56" rx="10" fill="#7A5C9C" stroke="${INK}" stroke-width="7"/>
    <text y="449" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="34" fill="#FBF7EE">OFFICE</text>
  </g>
</svg>`);
W.appendChild(office);
const hh = office.querySelector('.hh'), mh = office.querySelector('.mh');
const bins = [...office.querySelectorAll('.bin')], lids = [...office.querySelectorAll('.lid')], peeps = [...office.querySelectorAll('.peep')];
for (const b of [...bins.map((b) => b.querySelector('.binb')), ...lids]) { b.style.transformBox = 'fill-box'; b.style.transformOrigin = '50% 100%'; }

// characters go between the door and the desk
const actorsLayer = el('div', 'actors', W);

// ---------- the desk (foreground) ----------
const desk = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <path d="M-20 ${DESK_Y} h1120 v620 h-1120z" fill="#9C7742" stroke="${INK}" stroke-width="12"/>
  <path d="M-20 ${DESK_Y} h1120 v40 h-1120z" fill="#B58D55" stroke="${INK}" stroke-width="10"/>
  ${Array.from({ length: 4 }, (_, i) => `<path d="M-20 ${DESK_Y + 120 + i * 120} q540 ${i % 2 ? 20 : -20} 1120 0" stroke="#8A6838" stroke-width="7" fill="none"/>`).join('')}
  <g transform="translate(170 ${DESK_Y + 150}) rotate(-4)"><rect x="-120" y="-36" width="240" height="72" rx="10" fill="#B0892A" stroke="${INK}" stroke-width="8"/><text y="14" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="${INK}">THE MAYOR</text></g>
  <g class="paper" transform="translate(560 ${DESK_Y + 230}) rotate(-3)"><rect x="-190" y="-130" width="380" height="260" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="8"/>
    <text x="-160" y="-80" font-family="Fredoka" font-weight="700" font-size="34" fill="${INK}">FORM 27B</text>
    ${[0, 1, 2, 3].map((i) => `<path d="M-160 ${-40 + i * 34} h${220 - (i % 2) * 70}" stroke="#B8AE98" stroke-width="10" stroke-linecap="round"/>`).join('')}
    <g class="mark"><rect x="-10" y="-40" width="200" height="110" rx="12" fill="none" stroke-width="12"/><text x="90" y="40" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="76"></text></g>
  </g>
</svg>`);
W.appendChild(desk);
const paper = desk.querySelector('.paper'), mark = desk.querySelector('.mark'), markRect = mark.querySelector('rect'), markText = mark.querySelector('text');

// the Mayor's hand + stamp (first person)
const hand = svgEl(`<svg class="prop" viewBox="-200 -400 400 800" width="400" height="800" style="left:0;top:0;overflow:visible">
  <g class="stamp"><rect x="-26" y="-250" width="52" height="120" rx="20" fill="#5C3A2A" stroke="${INK}" stroke-width="9"/><circle cy="-262" r="40" fill="#5C3A2A" stroke="${INK}" stroke-width="9"/>
    <rect class="sbase" x="-90" y="-140" width="180" height="60" rx="10" fill="#3F8F5A" stroke="${INK}" stroke-width="9"/><text class="stxt" y="-98" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="#FBF7EE">YES</text></g>
  <g class="arm"><path d="M60 400 L10 -120 q-10 -50 40 -60 l60 -10 q50 0 40 50 l20 420z" fill="#5B4B8A" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M5 -100 l150 -24" stroke="#E8C55A" stroke-width="24"/><path d="M5 -100 l150 -24" stroke="${INK}" stroke-width="5"/>
    <g class="fist"><ellipse cx="40" cy="-190" rx="76" ry="62" fill="#E9B98F" stroke="${INK}" stroke-width="10"/><path d="M-10 -222 q30 -8 56 6 M-14 -192 q30 -8 56 6 M-8 -162 q30 -8 50 4" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/></g>
  </g>
</svg>`);
W.appendChild(hand);
const stamp = hand.querySelector('.stamp'), sbase = hand.querySelector('.sbase'), stxt = hand.querySelector('.stxt'), fist = hand.querySelector('.fist');

// cousin horde (simple raccoon heads)
const horde = el('div', 'horde', W);
horde.innerHTML = Array.from({ length: 34 }, () => `<svg class="prop" viewBox="-60 -60 120 120" width="120" height="120" style="overflow:visible"><path d="M-40 -26 l-12 -30 l30 14z M40 -26 l12 -30 l-30 14z" fill="#8C8577" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><ellipse rx="50" ry="40" fill="#B8B1A4" stroke="${INK}" stroke-width="6"/><path d="M-46 -4 q20 -20 38 0 q-10 20 -32 14z M46 -4 q-20 -20 -38 0 q10 20 32 14z" fill="#3A322C"/><circle cx="-20" cy="-2" r="7" fill="#fff"/><circle cx="20" cy="-2" r="7" fill="#fff"/><ellipse cy="16" rx="9" ry="6" fill="${INK}"/></svg>`).join('');
const cousins = [...horde.children];

// ---------- cast ----------
const A = (id, opts) => Actor.load(st, id, { parent: actorsLayer, ...opts });
const pinchy = await A('pinchy');
const bounce = await A('bounce', { eyes: '.nothing', mouth: { in: '.figure', x: 0, y: -14.2, rx: 3.4, ry: 2.8, sw: 1.3, hide: 'path[d^="M-3 -15 q3 3.59"]' } });
const pebbles = await A('pebbles');
const finn = await A('finn', { mouth: { in: '.fish', x: -4.5, y: -17.8, rx: 1.7, ry: 1.4, sw: 0.7, hide: 'path[d="M-6 -18 q1.5 1.2 3 0"]' } });
const gerald = await A('gerald');
const biscuit = await A('biscuit');
const randy = await A('randy', { mouth: { in: '.head > g', x: 0, y: 11.5, rx: 3.6, ry: 3.2, sw: 2.2, hide: 'path[d="M-5 10 q5 5 10 0"]' } });
const cast = [pinchy, bounce, pebbles, finn, gerald, biscuit, randy];

// emotes
const E = (k, s = 1) => new Emote(st.hud, k, { size: s });
const eAngerG = E('anger', 1.1), eSparkG = E('sparkle', 0.8), eSweatR = E('sweat', 0.9), eBangR = E('bang2', 1.1), eQ = E('question', 0.9), eLines = E('lines', 1.1), eDots = E('dots', 0.8), eLinesB = E('lines', 1.1);

const cap = new Captions(st, { y: 240 });
const hook = new Title(st, 'POV: You’re the Mayor.<br><em>It’s 9am.</em>', { y: 160, size: 92 });
const outro = new Title(st, 'It is now <em>9:04am.</em>', { y: 260, size: 92, rot: 2 });
const end = endCard(st, { cast: ['pinchy', 'gerald', 'biscuit', 'randy'] });

// ---------- script ----------
// Beat times
const T = { pin: 1.7, bou: 4.2, peb: 6.5, fin: 9.4, ger: 12.0, bis: 15.4, ran: 17.6, horde: 21.9, outro: 23.3, end: 25.0 };
const V = (voice, label, color) => ({ voice, label, color });
say(st, pinchy, T.pin + 0.35, 'MAYOR! Can I sell tyres at dinner?', { ...V('pinchy', 'Chef Pinchy', '#C23B3B'), rate: 14, hold: 0.3 });
say(st, bounce, T.bou + 0.3, 'MAYOR! Make sport compulsory?!', { ...V('bounce', 'Coach Bounce', '#C23B3B'), rate: 14, hold: 0.25 });
say(st, null, T.peb + 0.5, '(Pebbles has eaten the form.)', { dir: true, hold: 1.0, y: 240 });
say(st, finn, T.fin + 0.3, 'Big idea! An app for…', { ...V('finn', 'Finn', '#E8862A'), rate: 12, hold: 0.25 });
say(st, finn, T.fin + 1.75, '…Who are you?', { ...V('finn', 'Finn', '#E8862A'), rate: 10, hold: 0.3 });
say(st, gerald, T.ger + 0.3, 'HONK.', { ...V('gerald', 'Gerald · Goose Union', '#3B6FB6'), rate: 5, hold: 0.4 });
say(st, gerald, T.ger + 1.55, 'HONK!!', { ...V('gerald', 'Gerald · Goose Union', '#3B6FB6'), rate: 5, hold: 0.5 });
say(st, null, T.bis + 0.6, '(Inspector Biscuit has arrested your stamp.)', { dir: true, hold: 0.7, y: 240 });
say(st, randy, T.ran + 0.3, 'Boss. Don’t look out the window.', { ...V('randy', 'Deputy Randy', '#8C8577'), rate: 13, hold: 0.25 });
say(st, randy, T.ran + 3.25, 'I said don’t.', { ...V('randy', 'Deputy Randy', '#8C8577'), rate: 10, hold: 0.4 });

// stamp hits: [time, 'YES'|'NO', target]  target: 'paper' | 'goat' | 'air'
const HITS = [[T.pin + 2.0, 'YES', 'paper'], [T.bou + 1.75, 'NO', 'paper'], [T.peb + 1.9, 'NO', 'goat'], [T.ger + 0.95, 'NO', 'paper'], [T.ger + 2.75, 'YES', 'paper']];
st.cue(0.15, 'pop', { f: 420 }); st.cue(0.6, 'bell', { d: 0.9, vol: 0.6 });
for (const [t] of HITS) { st.cue(t - 0.02, 'stamp'); }
st.cue(T.pin, 'whoosh', { d: 0.25 }); st.cue(T.pin + 2.4, 'whoosh', { d: 0.25 });
st.cue(T.bou, 'boing'); st.cue(T.bou + 1.85, 'hiss', { d: 0.6 });
st.cue(T.peb, 'whoosh', { d: 0.25 }); st.cue(T.peb + 0.2, 'munch', { d: 2.0 });
st.cue(T.fin, 'skate', { d: 0.4 }); st.cue(T.fin + 1.3, 'bloop'); st.cue(T.fin + 2.45, 'skate', { d: 0.45 });
st.cue(T.ger, 'whoosh', { d: 0.25 }); st.cue(T.ger + 1.5, 'sting', { gain: 0.6 }); st.cue(T.ger + 2.9, 'sparkle');
st.cue(T.bis, 'whoosh', { d: 0.2 }); st.cue(T.bis + 0.35, 'gasp'); st.cue(T.bis + 0.55, 'whoosh', { d: 0.25 });
st.cue(T.ran, 'whoosh', { d: 0.25 });
st.cue(T.ran + 1.95, 'whoosh', { d: 0.3 }); st.cue(T.ran + 2.2, 'rumble', { d: 0.9 }); st.cue(T.ran + 2.25, 'chatter', { d: 0.8, vol: 0.6 });
st.cue(T.ran + 3.0, 'whoosh', { d: 0.3 });
st.cue(T.horde, 'burst'); st.cue(T.horde + 0.05, 'chatter', { d: 1.8 });
st.cue(T.outro, 'ding', { f: 1046 }); st.cue(T.end + 0.1, 'ding', { f: 1568 });
const music = [
  { t0: 1.6, t1: T.ran + 1.9, style: 'startup', gain: 0.16, fo: 0.05 },
  { t0: T.end, t1: T.end + 3, style: 'bouncy', gain: 0.2, fo: 0.4 },
];
const DURATION = T.end + 2.6;

// entrance/exit helper: snap in from a side, hold, snap out
function slot(t, t0, t1, { from = -420, to = 540, out = 1500, dIn = 0.18, dOut = 0.16 } = {}) {
  if (t < t0 || t > t1 + dOut + 0.05) return null;
  return snap(t, [[0, from], [t0, to, dIn, ease.back], [t1, out, dOut, ease.in]]);
}
function stampState(t) {
  let label = 'YES', x = 0, y = 0, rot = 10;
  for (const h of HITS) {
    const [th, lab, target] = h;
    if (t >= th - 0.6) label = lab;
    if (t >= th - 0.32 && t < th + 0.45) {
      const tx = target === 'goat' ? -160 : -280, ty = target === 'goat' ? -560 : -60;
      const up = ease.out(seg(t, th - 0.32, th - 0.1)), down = ease.in(seg(t, th - 0.1, th)), back = ease.inOut(seg(t, th + 0.18, th + 0.45));
      x = lerp(lerp(0, tx, up), 0, back);
      y = t < th - 0.1 ? -200 * up : t < th + 0.18 ? lerp(-200, ty, down) : lerp(ty, 0, back);
      rot = lerp(10, 0, up) * (1 - back) + 10 * back;
    }
  }
  return { label, x, y, rot };
}

function render(t) {
  const q = twos(t);
  // camera bumps on stamp hits; whip to the window in Randy's beat
  let cam = { x: 540, y: 960, zoom: 1, shake: 0 };
  for (const [th] of HITS) if (t >= th && t < th + 0.4) { cam.zoom = 1 + 0.035 * Math.exp(-(t - th) * 10); cam.shake = 14 * Math.exp(-(t - th) * 12); }
  const wIn = T.ran + 1.95, wOut = T.ran + 3.0;
  if (t >= wIn && t < wOut + 0.25) {
    const a = ease.inOut(seg(t, wIn, wIn + 0.22)), b = ease.inOut(seg(t, wOut, wOut + 0.22));
    const k = a * (1 - b);
    cam = { x: lerp(540, 195, k), y: lerp(960, 730, k), zoom: lerp(1, 2.6, k), shake: k > 0.9 ? 6 : 0 };
  }
  if (t >= T.horde && t < T.horde + 0.5) cam.shake = 22 * (1 - seg(t, T.horde, T.horde + 0.5));
  st.camera(t, cam);

  // clock 9:00 → 9:04
  const mins = lerp(0, 4, seg(t, 1.5, T.outro));
  mh.setAttribute('transform', `rotate(${mins * 6})`); hh.setAttribute('transform', `rotate(${270 + mins * 0.5})`);

  // bins: rattle while the cousins are inside
  const rattle = within(t, T.ran + 1.0, T.horde) ? 1 : 0;
  bins.forEach((b, i) => {
    const bb = b.querySelector('.binb');
    bb.style.transform = `rotate(${rattle * Math.sin(q * 50 + i * 2) * 7}deg)`;
    lids[i].style.transform = `translateY(${-rattle * Math.abs(Math.sin(q * 37 + i)) * 26}px) rotate(${rattle * Math.sin(q * 29 + i) * 14}deg)`;
    peeps[i].setAttribute('opacity', rattle && Math.sin(q * 8 + i * 3) > -0.2 ? 1 : 0);
  });

  // hide everyone, then show the beat's character
  for (const a of cast) a.set(q, { hidden: true });

  // Pinchy scuttles in sideways, overshoots, comes back
  let x = slot(q, T.pin, T.pin + 2.35, { from: -420, to: 540, out: 1500 });
  if (x != null) {
    const over = q < T.pin + 0.32 ? snap(q, [[0, -420], [T.pin, 900, 0.18, ease.out], [T.pin + 0.18, 540, 0.14]]) : x;
    pinchy.set(q, { x: over, y: FEET - 20, s: 12.5, gait: q < T.pin + 0.35 || q > T.pin + 2.35 ? 'scuttle' : null, phase: q * 14 });
    if (q < T.pin + 0.35) eLines.render(t, T.pin, T.pin + 0.3, over - 320, 1050);
  }
  // Bounce: hops in, NO → deflates and slumps out
  x = slot(q, T.bou, T.bou + 2.05, { from: 1500, to: 540, out: -400, dOut: 0.5 });
  if (x != null) {
    const def = ease.inOut(seg(q, T.bou + 1.85, T.bou + 2.2));
    bounce.set(q, { x, y: FEET - 30, s: 13.5, flip: true, gait: q < T.bou + 1.8 ? 'hop' : null, phase: q * 3.4, sx: 1 + def * 0.2, sy: 1 - def * 0.4 });
  }
  // Pebbles: walks in chewing; paper vanishes; gets stamped on the head
  x = slot(q, T.peb, T.peb + 2.6, { from: -420, to: 520 });
  if (x != null) {
    const tk = take(q, T.peb + 1.9, 0.6);
    pebbles.set(q, { x, y: FEET - 30, s: 12, gait: q < T.peb + 0.2 ? 'trot' : null, phase: q * 10, head: Math.sin(q * 18) * 4, sx: tk.sx, sy: tk.sy });
  }
  // Finn: pitch, forget, roll off
  x = slot(q, T.fin, T.fin + 2.4, { from: 1500, to: 560, out: -420 });
  if (x != null) finn.set(q, { x, y: FEET + 10, s: 17, wheel: x * 1.5, fishX: within(q, T.fin + 1.2, T.fin + 1.75) ? 0 : undefined });
  eQ.render(t, T.fin + 1.2, T.fin + 1.75, 760, 860);
  // Gerald: HONK. NO. HONK!! … YES.
  x = slot(q, T.ger, T.ger + 3.2, { from: -420, to: 540 });
  if (x != null) {
    const lean = snap(q, [[0, 0], [T.ger + 1.45, 1, 0.12], [T.ger + 2.75, 0.3, 0.2]]);
    gerald.set(q, { x: x + lean * 40, y: FEET + 40 - lean * 20, s: 11 + lean * 2, head: lean * 10, gait: q < T.ger + 0.2 ? 'waddle' : null, phase: q * 9, wingRot: lean > 0.5 ? -40 : null });
  }
  eAngerG.render(t, T.ger + 1.5, T.ger + 2.7, 800, 700);
  eSparkG.render(t, T.ger + 2.85, T.ger + 3.3, 400, 760);
  // Biscuit: dashes in, takes the stamp, dashes out
  const bx = q < T.bis ? null : snap(q, [[0, -420], [T.bis, 600, 0.16, ease.out], [T.bis + 0.55, 1600, 0.25, ease.in]]);
  if (bx != null && q < T.bis + 0.9) biscuit.set(q, { x: bx, y: FEET - 30, s: 12.5, gait: 'trot', phase: q * 16, head: -10 });
  eLinesB.render(t, T.bis + 0.55, T.bis + 0.8, 520, 1050);
  const carrying = bx != null && q >= T.bis + 0.42 && q < T.bis + 0.9;
  show(stolen, carrying);
  if (carrying) tf(stolen, `translate(${bx + 230}px, ${1000 + Math.sin(q * 30) * 8}px) rotate(-80deg) scale(.75)`);
  // Randy
  x = slot(q, T.ran, T.horde + 1.4, { from: 1500, to: 540, out: 540 });
  if (x != null) {
    const scared = q >= T.ran + 3.2;
    randy.set(q, { x, y: FEET + 80, s: 11, flip: true, gait: q < T.ran + 0.2 ? 'walk' : null, phase: q * 6,
      armF: q > T.ran + 0.4 && q < T.ran + 1.8 ? -100 : scared ? -40 : null, head: scared ? 8 : 0 });
  }
  eSweatR.render(t, T.ran + 3.2, T.horde, 380, 820);
  eBangR.render(t, T.horde + 0.05, T.horde + 1.3, 540, 520);

  // the horde pours through the door and over the desk
  const hk = t - T.horde;
  show(horde, hk >= 0);
  if (hk >= 0) cousins.forEach((c, i) => {
    const d = i * 0.035, k = Math.max(0, hk - d);
    const ex = 120 + rand(i) * 840, ey = 760 + rand(i + 5) * 560;
    const p = ease.out(Math.min(1, k / 0.35));
    const x0 = 540 + (rand(i + 1) - 0.5) * 300, y0 = 1000;
    const bob = Math.abs(Math.sin(twos(t) * 10 + i)) * 20;
    tf(c, `translate(${lerp(x0, ex, p) - 60}px, ${lerp(y0, ey, p) - 60 - bob}px) scale(${(k > 0 ? 1 : 0) * (1.1 + rand(i + 2) * 0.7)}) rotate(${Math.sin(twos(t) * 7 + i) * 10}deg)`);
  });

  // paper: disappears in Pebbles' beat (he ate it), returns for Finn
  const eaten = within(t, T.peb + 0.7, T.fin);
  op(paper, eaten ? 0 : 1);
  // stamp mark on the paper
  let markOn = null;
  for (const [th, lab, target] of HITS) if (t >= th && target === 'paper') markOn = lab;
  // marks clear between visitors
  const lastHit = HITS.filter(([th]) => t >= th).pop();
  const nextVisitor = [T.pin, T.bou, T.peb, T.fin, T.ger, T.bis, T.ran].find((v) => lastHit && v > lastHit[0]);
  if (lastHit && nextVisitor && t >= nextVisitor) markOn = null;
  if (lastHit && lastHit[2] !== 'paper') markOn = null;
  show(mark, !!markOn);
  if (markOn) {
    const c = markOn === 'YES' ? '#3F8F5A' : '#C23B3B';
    markRect.setAttribute('stroke', c); markText.setAttribute('fill', c); markText.textContent = markOn;
    mark.setAttribute('transform', `rotate(-8) scale(${1 + 0.3 * Math.exp(-(t - lastHit[0]) * 14)})`);
  }

  // hand + stamp
  const s = stampState(t);
  const hasStamp = t < T.bis + 0.42;
  sbase.setAttribute('fill', s.label === 'YES' ? '#3F8F5A' : '#C23B3B'); stxt.textContent = s.label;
  show(stamp, hasStamp);
  // trembling hand before giving in to Gerald
  const tremble = within(t, T.ger + 1.6, T.ger + 2.4) ? Math.sin(t * 80) * 6 : 0;
  // empty hand wiggles fingers after the arrest
  const reach = within(t, T.bis + 0.4, T.bis + 0.6) ? -60 : 0;
  tf(hand, `translate(${900 - 200 + s.x + tremble + reach}px, ${1720 - 400 + s.y}px) rotate(${s.rot + (hasStamp ? 0 : Math.sin(t * 9) * 4)}deg)`);
  // NO mark on Pebbles' forehead
  // (drawn as an emote-like label in hud)
  goatMark(t);

  hook.render(t, 0.05, T.pin - 0.05);
  outro.render(t, T.outro, T.end);
  cap.render(t);
  end.render(t, T.end);
}
const stolen = svgEl(`<svg class="prop" viewBox="-100 -300 200 260" width="200" height="260" style="overflow:visible"><rect x="-26" y="-250" width="52" height="120" rx="20" fill="#5C3A2A" stroke="${INK}" stroke-width="9"/><circle cy="-262" r="40" fill="#5C3A2A" stroke="${INK}" stroke-width="9"/><rect x="-90" y="-140" width="180" height="60" rx="10" fill="#3F8F5A" stroke="${INK}" stroke-width="9"/><text y="-98" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="#FBF7EE">YES</text></svg>`);
W.appendChild(stolen);
const gm = el('div', 'speaker', st.hud, 'NO');
Object.assign(gm.style, { position: 'absolute', left: '0', top: '0', background: 'transparent', color: '#C23B3B', border: '8px solid #C23B3B', fontSize: '64px', padding: '0 18px 6px' });
function goatMark(t) {
  const th = T.peb + 1.9;
  const on = t >= th && t < T.peb + 2.65;
  show(gm, on);
  if (on) tf(gm, `translate(${640}px, ${1040}px) rotate(-12deg) scale(${1 + 0.4 * Math.exp(-(t - th) * 14)})`);
}

register({ stage: st, duration: DURATION, render, music });
