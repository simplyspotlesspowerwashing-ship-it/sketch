import twister from '../../../tools/twister.mjs';
// Four numbered leaps. Every flight is the game's own jump; the bathtub is simply placed a foot too far away.
export default twister({ seconds: 13.4, height: 100, hush: ['reach', 'catch'], speed: (t) => (t > 7.6 && t < 9.3 ? .36 : 1),
  css: `.tag{position:fixed;z-index:9;width:62px;height:62px;margin:-31px 0 0 -31px;border-radius:50%;background:#e4421f;border:4px solid #f6ecd2;color:#f6ecd2;font:700 38px/54px "Barlow Condensed";text-align:center;box-shadow:0 4px 18px rgba(0,0,0,.5)}.tag.ok{background:#2f8f4e}`,
  stage(k) { k.clear(-24, 40); const T = 1.52; k.T = T;
    const spec = [['cow', 0, 0], ['piano', 5.2, 5], ['tramp', -4.6, 10.5], ['tub', 4.4, 18.5]]; k.q = spec.map(([n, s, u]) => { const q = k.add(n, s, u, { yaw0: 0 }); q.keep = 1; return q; });
    k.tags = k.q.map((q, i) => { const d = document.createElement('div'); d.className = 'tag'; d.textContent = i + 1; document.body.append(d); return d; }); k.fly(5.5, 3); k.n = 0; k.G.ropes = 0; k.R.ofs = 0; },
  at(k, t) { const G = k.G, pl = k.pl, q = k.q;
    if (pl.state === 'ride' && pl.on === q[k.n]) { if (k.on !== k.n) { k.on = k.n; k.t0 = t; k.tags[k.n].classList.add('ok'); k.tags[k.n].textContent = '✓'; }
      if (t - k.t0 > .62 && k.n < 3) { const a = q[k.n], b = q[k.n + 1], v = 25.6 * a.K.boost, dy = G.topOf(b) - pl.y, D = v * v - 58 * dy, T = (v + Math.sqrt(Math.max(D, 0))) / 29, miss = k.n === 2 ? 3.9 : 0; const gap = wrapA(b.th - pl.th) * b.R; b.om = a.om - (gap - miss) / T / b.R; G.tap(); k.n++; k.lp = t; } }
    if (k.n === 3 && t > 7.4) { window.__camDead = 1; }
    q.forEach((o, i) => { const s = k.screen(o.th, o.y - .6), d = k.tags[i]; d.style.left = s[0] + 'px'; d.style.top = s[1] + 'px'; d.style.display = o.dead || o.kick > 1 || G.mode !== 'play' || t > 9.4 ? 'none' : ''; }); },
  cam(k, t) { const q = k.q; if (k.G.mode === 'dead') return { dist: 12, side: 0, up: 6, look: -2, fov: 1, ease: 3 }; return t < 1.6 ? { th: 0.4 / q[1].R + q[3].th - 4.4 / q[3].R, y: k.height + 9, dist: 27, side: 0, up: 0, look: 1, fov: .98, ease: 9 } : k.n === 3 && k.pl.vy < 12 ? { th: (k.pl.th + q[3].th) / 2, dist: 13, side: 0, up: 1.5, look: 1.5, fov: .98, ease: 5 } : { dist: 16, side: 0, up: 1.5, look: 2, fov: .98, ease: 5 }; } });
