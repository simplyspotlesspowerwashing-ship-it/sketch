import kingtide from '../../../tools/kingtide.mjs';
export default kingtide({ seconds: 9, seed: 12, warm: 32,
  stage(k) { k.G.api.storm({ ok: true, men: Array.from({ length: 48 }, (_, i) => (i % 5 ? 'shield' : 'rover')), cap: null, seed: 157, gear: {}, level: 'spring' }); },
  at(k, t, i) { const G = k.G, q = G.storm; if (!i) window.__log('r', { k: 'state ' + G.state + ' storm ' + (q ? Object.entries(q).map(([a, b]) => a + ':' + (b && typeof b === 'object' ? '{' + Object.keys(b).slice(0, 40).join(',') + '}' : typeof b)).join(' ') : '') }); if (t < 3) G.keys.add('KeyW'); else G.keys.delete('KeyW'); if (i % 60 === 0 && q) { const s = q.S || q.s; if (s && s.p) window.__log('p', { k: [s.p.x, s.p.y, s.p.z, s.p.yaw].map((v) => (+v).toFixed(1)).join(',') + ' units ' + s.units.length }); } },
  cam: () => null });
