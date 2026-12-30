import twister from '../../../tools/twister.mjs';
export default twister({ seconds: 9.6, height: 95, hush: ['reach'], calls: ['It bites!'],
  stage(k) { k.clear(-22, 26); k.fly(13, 2); k.shark = k.add('shark', 0, 0, { life: 1e9, yaw0: .15 }); k.cow = k.add('cow', 9, -9, {}); k.cow.keep = k.shark.keep = 1; k.G.ropes = 1; },
  at(k, t) {
    const s = k.shark, G = k.G; if (G.pl.on === s && t > 3) { s.roll = Math.sin(t * 17) * .1 * Math.min(1, (t - 3)); s.yaw0 = .15 + Math.sin(t * 12) * .12 * Math.min(1, t - 3); }
    if (t > 4.9 && !k.b) { k.b = 1; s.life = 0; }
    if (k.b && !k.r) { k.cow.th = k.pl.th + 7 / k.cow.R; k.cow.om = k.om; k.cow.y0 = k.pl.y - 3; }
    if (t > 7.4 && !k.r && k.pl.state === 'air') { k.r = 1; G.last = k.pl.y; G.rope(); } if (k.b && !k.r) G.last = k.pl.y + 5; },
  cam(k, t) { return t < 1.6 ? { dist: 9.5, side: .4, up: 6.5, look: -5, fov: 1.05 } : t < 5 ? { dist: 10.5, side: -.25, up: 1.6, look: .8, fov: .86, ease: 3 } : t < 7.6 ? { dist: 12, side: 0, up: 5, look: -2.5, fov: 1.05 } : { dist: 14, side: .3, up: 1.6, look: .4, fov: .85, ease: 6, th: k.pl.on ? k.cow.th : k.pl.th }; } });
