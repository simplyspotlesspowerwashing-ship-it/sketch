// SKIT 06: "The weather is going through a breakup" (~26s). Split-screen news broadcast.
import { Stage, Actor, Head, Captions, Title, say, endCard, register, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, GROUP, within, rand, twos, snap, take, Emote, noise } from '../engine/engine.js';

const st = new Stage();
const R = st.root;
st.root.style.background = '#27314F';

// ---------- broadcast frame ----------
const top = el('div', '', st.world);
top.innerHTML = `<div style="position:absolute;left:40px;top:40px;width:1000px;height:96px;background:#C23B3B;border:8px solid ${INK};border-radius:18px;display:flex;align-items:center;gap:18px;padding:0 30px;box-sizing:border-box;font:700 54px Fredoka;color:#FBF7EE">
  <span class="live" style="width:30px;height:30px;border-radius:50%;background:#FBF7EE;border:5px solid ${INK}"></span>BUGLE NEWS <span style="font-weight:500;font-size:40px;opacity:.9">· LIVE</span></div>`;
const live = top.querySelector('.live');
const box = (y, h, bg) => { const d = el('div', 'box', st.world); Object.assign(d.style, { position: 'absolute', left: '40px', top: `${y}px`, width: '1000px', height: `${h}px`, overflow: 'hidden', background: bg, border: `9px solid ${INK}`, borderRadius: '24px', boxSizing: 'border-box' }); return d; };
const studio = box(160, 700, '#E6DBC6');
const wx = box(885, 650, '#BFDDF0');

// studio set
studio.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1000 700" width="1000" height="700" style="left:-9px;top:-9px">
  <rect width="1000" height="700" fill="#2B3355"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${i * 130 + 20}" y="40" width="90" height="300" rx="10" fill="#3B4470"/>`).join('')}
  <g transform="translate(500 110)"><rect x="-260" y="-56" width="520" height="104" rx="14" fill="#B0892A" stroke="${INK}" stroke-width="8"/><text y="20" text-anchor="middle" font-family="DM Serif Display" font-size="66" fill="${INK}">THE BUGLE</text></g>
</svg>`));
const marge = await Head.load(st, 'marge', { parent: studio, size: 560 });
const desk = svgEl(`<svg class="prop" viewBox="0 0 1000 700" width="1000" height="700" style="left:-9px;top:-9px"><path d="M60 560 h880 l-40 160 h-800z" fill="#B0892A" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><rect x="380" y="590" width="240" height="56" rx="8" fill="#FBF7EE" stroke="${INK}" stroke-width="6"/><text x="500" y="630" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="34" fill="${INK}">MARGE</text></svg>`);
studio.appendChild(desk);
const wetTint = el('div', '', studio); Object.assign(wetTint.style, { position: 'absolute', inset: 0, background: '#3B6FB6', opacity: 0 });
const srain = el('div', '', studio);

// weather set: a map of Bad Town with icons
wx.appendChild(svgEl(`<svg class="prop" viewBox="0 0 1000 650" width="1000" height="650" style="left:-9px;top:-9px">
  <rect class="wsky" width="1000" height="650" fill="#BFDDF0"/>
  <g class="rainbow" opacity="0">${['#C23B3B', '#E8943A', '#F7D774', '#5FA77A', '#3B6FB6', '#7A5C9C'].map((c, i) => `<path d="M${120 + i * 26} 600 a${380 - i * 26} ${380 - i * 26} 0 0 1 ${760 - i * 52} 0" fill="none" stroke="${c}" stroke-width="26"/>`).join('')}</g>
  <path d="M140 560 q-40 -160 80 -240 q90 -100 260 -60 q200 -60 300 60 q120 80 70 240z" fill="#9DBF8A" stroke="${INK}" stroke-width="8"/>
  <path d="M200 470 q300 -60 600 -10" stroke="#6B6257" stroke-width="16" fill="none"/>
  <ellipse class="pond" cx="330" cy="400" rx="50" ry="22" fill="#7FB7D9" stroke="${INK}" stroke-width="6"/>
  <text x="500" y="540" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="34" fill="${INK}">BAD TOWN</text>
  ${[[260, 330], [520, 300], [740, 370]].map(([x, y], i) => `<g class="icon" transform="translate(${x} ${y})"><g class="isun"><circle r="30" fill="#F7D774" stroke="${INK}" stroke-width="6"/></g><g class="irain" style="display:none"><path d="M-36 10 q-16 0 -14 -16 q2 -14 16 -12 q6 -18 26 -14 q18 6 14 22 q14 4 8 20z" fill="#8C97A3" stroke="${INK}" stroke-width="6"/><path d="M-16 24 l-6 14 M2 24 l-6 14 M20 24 l-6 14" stroke="#3B6FB6" stroke-width="6" stroke-linecap="round"/></g></g>`).join('')}
