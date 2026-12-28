// How long the rival's turns take in the real game, from your turn ending to getting it back.
// node e2e/pace.cjs <3d|2d> <rival 0-2> [ok|silent] [cpu slowdown=1] [turns=10]
const { chromium } = require('playwright'); const [view, who, worker = 'ok', slow = '1', turns = '10'] = process.argv.slice(2);
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 800 } }); let err = 0; p.on('pageerror', (e) => { err++; console.log('PAGE ERROR', e.message); });
await p.addInitScript(() => localStorage.setItem('rr.seen', 'true')); if (worker === 'silent') await p.route(/ai\.worker/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'self.onmessage = () => {};' }));
await p.goto(`http://localhost:5173/?view=${view}&q=low#test`); await p.waitForFunction(() => window.game && document.body.classList.contains('ready'), null, { timeout: 60000 });
await p.evaluate(() => { if (!game.stage.flat) game.stage.world.render = () => {}; }); // drawing in software would only slow the clock
if (+slow > 1) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +slow });
const out = await p.evaluate(async ([who, turns]) => {
  const R = await import('/src/engine/rules.ts'), A = await import('/src/engine/ai.ts'), all = []; let seed = 31;
  while (all.length < 400) { const s = R.newGame(seed++), r = R.rng(seed); while (!s.result && s.round < 40) { if (s.phase === 'move' && s.turn === 1) all.push(JSON.stringify(R.toJSON(s))); A.takeTurn(s, { ...A.PERSONAS[0], time: 5 }, r); } }
  const rows = []; let worst = 0, last = performance.now(), on = true; const tick = () => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  for (let i = 0; i < turns; i++) { const s = JSON.parse(all[Math.floor((i + 0.5) * all.length / turns)]), t = performance.now(); game.start('ai', A.PERSONAS[who], { state: s, log: [], history: [], stats: { rent: [0, 0], taken: [0, 0] } }); worst = 0; last = performance.now();
    while (!game.state.result && !(game.state.turn === 0 && !game.busy) && performance.now() - t < 25000) await new Promise((r) => setTimeout(r, 20)); rows.push({ s: (performance.now() - t) / 1000, freeze: worst | 0, what: game.log.slice().reverse().map((l) => l.replace(/<b>.*?<\/b> /g, '')).join('; ') }); }
  on = false; return rows; }, [+who, +turns]);
const v = out.map((o) => o.s).sort((a, b) => a - b); if (process.env.SHOW) for (const o of out) console.log(o.s.toFixed(1), 'freeze', o.freeze, o.what);
console.log(view, 'rival', who, worker, `cpu/${slow}`, 'median', v[v.length >> 1].toFixed(1), 'longest', v.at(-1).toFixed(1), 's, longest freeze', Math.max(...out.map((o) => o.freeze)), 'ms, errors', err); await b.close(); })();
