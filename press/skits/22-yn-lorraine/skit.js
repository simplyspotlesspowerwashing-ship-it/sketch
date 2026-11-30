// Ep 7 · The peace offering (APPROVED). You accept one chip. Lorraine is SO grateful. The gifts escalate. Then she brings Randy.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, Emote, take, endCard, hookText } from '../engine/engine.js';
import { gameCard, gameMeter } from '../engine/gamecard.js';

const st = new Stage();
const W = st.world, DESK_Y = 1330;
const SVGNS = 'http://www.w3.org/2000/svg';
W.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <rect width="1080" height="1920" fill="#E6DBC6"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 135} 0 v1330" stroke="#DDD0B8" stroke-width="12"/>`).join('')}
  <rect x="0" y="1180" width="1080" height="150" fill="#D2C3A6"/>
  <g transform="translate(60 420)"><rect width="420" height="520" rx="12" fill="#CFE3EE" stroke="${INK}" stroke-width="12"/>
    <path d="M0 380 q100 -50 210 -10 q100 -30 210 0 v140 h-420z" fill="#9DBF8A"/><g transform="translate(300 250)"><rect x="-30" y="0" width="60" height="140" fill="#3F8F5A" stroke="${INK}" stroke-width="6"/><rect class="chadsign" x="-44" y="-30" width="88" height="30" fill="#F7D774" stroke="${INK}" stroke-width="6"/><text class="chadtxt" y="-7" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="22" fill="${INK}">CHAD</text></g>
    <g transform="translate(110 300)"><rect x="-50" y="20" width="100" height="70" fill="#F2EBDD" stroke="${INK}" stroke-width="6"/><path d="M-60 20 l60 -34 l60 34z" fill="#C9B8A0" stroke="${INK}" stroke-width="6"/><rect class="tw" x="-14" y="-50" width="28" height="36" fill="#F2EBDD" stroke="${INK}" stroke-width="5"/><circle class="twc" cx="0" cy="-32" r="10" fill="#fff" stroke="${INK}" stroke-width="4"/></g>
    <path d="M210 0 v520 M0 260 h420" stroke="${INK}" stroke-width="10" opacity=".9"/></g>
  <g transform="translate(860 640) scale(.8)"><circle r="86" fill="#FBF7EE" stroke="${INK}" stroke-width="10"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0 -70 v12" stroke="${INK}" stroke-width="6" transform="rotate(${i * 30})"/>`).join('')}<path d="M0 0 v-42 M0 0 h40" stroke="${INK}" stroke-width="9" stroke-linecap="round"/></g>
</svg>`));
const chadTxt = W.querySelector('.chadtxt'), twC = W.querySelector('.twc');
const birds = el('div', 'birds', W);
const pile = el('div', 'pile', W); pile.style.cssText = 'position:absolute;z-index:8';
const desk = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0">
  <path d="M-20 ${DESK_Y} h1120 v620 h-1120z" fill="#9C7742" stroke="${INK}" stroke-width="12"/><path d="M-20 ${DESK_Y} h1120 v40 h-1120z" fill="#B58D55" stroke="${INK}" stroke-width="10"/>
  ${Array.from({ length: 4 }, (_, i) => `<path d="M-20 ${DESK_Y + 120 + i * 120} q540 ${i % 2 ? 20 : -20} 1120 0" stroke="#8A6838" stroke-width="7" fill="none"/>`).join('')}
  <g transform="translate(170 ${DESK_Y + 150}) rotate(-4)"><rect x="-120" y="-36" width="240" height="72" rx="10" fill="#B0892A" stroke="${INK}" stroke-width="8"/><text y="14" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="${INK}">THE MAYOR</text></g>
  <path class="crack" d="M520 ${DESK_Y} l-30 80 l40 40 l-30 90 M560 ${DESK_Y} l40 70 l-20 60" stroke="${INK}" stroke-width="8" fill="none" opacity="0"/></svg>`);