</svg>`));
const wsky = wx.querySelector('.wsky'), rainbow = wx.querySelector('.rainbow');
const isun = [...wx.querySelectorAll('.isun')], irain = [...wx.querySelectorAll('.irain')];
const cloudLayer = el('div', '', wx);
const wrain = el('div', '', wx);
// the Sun (her ex): peeks in from the right
const sun = svgEl(`<svg class="prop" viewBox="-160 -160 320 320" width="320" height="320" style="left:0;top:0;overflow:visible">
  <g class="rays">${Array.from({ length: 12 }, (_, i) => `<path d="M0 -150 l14 40 h-28z" fill="#F7D774" stroke="${INK}" stroke-width="6" stroke-linejoin="round" transform="rotate(${i * 30})"/>`).join('')}</g>
  <circle r="100" fill="#F7D774" stroke="${INK}" stroke-width="9"/>
  <path d="M-62 -18 h48 l-6 28 h-36z M14 -18 h48 l-6 28 h-36z M-14 -12 h28" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M-34 36 q34 30 68 0" stroke="${INK}" stroke-width="9" fill="none" stroke-linecap="round"/>
  <g class="wave"><path d="M-96 30 q-50 10 -60 -50" stroke="${INK}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M-96 30 q-50 10 -60 -50" stroke="#F7D774" stroke-width="12" fill="none" stroke-linecap="round"/></g>
