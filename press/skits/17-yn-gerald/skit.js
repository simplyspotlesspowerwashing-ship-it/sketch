// "Would you approve it?" · Ep 2 — Gerald Pond (REJECTED) (~13.4s, silent for trending audio)
// You say no to renaming the pond. Overnight, the Goose Union renames the whole town.
import { Stage, Actor, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, within, twos, travel, stridePhase, Emote, take, endCard, hookText, rand, attach } from '../engine/engine.js';
import { makeTown, mix } from '../engine/town.js';

const st = new Stage();
const GROUND = 1500, U = 3.2;
const town = makeTown(st, { u: U, ox: 540 - 200 * U, oy: GROUND - 150 * U });
const TT = [...town.town.querySelectorAll('text')];
const relabel = (from, to) => TT.filter((n) => n.textContent === from).forEach((n) => { n.dataset.orig ??= from; n.dataset.to = to; });
relabel('BAD TOWN', 'GERALD TOWN'); relabel('TOWN HALL', 'GERALD HALL'); relabel('BUGLE', 'GERALD'); relabel('THE BUGLE', 'THE GERALD'); relabel('CHAD', 'GERALD'); relabel('SCHOOL', 'GERALD');

// pond + sign in the foreground
const pond = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0;overflow:visible">
  <ellipse cx="850" cy="${GROUND + 110}" rx="300" ry="70" fill="#7FB7D9" stroke="${INK}" stroke-width="9"/><path d="M700 ${GROUND + 100} q30 -14 60 0 M880 ${GROUND + 130} q30 -14 60 0" stroke="#FBF7EE" stroke-width="7" fill="none"/>
  <path d="M860 ${GROUND + 40} v-260" stroke="${INK}" stroke-width="14"/>
  <g class="psign"><rect x="700" y="${GROUND - 330}" width="320" height="100" rx="12" fill="#F2EBDD" stroke="${INK}" stroke-width="9"/>
  <rect class="paint" x="706" y="${GROUND - 324}" width="0" height="88" fill="#F7D774"/>
  <text class="ptxt" x="860" y="${GROUND - 263}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="46" fill="${INK}">DUCK POND</text></g>
</svg>`);
st.world.appendChild(pond); pond.style.zIndex = 2;
const ptxt = pond.querySelector('.ptxt'), paint = pond.querySelector('.paint');
const actors = el('div', 'actors', st.world);
// props: the rejection letter, paint buckets, the ladder, Randy's coffee + spit-take spray
const letter = svgEl(`<svg class="prop" viewBox="-80 -60 160 120" width="160" height="120" style="left:0;top:0;overflow:visible"><rect x="-70" y="-50" width="140" height="100" rx="6" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><path d="M-50 -24 h80 M-50 -6 h60" stroke="#B8AE98" stroke-width="8" stroke-linecap="round"/><g transform="rotate(-12)"><rect x="-56" y="6" width="112" height="34" rx="6" fill="none" stroke="#C23B3B" stroke-width="6"/><text y="32" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="24" fill="#C23B3B">REJECTED</text></g></svg>`);
st.world.appendChild(letter); letter.style.zIndex = 20;
const bucket = () => { const b = svgEl(`<svg class="prop" viewBox="-40 -60 80 90" width="80" height="90" style="left:0;top:0;overflow:visible"><path d="M-26 -30 q26 -40 52 0" stroke="${INK}" stroke-width="6" fill="none"/><path d="M-30 -30 h60 l-6 54 h-48z" fill="#8C8577" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-30 -30 h60 v10 q-30 10 -60 0z" fill="#F7D774" stroke="${INK}" stroke-width="5"/></svg>`); st.world.appendChild(b); b.style.zIndex = 20; return b; };
const buckets = [bucket(), bucket()];
const ladder = svgEl(`<svg class="prop" viewBox="-200 -30 400 60" width="400" height="60" style="left:0;top:0;overflow:visible"><path d="M-190 -16 h380 M-190 16 h380" stroke="#9C7742" stroke-width="12" stroke-linecap="round"/>${[-150, -90, -30, 30, 90, 150].map((x) => `<path d="M${x} -16 v32" stroke="#9C7742" stroke-width="10"/>`).join('')}<path d="M-190 -16 h380 M-190 16 h380" stroke="${INK}" stroke-width="3" opacity=".5"/></svg>`);
st.world.appendChild(ladder); ladder.style.zIndex = 19;
const mug = svgEl(`<svg class="prop" viewBox="-30 -30 60 60" width="60" height="60" style="left:0;top:0;overflow:visible"><path d="M-18 -18 h30 v30 q0 8 -8 8 h-14 q-8 0 -8 -8z" fill="#FBF7EE" stroke="${INK}" stroke-width="5"/><path d="M12 -10 q12 0 12 10 q0 10 -12 10" stroke="${INK}" stroke-width="5" fill="none"/><path d="M-12 -24 q4 -6 0 -12 M0 -24 q4 -6 0 -12" stroke="#B8AE98" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`);
st.world.appendChild(mug); mug.style.zIndex = 21;
const spray = el('div', '', st.world); spray.style.cssText = 'position:absolute;z-index:22';
spray.innerHTML = Array.from({ length: 14 }, (_, i) => `<div style="position:absolute;width:${18 + (i % 3) * 8}px;height:${18 + (i % 3) * 8}px;border-radius:50%;background:#8A5A3C;border:4px solid ${INK}"></div>`).join('');
const night = el('div', '', st.root); st.root.insertBefore(night, st.hud);
Object.assign(night.style, { position: 'absolute', inset: 0, background: '#3B4470', opacity: 0, pointerEvents: 'none', mixBlendMode: 'multiply' });

