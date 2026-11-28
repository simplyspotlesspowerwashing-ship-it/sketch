// SKIT 03: "Finn's big idea" — a seamless loop (~10.9s). The last frame flows into the first.
import { Stage, Actor, Portrait, Captions, Title, say, register, keys, seg, spring, ring, ease, lerp, tf, op, show, svgEl, el, INK, GROUP, within } from '../engine/engine.js';
import { makeTown } from '../engine/town.js';

const st = new Stage();
const L = 6 * 8 * 60 / 132 / 2; // six bars of the 132bpm bed, so the music loops too
const town = makeTown(st, { u: 5, ox: 800 - 347 * 5, oy: 1420 - 150 * 5 });

const finn = await Actor.load(st, 'finn', { mouth: { in: '.fish', x: -4.5, y: -17.8, rx: 1.7, ry: 1.4, sw: 0.7, hide: 'path[d="M-6 -18 q1.5 1.2 3 0"]' } });
// blank-stare eye for the memory wipe
const fishG = finn.p.fish;
const blank = document.createElementNS('http://www.w3.org/2000/svg', 'g');
blank.innerHTML = `<circle cx="-3.5" cy="-21.4" r="1.9" fill="#fff" stroke="${INK}" stroke-width=".7"/><circle cx="-3.9" cy="-21.4" r=".55" fill="${INK}"/>`;
fishG.appendChild(blank);
const happyEye = fishG.querySelector('path[d="M-5 -21 q1.5 -1.5 3 0"]');
const bub = svgEl(`<svg class="prop" viewBox="-20 -20 40 40" width="40" height="40" style="left:0;top:0;overflow:visible"><circle r="12" fill="#E4F2F8" stroke="${INK}" stroke-width="4"/><circle cx="-4" cy="-4" r="3" fill="#fff"/></svg>`);
st.world.appendChild(bub);

const chad = await Portrait.load(st, 'chad', { name: 'Chad · Billionaire', color: GROUP.business, size: 420 });
const cap = new Captions(st, { y: 1500 });
const banner = el('div', 'title', st.hud, 'Finn has pitched this<br><em>47 times today.</em>');
Object.assign(banner.style, { top: '110px', fontSize: '74px', background: '#FBF7EE', transform: 'translateX(-50%) rotate(-2deg)' });
const chip = el('div', 'speaker', st.hud, 'Mayor of Bad Town · badtowngame.com');
Object.assign(chip.style, { position: 'absolute', left: '50%', top: '395px', transform: 'translateX(-50%) rotate(1deg)', background: INK, fontSize: '36px', whiteSpace: 'nowrap' });

const FINN = { voice: 'finn', label: 'Finn · Goldfish CEO', color: '#E8862A' };
const CHAD = { voice: 'chad', label: 'Chad', color: GROUP.business };
say(st, finn, 0.6, 'Big idea!', { ...FINN, rate: 9, hold: 0.35 });
say(st, finn, 1.65, 'An app. For fish.', { ...FINN, rate: 10, hold: 0.45 });
say(st, finn, 3.2, 'It reminds you of things.', { ...FINN, hold: 0.6 });
say(st, chad, 5.0, 'Mayor. I’m in.', { ...CHAD, rate: 10, hold: 0.25 });
say(st, chad, 6.15, 'Ten million.', { ...CHAD, rate: 8, hold: 0.55 });
say(st, finn, 8.5, '…Who are you?', { ...FINN, rate: 9, hold: 0.55 });

st.cue(0, 'skate', { d: 0.6 }); st.cue(0.52, 'scratch', { vol: 0.5 });
st.cue(0.6, 'bubble', { f: 900 }); st.cue(4.85, 'pop', { f: 560 });
st.cue(6.95, 'ding', { f: 1568, d: 0.7 }); st.cue(7.05, 'ding', { f: 2093, d: 0.9 });
st.cue(7.45, 'bloop'); st.cue(8.2, 'bubble', { f: 1200 });
st.cue(9.75, 'pop', { f: 480 }); st.cue(9.95, 'skate', { d: 0.6 }); st.cue(10.1, 'whoosh', { d: 0.3 });
const music = [{ t0: 0, t1: 7.4, style: 'startup', gain: 0.2, fi: 0.005, fo: 0.05 }, { t0: 8.5, t1: L, style: 'startup', gain: 0.2, fi: 0.05, fo: 0.005 }];

function finnX(t) {
  if (t < 0.55) return lerp(1450, 470, ease.out(t / 0.55));
  if (t < 9.95) return 470;
  if (t < 10.55) return lerp(470, -420, ease.in(seg(t, 9.95, 10.55)));
  return -420;
}
function render(t) {
  st.camera(t, { x: 540, y: 960, zoom: 1 });
  town.render(0, { color: '#CFE3EE', sunXY: [880, 640], hours: 9 });
  const x = finnX(t);
  const v = t < 0.55 ? (1 - t / 0.55) : within(t, 9.95, 10.55) ? seg(t, 9.95, 10.55) : 0;
  const skid = ring(t, 0.55, { f: 3, d: 7 });
  const wipe = within(t, 7.4, 8.45);
  finn.set(t, {
    x, y: 1440, s: 16, z: 3, rot: skid * 8 + v * (t > 5 ? -6 : 6), sx: 1 + skid * 0.08, sy: 1 - skid * 0.06,
    wheel: -(x - 470) * 1.6, bowlRot: skid * -10 + Math.sin(t * 2.6) * 3,
    fishX: wipe ? 0 : Math.sin(t * 2 * Math.PI / 1.8) * 2, blink: false,
  });
  op(blank, wipe ? 1 : 0); op(happyEye, wipe ? 0 : 1);
  // bubble rising during the blank stare
  const bk = seg(t, 7.5, 8.3);
  show(bub, within(t, 7.5, 8.3));
  tf(bub, `translate(${x - 90 + Math.sin(bk * 9) * 10}px, ${1440 - 16 * 30 - bk * 260}px) scale(${1.8 + bk * 1.2})`);
  chad.set(t, { x: 800, y: 720, enter: 4.85, exit: 9.7, mood: t > 8.9 ? 'annoyed' : 'pleased' });
  cap.render(t);
}
register({ stage: st, duration: L, render, music });
