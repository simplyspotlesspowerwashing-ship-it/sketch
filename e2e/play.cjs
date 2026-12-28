// Plays the game through the real page with real pointer events, the way a person would.
// VIEW=2d plays on the plain board.
// node e2e/play.cjs <outDir> [turns=6] [width=1440] [height=860] [persona=0] [quality=low] [every=1] [url]
const { chromium } = require('playwright');
const [out, turns = 6, W = 1440, H = 860, persona = 0, q = 'low', every = 1, url = 'http://localhost:5173/'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const touch = +W < 720;
  const ctx = await b.newContext({ viewport: { width: +W, height: +H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); let errors = 0;
  p.on('pageerror', (e) => { errors++; console.log('PAGE ERROR', e.message, (e.stack || '').slice(0, 300)); });
  p.on('console', (m) => { if (m.type() === 'error') { errors++; console.log('console', m.text().slice(0, 300)); } });
  // Software WebGL is slow, so frames are only drawn when a picture is wanted; everything else runs for real.
  const shot = async (n) => { await p.evaluate(() => new Promise((r) => { window.__draw = 2; game.stage.world.canvas.style.opacity = ''; requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))); })); await p.screenshot({ path: `${out}/${n}.png` }); await p.evaluate(() => { if (!game.stage.flat) game.stage.world.canvas.style.opacity = '0'; }); };
  await p.goto(`${url}?q=${q}${process.env.VIEW ? `&view=${process.env.VIEW}` : ''}#test`); await p.waitForFunction(() => window.game && document.body.classList.contains('ready'), null, { timeout: 40000 });
  await p.evaluate((sp) => { const w = game.stage.world, r = w.render?.bind(w) ?? (() => {}); w.render = (dt) => { if (window.__draw > 0) { window.__draw--; r(dt); } }; game.stage.speed = sp; if (!game.stage.flat) w.canvas.style.opacity = '0'; }, +(process.env.SPEED ?? 3));
  await p.waitForTimeout(100); await shot('00-title');
  await p.click(`.rival[data-v="${persona}"]`); await p.waitForSelector('.sheet'); await shot('01-help'); await p.click('.sheet .btn.go'); await p.waitForTimeout(1500);
  const click = async (s) => { const [x, y] = await p.evaluate((s) => { return window.game.stage.screenOf(s); }, s); if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
  const idle = () => p.waitForFunction(() => !game.busy || game.state.result, null, { timeout: 60000, polling: 40 });
  for (let t = 1; t <= +turns; t++) {
    await idle(); if (await p.evaluate(() => !!game.state.result)) break;
    const snap = t % +every === 0 || t === 1, id = String(t).padStart(2, '0');
    if (snap) { await p.waitForTimeout(300); await shot(`t${id}-a-move`); }
    // Use the strongest engine as the stand-in player, but act only through clicks.
    const think = () => p.evaluate(async () => { const keep = game.persona; const ps = (await import('/src/engine/ai.ts')).PERSONAS; const r = (await import('/src/engine/ai.ts')).chooseTurn(game.state, { ...ps[1], time: 200 }); game.persona = keep; return r; }).catch(() => null);
    let plan = await think();
    if (!plan) { console.log('no plan (built bundle?)'); break; }
    const lines = await p.evaluate(() => game.log.length);
    if (plan.move) { await click(plan.move.from); await p.waitForTimeout(60); if (snap) { await p.waitForTimeout(150); await shot(`t${id}-b-picked`); } const sel = await p.evaluate(() => game.sel); if (sel !== plan.move.from) console.log(`turn ${t}: click picked ${sel}, wanted ${plan.move.from}`); await click(plan.move.to); await p.waitForTimeout(120); if (await p.locator('.promo .btn').count()) { await p.click(`[data-a=promo][data-v="${plan.move.promo ?? 5}"]`); await p.waitForTimeout(120); } const moved = (await p.evaluate(() => game.log.length)) > lines; if (!moved) { console.log(`turn ${t}: click missed target ${plan.move.to}`); await p.evaluate((m) => game.playerMove(m), plan.move); } }
    await idle(); if (await p.evaluate(() => game.state.phase === 'card' && game.state.turn === 0)) { await p.waitForTimeout(900); console.log(`turn ${t}: card ${(await p.textContent('.chance h3'))} ${await p.textContent('.chance strong')}`); await shot(`t${id}-x-card`); await p.click('[data-a=confirm]'); await p.waitForTimeout(100); await idle(); if (await p.evaluate(() => !!game.state.result || game.state.turn !== 0)) continue; plan = await think(); if (!plan) break; }
    for (const x of plan.sales) { await idle(); if (await p.evaluate(() => game.state.phase !== 'debt')) break; if (process.env.DEBT) await shot(`t${id}-d-debt`); await click(x.at); await p.waitForTimeout(100); if (await p.evaluate((a) => game.focus !== a, x.at)) { console.log(`turn ${t}: sale click missed ${x.at}`); await p.evaluate((a) => { game.focus = a; game.draw(); }, x.at); } console.log(`turn ${t}: sold ${x.kind} ${x.at}`); await p.click('[data-a=confirm]'); await p.waitForTimeout(80); }
    await idle(); if (await p.evaluate(() => game.state.turn === 0 && game.state.phase === 'deal' && !game.busy)) {
      if (snap) { await p.waitForTimeout(250); await shot(`t${id}-c-deal`); }
      for (const deal of plan.deals) {
      await idle(); if (await p.evaluate(() => game.state.turn !== 0 || game.state.phase !== 'deal')) break;
      { await click(deal.at); await p.waitForTimeout(120); if (await p.evaluate((a) => game.focus !== a, deal.at)) { console.log(`turn ${t}: deal click missed ${deal.at}`); await p.evaluate((a) => { game.focus = a; game.draw(); }, deal.at); } await p.click('[data-a=confirm]'); if (snap) { await p.waitForTimeout(+(process.env.SPEED ?? 3) > 1 ? 180 : 650); await shot(`t${id}-e-${deal.kind}`); } }
      await p.waitForTimeout(80); }
      await idle(); if (await p.evaluate(() => game.state.turn === 0 && game.state.phase === 'deal' && !game.busy)) { if (snap) await shot(`t${id}-f-before-end`); await p.click('[data-a=end]'); }
    }
  }
  await idle(); await p.waitForTimeout(2600); await shot('99-end');
  console.log('round', await p.evaluate(() => game.state.round), JSON.stringify(await p.evaluate(() => game.state.result)), 'errors', errors);
  await b.close();
})();