// ---------- cast ----------
const C = (id, o = {}) => Actor.load(st, id, { parent: actors, calm: true, ...o });
const gerald = await C('gerald');
const crew = await Promise.all([0, 1, 2].map(() => C('gerald')));
const randy = await C('randy', { mouth: { in: '.head > g', x: 0, y: 11.5, rx: 3.6, ry: 3.2, sw: 2.2, hide: 'path[d="M-5 10 q5 5 10 0"]' } });
const gEye = [...gerald.svg.querySelectorAll('.head circle')].filter((c) => +c.getAttribute('r') < 2);
for (const e of gEye) { e.style.transformBox = 'fill-box'; e.style.transformOrigin = '50% 50%'; }

// ---------- game card ----------
const card = el('div', 'gcard', st.hud, `
  <div class="gwho"><img src="/press/cast/characters/gerald/gerald-neutral.svg"><span>GERALD, GOOSE UNION</span></div>
  <p class="gtext">HONK. <i style="color:#6B6257">(Gerald would like the duck pond renamed “Gerald Pond”.)</i></p>
  <p class="ghint">← no · yes →</p>
  <div class="gstamp rej">REJECTED</div>`);
const choices = el('div', 'gchoices', st.hud, `<div class="gchip no"><b>✗</b><span>It’s a duck pond</span></div><div class="gchip yes"><span>Fine, Gerald Pond</span><b>✓</b></div>`);
const chipNo = choices.querySelector('.no'), stamp = card.querySelector('.gstamp');
const finger = svgEl(`<svg class="prop" viewBox="-60 -20 120 200" width="120" height="200" style="left:0;top:0;overflow:visible;z-index:60">
  <path d="M-14 0 q14 -18 28 0 v70 q30 -10 40 14 q20 0 22 24 v40 q0 40 -40 52 h-46 q-30 -10 -40 -50 l-14 -50 q-4 -16 10 -18 q12 0 18 16 l8 18z" fill="#FBF7EE" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
  <path d="M14 74 v34 M50 92 v26" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></svg>`);
st.hud.appendChild(finger);
const dim = el('div', '', st.hud); Object.assign(dim.style, { position: 'absolute', inset: 0, background: 'rgba(41,35,31,.45)' }); st.hud.insertBefore(dim, card);
const meter = el('div', 'gmeter', st.hud, `<div class="mt"><span>Law</span><b class="mv">58</b></div><div class="bar"><div class="fill" style="background:#3B6FB6"></div></div><div class="delta">−15</div>`);
const mFill = meter.querySelector('.fill'), mVal = meter.querySelector('.mv'), mDelta = meter.querySelector('.delta');
const hook = hookText(st, { y: 210 });
const end = endCard(st, { cast: ['gerald', 'randy', 'pip', 'lorraine'], next: 'Would <i>you</i> have said yes? 👇' });
const E = (k, s) => new Emote(st.hud, k, { size: s });
const eAnger = E('anger', 1.3), eSpark = E('sparkle', 1.0), eBang = E('bang2', 1.2), eDots = E('dots', 0.9);
const moonSun = el('div', '', st.hud);

// ---------- timing ----------
const T = { finger: 1.55, touch: 2.15, drag: 2.2, stamp: 2.6, fly: 2.95, scene: 3.15, letter: 3.2, read: 3.75, turn: 4.4, stareIn: 4.6, nightIn: 5.6, sneak: 5.8, paint: 7.3, dawn: 8.3, wide: 9.45, randy: 9.45, see: 10.05, spit: 10.3, perch: 10.5, meter: 11.1, end: 12.3 };
const MONTAGE = [[8.3, town.at(34, 110)], [8.88, town.at(347, 37)]];
const DURATION = T.end + 2.4;
const TEXT = [[0, T.scene, 'POV: you’re the Mayor of Bad Town'], [T.turn, T.nightIn, 'Gerald did not take it well.'], [T.meter, T.end, 'Should’ve said yes. 👇']];
const GX = 700;
const isNight = (t) => t >= T.nightIn && t < T.dawn;