W.appendChild(desk); desk.style.zIndex = 7;
const crack = desk.querySelector('.crack');
// the Mayor's hand (first person)
const hand = svgEl(`<svg class="prop" viewBox="-200 -400 400 800" width="400" height="800" style="left:0;top:0;overflow:visible">
  <path d="M60 400 L10 -120 q-10 -50 40 -60 l60 -10 q50 0 40 50 l20 420z" fill="#5B4B8A" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/><path d="M5 -100 l150 -24" stroke="#E8C55A" stroke-width="24"/><path d="M5 -100 l150 -24" stroke="${INK}" stroke-width="5"/>
  <ellipse cx="40" cy="-190" rx="76" ry="62" fill="#E9B98F" stroke="${INK}" stroke-width="10"/><path d="M-10 -222 q30 -8 56 6 M-14 -192 q30 -8 56 6" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <g class="held"><rect x="-6" y="-300" width="22" height="110" rx="6" fill="#F7D774" stroke="${INK}" stroke-width="6" transform="rotate(14 5 -245)"/></g></svg>`);
W.appendChild(hand); hand.style.zIndex = 9;
const held = hand.querySelector('.held');

// the gifts
const G = {
  chip: `<svg class="prop" viewBox="-60 -30 120 60" width="120" height="60" style="overflow:visible"><rect x="-50" y="-11" width="100" height="22" rx="6" fill="#F7D774" stroke="${INK}" stroke-width="6"/></svg>`,
  bag: `<svg class="prop" viewBox="-90 -130 180 140" width="180" height="140" style="overflow:visible"><path d="M-70 0 l-10 -120 h160 l-10 120z" fill="#C23B3B" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-80 -120 l10 -10 h140 l10 10" fill="#C23B3B" stroke="${INK}" stroke-width="8"/><text y="-50" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="40" fill="#FBF7EE">CHIPS</text>${[-40, -10, 20].map((x) => `<rect x="${x}" y="-160" width="16" height="46" rx="4" fill="#F7D774" stroke="${INK}" stroke-width="5" transform="rotate(${x / 3} ${x} -130)"/>`).join('')}</svg>`,
  hat: `<svg class="prop" viewBox="-90 -150 180 160" width="180" height="160" style="overflow:visible"><path d="M-60 0 v-60 q-40 -10 -30 -50 q10 -36 50 -20 q20 -40 60 -10 q40 -20 50 20 q10 40 -30 50 v70z" fill="#FBF7EE" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-60 -20 h120" stroke="${INK}" stroke-width="6"/></svg>`,
  c: `<svg class="prop" viewBox="-90 -190 180 190" width="180" height="190" style="overflow:visible"><rect x="-80" y="-180" width="160" height="180" rx="10" fill="#F7D774" stroke="${INK}" stroke-width="9"/><text y="-30" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="170" fill="${INK}">C</text></svg>`,
  clock: `<svg class="prop" viewBox="-160 -320 320 320" width="320" height="320" style="overflow:visible"><rect x="-140" y="-300" width="280" height="300" rx="12" fill="#F2EBDD" stroke="${INK}" stroke-width="10"/><circle cy="-150" r="110" fill="#fff" stroke="${INK}" stroke-width="10"/><path d="M0 -150 v-70 M0 -150 h56" stroke="${INK}" stroke-width="12" stroke-linecap="round"/></svg>`,
  bin: `<svg class="prop" viewBox="-130 -320 260 330" width="260" height="330" style="overflow:visible"><path d="M-110 0 l14 -280 h192 l14 280z" fill="#3F8F5A" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/><path d="M-60 -220 v180 M0 -220 v180 M60 -220 v180" stroke="#357A4C" stroke-width="12" stroke-linecap="round"/><g class="blid"><rect x="-124" y="-306" width="248" height="34" rx="9" fill="#2F6E45" stroke="${INK}" stroke-width="10"/></g></svg>`,
};
const items = Object.fromEntries(Object.entries(G).map(([k, v]) => { const e = svgEl(v); pile.appendChild(e); return [k, e]; }));
const blid = items.bin.querySelector('.blid'); blid.style.transformBox = 'fill-box'; blid.style.transformOrigin = '100% 100%';

