// Checks the camera: zoom stays on the pointer, never zooms the page, survives pinches, resizes and undo, and never enters a piece.
// node e2e/zoom.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] ?? 'http://localhost:5173/';
let bad = 0; const ok = (n, good, more = '') => { console.log(good ? 'ok  ' : 'FAIL', n, good ? '' : more); if (!good) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o) => {
    const ctx = await b.newContext(o), p = await ctx.newPage(); p.on('pageerror', (e) => ok('no page error', false, e.message));
    await p.addInitScript(() => localStorage.setItem('rr.seen', 'true')); await p.goto(`${url}?q=low#test`); await p.waitForFunction(() => window.game && document.body.classList.contains('ready'), null, { timeout: 40000 });
    await p.evaluate(() => { game.stage.world.render = () => {}; game.stage.speed = 20; game.start('duo'); }); await p.waitForFunction(() => !game.busy); await land(p); return p;
  };
  const land = (p) => p.evaluate(() => new Promise((r) => { const w = game.stage.world, f = () => { const v = w.view, g = w.goal; if (Object.keys(g).every((k) => Math.abs(v[k] - g[k]) < 1e-3)) { Object.assign(v, g); w.update(0); w.camera.updateMatrixWorld(); r(); } else requestAnimationFrame(f); }; f(); }));
  const at = (p, s) => p.evaluate((s) => { game.stage.world.camera.updateMatrixWorld(); return game.stage.screenOf(s); }, s), goal = (p) => p.evaluate(() => ({ ...game.stage.world.goal })), scale = (p) => p.evaluate(() => visualViewport.scale);
  await Promise.all([(async () => {
    const p = await open({ viewport: { width: 1280, height: 800 } }), g0 = await goal(p);
    for (const s of [9, 28, 54, 3]) {
      await p.keyboard.press('c'); await land(p); const [x, y] = await at(p, s); await p.mouse.move(x, y); let worst = 0;
      for (let i = 0; i < 7; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(20); await land(p); const [x2, y2] = await at(p, s); worst = Math.max(worst, Math.hypot(x2 - x, y2 - y)); }
      ok(`square ${s} stays under the pointer while zooming in`, worst < 14, worst.toFixed(1) + 'px'); ok('and it did zoom', (await goal(p)).dist < g0.dist * 0.45, JSON.stringify(await goal(p)));
      for (let i = 0; i < 14; i++) await p.mouse.wheel(0, 100); await p.waitForTimeout(30); await land(p); const g = await goal(p);
      const seen = await p.evaluate(() => [0, 7, 56, 63].every((s) => { const [x, y] = game.stage.screenOf(s); return x > 0 && y > 0 && x < innerWidth && y < innerHeight; })); ok('zooming right out shows the whole board', seen, JSON.stringify(g));
    }
    await p.keyboard.press('c'); await land(p); const box = await p.locator('.ledger').boundingBox(), d0 = (await goal(p)).dist; await p.mouse.move(box.x + 40, box.y + 60); await p.mouse.wheel(0, -100); await p.waitForTimeout(30); ok('the wheel works over a panel', (await goal(p)).dist < d0);
    await p.keyboard.down('Control'); await p.mouse.wheel(0, -100); await p.waitForTimeout(80); await p.keyboard.up('Control'); ok('a trackpad pinch zooms the board, not the page', (await scale(p)) === 1 && (await p.evaluate(() => devicePixelRatio)) === 1);
    await land(p); const before = await goal(p); await p.setViewportSize({ width: 1240, height: 780 }); await p.waitForTimeout(80); ok('a resize keeps your view', Math.abs((await goal(p)).dist - before.dist) < 1e-6);
    await p.evaluate(() => game.playerMove({ from: 9, to: 17 })); await p.waitForFunction(() => !game.busy); await p.keyboard.press('u'); await p.waitForTimeout(60); ok('undo keeps your view', Math.abs((await goal(p)).dist - before.dist) < 1e-6);
    // Fly everywhere the controls allow and measure how near the camera comes to any piece.
    const low = await p.evaluate(() => { const w = game.stage.world, g = w.goal; let y = 1e9, far = 0; for (let i = 0; i < 400; i++) { g.yaw = i; g.pitch = 0.25 + (i % 7) * 0.2; w.zoom(i % 3 ? 0.6 : 1.7, (i * 97) % innerWidth, (i * 61) % innerHeight); Object.assign(w.view, g); w.update(0); y = Math.min(y, w.camera.position.y); far = Math.max(far, Math.hypot(g.x, g.z)); } return [y, far]; });
    ok('the camera never dips into the pieces', low[0] > 2, low.join()); ok('and never loses the board', low[1] < 7.5, low.join());
    await p.close();
  })(), (async () => {
    const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), cdp = await p.context().newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const g0 = await goal(p); await touch('touchStart', [[170, 400], [220, 400]]); await touch('touchMove', [[168, 400], [222, 400]]); await p.waitForTimeout(40); const g1 = await goal(p); ok('a small pinch is a small zoom', g1.dist < g0.dist && g1.dist > g0.dist * 0.85, `${g0.dist} ${g1.dist}`);
    for (let i = 1; i < 9; i++) await touch('touchMove', [[168 - i * 8, 400], [222 + i * 8, 400]]); await p.waitForTimeout(40); const g2 = await goal(p); ok('pinching out zooms in', g2.dist < g0.dist * 0.6, `${g0.dist} ${g2.dist}`);
    await touch('touchEnd', [[104, 400]]); for (let i = 1; i < 8; i++) await touch('touchMove', [[104 + i * 14, 400 + i * 9]]); await p.waitForTimeout(40); const g3 = await goal(p); ok('lifting one finger does not swing the board', g3.yaw === g2.yaw && g3.pitch === g2.pitch, JSON.stringify([g2, g3]));
    await touch('touchEnd', []); ok('and moves or picks nothing', (await p.evaluate(() => game.sel)) === -1); ok('the page itself is not zoomed', (await scale(p)) === 1);
    await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(80); ok('the address bar sliding away keeps your view', Math.abs((await goal(p)).dist - g3.dist) < 1e-6);
    await p.close();
  })()]);
  console.log(bad ? `${bad} FAILED` : 'all passed'); await b.close();
})();
