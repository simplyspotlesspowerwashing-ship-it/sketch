// Pictures of the 2D board in set-up positions. node e2e/flatshots.cjs <outDir> [width] [height] [names]
const { chromium } = require('playwright');
const [out, W = 1440, H = 860, names = 'title,start,mid,picked,deal,debt,card,over', url = 'http://localhost:5173/'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +W, height: +H } }); p.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  await p.addInitScript(() => localStorage.setItem('rr.seen', 'true')); await p.goto(`${url}?view=2d#test`); await p.waitForFunction(() => window.game && document.body.classList.contains('ready'));
  for (const n of names.split(',')) {
    await p.evaluate(async (n) => {
      const R = await import('/src/engine/rules.ts'), at = (q) => q.charCodeAt(0) - 97 + (+q[1] - 1) * 8, s = R.newGame(11); if (n === 'title') { game.title(); return; }
      const mv = (a, b) => { s.board[at(b)] = s.board[at(a)]; s.board[at(a)] = 0; };
      if (n !== 'start') {
        for (const m of 'e2e4 g1f3 f1c4 d2d3 b1c3 e7e5 b8c6 g8f6 f8c5 a7a6'.split(' ')) mv(m.slice(0, 2), m.slice(2)); s.round = 27; s.cash = [465, 380];
        const lots = { a3: [0, 1], a4: [0, 0], b3: [0, 3], c3: [0, 2], d3: [0, 2], e4: [0, 1], f3: [0, 0], g3: [0, 0], a5: [0, 1], c6: [1, 1], b5: [1, 0], e6: [1, 2], f6: [1, 2], g6: [1, 1], e5: [1, 0], g5: [1, 4], h5: [1, 4], h6: [1, 3], h4: [1, 1] };
        for (const k in lots) [s.owner[at(k)], s.level[at(k)]] = lots[k];
      }
      if (n === 'deal') { s.phase = 'deal'; s.landed = at('g4'); s.board[at('g4')] = 2; s.board[at('f3')] = 0; }
      if (n === 'debt') { s.phase = 'debt'; s.debt = 180; s.debtTo = 1; s.cash[0] = 0; s.landed = at('h5'); s.board[at('h5')] = 2; s.board[at('f3')] = 0; } if (n === 'card') { s.phase = 'card'; s.landed = at('c4'); }
      if (n === 'over') { s.phase = 'over'; s.result = { winner: 0, by: 'checkmate' }; }
      game.start('ai', game.persona, { state: R.toJSON(s), log: ['<b>You</b> pawn to e4', '<b>Penny Farthing</b> built a castle on g5, and more', '<b>Penny Farthing</b> knight to f6', '<b>You</b> bought g3, Rose Gardens'], history: [], stats: { rent: [120, 60], taken: [1, 0] } });
      if (n !== 'start') { game.lastMove = { from: at('f8'), to: at('c5') }; } if (n === 'picked') game.choose(at('c4')); else game.draw();
    }, n);
    await p.waitForTimeout(n === 'over' ? 1700 : 450); await p.screenshot({ path: `${out}/${W}-${n}.png` });
  }
  await b.close();
})();
