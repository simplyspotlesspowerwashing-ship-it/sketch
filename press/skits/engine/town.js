// Vector Bad Town street, redrawn from the game's Town scene (src/ui/art.tsx) for skits.
// Units match the game (400 x 170 street); the sky and ground are extended for vertical framing.
import { INK, el, svgEl, tf, op, lerp, clamp } from './engine.js';
const O = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
const SKIES = { day: '#CFE3EE', dusk: '#EBA97C', night: '#2B3355', morning: '#F6D9A8' };

export function townSVG({ win = '#F2EBDD', hill = '#9DBF8A', far = '#B5CFA3', labels = true, road = true } = {}) {
  const b = [];
  // distant hills (extended beyond the street)
  b.push(`<path d="M-400 112 q80 -46 170 -16 q70 -30 140 -6 q60 -40 130 -14 q60 -34 130 -8 q70 -30 140 6 q70 -36 150 -8 q60 -20 140 -4 v400 h-1000z" fill="${hill}"/>`);
  // school
  b.push(`<g transform="translate(18 74)"><rect x="12" y="20" width="44" height="26" fill="#C9B8A0" ${O}/><path d="M8 22 l26 -12 l26 12z" fill="#8C7A64" ${O}/><rect x="28" y="32" width="10" height="14" fill="#5C3A2A" ${O}/></g>`);
  // library
  b.push(`<g transform="translate(104 70)"><rect x="0" y="12" width="62" height="38" fill="#E6DBC6" ${O}/><path d="M-3 12 h68 l-6 -10 h-56z" fill="#B8A98C" ${O}/>${[8, 22, 36, 50].map((x) => `<rect x="${x}" y="18" width="5" height="32" fill="#fff" ${O}/>`).join('')}</g>`);
  // city hall (clock hands are animatable: .hand-h .hand-m)
  b.push(`<g transform="translate(176 52)"><rect x="0" y="24" width="70" height="46" fill="#F2EBDD" ${O}/><path d="M-5 24 l40 -22 l40 22z" fill="#C9B8A0" ${O}/>
    <rect x="27" y="-14" width="16" height="18" fill="#F2EBDD" ${O}/><circle cx="35" cy="-5" r="5" fill="#fff" ${O}/>
    <g class="clock" transform="translate(35 -5)"><path class="hand-h" d="M0 0 v-2.6" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/><path class="hand-m" d="M0 0 v-3.8" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/></g>
    <path class="flag" d="M35 -14 v-12 l12 4 l-12 4" fill="#C23B3B" ${O}/>
    ${[8, 22, 42, 56].map((x) => `<rect x="${x}" y="30" width="6" height="40" fill="#fff" ${O}/>`).join('')}
    <rect x="29" y="48" width="12" height="22" fill="#5C3A2A" ${O}/></g>`);
  // the Bugle
  b.push(`<g transform="translate(262 76)"><rect x="0" y="6" width="50" height="40" fill="#B0892A" ${O}/><rect x="6" y="12" width="38" height="9" fill="#F2EBDD" ${O}/><text x="25" y="19.5" text-anchor="middle" font-size="7" font-weight="700" fill="${INK}" font-family="DM Serif Display, serif">THE BUGLE</text>
    <rect x="8" y="26" width="10" height="10" fill="${win}" ${O}/><rect x="32" y="26" width="10" height="10" fill="${win}" ${O}/><rect x="20" y="30" width="10" height="16" fill="#5C3A2A" ${O}/></g>`);
  // Chad tower
  b.push(`<g transform="translate(330 46)"><rect x="0" y="0" width="34" height="76" fill="#3F8F5A" ${O}/>${[6, 20].map((x) => [8, 22, 36, 50].map((y) => `<rect x="${x}" y="${y}" width="8" height="8" fill="${win}" stroke="${INK}" stroke-width="1.2"/>`).join('')).join('')}
    <rect x="-2" y="-18" width="38" height="16" fill="#F7D774" ${O}/><text x="17" y="-6.5" text-anchor="middle" font-size="8" font-weight="700" fill="${INK}" font-family="Fredoka, sans-serif">CHAD</text></g>`);
  // houses off-screen left and right so pans don't run out of town
  for (const [x, c, r] of [[-120, '#D9653B', '#8A3B22'], [-60, '#E6DBC6', '#8C7A64'], [420, '#7FB7D9', '#3B6FB6'], [480, '#E8C55A', '#8C7A64']])
    b.push(`<g transform="translate(${x} 86)"><rect x="0" y="10" width="40" height="34" fill="${c}" ${O}/><path d="M-4 12 l24 -16 l24 16z" fill="${r}" ${O}/><rect x="8" y="20" width="9" height="9" fill="${win}" ${O}/><rect x="24" y="26" width="9" height="18" fill="#5C3A2A" ${O}/></g>`);
  // welcome sign
  b.push(`<g transform="translate(4 116)"><path d="M8 0 v14 M52 0 v14" stroke="${INK}" stroke-width="2"/><rect x="0" y="-12" width="60" height="14" rx="2" fill="#F2EBDD" ${O}/><text x="30" y="-6.5" text-anchor="middle" font-size="4.2" fill="${INK}" font-family="Fredoka, sans-serif">WELCOME TO</text><text x="30" y="-0.8" text-anchor="middle" font-size="6.5" font-weight="700" fill="${INK}" font-family="Fredoka, sans-serif">BAD TOWN</text></g>`);
  if (labels) for (const [x, n, c] of [[55, 'SCHOOL', '#D9653B'], [211, 'TOWN HALL', '#3B6FB6'], [287, 'BUGLE', '#B0892A'], [347, 'CHAD', '#3F8F5A']])
    b.push(`<g transform="translate(${x - 19} 123)"><rect width="38" height="9" rx="4.5" fill="#FBF7EE" stroke="${INK}" stroke-width="1.3"/><rect x="1.5" y="1.5" width="10" height="6" rx="3" fill="${c}"/><text x="19" y="6.8" text-anchor="middle" font-size="5" font-weight="700" fill="${INK}" font-family="Fredoka, sans-serif">${n}</text></g>`);
  // pavement + road + kerbs + near verge
  if (road) b.push(`<rect x="-400" y="128" width="1200" height="4" fill="#CFC6B4" stroke="${INK}" stroke-width="1.4"/>`);
  if (road) b.push(`<path d="M-400 132 h1200 v16 h-1200z" fill="#6B6257" stroke="${INK}" stroke-width="2"/><path d="M-392 140 h1184" stroke="#F2EBDD" stroke-width="2" stroke-dasharray="14 12"/>`);
  if (road) b.push(`<rect x="-400" y="148" width="1200" height="4" fill="#CFC6B4" stroke="${INK}" stroke-width="1.4"/>`);
  b.push(`<rect x="-400" y="${road ? 152 : 126}" width="1200" height="400" fill="${hill}"/>`);
  return `<svg class="prop town" xmlns="http://www.w3.org/2000/svg" viewBox="-400 -400 1200 952" width="${1200}" height="${952}" style="left:-400px;top:-400px;overflow:visible">${b.join('')}</svg>`;
}

