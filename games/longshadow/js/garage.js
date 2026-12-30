// The garage: which prize cars this player owns, and the screen that shows them.
import { CARS, BASE, carOf } from './cars.js';
import { dayIndex, dayDate, dayKey, biomeOf, BIOMES } from './biomes.js';
import * as Bd from './board.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const DS = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }), when = d => DS.format(dayDate(d)), TF = new Intl.DateTimeFormat('en', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
// A day's race is over once its date has ended everywhere on Earth: noon UTC the day after.
export const closesAt = d => dayDate(d).getTime() + 36 * 36e5, closed = d => Date.now() >= closesAt(d);
let wins = {}, known = false, X, sel = 'base', open = false, today = 0; // wins: day -> { id, name, v }
export const G = { yaw: 2.5, pitch: .13, drag: null, spin: 1, get open() { return open; } };
let owned = Bd.LS.get('owned', {}); // car id -> day it was won (checked against the board every visit)
export const equipped = () => { const c = Bd.LS.get('car', 'base'); return owned[c] != null ? c : 'base'; };
export const numOf = id => owned[id] != null ? owned[id] + 1 : nextDay(id) + 1;
const nextDay = id => { for (let d = today; d < today + 17; d++) if (biomeOf(d).id === id) return d; return today; }, lastDay = id => { for (let d = today; d >= 0; d--) if (biomeOf(d).id === id && d < today) return d; return -1; };
const placeOf = id => BIOMES.find(b => b.id === id), prize = d => carOf(biomeOf(d).id);
export function initGarage(x) {
  X = x; today = x.day; $('bGar').onclick = () => show(equipped()); $('gClose').onclick = close; $('mPrize').onclick = () => show(prize(today).id); $('gUse').onclick = () => { Bd.LS.set('car', sel); close(); };
  $('mWon').onclick = () => { const d = +$('mWon').dataset.day; Bd.LS.set('seen', [...Bd.LS.get('seen', []), d]); show(prize(d).id); };
  const v = $('view'); v.addEventListener('pointerdown', e => { if (open) G.drag = [e.pointerId, e.clientX, e.clientY]; }); addEventListener('pointermove', e => { if (!G.drag || e.pointerId !== G.drag[0]) return; G.yaw -= (e.clientX - G.drag[1]) * .0075; G.pitch = Math.max(.02, Math.min(.85, G.pitch + (e.clientY - G.drag[2]) * .005)); G.drag = [e.pointerId, e.clientX, e.clientY]; G.spin = 0; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => G.drag = null);
  check();
}
async function check() { // work out every finished day's winner, then what this player owns
  const mode = await Bd.ready; if (dev) return settle(); if (mode === 'local') { owned = {}; settle(); return; }
  const days = []; for (let d = 0; d <= today + 1; d++) if (closed(d)) days.push(d); const r = await Bd.winners(days.map(dayKey)); if (!r) { menuBits(); return; }
  known = true; wins = {}; owned = {}; for (const d of days) { const w = r[dayKey(d)]; if (!w) continue; wins[d] = w; if (Bd.me() && w.id === Bd.me()) owned[prize(d).id] = d; } settle();
}
function settle() { Bd.LS.set('owned', owned); if (!open) X.setCar(equipped(), numOf(equipped())); menuBits(); if (open) draw(); }
export function menuBits() {
  if (!X) return; const p = prize(today); $('pzImg').src = `cars/${p.id}.jpg`; $('pzTx').replaceChildren(el('b', '', p.name), el('span', '', 'Today’s fastest driver wins this car')); const seen = Bd.LS.get('seen', []), n = Object.values(owned).find(d => !seen.includes(d)), w = $('mWon'); w.hidden = n == null; if (n != null) { w.dataset.day = n; w.replaceChildren(el('b', '', `You won the ${prize(n).name}`), el('span', '', `Fastest in ${biomeOf(n).name} on ${when(n)}. See your car`)); }
}
function status(id) {
  if (id === 'base') return ['Yours from the start', true]; if (owned[id] != null) { const w = wins[owned[id]]; return [`Yours. Won on ${when(owned[id])}${w ? ' in ' + X.fmt(w.v) : ''}`, true]; }
  const n = nextDay(id), l = lastDay(id), b = placeOf(id); let t = n === today ? `Today’s prize. Set the fastest time in ${b.name} to win it` : `Win it in ${b.name} on ${when(n)}`;
  if (l >= 0) { const w = wins[l]; if (!closed(l)) t = `The ${when(l)} race is still open in some time zones. The winner is named ${TF.format(closesAt(l))}`; else if (w) t = `${w.name} won it on ${when(l)} in ${X.fmt(w.v)}. Next chance ${n === today ? 'today' : when(n)}`; else if (known) t = `Nobody raced for it on ${when(l)}. Next chance ${n === today ? 'today' : when(n)}`; }
  return [t, false];
}
function draw() {
  const D = carOf(sel), [t, mine] = status(sel), b = sel === 'base' ? null : placeOf(sel); $('gKind').textContent = b ? `${D.kind}, ${b.name}` : D.kind; $('gName').textContent = D.name; $('gText').textContent = D.text; $('gStat').textContent = t; $('gStat').className = mine ? 'mine' : ''; const u = $('gUse'); u.hidden = !mine; u.textContent = equipped() === sel ? 'Driving this car' : 'Drive this car';
  $('gNote').textContent = Bd.mode === 'local' ? 'Cars are won on the shared leaderboard, which this page can’t reach right now.' : Bd.mode === 'readonly' ? 'You need permission to post times before you can win a car. Ask the game’s owner to add you as an Editor.' : 'Every car drives the same, so a win never makes the next race easier.';
  const n = Object.keys(owned).length + 1; $('gCount').textContent = `${n} of ${CARS.length + 1} cars`;
  const row = $('gRow'), all = [BASE, ...Array.from({ length: 17 }, (_, i) => prize(i))]; if (row.children.length !== all.length) row.replaceChildren(...all.map(c => { const e = el('button'), i = el('img'); i.src = `cars/${c.id}.jpg`; i.alt = ''; i.loading = 'lazy'; e.append(i, el('b', '', c.name), el('span')); e.dataset.id = c.id; e.onclick = () => pick(c.id); return e; }));
  for (const e of row.children) { const id = e.dataset.id, o = id === 'base' || owned[id] != null; e.className = (o ? '' : 'lock ') + (id === sel ? 'sel' : ''); e.lastChild.textContent = id === equipped() ? 'Driving' : o ? 'Yours' : nextDay(id) === today ? 'Win it today' : when(nextDay(id)); e.setAttribute('aria-label', `${carOf(id).name}, ${o ? 'yours' : 'not won'}`); }
}
function pick(id) { sel = id; G.spin = 1; X.setCar(id, numOf(id)); draw(); const e = [...$('gRow').children].find(x => x.dataset.id === id); if (e) { const r = $('gRow'); r.scrollTo({ left: e.offsetLeft - r.clientWidth / 2 + e.clientWidth / 2, behavior: 'smooth' }); } }
export function show(id) { open = true; G.yaw = 2.55; G.pitch = .13; $('menu').hidden = true; $('garage').hidden = false; document.body.classList.add('gar'); draw(); pick(id); }
export function close() { if (!open) return; open = false; $('garage').hidden = true; $('menu').hidden = false; document.body.classList.remove('gar'); X.setCar(equipped(), numOf(equipped())); menuBits(); }
export function lead(rows, k) { // one line for the finish screen
  const d = today; if (k !== dayKey(d) || Bd.mode !== 'online' || !rows || !rows.length) return ''; const p = prize(d); return rows[0].me ? `You’re in the lead. Stay there until the day closes, ${TF.format(closesAt(d))}, and the ${p.name} is yours.` : `Beat ${rows[0].name}’s ${X.fmt(rows[0].v)} to win the ${p.name}.`;
}
let dev = false; export const unlockAll = () => { dev = true; owned = Object.fromEntries(CARS.map((c, i) => [c.id, i])); };
