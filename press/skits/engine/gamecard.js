// The "Would you approve it?" wrapper: game card → finger swipe → stamp → (scene) → meter → end card.
import { el, svgEl, tf, op, show, seg, spring, ease, lerp, INK } from './engine.js';

export const CARD_T = { finger: 1.55, touch: 2.15, drag: 2.2, stamp: 2.6, fly: 2.95, scene: 3.15 };

const FINGER = `<svg class="prop" viewBox="-60 -20 120 200" width="120" height="200" style="left:0;top:0;overflow:visible;z-index:60">
  <path d="M-14 0 q14 -18 28 0 v70 q30 -10 40 14 q20 0 22 24 v40 q0 40 -40 52 h-46 q-30 -10 -40 -50 l-14 -50 q-4 -16 10 -18 q12 0 18 16 l8 18z" fill="#FBF7EE" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
  <path d="M14 74 v34 M50 92 v26" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></svg>`;

// opts: { who, name, text, pick: 'yes'|'no', no, yes, delay (extra reading time, s) }
export function gameCard(st, { who, name, text, pick, no, yes, delay = 0 }) {
  const T = Object.fromEntries(Object.entries(CARD_T).map(([k, v]) => [k, v + (k === 'finger' ? delay * 0.7 : delay)]));
  const dim = el('div', '', st.hud); Object.assign(dim.style, { position: 'absolute', inset: 0, background: 'rgba(41,35,31,.45)' });
  const card = el('div', 'gcard', st.hud, `
    <div class="gwho"><img src="/press/cast/characters/${who}/${who}-neutral.svg"><span>${name}</span></div>
    <p class="gtext">${text}</p><p class="ghint">← no · yes →</p>
    <div class="gstamp ${pick === 'no' ? 'rej' : ''}">${pick === 'no' ? 'REJECTED' : 'APPROVED'}</div>`);
  const choices = el('div', 'gchoices', st.hud, `<div class="gchip no"><b>✗</b><span>${no}</span></div><div class="gchip yes"><span>${yes}</span><b>✓</b></div>`);
  const chip = choices.querySelector(pick === 'no' ? '.no' : '.yes'), stamp = card.querySelector('.gstamp');
  const finger = svgEl(FINGER); st.hud.appendChild(finger);
  const dir = pick === 'no' ? -1 : 1;
  return {
    T,
    // extra: { again: [t0, ...] } lets the card come back (Finn) — handled by caller re-rendering with offsets
    render(t, { offset = 0, force = false, stampScale = 1 } = {}) {
      const tt = t - offset;
      const inCard = force || (tt >= 0 && tt < T.scene);
      show(dim, inCard); op(dim, 1 - seg(tt, T.fly, T.scene));
      show(card, inCard); show(choices, inCard && tt < T.fly);
      const pop = spring(tt, 0, { f: 2.5, d: 9 });
      const dragK = ease.out(seg(tt, T.drag, T.stamp)), flyK = ease.in(seg(tt, T.fly, T.scene));
      tf(card, `translate(-50%, -50%) translateX(${dir * (dragK * 90 + flyK * 1100)}px) rotate(${dir * (dragK * 6 + flyK * 25)}deg) scale(${0.85 + 0.15 * pop})`);
      op(stamp, tt >= T.stamp ? 1 : 0);
      tf(stamp, `translate(-50%, -50%) rotate(-12deg) scale(${(tt >= T.stamp ? 1 + 1.2 * Math.exp(-(tt - T.stamp) * 16) : 1) * stampScale})`);
      chip.classList.toggle('on', tt >= T.drag);
      const fIn = ease.out(seg(tt, T.finger, T.touch)), fOut = ease.in(seg(tt, T.stamp + 0.05, T.fly + 0.1));
      const fx = lerp(1000, 560, fIn) + dir * dragK * 90 + dir * fOut * 450, fy = lerp(1900, 1000, fIn) + fOut * 450;
      show(finger, inCard && tt >= T.finger);
      tf(finger, `translate(${fx - 60}px, ${fy + 20}px) rotate(${-14 + dir * dragK * 8}deg)`);
    },
    els: { card, stamp, dim, choices, finger },
  };
}

// meter: { label, color, from, to, at, until }
export function gameMeter(st, { label, color, from, to }) {
  const m = el('div', 'gmeter', st.hud, `<div class="mt"><span>${label}</span><b class="mv">${from}</b></div><div class="bar"><div class="fill" style="background:${color}"></div></div><div class="delta">${to < from ? '−' : '+'}${Math.abs(to - from)}</div>`);
  const fill = m.querySelector('.fill'), val = m.querySelector('.mv'), delta = m.querySelector('.delta');
  if (to > from) { delta.style.color = '#2C6B41'; delta.style.background = '#DCEBDD'; }
  return {
    render(t, at, until) {
      show(m, t >= at && t < until); if (!(t >= at && t < until)) return;
      tf(m, `translateX(-50%) scale(${spring(t, at, { f: 2.6, d: 9 })})`);
      const v = Math.round(lerp(from, to, ease.out(seg(t, at + 0.15, at + 0.7))));
      fill.style.width = `${v}%`; val.textContent = v; val.style.color = v < 40 ? '#C23B3B' : INK;
      op(delta, t >= at + 0.15 ? 1 : 0); tf(delta, `translateY(${-seg(t, at + 0.15, until) * 40}px)`);
    },
  };
}

// a reusable outlined starburst path
export const starPath = (r1, r2, n = 14, rot = 0) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i * Math.PI) / n, r = i % 2 ? r2 : r1; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join(' L') + 'z';