function render(t) {
  const q = twos(t);
  // camera: street; push into Gerald's eye; wide for the reveal
  let cam = { x: 600, y: 1200, zoom: 1.15 };
  if (t >= T.stareIn && t < T.nightIn) { const k = ease.inOut(seg(t, T.stareIn, T.stareIn + 0.6)); cam = { x: lerp(600, GX + 68, k), y: lerp(1200, 1160, k), zoom: lerp(1.15, 3.4, k), shake: t > T.stareIn + 0.6 ? 2 : 0 }; }
  if (t >= T.nightIn) cam = { x: 540, y: 1180, zoom: 1.05 };
  if (t >= T.dawn && t < T.wide) { const m = MONTAGE.filter(([a]) => t >= a).pop(); const k = t - m[0]; cam = { x: m[1][0], y: m[1][1], zoom: 5.2 + k * 1.2 + 0.6 * Math.exp(-k * 14) }; }
  if (t >= T.spit && t < T.spit + 0.3) cam.shake = 8;
  st.camera(t, cam);
  const nk = isNight(t) ? 1 : 0;
  op(night, nk * 0.85);
  town.render(t, { color: nk ? '#2B3355' : '#CFE3EE', sunXY: nk ? [-300, -300] : t >= T.dawn ? [860, lerp(600, 260, ease.out(seg(t, T.dawn, T.dawn + 0.6)))] : [860, 260], moonXY: nk ? [820, 280] : [-300, -300], starA: nk, hours: nk ? 2 : 9 });
  hook.render(t, TEXT);
  // the signs: repainted overnight
  const renamed = t >= T.dawn;
  for (const n of TT) if (n.dataset.to) n.textContent = renamed ? n.dataset.to : n.dataset.orig;
  ptxt.textContent = renamed || t >= T.paint + 0.5 ? 'GERALD POND' : 'DUCK POND';
  const pk = seg(t, T.paint, T.paint + 0.5);
  paint.setAttribute('width', t >= T.paint && t < T.dawn ? 308 * pk : renamed ? 308 : 0);
  ptxt.setAttribute('font-size', ptxt.textContent.length > 10 ? 42 : 46);

  // ---- card phase (swipe LEFT = no) ----
  const inCard = t < T.scene;
  show(dim, inCard); op(dim, 1 - seg(t, T.fly, T.scene));
  show(card, inCard); show(choices, inCard && t < T.fly);
  const pop = spring(t, 0, { f: 2.5, d: 9 });
  const dragK = ease.out(seg(t, T.drag, T.stamp)), flyK = ease.in(seg(t, T.fly, T.scene));
  tf(card, `translate(-50%, -50%) translateX(${-dragK * 90 - flyK * 1100}px) rotate(${-dragK * 6 - flyK * 25}deg) scale(${0.85 + 0.15 * pop})`);
  op(stamp, t >= T.stamp ? 1 : 0); tf(stamp, `translate(-50%, -50%) rotate(-12deg) scale(${t >= T.stamp ? 1 + 1.2 * Math.exp(-(t - T.stamp) * 16) : 1})`);
  chipNo.classList.toggle('on', t >= T.drag);
  const fIn = ease.out(seg(t, T.finger, T.touch)), fOut = ease.in(seg(t, T.stamp + 0.05, T.fly + 0.1));
  const fx0 = lerp(1000, 560, fIn) - dragK * 90 - fOut * 400, fy0 = lerp(1900, 1000, fIn) + fOut * 500;
  show(finger, t >= T.finger && t < T.scene);
  tf(finger, `translate(${fx0 - 60}px, ${fy0 + 20}px) rotate(${-14 - dragK * 8}deg)`);

  // ---- Gerald gets the letter, reads it, turns slowly to camera, eye twitches ----
  const read = within(q, T.read, T.turn);
  const g = { x: GX, y: GROUND, s: 7.0, flip: q >= T.turn ? false : true, head: read ? 26 : 0, z: 5, hidden: q >= T.nightIn && q < T.dawn };
  if (q >= T.dawn) { // perched on top of his sign, smug
    const pk2 = ease.back(seg(q, T.perch, T.perch + 0.3));
    Object.assign(g, { x: 860, y: lerp(GROUND + 200, GROUND - 330, pk2), flip: true, hidden: q < T.perch, head: -6, z: 6 });
  }
  gerald.set(q, g);
  const twitch = within(t, T.stareIn + 0.65, T.nightIn) ? 1 + (Math.sin(t * 60) > 0.6 ? 0.35 : 0) : 1;
  for (const e of gEye) tf(e, `scale(${t >= T.turn && t < T.nightIn ? 1.6 * twitch : 1})`);
  const lk = seg(t, T.letter, T.read);
  show(letter, t >= T.letter && t < T.stareIn);
  tf(letter, `translate(${lerp(GX - 200, GX - 210, lk) + Math.sin(lk * 8) * 40 - 80}px, ${lerp(GROUND - 1200, GROUND - 520, ease.out(lk)) - 60}px) rotate(${(1 - lk) * 30}deg) scale(1.3)`);

  // ---- night: the crew tiptoes in with paint and a ladder ----
  crew.forEach((a, i) => {
    const p = travel(q, [[T.sneak + i * 0.12, -200 - i * 160, GROUND], [T.paint, 700 - i * 170, GROUND], [T.dawn, 700 - i * 170, GROUND]]);
    const painting = q >= T.paint;
    a.set(q, { x: p.x, y: GROUND + (i === 0 ? 0 : 20), s: 6.2, gait: p.moving ? 'waddle' : null, phase: stridePhase(a, p.dist, 6.2, 1.6) * 0.6, amp: 1.6, rot: -6, head: painting && i === 0 ? -20 + Math.sin(q * 20) * 10 : 18,
      hidden: !isNight(q), z: 7 + i });
    if (i < 2) { const [bx, by] = attach(a, { x: p.x, y: GROUND, s: 6.2, flip: false }, 24, -40); show(buckets[i], isNight(q)); tf(buckets[i], `translate(${bx - 40}px, ${by - 60 + Math.sin(q * 16 + i) * 4}px) scale(1.2)`); }
  });
  const lp = travel(q, [[T.sneak + 0.24, -560, GROUND], [T.paint, 360, GROUND]]);
  show(ladder, isNight(q)); tf(ladder, `translate(${lp.x - 200}px, ${GROUND - 440 + Math.sin(q * 14) * 6}px) rotate(${Math.sin(q * 7) * 2}deg)`);
  show(moonSun, false);

  // ---- morning: Randy, coffee, spit-take ----
  const rp = travel(q, [[T.randy, -250, GROUND], [T.see - 0.05, 360, GROUND]]);
  const tk = take(q, T.see, 1.3);
  const looking = q >= T.see;
  randy.set(q, { x: rp.x, y: GROUND, s: 7.0, gait: rp.moving ? 'walk' : null, phase: stridePhase(randy, rp.dist, 7, 1), amp: 1, hidden: q < T.randy, sx: tk.sx, sy: tk.sy, lift: tk.lift * 3,
    eyes: looking ? 1.35 : null, mouth: within(q, T.spit, T.spit + 0.4) ? 1 : undefined, head: looking && q < T.spit ? -8 : q >= T.spit + 0.4 ? (Math.floor(q * 3) % 2 ? -6 : 6) : 0, armF: q < T.spit ? -60 : -120, z: 8 });
  const [mx, my] = attach(randy, { x: rp.x, y: GROUND, s: 7, flip: false }, 12, -24);
  show(mug, q >= T.randy);
  tf(mug, `translate(${mx - 30 + (q >= T.spit ? 20 : 0)}px, ${my - 30 - (q >= T.spit ? 80 : 0)}px) rotate(${q >= T.spit ? -30 : 0}deg) scale(1.4)`);
  const sk = seg(t, T.spit, T.spit + 0.6);
  show(spray, within(t, T.spit, T.spit + 0.6));
  [...spray.children].forEach((d, i) => { const a = -0.5 + (i / 14) * 0.9; tf(d, `translate(${360 + 60 + Math.cos(a) * 420 * sk}px, ${GROUND - 560 + Math.sin(a) * 300 * sk + sk * sk * 200}px)`); op(d, 1 - seg(t, T.spit + 0.4, T.spit + 0.6)); });

  // emotes
  eAnger.render(t, T.stareIn + 0.6, T.nightIn, 760, 520);
  eBang.render(t, T.see, T.spit + 0.6, 380, 700);
  eSpark.render(t, T.perch + 0.3, T.end, 760, 640);
  eDots.render(t, T.read, T.turn, 640, 700, { jiggle: false });

  // meter
  const mk = seg(t, T.meter + 0.15, T.meter + 0.7);
  show(meter, t >= T.meter && t < T.end);
  tf(meter, `translateX(-50%) scale(${spring(t, T.meter, { f: 2.6, d: 9 })})`);
  const v = Math.round(lerp(58, 43, ease.out(mk)));
  mFill.style.width = `${v}%`; mVal.textContent = v; mVal.style.color = v < 50 ? '#C23B3B' : INK;
  op(mDelta, t >= T.meter + 0.15 ? 1 : 0); tf(mDelta, `translateY(${-seg(t, T.meter + 0.15, T.end) * 40}px)`);

  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render });
