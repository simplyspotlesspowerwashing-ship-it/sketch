// Pokes at everything around the main loop: undo, save and continue, two players, keys, hiring, resizing, bad saves.
// node e2e/stress.cjs <outDir> [url]
const { chromium } = require('playwright');
const [out, url = 'http://localhost:5173/'] = process.argv.slice(2);
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : x); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o = {}, init) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, ...o }); const p = await ctx.newPage();
    p.on('pageerror', (e) => ok('no page error', false, e.message)); p.on('console', (m) => m.type() === 'error' && ok('no console error', false, m.text().slice(0, 200)));
    await p.addInitScript(() => { if (!localStorage.getItem('rr.seen')) localStorage.setItem('rr.seen', 'true'); }); if (init) await p.addInitScript(init);
    await load(p); return p;
  };
  const load = async (p) => { if (p.url().startsWith('http')) await p.reload(); else await p.goto(`${url}?q=low#test`); await p.waitForFunction(() => window.game && document.body.classList.contains('ready'), null, { timeout: 40000 }); await p.evaluate(() => { const w = game.stage.world, r = w.render.bind(w); window.__draw = 0; w.render = (d) => { if (__draw > 0) { __draw--; r(d); } }; const st = w.setTime.bind(w); w.setTime = (t) => { w.time = t; }; window.__sky = () => st(w.time, true); w.canvas.style.opacity = '0'; game.stage.speed = 20; }); };
  const shot = async (p, n) => { await p.evaluate(() => new Promise((r) => { __draw = 2; __sky(); game.stage.world.canvas.style.opacity = ''; requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))); })); await p.screenshot({ path: `${out}/${n}.png` }); await p.evaluate(() => { game.stage.world.canvas.style.opacity = '0'; }); };
  const settle = async (p) => { await p.evaluate(() => Object.assign(game.stage.world.view, game.stage.world.goal)); await frames(p); };
  const frames = (p) => p.evaluate(() => new Promise((r) => { let n = 4; const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }));
  const idle = (p) => p.waitForFunction(() => !game.busy || game.state.result, null, { timeout: 40000, polling: 40 });
  const xy = (p, s) => p.evaluate((s) => game.stage.screenOf(s), s);
  const click = async (p, s) => { const [x, y] = await xy(p, s); await p.mouse.click(x, y); await frames(p); };
  const st = (p) => p.evaluate(() => { const s = game.state; return JSON.stringify([[...s.board], [...s.owner], [...s.level], [...s.cash], s.round, s.turn, s.phase]); });

  await Promise.all([(async () => { // --- one player: move, undo, buy, save, continue
    const p = await open(); await p.click('.rival[data-v="0"]'); await idle(p); await settle(p); const s0 = await st(p);
    await click(p, 9); ok('pawn is picked up', (await p.evaluate(() => game.sel)) === 9); await p.keyboard.press('Escape'); ok('escape puts it down', (await p.evaluate(() => game.sel)) === -1);
    { const [x, y] = await xy(p, 9), [x2, y2] = await xy(p, 17); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + x2) / 2, (y + y2) / 2, { steps: 4 }); await p.mouse.move(x2, y2, { steps: 4 }); await p.mouse.up(); }
    await p.waitForFunction(() => game.state.phase === 'deal' && !game.busy, null, { timeout: 9000 }).catch(() => ok('drag to move', false)); ok('drag moves the piece', (await p.evaluate(() => game.state.board[17])) === 1);
    await p.keyboard.press('u'); await p.waitForTimeout(150); ok('undo restores the position exactly', (await st(p)) === s0, await st(p));
    await click(p, 9); await click(p, 17); await p.waitForFunction(() => game.state.phase === 'deal' && !game.busy); ok('the square just landed on is offered', await p.evaluate(() => game.focus === 17 && /^Buy b3/.test(document.querySelector('.dock .what').textContent)), await p.textContent('.dock')); await click(p, 0); ok('a plain square says it is not for sale', /plain square/.test(await p.textContent('.toast')));
    const cash = await p.evaluate(() => game.state.cash[0]); await click(p, 17); await p.keyboard.press('b'); await p.waitForTimeout(60); await idle(p); ok('buying costs money and gives the deed', await p.evaluate((c) => game.state.owner[17] === 0 && game.state.cash[0] === c - 100 && game.state.phase === 'deal', cash), await st(p));
    ok('the bought lot is offered a cottage next', await p.evaluate(() => game.focus === 17 && /cottage/i.test(document.querySelector('.dock .what').textContent)), await p.textContent('.dock')); ok('the sale is announced', (await p.locator('.sold').count()) > 0);
    await p.keyboard.press('b'); await p.waitForTimeout(60); await idle(p); ok('and it can be built the same turn', await p.evaluate(() => game.state.level[17] === 1)); if (await p.evaluate(() => game.state.phase === 'deal' && game.state.turn === 0 && !game.busy)) await p.keyboard.press('e'); await p.waitForFunction(() => game.state.turn === 0 && !game.busy, null, { timeout: 20000 });
    for (const k of ['e', 'b', 'x', 'Enter', ' ']) await p.keyboard.press(k); ok('keys out of phase do nothing', (await p.evaluate(() => game.state.turn + game.state.phase)) === '0move');
    const s1 = await st(p); await p.evaluate(() => game.save()); await load(p); ok('Continue is offered', await p.isVisible('[data-a=continue]')); await p.click('[data-a=continue]'); await idle(p); await settle(p); ok('continue restores the position exactly', (await st(p)) === s1);
    await p.keyboard.press('u'); await p.waitForTimeout(200); await idle(p); ok('undo works after a reload', (await st(p)) !== s1 && (await p.evaluate(() => game.state.turn)) === 0);
    for (let i = 0; i < 12; i++) { await p.keyboard.press('u'); await frames(p); } ok('undo stops at the start', (await p.evaluate(() => game.state.round)) === 1);
    await settle(p); // undo while the rival is thinking must be ignored
    await click(p, 9); await click(p, 17); await p.waitForFunction(() => game.state.phase === 'deal' && !game.busy); await p.keyboard.press('e'); await p.keyboard.press('u'); await p.keyboard.press('u'); await p.waitForTimeout(300); await idle(p); await p.waitForFunction(() => !game.busy, null, { timeout: 20000 }); ok('undo during the rival turn leaves a sane game', (await p.evaluate(() => game.state.turn === 0 && game.stage.pieces.size === [...game.state.board].filter(Boolean).length)));
    // leave mid-think, start another game: the old answer must not land in the new one
    await click(p, 10); await click(p, 18); await p.waitForFunction(() => game.state.phase === 'deal' && !game.busy); await p.keyboard.press('e'); await p.evaluate(() => { game.title(); game.start('ai', game.persona); }); await p.waitForTimeout(1500); ok('a stale rival move never lands in a new game', await p.evaluate(() => game.state.round === 1 && game.state.turn === 0 && [...game.state.board].filter(Boolean).length === 32), await st(p));
    await p.close();
  })().catch((e) => ok('one-player script finished', false, e.message)), (async () => { // --- two players, both sides play by click, then resize
    const p = await open(); await p.click('[data-a=duo]'); await idle(p); const plan = [[9, 17], [51, 35], [10, 26], [52, 44]];
    for (const [a, c] of plan) { await p.waitForFunction(() => !game.busy && game.state.phase === 'move'); await settle(p); await frames(p); await click(p, a); await click(p, c); await p.waitForTimeout(200); const good = await p.evaluate(([a, c]) => !game.state.board[a] && !!game.state.board[c], [a, c]); ok(`two players: ${a} to ${c}`, good); if (!good) break; await p.waitForFunction(() => !game.busy); await p.keyboard.press('e'); }
    ok('two players: turn comes back round', (await p.evaluate(() => game.state.round)) === 3);
    for (const [n, w, h] of [['landscape', 844, 390], ['small', 360, 640], ['tablet', 820, 1180], ['wide', 1920, 800], ['laptop', 1366, 768]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(350); await settle(p);
      const fit = await p.evaluate(() => { let o = ''; for (const s of [0, 7, 56, 63]) { const [x, y] = game.stage.screenOf(s); if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) o += ` ${s}:${x | 0},${y | 0}`; } return { o, sw: document.documentElement.scrollWidth > innerWidth }; }); ok(`${n}: corners on screen, no sideways scroll`, !fit.o && !fit.sw, JSON.stringify(fit)); await shot(p, 'size-' + n); }
    await p.close();
  })().catch((e) => ok('two-player script finished', false, e.message)), (async () => { // --- bad saves, blocked storage, no worker, reduced motion
    for (const [n, o, init] of [['garbage save', {}, () => localStorage.setItem('rr.save', '{"mode":"ai","state":')], ['wrong-shape save', {}, () => localStorage.setItem('rr.save', '{"mode":"ai","persona":"nobody","state":{"board":[1]}}')], ['no storage', {}, () => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })], ['no worker', {}, () => { window.Worker = class { constructor() { throw new Error('no'); } }; }], ['reduced motion', { reducedMotion: 'reduce' }]]) {
      const p = await open(o, init); if (await p.isVisible('[data-a=continue]')) { await p.click('[data-a=continue]'); await p.waitForTimeout(300); ok(`${n}: continue`, await p.evaluate(() => !!game.state && game.state.board.length === 64)); await p.evaluate(() => game.title()); }
      await p.click('.rival[data-v="0"]'); if (await p.isVisible('.sheet .btn.go')) await p.click('.sheet .btn.go'); await idle(p); await settle(p); await frames(p); await click(p, 9); await click(p, 17); await p.waitForFunction(() => game.state.phase === 'deal' && !game.busy, null, { timeout: 8000 }).catch(() => {}); await p.keyboard.press('e'); await p.waitForFunction(() => game.state.round === 2 && !game.busy, null, { timeout: 15000 }).then(() => ok(`${n}: a full round plays`, true), async () => ok(`${n}: a full round plays`, false, await st(p))); await p.close();
    }
  })()]);
  console.log(bad ? `${bad} FAILED` : 'all passed'); await b.close();
})();