</svg>`);
wx.appendChild(sun);
const sunWave = sun.querySelector('.wave'); sunWave.style.transformBox = 'fill-box'; sunWave.style.transformOrigin = '100% 100%';
const sunRays = sun.querySelector('.rays');
// lightning
const bolt = svgEl(`<svg class="prop" viewBox="0 0 300 600" width="300" height="600" style="left:0;top:0"><path d="M160 0 l-90 280 h70 l-60 320 l170 -380 h-80 l80 -220z" fill="#F7D774" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/></svg>`);
wx.appendChild(bolt);
const wflash = el('div', '', wx); Object.assign(wflash.style, { position: 'absolute', inset: 0, background: '#fff', opacity: 0 });

const cloudia = await Actor.load(st, 'cloudia', { parent: cloudLayer });
// make rain particle sets
function rainSet(parent, n, w, h) {
  parent.innerHTML = Array.from({ length: n }, (_, i) => `<div style="position:absolute;width:9px;height:${34 + (i % 3) * 10}px;border-radius:5px;background:#7FB7D9;border:3px solid ${INK};transform-origin:50% 0"></div>`).join('');
  const drops = [...parent.children];
  return (t, amount, x0 = 0, x1 = w, y0 = 0) => drops.forEach((d, i) => {
    const on = i < amount * n;
    show(d, on); if (!on) return;
    const sp = 900 + rand(i) * 500;
    const y = ((t * sp + rand(i + 7) * h) % (h - y0)) + y0;
    tf(d, `translate(${x0 + rand(i + 3) * (x1 - x0)}px, ${y}px) rotate(12deg)`);
  });
}
const rainW = rainSet(wrain, 90, 1000, 650), rainS = rainSet(srain, 90, 1000, 700);

// ticker
const ticker = el('div', '', st.world);
Object.assign(ticker.style, { position: 'absolute', left: '0', top: '1560px', width: '1080px', height: '96px', background: '#F7D774', borderTop: `8px solid ${INK}`, borderBottom: `8px solid ${INK}`, overflow: 'hidden', boxSizing: 'border-box' });
const tickText = el('div', '', ticker, 'GOOSE UNION TAKES MAYOR’S CAR · REGINALD STILL CROSSING · CHEESE POLLING AT 12% · RACCOON “DID NOT PRESS IT” · ');
Object.assign(tickText.style, { position: 'absolute', top: '14px', whiteSpace: 'nowrap', font: `700 48px Fredoka`, color: INK });
const tickBreak = el('div', '', ticker, '<span style="background:#C23B3B;color:#FBF7EE;padding:0 14px;border-radius:8px">BREAKING</span> IT IS RAINING IN THE STUDIO');
Object.assign(tickBreak.style, { position: 'absolute', top: '14px', left: '30px', whiteSpace: 'nowrap', font: `700 48px Fredoka`, color: INK });
const foot = el('div', '', st.world, 'badtowngame.com');
Object.assign(foot.style, { position: 'absolute', left: '0', top: '1670px', width: '1080px', textAlign: 'center', font: '700 40px Fredoka', color: '#FBF7EE', opacity: '.8' });

// emotes in screen space
const E = (k, s = 1) => new Emote(st.hud, k, { size: s });
const eSweat = E('sweat', 0.8), eHeart1 = E('heart', 0.7), eHeart2 = E('heart', 0.5), eQ = E('question', 0.8), eDots = E('dots', 0.8), eBang = E('bang2', 0.9), eSparkSun = E('sparkle', 0.7);
const drips = [E('sweat', 0.5), E('sweat', 0.4), E('sweat', 0.45)];

const cap = new Captions(st, { y: 640 });
const hook = new Title(st, 'The weather is going<br><em>through a breakup.</em>', { y: 640, size: 80 });
const end = endCard(st, { cast: ['cloudia', 'marge', 'bounce', 'gerald'] });

// ---------- script ----------
const MG = { voice: 'marge', label: 'Marge · The Bugle', color: GROUP.press, y: 660 };
const CL = { voice: 'cloudia', label: 'Cloudia · Weather', color: '#7FB7D9', y: 1170 };
say(st, marge, 2.2, 'Cloudia. What’s the forecast?', { ...MG, hold: 0.25 });
say(st, cloudia, 3.95, 'Today: fine. Everything is fine.', { ...CL, hold: 0.3 });
say(st, marge, 6.2, 'Any news on you and the Sun?', { ...MG, hold: 0.25 });
say(st, cloudia, 8.0, 'We’re taking some time apart.', { ...CL, hold: 0.35 });
say(st, marge, 10.15, 'And the weekend?', { ...MG, hold: 0.2 });
say(st, cloudia, 11.25, 'Grey. Then greyer. Then me, crying on the duck pond.', { ...CL, hold: 0.3 });
say(st, cloudia, 16.1, '…He looks good.', { ...CL, rate: 9, hold: 0.4 });
say(st, marge, 17.55, 'Long-range outlook?', { ...MG, hold: 0.2 });
say(st, cloudia, 18.75, 'It’s complicated.', { ...CL, rate: 10, hold: 0.25 });
say(st, marge, 21.6, 'Thank you, Cloudia.', { ...MG, rate: 9, hold: 0.6 });
const T = { sun: 15.0, storm: 19.95, end: 23.9 };

st.cue(0.05, 'jingle');
st.cue(3.9, 'rain', { d: 2.2, gain: 0.25 }); st.cue(8.0, 'rain', { d: 3.4, gain: 0.55 }); st.cue(11.2, 'rain', { d: 4.0, gain: 1.0 });
st.cue(11.2, 'pop', { f: 300 }); st.cue(11.3, 'pop', { f: 260 }); st.cue(11.4, 'pop', { f: 220 });
st.cue(T.sun, 'sparkle'); st.cue(15.9, 'scratch', { vol: 0.5 }); st.cue(16.2, 'choir', { d: 1.6 });
st.cue(T.storm, 'thunder', { d: 2.4 }); st.cue(T.storm + 0.05, 'zap'); st.cue(T.storm, 'rain', { d: 3.8, gain: 1.2 });
st.cue(20.9, 'thunder', { d: 1.6, gain: 0.6 }); st.cue(21.0, 'splash', { vol: 0.6 });
st.cue(T.end + 0.1, 'ding', { f: 1046 });
const music = [
  { t0: 1.4, t1: 15.8, style: 'news', gain: 0.15, fo: 0.05 },
  { t0: T.end, t1: T.end + 3, style: 'bouncy', gain: 0.2, fo: 0.4 },
];
const DURATION = T.end + 2.6;

// how much it rains on the map
const rainAmt = (t) => t < 3.9 ? 0 : t < 7.9 ? 0.18 : t < 11.2 ? 0.5 : t < 15.9 ? 1 : t < T.storm ? 0 : 1;

function render(t) {
  const q = twos(t);
  let shake = 0;
  if (t >= T.storm && t < T.storm + 0.8) shake = 20 * (1 - seg(t, T.storm, T.storm + 0.8));
  st.camera(t, { x: 540, y: 960, zoom: 1, shake });
  op(live, Math.sin(t * 6) > 0 ? 1 : 0.35);

  // ---- Marge ----
  let f = { brow: 'flat', mouth: 'smile', look: [0, 1.5] };
  if (within(t, 6.0, 7.9)) f = { brow: 'skeptic', mouth: 'smug', look: [1.5, 2] };
  if (within(t, 10.0, 11.2)) f = { brow: 'up', mouth: 'flat', look: [0, 2] };
  if (within(t, 11.2, 15.9)) f = { brow: 'worried', mouth: 'flat', look: [0, 2.5] };
  if (within(t, 15.9, 17.5)) f = { brow: 'up', mouth: 'O', look: [0, 2.5], eyes: 'wide' };
  if (t >= T.storm) f = { brow: 'flat', mouth: 'flat', eyes: 'half', look: [0, 0] };
  const mtk = take(t, T.storm + 0.05, 0.6);
  marge.set(q, { x: 500, y: 360, face: f, sx: mtk.sx, sy: mtk.sy });
  const wet = seg(t, T.storm, T.storm + 0.6);
  op(wetTint, wet * 0.18);
  rainS(t, t >= T.storm ? 0.7 : 0, 0, 1000, -60);
  drips.forEach((d, i) => d.render(t, T.storm + 0.6 + i * 0.25, T.end, 380 + i * 150, 420 + ((t * 120 + i * 60) % 140), { jiggle: false }));

  // ---- Cloudia ----
  const sad = seg(t, 7.9, 8.4) * 0.5 + seg(t, 11.2, 11.6) * 0.5;
  const happy = within(t, 15.9, T.storm);
  const sink = (sad * 50) * (happy ? 0 : 1);
  const bob = Math.sin(q * 2.2) * 12;
  const ctk = take(q, 15.95, 0.9);
  const cx = 330;
  cloudia.set(q, { x: cx, y: 560 + sink + bob, s: 9, rot: Math.sin(q * 1.6) * 3 + (happy ? Math.sin(q * 8) * 4 : 0), sx: ctk.sx * (t >= T.storm ? 1.15 : 1), sy: ctk.sy * (t >= T.storm ? 0.92 : 1), shadow: 0.3 });
  const tint = happy ? 'saturate(1.2) sepia(.35) hue-rotate(-30deg)' : t >= T.storm ? 'brightness(.55) saturate(.4)' : sad > 0 ? `brightness(${1 - sad * 0.3}) saturate(${1 - sad * 0.6})` : 'none';
  if (cloudia.wrap._f !== tint) { cloudia.wrap.style.filter = tint; cloudia.wrap._f = tint; }
  // rain under her (and everywhere in the storm)
  const amt = rainAmt(t);
  if (t < T.storm) rainW(t, amt, cx - 230 - amt * 80, cx + 230 + amt * 400, 420);
  else rainW(t, 1, 0, 1000, 0);
  // sky of the map
  const skyC = happy ? '#F6D9A8' : t >= T.storm ? '#4A5470' : sad > 0.6 ? '#9AA8B5' : '#BFDDF0';
  if (wsky._c !== skyC) { wsky.setAttribute('fill', skyC); wsky._c = skyC; }
  // icons snap from sun to rain one by one
  isun.forEach((s, i) => { const r = (t >= 11.25 + i * 0.1 && !happy) || t >= T.storm; show(s, !r); show(irain[i], r); });
  op(rainbow, happy ? ease.out(seg(t, 16.0, 16.6)) : 0);
  // the Sun peeks in
  const sp = within(t, T.sun, 16.4) ? snap(t, [[0, 0], [T.sun, 1, 0.3], [16.1, 0, 0.3, ease.in]]) : 0;
  show(sun, sp > 0.001);
  tf(sun, `translate(${1000 - 170 * sp - 30}px, ${120}px) rotate(${-20 + sp * 10}deg) scale(1.35)`);
  tf(sunWave, `rotate(${Math.sin(t * 12) * 25}deg)`);
  sunRays.setAttribute('transform', `rotate(${t * 30})`);
  // lightning
  const strikes = [T.storm, T.storm + 0.9];
  const lit = strikes.some((s) => within(t, s, s + 0.18));
  show(bolt, lit);
  if (lit) tf(bolt, `translate(${t < T.storm + 0.5 ? 560 : 120}px, 0px)`);
  op(wflash, lit ? 0.6 : 0);
  op(st.flash, within(t, T.storm, T.storm + 0.1) ? 0.5 : 0);

  // ticker scroll / breaking
  const breaking = t >= 22.6;
  show(tickText, !breaking); show(tickBreak, breaking);
  tf(tickText, `translateX(${1080 - ((t * 190) % 3600)}px)`);

  eSweat.render(t, 4.6, 6.0, cx + 250, 1120);
  eQ.render(t, 6.4, 7.8, 820, 360);
  eHeart1.render(t, 16.0, T.storm, cx + 300, 1060);
  eHeart2.render(t, 16.25, T.storm, cx + 400, 980);
  eSparkSun.render(t, T.sun + 0.2, 16.1, 880, 1000);
  eBang.render(t, T.storm + 0.05, T.storm + 1.0, 860, 260);
  eDots.render(t, 22.9, T.end, 760, 300, { jiggle: false });

  hook.render(t, 0.05, 2.1);
  cap.render(t);
  end.render(t, T.end);
}
register({ stage: st, duration: DURATION, render, music });
