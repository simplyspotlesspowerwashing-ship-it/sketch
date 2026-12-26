// Consecutive frames at a fixed 1/30 s step, for spotting flicker and odd motion.
// node e2e/frames.cjs <outDir> <idle|orbit|move|leap|take|buy|build|dusk> [frames=12] [w=960] [h=600] [quality=high] [every=1]
const { chromium } = require('playwright');
const [out, what, n = 12, W = 960, H = 600, q = 'high', every = 1] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: +W, height: +H } })).newPage(); p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await p.addInitScript(() => localStorage.setItem('rr.seen', 'true'));
  await p.goto(`http://localhost:5173/?q=${q}#test`); await p.waitForFunction(() => window.game, null, { timeout: 40000 });
  await p.evaluate(async (what) => {
    const st = game.stage; window.__step = st.step.bind(st); st.step = () => {};
    const R = await import('/src/engine/rules.ts'), B = await import('/src/engine/board.ts'), s = R.newGame(4);
    B.SETS[0].lots.forEach((l, i) => { s.owner[l] = 0; s.level[l] = [2, 1, 3, 2][i % 4]; }); B.SETS[6].lots.forEach((l, i) => { s.owner[l] = 1; s.level[l] = [1, 2, 3, 1, 0, 2][i]; });
    s.board[36] = -1; s.board[18] = 5; s.board[21] = 2; s.owner[20] = -1; s.cash = [900, 900]; s.round = what === 'dusk' ? 18 : 8;
    game.start('ai', game.persona, { state: R.toJSON(s), log: [], history: [], stats: { rent: [0, 0], taken: [0, 0] } });
    document.querySelector('#ui').style.display = document.querySelector('#fade').style.display = 'none'; document.body.classList.add('ready');
    const w = st.world; if (what !== 'orbit') Object.assign(w.goal, { dist: 7.5, x: 0.2, z: 0.3, y: 0.2, pitch: 0.6, yaw: 0.35 }); Object.assign(w.view, w.goal); w.setTime(st.timeGoal, true);
    __step(1 / 30); __step(1 / 30);
    if (what === 'move') void st.move(18, 45, 0, () => {}); if (what === 'take') void st.move(18, 36, 0, () => {});
    if (what === 'leap') void st.move(21, 36, 0, () => {});
    if (what === 'buy') { s.owner[20] = 0; st.syncLots(s, true); void st.claimed(20, 0); } if (what === 'build') { s.owner[20] = 0; s.level[20] = 2; st.syncLots(s, true); st.built(20); } if (what === 'dusk') st.setTime(0.93); if (what === 'orbit') st.orbit = true;
  }, what);
  for (let i = 0; i < +n; i++) { await p.evaluate(async (k) => { for (let j = 0; j < k; j++) { __step(1 / 30); await 0; await 0; } }, +every); await p.screenshot({ path: `${out}/${what}-${String(i).padStart(2, '0')}.png` }); }
  await b.close();
})();
