import twister from '../../../tools/twister.mjs';
export default twister({ seconds: 8, height: 120, hush: ['reach', 'rival', 'catch'], calls: ['Booted!'],
  stage(k) { k.clear(-20, 30); const b = k.bus = k.add('bus', 0, 0, { yaw0: .08 }); b.keep = 1; b.rider = { t: -1e6, st: 'idle', seed: 2 }; k.G.grip = () => 99;
    k.fly(-6.2, 18.2); k.pl.th = 2.1 / b.R; k.G.last = k.pl.y; },
  at(k, t) { const G = k.G; if (k.pl.state === 'hang') { k.h ??= t; k.pl.off = 2.1; if (t - k.h > .3) k.pl.stateT = Math.min(k.pl.stateT, k.pl.haul - .05); } if (t > 4.6 && !k.c && k.pl.state === 'hang') { k.c = 1; G.tap(); } if (G.fallers && G.fallers[0] && !k.f) { k.f = G.fallers[0]; k.f.vy = 11; k.f.om = k.om + .16; } if (k.f) { k.f.t = Math.min(k.f.t, 1); k.f.vy = Math.max(k.f.vy, -13); } },
  cam(k, t) { const b = k.bus; if (k.f && t > 5.55) return { th: k.f.th, y: k.f.y, dist: 13, side: .1, up: 7, look: -1, fov: .9, ease: 5 };
    return t < 1.3 ? { th: b.th, y: b.y, dist: 15, side: .3, up: 3.2, look: .6, fov: .95 } : t < 3 ? { th: b.th + 1.2 / b.R, y: b.y, dist: 11, side: .35, up: .2, look: .6, fov: .9, ease: 5 } : { th: b.th + 1.2 / b.R, y: b.y, dist: 11 - Math.min(2.6, (t - 3) * 1.3), side: .25, up: 1, look: 1.3, fov: .86, ease: 5 }; } });