const lorraine = await Actor.load(st, 'lorraine', { parent: birds, calm: true });
const randy = await Actor.load(st, 'randy', { parent: pile, calm: true });
const wings = (L) => {
  const back = document.createElementNS(SVGNS, 'g'); back.innerHTML = `<path d="M-2 -20 q-20 -26 -36 -24 q14 6 18 14 q-14 -4 -22 0 q14 6 20 14z" fill="#B8C2CC" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const front = document.createElementNS(SVGNS, 'g'); front.innerHTML = `<path d="M2 -20 q-14 -30 -30 -30 q12 6 14 14 q-12 -2 -18 2 q12 6 16 14z" fill="#CFD7DE" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
  L.p.figure.insertBefore(back, L.p.figure.firstChild); L.p.figure.appendChild(front);
  for (const w of [back, front]) { w.style.transformBox = 'fill-box'; w.style.transformOrigin = '100% 100%'; }
  return [back, front];
};
const [wb, wf] = wings(lorraine);

const card = gameCard(st, { who: 'lorraine', name: 'LORRAINE · SEAGULL', text: '<i style="color:#6B6257">(Lorraine has landed on your desk with a single chip. She puts it down. She looks at you. It’s a peace offering.)</i><br>Accept it?', pick: 'yes', no: 'Shoo', yes: 'Accept the chip', delay: 0.5 });
const meter = gameMeter(st, { label: 'Law', color: '#3B6FB6', from: 55, to: 30 });
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['lorraine', 'randy', 'pinchy', 'chad'], next: 'Would <i>you</i> have said no? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eHeart = E('heart', 0.9), eHeart2 = E('heart', 0.7), eBang = E('bang2', 1.2), eSweat = E('sweat', 1.0), eDots = E('dots', 0.9);

const S0 = card.T.scene;
// each trip: [arrive, item, drop x, drop y(bottom), scale]
const TRIPS = [[S0 + 0.25, 'chip', 560, DESK_Y + 6, 1.1], [S0 + 1.75, 'bag', 450, DESK_Y + 10, 1.1], [S0 + 2.75, 'hat', 660, DESK_Y + 8, 1.0], [S0 + 3.55, 'c', 300, DESK_Y + 10, 1.0], [S0 + 4.25, 'clock', 560, DESK_Y + 14, 1.1], [S0 + 5.05, 'bin', 820, DESK_Y + 20, 1.1]];
const T = { grab: S0 + 0.85, randy: S0 + 6.0, meter: S0 + 7.1, end: S0 + 8.3 };
const DURATION = T.end + 2.4;
const TEXT = [[0, S0, 'POV: you’re the Mayor of Bad Town'], [S0 + 1.75, S0 + 3.5, 'She’s very grateful.'], [S0 + 3.55, S0 + 5.0, 'VERY grateful.'], [T.randy, T.meter, 'She brought you Randy.'], [T.meter, T.end, 'Never accept the chip. 👇']];
const WIN = [270, 700];

