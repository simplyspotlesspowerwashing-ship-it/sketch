// Stills of set positions through the real UI. node e2e/scenes.cjs <outDir> <scene,scene> [w] [h] [quality] [dpr]
const { chromium } = require('playwright');
const [out, names, W = 1440, H = 860, q = 'high', dpr = 1] = process.argv.slice(2);
const SETUPS = {
  // round, turn, phase, [square, owner, level]..., pieces, cash
  start: {}, z1: { round: 9, zoom: ['c4', 0.55] }, z2: { round: 9, zoom: ['f5', 0.3] }, z3: { round: 9, zoom: ['g3', 0.2, 0.35] }, mid: { round: 9 }, saves: { round: 9 }, dusk: { round: 19 }, night: { round: 23 }, card: { round: 10, card: 11 }, card2: { round: 30, card: 3 }, tile: { round: 9, zoom: ['c4', 0.24, 0.45] }, tile1: { empty: 1, round: 9, zoom: ['c4', 0.2, 0.75] }, tile2: { empty: 1, round: 20, zoom: ['c4', 0.2, 0.75] }, debt: { round: 14, debt: 180 }, pieces: { round: 14, debt: 220, broke: 1 }, check: { round: 12, check: 1 }, bankrupt: { round: 30, end: 1 }, win: { round: 20, end: 1, mate: 1 }, deal: { round: 10, deal: 'g4' }, plain: { round: 10, deal: 'e2' }, close: { round: 12, cam: { yaw: 0.45, pitch: 0.42, dist: 6.5, x: 0.4, z: 0.9, y: 0.2 } }, closenight: { round: 23, cam: { yaw: 0.45, pitch: 0.42, dist: 6.5, x: 0.4, z: 0.9, y: 0.2 } }, side: { round: 17, cam: { yaw: -0.6, pitch: 0.3, dist: 15, x: 0, z: 0, y: 0.2 } }, knight: { round: 6, cam: { yaw: 0.35, pitch: 0.35, dist: 3.4, x: 1.9, z: 2.6, y: 0.4 } }, trees: { round: 9, cam: { yaw: 0.9, pitch: 0.35, dist: 5, x: 5, z: -3, y: 0.3 } }, shore: { round: 8, cam: { yaw: -0.9, pitch: 0.4, dist: 6, x: -5.2, z: 2.6, y: -0.3 } }, black: { round: 13, cam: { yaw: 0.35, pitch: 0.4, dist: 4.2, x: 0, z: -2.6, y: 0.4 } },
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
        const s = R.newGame(o.card ?? 5); let at;
        if (n !== 'start') {
          at = (n) => n.charCodeAt(0) - 97 + (+n[1] - 1) * 8; const lots = (list, side) => { for (const x of list.split(' ')) { s.owner[at(x)] = side; s.level[at(x)] = +(x[2] ?? 0); } };
          lots('b24 b34 c34 a42 a51 a62 e31 f3 g31 d41 c31 f41', 0); lots('g73 g63 h63 c61 b71 c7 d51 d6 h51 h4 e62 f61', 1); if (o.broke) s.owner.forEach((q, i) => { if (q === 0) { s.owner[i] = -1; s.level[i] = 0; } });
          s.board.fill(0); const P = { a1: 4, c1: 3, d1: 5, e1: 6, f1: 3, h1: 4, c4: 2, f3: 2, a2: 1, b3: 1, d3: 1, e4: 1, g2: 1, h2: 1, a8: -4, c8: -3, d8: -5, e8: -6, g4: -3, h8: -4, f6: -2, b6: -2, a7: -1, b7: -1, c5: -1, e6: -1, f7: -1, h7: -1 };
          if (o.check) { delete P.e4; delete P.e6; P.e3 = -4; } for (const k in P) s.board[at(k)] = P[k];
          s.cash = [465, 380]; s.round = o.round; if (o.card) { s.phase = 'card'; s.landed = at('c4'); } if (o.debt) { s.debtTo = 1; s.phase = 'debt'; s.debt = o.debt; s.cash[0] = 0; s.landed = at('g3'); }
          if (o.deal) { s.phase = 'deal'; s.landed = at(o.deal); s.board[at(o.deal)] = 2; s.board[at('f3')] = 0; }
          if (o.end) { s.phase = 'over'; s.result = o.mate ? { winner: 0, by: 'checkmate' } : { winner: 0, by: 'bankrupt' }; }
        }
        game.start('ai', game.persona, { state: R.toJSON(s), log: ['<b>Penny Farthing</b> built a mansion on g7', '<b>Penny Farthing</b> knight to f5', '<b>You</b> bought c4, The Old Quay'], history: [], stats: { rent: [640, 410], taken: [3, 2] } });
        if (n === 'saves') game.choose(at('c4')); if (n === 'mid') game.choose(at('c4'));
      }
      if (o.cam) { document.querySelector('#ui').style.display = 'none'; document.querySelector('#tags').style.display = 'none'; Object.assign(game.stage.world.goal, o.cam); } else { document.querySelector('#ui').style.display = ''; document.querySelector('#tags').style.display = ''; }
      if (o.zoom) { const w = game.stage.world, [q, f, pitch] = o.zoom; Object.assign(w.view, w.goal); w.update(0); w.camera.updateMatrixWorld(); const [x, y] = game.stage.screenOf(q.charCodeAt(0) - 97 + (+q[1] - 1) * 8); w.zoom(f, x, y); if (pitch) w.goal.pitch = pitch; }
      Object.assign(game.stage.world.view, game.stage.world.goal); game.stage.world.time = game.stage.timeGoal; document.body.classList.add('ready'); document.querySelector('#fade').style.display = 'none';
    }, { n, o: SETUPS[n] ?? {} });
    if (SETUPS[n]?.end) { await p.evaluate(() => { game.stage.speed = 6; }); await p.waitForSelector('.over', { timeout: 15000 }); await p.evaluate(() => { game.stage.speed = 1; Object.assign(game.stage.world.view, game.stage.world.goal); }); }
    await p.waitForTimeout(350);
    await p.evaluate(() => new Promise((r) => { __sky(game.stage.world.time, true); __d = 2; const f = () => (__d ? requestAnimationFrame(f) : r()); f(); }));
    await p.screenshot({ path: `${out}/${n}.png` });
  }
  await b.close();
})();
