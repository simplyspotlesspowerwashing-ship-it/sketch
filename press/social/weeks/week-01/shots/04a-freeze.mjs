import kingtide from '../../../tools/kingtide.mjs';
export default kingtide({ seconds: 5.4, fate: 'winter', seed: 12, warm: 6,
  stage(k) { const { S } = k; S.n = S.frost[0].n; S.frost[0].st = 1; S.t = 34.9; const h = k.h = k.isl[k.lord.home], d = Math.hypot(h.x, h.z); k.u = [h.x / d, h.z / d]; k.lord.x = k.lord.px = h.x + k.u[0] * 20; k.lord.z = k.lord.pz = h.z + k.u[1] * 20; },
  at(k, t, i) { if (i % 30 === 0) window.__log('i', { k: [k.S.frost[0].st, k.S.t.toFixed(1), k.S.levelY.toFixed(1), k.h.r, k.h.top].join(' ') }); },
  cam(k, t) { const h = k.h, [x, z] = k.u, r = h.r + 3 - t * .5, L = k.S.levelY; return { eye: [h.x - x * r + z * 3, L + 2.6, h.z - z * r - x * 3], at: [h.x - x * (r + 40), L + 5.5, h.z - z * (r + 40)], fov: 62 }; } });
