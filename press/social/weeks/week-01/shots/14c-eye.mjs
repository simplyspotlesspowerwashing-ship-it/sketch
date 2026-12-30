import twister from '../../../tools/twister.mjs';
export default twister({ seconds: 8, height: 460, seed: 9, hush: ['reach', 'catch'], css: '#call{visibility:hidden!important}', speed: (t) => (t > .5 && t < 1.4 ? .55 : 1),
  stage(k) { k.clear(-20, 6); k.a = k.add('barn', 0, 0); k.a.keep = 1; k.ride(k.a); },
  at(k, t) { if (t > .45 && !k.l) { k.l = 1; k.G.tap(); } },
  cam: () => ({ dist: 11, side: .1, up: -2.5, look: 4, fov: 1.02 }) });
