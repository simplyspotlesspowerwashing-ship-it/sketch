// Stills of set positions through the real UI. node e2e/scenes.cjs <outDir> <scene,scene> [w] [h] [quality] [dpr]
const { chromium } = require('playwright');
const [out, names, W = 1440, H = 860, q = 'high', dpr = 1] = process.argv.slice(2);
const SETUPS = {
  // round, turn, phase, [square, owner, level]..., pieces, cash
  start: {}, mid: { round: 9 }, saves: { round: 9 }, dusk: { round: 18 }, night: { round: 23 }, check: { round: 12, check: 1 }, monopoly: { round: 15, mono: 1 }, end: { round: 24, end: 1, richer: 1 }, win: { round: 20, end: 1, mate: 1 }, hire: { round: 10, hire: 1 }, close: { round: 12, cam: { yaw: 0.45, pitch: 0.42, dist: 6.5, x: 0.4, z: 0.9, y: 0.2 } }, closenight: { round: 22, cam: { yaw: 0.45, pitch: 0.42, dist: 6.5, x: 0.4, z: 0.9, y: 0.2 } }, side: { round: 17, cam: { yaw: -0.6, pitch: 0.3, dist: 15, x: 0, z: 0, y: 0.2 } }, knight: { round: 6, cam: { yaw: 0.35, pitch: 0.35, dist: 3.4, x: 1.9, z: 2.6, y: 0.4 } }, trees: { round: 9, cam: { yaw: 0.9, pitch: 0.35, dist: 5, x: 5, z: -3, y: 0.3 } }, shore: { round: 8, cam: { yaw: -0.9, pitch: 0.4, dist: 6, x: -5.2, z: 2.6, y: -0.3 } }, black: { round: 13, cam: { yaw: 0.35, pitch: 0.4, dist: 4.2, x: 0, z: -2.6, y: 0.4 } },
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: +dpr, hasTouch: +W < 720, isMobile: +W < 720 })).newPage();
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 300)));
  await p.addInitScript(() => localStorage.setItem('rr.seen', 'true'));
  await p.goto(`http://localhost:5173/?q=${q}#test`); await p.waitForFunction(() => window.game, null, { timeout: 40000 });
  await p.evaluate(() => { const w = game.stage.world, r = w.render.bind(w); window.__d = 0; w.render = (dt) => { if (__d > 0) { __d--; r(dt); } }; window.__sky = w.setTime.bind(w); w.setTime = (t) => { w.time = t; }; });
  for (const n of names.split(',')) {
    await p.evaluate(async ({ n, o }) => {
      if (n === 'title') { game.title(); game.stage.orbit = false; } else {
        const R = await import('/src/engine/rules.ts'), B = await import('/src/engine/board.ts');
        const s = R.newGame(4);
        if (n !== 'start') {
          const own = o.mono ? [[2, 0, 1], [3, 0, 2]].slice(0, 0) : [];
          void own;
          const set = (d, side, lv) => B.SETS[d].lots.forEach((l, i) => { s.owner[l] = side; s.level[l] = lv[i % lv.length]; });
          set(0, 0, [2, 3, 1, 2]); set(6, 1, [1, 2, 3, 1, 0]); set(5, 1, [0, 1]); B.SETS[2].lots.slice(0, 3).forEach((l, i) => { s.owner[l] = 0; s.level[l] = [2, 1, 3][i]; }); s.owner[24] = 0; s.level[24] = 2; s.owner[27] = 1; s.level[27] = 2; s.owner[26] = 1; s.level[26] = 1; s.owner[21] = 0; s.level[21] = 3; s.owner[12] = 0; s.owner[34] = 1; s.level[34] = 2;
          if (o.mono) set(3, 1, [1]), set(6, 1, [1]);
          s.board.fill(0); const P = { 0: 4, 1: 2, 3: 6, 6: 4, 8: 1, 10: 1, 12: 1, 16: 1, 23: 3, 19: 2, 42: -4, 45: -6, 47: -2, 48: -4, 36: -1, 38: -1, 40: -1, 33: -2, 30: -3, 25: -1 };
          if (o.check) { P[17] = -4; delete P[10]; } for (const k in P) s.board[k] = P[k];
          s.cash = [465, 380]; s.round = o.round; if (o.mono) for (const l of B.SETS[3].lots.concat(B.SETS[6].lots)) if (s.board[l] > 0) s.board[l] = 0;
          if (o.hire) s.phase = 'deal';
          if (o.end) { s.phase = 'over'; s.result = o.mate ? { winner: 0, by: 'checkmate' } : { winner: 0, by: 'midnight' }; }
        }
        game.start('ai', game.persona, { state: R.toJSON(s), log: ['<b>Penny Farthing</b> built townhouses on f4', '<b>Penny Farthing</b> knight to f5', '<b>You</b> bought c4, The Old Quay'], history: [], stats: { rent: [640, 410], taken: [3, 2] } });
        if (n === 'saves') game.choose(23); if (n === 'mid') game.choose(19); if (o.hire) { game.hiring = 4; game.draw(); }
      }
      if (o.cam) { document.querySelector('#ui').style.display = 'none'; document.querySelector('#tags').style.display = 'none'; Object.assign(game.stage.world.goal, o.cam); } else { document.querySelector('#ui').style.display = ''; document.querySelector('#tags').style.display = ''; }
      Object.assign(game.stage.world.view, game.stage.world.goal); game.stage.world.time = game.stage.timeGoal; document.body.classList.add('ready'); document.querySelector('#fade').style.display = 'none';
    }, { n, o: SETUPS[n] ?? {} });
    if (SETUPS[n]?.end) { await p.evaluate(() => { game.stage.speed = 6; }); await p.waitForSelector('.over', { timeout: 15000 }); await p.evaluate(() => { game.stage.speed = 1; Object.assign(game.stage.world.view, game.stage.world.goal); }); }
    await p.waitForTimeout(350);
    await p.evaluate(() => new Promise((r) => { __sky(game.stage.world.time, true); __d = 2; const f = () => (__d ? requestAnimationFrame(f) : r()); f(); }));
    await p.screenshot({ path: `${out}/${n}.png` });
  }
  await b.close();
})();
