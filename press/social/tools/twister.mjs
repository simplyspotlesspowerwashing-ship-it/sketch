// Staging for Ride the Twister. A shot is { seconds, stage(k), at(k, t), cam(k, t), speed? }: the functions run inside the page.
// k: G, R, pl, add(kind, side, up, o) puts a piece beside the player, near(gap, up, T) gives the drift that brings it under him in T seconds,
// fly(vy) puts him in the air, tap(), cam values { dist, side, up, look, fov, roll }.
import { tick } from './page.mjs';
const css = `#tip,#pause,#snd,#ropes,#tape,#title,#load{display:none!important}#hud::before{display:none}
#alt{left:36px!important;top:auto!important;bottom:222px}#alt b{font-size:60px!important}#call{top:38%!important;font-size:54px!important;padding:0 70px}
#end{position:fixed!important}`;
export default function twister({ seconds, stage, at = () => {}, cam = null, speed, height = 60, css: more = '', seed = 11, hush = [], calls = [] }) {
  return {
    game: 'ride-the-twister', url: 'games/ride-the-twister/index.html?dbg&live', seconds, seed, speed, css: css + more,
    async setup(p) {
      await tick(p, 33, 3);
      await p.evaluate(({ stage, at, cam, height, seed, hush, calls }) => {
        const R = window.R, f = (s) => s && (0, eval)(`(${/^\w+\s*\(/.test(s) && !/^function/.test(s) ? "function " + s : s})`);
        const draw = R.render.bind(R); R.render = (g) => { if (!window.__skip) draw(g); };
        { const c = document.getElementById('call'), keep = window.__calls = calls; new MutationObserver(() => { c.style.visibility = keep.includes(c.textContent) ? 'visible' : 'hidden'; }).observe(c, { childList: true }); }
        const oe = Sound.prototype.event; Sound.prototype.event = function (e) { window.__log(e.type, { k: e.p && e.p.kind, why: e.why }); if (!hush.includes(e.type)) return oe.call(this, e); };
        document.getElementById('go').click(); const G = window.G, pl = G.pl; G.reset(seed); G.mode = 'play'; R.intro = 9; R.vis = 1; G.stats.leaps = 9; G.boltT = 1e9; G.ry = height; G.pieces.length = 0; G.loops.length = 0; G.fill(height + 70); G.ropes = 1;
        const om = 11 / ringR(height) - CALM, k = { G, R, get pl() { return G.pl; }, height, om, KIND, V, M, t: 0,
          add: (kind, side, up, o = {}) => { const y = height + up, q = G.add(kind, side / ringR(y), y, 0, { om, life: 1e9, max: 1e9, yaw0: 0, ph: Math.PI / 2, ...o }); return q; },
          rel: (q, v) => { q.om = om + v / q.R; return q; },
          clear: (lo, hi) => { G.pieces = G.pieces.filter((q) => q.keep || q.y < height + lo || q.y > height + hi); },
          fly: (up, vy) => { const p = G.pl; Object.assign(p, { state: 'air', stateT: .2, on: null, from: null, th: 0, y: height + up, vy, om, vx: 0, R: ringR(height + up) }); G.last = height + up; },
          ride: (q, off = 0) => { const p = G.pl; Object.assign(p, { state: 'ride', stateT: 1, on: q, off, om: q.om, y: G.topOf(q), hit: 0 }); G.last = p.y; },
          tap: () => G.tap(), screen: (th, y) => { const q = M.proj(R.vp, R.pos(th, y, ringR(y), G.t)); return [(q[0] * .5 + .5) * innerWidth, (.5 - q[1] * .5) * innerHeight]; } };
        G.predict = () => null; G.mode = 'play'; f(stage)(k); R.pose = null; R.chunks = []; R.cam.th = G.pl.th; R.cam.y = G.pl.y; R.cam.vy = 0; R.cam.vth = G.pl.om;
        const oc = R.camera.bind(R), cf = f(cam), af = f(at); let sm = null;
        if (cf) R.camera = (g, dt) => { oc(g, dt); if (window.__free || g.mode === 'win' || (g.mode === 'dead' && !window.__camDead)) return; const c = cf(k, k.t); if (!c) return; const o = { dist: 14, side: 0, up: 1, look: 1.5, fov: .9, follow: 1, ...c }; const th = o.th ?? g.pl.th, y = o.y ?? g.pl.y; if (!sm || o.cut) sm = { th, y, ...o }; const e = 1 - Math.exp(-(o.ease ?? 7) * Math.max(dt, .001)); sm.th += wrapA(th - sm.th) * Math.min(1, e * 2.4); sm.y += (y - sm.y) * Math.min(1, e * 1.3); for (const q of ['dist', 'side', 'up', 'look', 'fov']) sm[q] += (o[q] - sm[q]) * e; R.sink = sm.y - envY(sm.y); const W = envY(sm.y), a = axisAt(W, g.t), rr = ringR(sm.y), T = [Math.sin(sm.th), Math.cos(sm.th)], S = [T[1], -T[0]], P = [a[0] + T[0] * rr, a[1] + T[1] * rr], ca = Math.cos(sm.side), sa = Math.sin(sm.side); R.cam.eye = [P[0] + (T[0] * ca + S[0] * sa) * sm.dist, W + sm.up, P[1] + (T[1] * ca + S[1] * sa) * sm.dist]; R.cam.at = [P[0], W + sm.look, P[1]]; R.cam.fov = sm.fov; };
        window.__k = k; window.__at = af;
      }, { stage: stage.toString(), at: at.toString(), cam: cam && cam.toString(), height, seed, hush, calls });
      await p.evaluate(() => { window.__skip = true; }); await tick(p, 1, 2); await p.evaluate(() => { window.__skip = false; });
    },
    step: (p, t, i) => p.evaluate(([t, i]) => { window.__k.t = t; window.__at(window.__k, t, i); }, [t, i]),
  };
}
