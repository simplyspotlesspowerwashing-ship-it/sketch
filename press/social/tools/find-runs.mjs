// Plays Ride the Twister thousands of times without drawing it, to find the runs worth filming.
// node find-runs.mjs [seeds] -> the best stretches: sharks, UFOs, boots, lightning, narrow saves, wins.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), dir = `${root}/games/ride-the-twister/js`;
const src = ['gl', 'game'].map((f) => fs.readFileSync(`${dir}/${f}.js`, 'utf8')).join('\n');
export const load = () => new Function('window', 'document', `const STRANGE = true;\n${src.replace(/(const|let) STRANGE\b[^;]*;/, '')}\nreturn { Game, autopilot, EYE };`)({}, { createElement: () => ({}) });
export function play(c, seed, max = 200) { const g = new c.Game(seed), log = []; g.start(); let t = 0; while (g.mode === 'play' && t < max) { g.step(1 / 60); t += 1 / 60; for (const e of g.ev) log.push({ t: +t.toFixed(2), y: Math.round(g.pl.y), type: e.type, k: e.p?.kind, why: e.why }); g.ev.length = 0; if (c.autopilot(g)) g.tap(); } return { seed, t, mode: g.mode, y: g.pl.y, log }; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const c = load(), N = +(process.argv[2] ?? 300), W = { boot: 5, bucked: 5, shoved: 3, thrown: 2, rope: 3, grab: 2, boing: 3, mantle: 1, slip: 2, slid: 2 }, best = [];
  let wins = 0; for (let s = 1; s <= N; s++) { const r = play(c, s); if (r.mode === 'win') wins++; const L = r.log.filter((e) => e.type !== 'leap'); for (let i = 0; i < L.length; i += 2) { const q = L.filter((e) => e.t >= L[i].t && e.t < L[i].t + 12); const kinds = new Set(q.filter((e) => e.type === 'land').map((e) => e.k)); let v = kinds.size + q.reduce((a, e) => a + (W[e.type] ?? 0), 0); for (const k of ['shark', 'ufo', 'dino', 'donut', 'piano']) if (kinds.has(k)) v += 3; best.push({ v, s, t: L[i].t, q }); } }
  best.sort((a, b) => b.v - a.v); const seen = new Set(); console.log(`${wins}/${N} wins`); for (const b of best) { if (seen.has(b.s)) continue; seen.add(b.s); console.log(b.v, 'seed', b.s, 'from', b.t, b.q.filter((e) => e.type !== 'aim').map((e) => `${(e.t - b.t).toFixed(1)}:${e.type}${e.k ? '/' + e.k : ''}`).join(' ')); if (seen.size > 9) break; }
}