// A town scene inside the world: sky layer (screen-sized colour, sun/moon), town at a given scale.
// Unit u: 1 game unit = u px. Origin: game (0,0) placed at world (ox, oy).
export function makeTown(stage, { u = 4.5, ox = 0, oy = 700, sky = 'day', win, road = true, labels = true } = {}) {
  const skyEl = el('div', 'sky', stage.root); stage.root.insertBefore(skyEl, stage.cam);
  Object.assign(skyEl.style, { position: 'absolute', inset: 0, background: SKIES[sky] ?? sky });
  const celestial = svgEl(`<svg class="prop" viewBox="0 0 1080 1920" width="1080" height="1920" style="left:0;top:0"><g class="sun"><circle r="70" fill="#F7D774" stroke="${INK}" stroke-width="9"/></g><g class="moon"><circle r="64" fill="#F2EBDD"/><circle cx="26" cy="-18" r="56" class="moonbite" fill="#2B3355"/></g>${Array.from({ length: 26 }, (_, i) => `<circle class="star" cx="${(i * 397) % 1080}" cy="${80 + (i * 211) % 900}" r="${3 + (i % 3)}" fill="#F2EBDD"/>`).join('')}
    <g class="clouds">${[[160, 380, 1.4], [760, 250, 1.0], [520, 560, 0.8]].map(([x, y, s], i) => `<g class="cl" data-x="${x}" transform="translate(${x} ${y}) scale(${s * 5})"><path d="M0 0 q-10 0 -9 -8 q1 -7 9 -6 q4 -8 13 -5 q8 3 6 11 q6 2 3 8z" fill="#fff" opacity="${0.85 - i * 0.1}"/></g>`).join('')}</g></svg>`);
  skyEl.appendChild(celestial);
  const holder = el('div', 'townholder', stage.world);
  Object.assign(holder.style, { position: 'absolute', left: `${ox}px`, top: `${oy}px`, transformOrigin: '0 0', transform: `scale(${u})` });
  holder.innerHTML = townSVG({ win, road, labels });
  const town = holder.firstElementChild;
  const hh = town.querySelector('.hand-h'), hm = town.querySelector('.hand-m'), flag = town.querySelector('.flag');
  const sun = celestial.querySelector('.sun'), moon = celestial.querySelector('.moon'), bite = celestial.querySelector('.moonbite');
  const stars = [...celestial.querySelectorAll('.star')], clouds = [...celestial.querySelectorAll('.cl')];
  const api = {
    u, ox, oy, el: holder, town,
    // map game coords to world px
    at: (gx, gy) => [ox + gx * u, oy + gy * u],
    // set sky colour, sun & moon positions (screen px), clock time (hours), cloud drift
    render(t, { color, sunXY = [820, 300], moonXY = [-200, -200], starA = 0, hours = 10, cloudDrift = 0, winColor } = {}) {
      if (color && skyEl._c !== color) { skyEl.style.background = color; bite.setAttribute('fill', color); skyEl._c = color; }
      sun.setAttribute('transform', `translate(${sunXY[0]} ${sunXY[1]})`);
      moon.setAttribute('transform', `translate(${moonXY[0]} ${moonXY[1]})`);
      stars.forEach((s, i) => op(s, starA * (0.6 + 0.4 * Math.sin(t * 3 + i))));
      clouds.forEach((c, i) => { const x0 = +c.dataset.x; const x = ((x0 + t * (14 + i * 6) + cloudDrift * (1 + i * 0.5)) % 1400 + 1400) % 1400 - 200; c.setAttribute('transform', c.getAttribute('transform').replace(/translate\([^)]*\)/, `translate(${x} ${c.getAttribute('transform').match(/translate\([^ ]+ ([^)]+)\)/)[1]})`)); });
      hh.setAttribute('transform', `rotate(${(hours % 12) * 30})`); hm.setAttribute('transform', `rotate(${(hours % 1) * 360})`);
      if (winColor) town.querySelectorAll('rect[fill="#F2EBDD"][width="8"], rect[fill="#F7D774"][width="8"]').forEach((r) => r.setAttribute('fill', winColor));
      flag.setAttribute('transform', `skewY(${Math.sin(t * 6) * 4})`);
    },
  };
  return api;
}

// blend two hex colours
export function mix(a, b, k) {
  k = clamp(k);
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(lerp(v, pb[i], k)).toString(16).padStart(2, '0')).join('');
}
export { SKIES };
