// Staging for Rook & Rent. A shot is { seconds, fen, own: {square: [who, level]}, cash, play(g, sq), cam(t), css?, names? }.
// The position is set, then every move, rent and sale is the game's own.
import { tick } from './page.mjs';
const css = `#ui>*:not(.player){display:none!important}#ui>.player{top:auto!important;bottom:214px!important;width:222px!important;height:auto!important}
#ui>.player.p0{left:22px!important;right:auto!important}#ui>.player.p1{left:252px!important;right:auto!important}#ui>.player .cash{font-size:40px!important;line-height:1.1!important}#ui>.player .name{font-size:19px!important}#ui>.player .sub,#ui>.player .crest{display:none!important}
.moment{top:37%!important}#tags>*{font-size:25px!important;padding:3px 9px!important;border-radius:9px!important;line-height:1.15!important;height:auto!important;width:auto!important}#tags .float,#ui~.float{font-size:44px!important}`;
export default function rook({ seconds, fen, own, cash, turn, play, cam, css: more = '', mode = 'ai', who = 4, speed }) {
  return {
    game: 'rook-and-rent', url: 'games/rook-and-rent/index.html?q=high#test', seconds, speed, css: css + more,
    async setup(p) {
      for (let i = 0; i < 150 && !(await p.evaluate(() => !!window.game)); i++) { await tick(p, 50); await new Promise((r) => setTimeout(r, 80)); }
      await p.mouse.click(270, 930); await tick(p, 33, 2);
      await p.evaluate(({ fen, own, cash, turn, play, cam, mode, who }) => {
        const g = window.game, W = g.stage.world, f = (s) => (0, eval)(`(${/^async\s+\w+\s*\(/.test(s) ? s.replace(/^async\s+/, 'async function ') : /^\w+\s*\(/.test(s) && !/^function/.test(s) ? 'function ' + s : s})`), sq = (n) => (n.charCodeAt(1) - 49) * 8 + n.charCodeAt(0) - 97;
        try { localStorage.setItem('rr.seen', 'true'); } catch {}
        g.opts.quality = 'high'; g.stage.onSlow = null; const cp = W.composer.render.bind(W.composer); W.composer.render = (...a) => { if (!window.__skip) cp(...a); };
        g.rival = async () => {}; if (mode === 'duo') g.act('duo'); else g.act('new', String(who)); g.sheet = null;
        const s = g.state; s.board.fill(0); fen.split('/').forEach((row, r) => { let c = 0; for (const ch of row) { if (/\d/.test(ch)) { c += +ch; continue; } const v = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1; s.board[(7 - r) * 8 + c++] = ch < 'a' ? v : -v; } });
        s.castle = 0; s.owner.fill(-1); s.level.fill(0); for (const [n, [o, l]] of Object.entries(own)) { s.owner[sq(n)] = o; s.level[sq(n)] = l; } s.cash[0] = cash[0]; s.cash[1] = cash[1]; s.turn = turn; s.round = 21; g.shown = [...s.cash]; g.history = []; g.stage.sync(s); g.busy = true; g.sel = -1; g.draw();
        const cf = f(cam), pf = f(play); window.__cam = (t, cut) => { const c = cf(t); g.moved = true; Object.assign(W.goal, c); if (cut || c.cut) Object.assign(W.view, c); }; window.__cam(0, true);
        window.__go = () => { pf(g, sq, g.stage); };
      }, { fen, own, cash, turn, play: play.toString(), cam: cam.toString(), mode, who });
      await p.evaluate(() => { window.__skip = true; }); await tick(p, 33, 30); await p.evaluate(() => { window.__skip = false; window.__cam(0, true); });
    },
    step: (p, t, i) => p.evaluate(([t, i]) => { if (!i) window.__go(); window.__cam(t); }, [t, i]),
  };
}