function render(t) {
  const q = twos(t);
  const heavy = TRIPS.find(([a, k]) => (k === 'clock' || k === 'bin') && within(t, a + 0.45, a + 0.75));
  st.camera(t, { x: 540, y: 960, zoom: 1, shake: heavy ? 18 : 0 });
  hook.render(t, TEXT);
  card.render(t);
  op(crack, t >= TRIPS[4][0] + 0.45 ? 1 : 0);
  chadTxt.textContent = t >= TRIPS[3][0] ? 'HAD' : 'CHAD';
  show(twC, t < TRIPS[4][0]);

  // Lorraine: each trip flies in through the window, drops the gift, beams, flies out; trips get faster and heavier
  let L = null, carry = null;
  for (const [a, k, dx, dy, s] of TRIPS) {
    const dur = 0.95;
    if (t >= a && t < a + dur) {
      const kIn = ease.out(seg(t, a, a + 0.42)), kOut = ease.in(seg(t, a + 0.65, a + dur));
      const heavyK = k === 'clock' || k === 'bin' ? 1 : 0;
      const x = t < a + 0.65 ? lerp(WIN[0], dx, kIn) : lerp(dx, WIN[0] - 100, kOut);
      const y = t < a + 0.65 ? lerp(WIN[1], dy - 380 - (heavyK ? 120 : 0), kIn) + Math.sin(t * 30) * (heavyK ? 14 : 5) : lerp(dy - 380, WIN[1] - 200, kOut);
      L = { x, y, flip: t >= a + 0.65, heavy: heavyK, a };
      if (t < a + 0.45) carry = { k, x, y: y + 60 + (heavyK ? 40 : 0), s };
    }
  }
  lorraine.set(q, L ? { x: L.x, y: L.y, s: 4.6, flip: L.flip, legF: -60, legB: -60, rot: L.flip ? -14 : 14, z: 5 } : { hidden: true });
  const fl = Math.sin(q * (L?.heavy ? 50 : 34)) * 42;
  tf(wb, `rotate(${fl}deg)`); tf(wf, `rotate(${-fl * 0.8}deg)`);
  // items: carried, then dropped onto the pile (and they stay)
  for (const [a, k, dx, dy, s] of TRIPS) {
    const e = items[k];
    if (k === 'chip' && t >= T.grab) { show(e, false); continue; }
    if (t < a) { show(e, false); continue; }
    show(e, true);
    const vb = e.viewBox.baseVal, w = vb.width, hgt = vb.height, oy = vb.y;
    if (carry && carry.k === k) tf(e, `translate(${carry.x - w / 2}px, ${carry.y + oy * s}px) scale(${s})`);
    else { const land = ring(t, a + 0.45, { f: 4, d: 9 }); tf(e, `translate(${dx - w / 2}px, ${dy + oy - hgt * 0 - (k === 'chip' ? 30 : 0)}px) scale(${s * (1 + land * 0.08)}, ${s * (1 - land * 0.08)})`); e.style.transformOrigin = `${w / 2}px ${-oy}px`; }
  }
  // the bin: lid pops, Randy sits up, sleepy, waves
  const rk = seg(t, T.randy, T.randy + 0.4);
  tf(blid, `rotate(${t >= T.randy ? ease.back(rk) * 70 : 0}deg)`);
  randy.set(q, { x: 820, y: DESK_Y + 20 - lerp(0, 230, ease.out(rk)), s: 4.4, flip: true, eyes: t < T.randy + 0.6 ? 0.15 : 1, armF: t > T.randy + 0.6 ? -150 + Math.sin(q * 12) * 20 : null, hidden: t < T.randy, z: 0 });
  // clip Randy to the bin rim
  const rimLocal = (DESK_Y + 20 - 300) - (DESK_Y + 20 - lerp(0, 230, ease.out(rk)));
  const clip = `polygon(-3000px -4000px, 3000px -4000px, 3000px ${rimLocal}px, -3000px ${rimLocal}px)`;
  if (randy.wrap._clip !== clip) { randy.wrap.style.clipPath = clip; randy.wrap._clip = clip; }
  pile.appendChild(randy.wrap); pile.insertBefore(randy.wrap, items.bin);

  // the Mayor's hand: reaches for the chip, takes it, keeps holding it the whole time
  const reach = ease.inOut(seg(t, T.grab - 0.25, T.grab)), back = ease.inOut(seg(t, T.grab + 0.1, T.grab + 0.45));
  const hx = lerp(lerp(900, 640, reach), 900, back), hy = lerp(lerp(1760, 1500, reach), 1760, back);
  tf(hand, `translate(${hx - 200}px, ${hy - 400}px) rotate(${lerp(12, 0, reach * (1 - back))}deg)`);
  show(held, t >= T.grab);

  eHeart.render(t, TRIPS[0][0] + 0.5, TRIPS[0][0] + 0.95, 600, 860);
  eHeart2.render(t, TRIPS[1][0] + 0.5, TRIPS[1][0] + 0.95, 520, 860);
  eSweat.render(t, TRIPS[4][0] + 0.5, T.randy, 860, 1100);
  eBang.render(t, T.randy, T.randy + 0.6, 900, 820);
  eDots.render(t, T.randy + 0.7, T.end, 760, 820, { jiggle: false });
  meter.render(t, T.meter, T.end);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
