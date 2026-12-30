import twister from '../../../tools/twister.mjs';
export default twister({ seconds: 3.2, height: 170, hush: ['reach', 'catch'],
  stage(k) { k.clear(-20, 40); k.a = k.add('tractor', 0, 0); k.b = k.add('dumpster', 0, 6); k.b.th += 9 / k.b.R; k.a.keep = k.b.keep = 1; k.fly(5.5, 6); },
  at(k, t) { const { a, b, G } = k; if (k.pl.on === a && !k.j) { k.j = t; } if (k.j && t - k.j > .35 && !k.l) { k.l = 1; const v = 25.6, dy = G.topOf(b) - k.pl.y, T = (v + Math.sqrt(v * v - 58 * dy)) / 29; b.om = a.om - wrapA(b.th - k.pl.th) / T; G.tap(); } },
  cam: () => ({ dist: 12, side: .3, up: 3, look: 1.5, fov: .95 }) });
