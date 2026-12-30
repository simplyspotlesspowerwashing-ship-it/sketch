// Staging for King Tide. A shot is { seconds, seed, fate, stage(k), at(k, t, i), cam(k, t) -> { eye, at, fov } or null for the game's own camera }.
// Units, ships and water are the game's; we choose where they start and where the camera stands.
import { tick } from './page.mjs';
const css = 'body *{visibility:hidden!important}#c{visibility:visible!important}';
export default function kingtide({ seconds, seed = 12, fate = 'spring', house = 0, stage, at = () => {}, cam, css: more = '', warm = 20 }) {
  return {
    game: 'king-tide', url: 'games/king-tide/index.html#test', seconds, css: css + more,
    async setup(p) {
      for (let i = 0; i < 20; i++) await tick(p, 50);
      await p.mouse.click(530, 8); await p.keyboard.press('ShiftLeft'); await tick(p, 33, 2);
      await p.evaluate(({ seed, fate, house }) => { window.G.api.start(seed, { house, level: 'spring', len: 20, fate }, {}); }, { seed, fate, house }); for (let i = 0; i < 6; i++) await tick(p, 60);
      await p.evaluate(({ stage, at, cam }) => {
        const f = (s) => s && (0, eval)(`(${/^\w+\s*\(/.test(s) && !/^function/.test(s) ? 'function ' + s : s})`), G = window.G, S = G.S, E = G.E, k = { G, S, E, V: G.V, me: G.me, lord: S.lords[G.me], isl: S.islands, t: 0,
          men(n, house, x, z, type = 'sword', o = {}) { const r = []; for (let i = 0; i < n; i++) { const u = S.addMan(house, type, o.post ?? S.lords[house].home), c = o.cols ?? 6; u.x = u.px = x + (i % c - (c - 1) / 2) * 1.5 + S.rng.range(-.3, .3); u.z = u.pz = z + Math.floor(i / c) * 1.5 + S.rng.range(-.3, .3); u.y = u.py = 5; r.push(u); } return r; } };
        S.lords.forEach((l) => { if (l.house !== G.me) l.ai = l.ai; }); window.__k = k; const af = f(at), cf = f(cam); f(stage)(k);
        const draw = E.render && E.render.bind(E); k.draw = !!draw; if (draw) E.render = (...a) => { const c = cf && cf(k, k.t); if (c) { E.cam.position.set(...c.eye); E.cam.up.set(0, 1, 0); E.cam.fov = c.fov ?? 50; E.cam.updateProjectionMatrix(); E.cam.lookAt(...c.at); E.cam.updateMatrixWorld(); } if (!window.__skip) return draw(...a); };
        window.__at = (t, i) => { k.t = t; af(k, t, i); };
        const old = window.__tick; window.__tick = async (ms, heard) => { G.frame(ms / 1000); await old(ms, heard); };
      }, { stage: stage.toString(), at: at.toString(), cam: cam && cam.toString() });
      await p.evaluate(() => { window.__skip = true; }); await tick(p, 33, warm); await p.evaluate(() => { window.__skip = false; });
    },
    step: (p, t, i) => p.evaluate(([t, i]) => window.__at(t, i), [t, i]),
  };
}
