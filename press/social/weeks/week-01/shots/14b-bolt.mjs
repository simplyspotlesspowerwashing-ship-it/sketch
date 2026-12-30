import twister from '../../../tools/twister.mjs';
export default twister({ seconds: 3.4, height: 285, seed: 5, hush: ['reach', 'catch'],
  stage(k) { k.clear(-20, 40); k.a = k.add('cow', 0, 0); k.b = k.add('sedan', 8, 7); k.a.keep = k.b.keep = 1; k.fly(3.5, 2); k.a.burn = .001; k.G.bolt = k.a; k.G.fuse = () => 1.75; k.G.emit('charge', { p: k.a }); },
  at(k, t) { const { a, b, G } = k; if (k.pl.on === a && t > 1.52 && !k.l) { k.l = 1; const v = 27.4, dy = G.topOf(b) - k.pl.y, T = (v + Math.sqrt(v * v - 58 * dy)) / 29; b.om = a.om - wrapA(b.th - k.pl.th) / T; a.kick = 0; G.tap(); a.kick = 0; } },
  cam: (k, t) => ({ dist: t < 1.6 ? 9.5 : 13, side: -.3, up: t < 1.6 ? 1.6 : -1, look: 1.4, fov: .92, ease: 5 }) });
