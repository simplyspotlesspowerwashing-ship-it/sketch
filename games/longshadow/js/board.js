// Leaderboard. Shared rows live in the page's database: runs/<player id> = { name, d20261229: ms, inf_mesa: metres, ... }.
// Each player can write only their own row. Without the database, times stay on this device and the page says so.
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem('ls_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ls_' + k, JSON.stringify(v)); } catch { } } };
export { LS };
let db = null, user = null, uid = null; export let mode = 'connecting';
const subs = new Set(); export const onMode = f => { subs.add(f); f(mode); };
export const ready = (async () => {
  try { const t = new Promise(r => setTimeout(r, 12000, null)); if (window.claude && window.claude.use) { db = await Promise.race([window.claude.use('db'), t]); user = await Promise.race([window.claude.use('user'), t]); uid = user ? await user.id() : null; } } catch (e) { console.warn('board', e); db = null; }
  let can = true; try { if (user && user.can) can = await user.can('data.write'); } catch { }
  mode = db && uid && can !== false ? 'online' : db ? 'readonly' : 'local'; subs.forEach(f => f(mode)); return mode;
})();
export const me = () => uid; export const getName = () => LS.get('name', ''); export const setName = n => LS.set('name', n);
export const localBest = k => LS.get('best', {})[k];
const valid = (k, v) => typeof v === 'number' && isFinite(v) && (k[0] === 'd' ? v > 60000 && v < 600000 : v > 0 && v < 1e7);
let unsub = null;
export function watch(key, cb) { // live rows for one day (ascending ms) or one endless biome (descending metres)
  if (unsub) { unsub(); unsub = null; } let dead = false; const desc = key[0] !== 'd';
  const local = () => { const v = localBest(key); cb(v == null ? [] : [{ id: 'me', name: getName() || 'You', v, me: true }], mode); };
  ready.then(() => { if (dead) return; if (!db) { local(); return; } let got = false; const tm = setTimeout(() => { if (!got && !dead) cb(null, 'slow'); }, 10000);
    try { const q = db.collection('runs').orderBy(key, desc ? 'desc' : 'asc').limit(100); const u = q.onSnapshot(s => { got = true; clearTimeout(tm); if (dead) return; cb(s.docs.map(d => { const x = d.data(); return { id: d.id, name: String(x.name || 'Driver').slice(0, 16), v: x[key], me: d.id === uid }; }).filter(r => valid(key, r.v)).sort((a, b) => desc ? b.v - a.v : a.v - b.v), mode); }, e => { got = true; clearTimeout(tm); console.warn(e); cb(null, 'error'); }); unsub = () => { dead = true; clearTimeout(tm); u && u(); }; } catch (e) { clearTimeout(tm); console.warn(e); cb(null, 'error'); } });
  if (!unsub) unsub = () => { dead = true; };
}
let chain = Promise.resolve();
export function submit(key, v, ghost) { // resolves to { best, saved }
  const desc = key[0] !== 'd', B = LS.get('best', {}), old = B[key], better = old == null || (desc ? v > old : v < old); if (better) { B[key] = v; LS.set('best', B); if (ghost) LS.set('ghost', { key, v, g: ghost }); }
  return chain = chain.catch(() => { }).then(async () => { await ready; if (mode !== 'online') return { best: better, saved: false };
    try { const ref = db.doc('runs/' + uid), s = await ref.get(), cur = s.exists ? { ...s.data() } : {}, had = cur[key]; if (had == null || (desc ? v > had : v < had) || cur.name !== getName()) { const nb = had == null || (desc ? v > had : v < had); if (nb) cur[key] = Math.round(v); cur.name = getName() || 'Driver'; await ref.set(cur); if (nb && ghost) await db.doc('ghosts/' + uid).set({ key, v: Math.round(v), g: ghost }); } return { best: better, saved: true }; } catch (e) { console.warn('submit', e); if (/invalid_argument|permission/i.test(e.code + ' ' + e.message)) { mode = 'readonly'; subs.forEach(f => f(mode)); return { best: better, saved: false }; } return { best: better, saved: false, error: true }; } });
}
export async function rename() { if (mode !== 'online') return; try { const ref = db.doc('runs/' + uid), s = await ref.get(); if (s.exists) await ref.set({ ...s.data(), name: getName() || 'Driver' }); } catch (e) { console.warn(e); } }
export async function ghostOf(id, key) { const l = LS.get('ghost', null), mine = l && l.key === key ? l : null; if (!db || !id || id === 'me' || id === uid) return mine; try { const s = await db.doc('ghosts/' + id).get(); if (s.exists && s.data().key === key) return s.data(); } catch { } return mine; }
// ghost codec: 4 samples a second, delta coded
export function packGhost(a) { const o = new Int16Array(a.length * 3); let p = [0, 0, 0]; a.forEach((s, i) => { const q = [Math.round(s[0] * 20), Math.round(s[1] * 20), Math.round(s[2] * 1000)]; for (let k = 0; k < 3; k++) o[i * 3 + k] = q[k] - p[k]; p = q; }); const b = new Uint8Array(o.buffer); let t = ''; for (const c of b) t += String.fromCharCode(c); return btoa(t); }
export function unpackGhost(t) { try { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const o = new Int16Array(u.buffer), r = []; const p = [0, 0, 0]; for (let i = 0; i + 2 < o.length; i += 3) { p[0] += o[i]; p[1] += o[i + 1]; p[2] += o[i + 2]; r.push([p[0] / 20, p[1] / 20, p[2] / 1000]); } return r; } catch { return null; } }
// Who won each finished day. The owner's visit writes results to days/<key> so nobody can rewrite them later; until then they come straight from the times.
export async function winners(keys) {
  await ready; if (!db) return null; const out = {};
  try { const s = await db.collection('days').limit(500).get(); s.docs.forEach(d => { const x = d.data(); if (keys.includes(d.id) && x.winner) out[d.id] = { id: x.winner, name: String(x.name || 'Driver').slice(0, 16), v: x.ms }; }); } catch (e) { console.warn('days', e); }
  let own = false; try { own = user && user.isOwner ? await user.isOwner() : false; } catch { }
  try { for (const k of keys) { if (out[k]) continue; const s = await db.collection('runs').orderBy(k, 'asc').limit(100).get(), r = s.docs.map(d => ({ id: d.id, name: String(d.data().name || 'Driver').slice(0, 16), v: d.data()[k] })).filter(r => valid(k, r.v)).sort((a, b) => a.v - b.v || (a.id < b.id ? -1 : 1))[0]; if (!r) continue; out[k] = r; if (own) await db.doc('days/' + k).set({ winner: r.id, name: r.name, ms: r.v }).catch(e => console.warn('seal', e)); } } catch (e) { console.warn('winners', e); return null; }
  return out;
}
