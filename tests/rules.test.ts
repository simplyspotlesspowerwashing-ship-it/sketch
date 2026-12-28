import { describe, expect, it } from 'vitest';
import { CHANCE, STEP, RESALE, isChance, DISTRICTS, SETS, SQUARES, N, districtOf, isLot, sq, row, KING, PAWN, ROOK, QUEEN, KNIGHT, BISHOP, PIECE_WORTH, START_CASH, QUIET_LIMIT, TOP, priceOf, buildCost, baseRent } from '../src/engine/board.ts';
import {
  newGame, clone, legalMoves, movesFrom, playMove, pseudoTargets, rentFor, attacked, makeMove, makeDeal, endTurn, possibleDeals, canAfford, legalDeals, setOwner, forSale, makeSale, possibleSales,
  inCheck, kingSquare, buildBlock, giftSquare, topCard, cardEffect, drawCard, toJSON, fromJSON, rng,
} from '../src/engine/rules.ts';
import type { State } from '../src/engine/rules.ts';
import { DECK, cardMoney, cardText, estate, stakes } from '../src/engine/cards.ts';
import { chooseTurn, takeTurn, anyTurn, PERSONAS } from '../src/engine/ai.ts';

const empty = (): State => {
  const s = newGame(1);
  s.board.fill(0);
  s.board[sq(0, 0)] = KING; s.board[sq(7, 7)] = -KING;
  return s;
};
const own = (s: State, d: number, side: 0 | 1) => SETS[d].lots.forEach((l) => (s.owner[l] = side));

describe('board', () => {
  it('has 10 colour sets of 3 touching squares, never where a piece starts, and fair to both sides', () => {
    expect(SETS).toHaveLength(10);
    for (const d of SETS) {
      expect(d.lots).toHaveLength(3);
      const near = (a: number, b: number) => Math.abs((a % N) - (b % N)) + Math.abs(row(a) - row(b)) === 1;
      expect(d.lots.filter((a) => d.lots.some((b) => near(a, b)))).toHaveLength(3);
    }
    newGame().board.forEach((p, s) => { if (p) { expect(isLot(s)).toBe(false); expect(isChance(s)).toBe(false); } else expect(isLot(s) || isChance(s)).toBe(true); });
    expect(CHANCE.map((s) => 'abcdefgh'[s % N] + (row(s) + 1)).sort()).toEqual(['c4', 'f5']); for (const s of CHANCE) expect(priceOf(s)).toBe(0);
    for (let s = 0; s < SQUARES; s++) {
      const a = districtOf[s], b = districtOf[SQUARES - 1 - s];
      expect(a < 0).toBe(b < 0);
      if (a >= 0) { expect(a).not.toBe(b); expect(DISTRICTS[a].price).toBe(DISTRICTS[b].price); }
    }
  });
  it('starts with a full chess army', () => {
    const s = newGame(), n = (p: number) => [...s.board].filter((q) => q === p).length;
    for (const k of [1, -1]) expect([PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING].map((p) => n(p * k))).toEqual([8, 2, 2, 2, 1, 1]);
    expect(s.board.indexOf(KING) % N).toBe(s.board.indexOf(-KING) % N);
  });
});

const at = (n: string) => n.charCodeAt(0) - 97 + (+n[1] - 1) * N, uci = (m: string) => ({ from: at(m), to: at(m.slice(2)) });
/** A position from standard chess notation. */
const fen = (f: string): State => {
  const [b, turn, rights, ep] = f.split(' '), s = newGame(1); s.board.fill(0); b.split('/').forEach((line, i) => { let c = 0; for (const ch of line) if (+ch) c += +ch; else { const p = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1; s.board[sq(c++, 7 - i)] = ch === ch.toLowerCase() ? -p : p; } });
  s.turn = turn === 'w' ? 0 : 1; s.castle = [...'KQkq'].reduce((n, c, i) => n + (rights.includes(c) ? 1 << i : 0), 0); s.ep = ep === '-' ? -1 : at(ep); return s;
};
const lines = (s: State, depth: number): number => { const l = legalMoves(s); if (depth === 1) return l.length; let n = 0; for (const m of l) { const t = clone(s); playMove(t, m); t.turn = t.turn ? 0 : 1; t.debt = 0; n += lines(t, depth - 1); } return n; };

describe('all the rules of chess', () => {
  // Published move counts for positions chosen to catch mistakes in castling, en passant, promotion, pins and checks.
  const known: [string, string, number[]][] = [
    ['castling both ways, pins and en passant', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', [48, 2039, 97862]],
    ['en passant that would uncover the king', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', [14, 191, 2812, 43238]],
    ['promotion and castling through check', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', [6, 264, 9467]],
    ['promotion with capture', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', [44, 1486, 62379]],
  ];
  for (const [name, f, counts] of known) it(name, () => { expect(counts.map((_, i) => lines(fen(f), i + 1))).toEqual(counts); }, 30000);
  it('castling moves the rook too, and is lost once the king or that rook has moved, been taken or been sold', () => {
    const s = fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -'), can = (q: State) => movesFrom(q, at('e1')).filter((m) => Math.abs(m.to - at('e1')) === 2 && !m.blocked).map((m) => m.to).sort();
    expect(can(s)).toEqual([at('c1'), at('g1')]); const k = clone(s); expect(playMove(k, uci('e1g1')).rook).toEqual([at('h1'), at('f1')]); expect([k.board[at('g1')], k.board[at('f1')], k.board[at('h1')], k.board[at('e1')]]).toEqual([KING, ROOK, 0, 0]);
    const q = clone(s); playMove(q, uci('e1c1')); expect([q.board[at('c1')], q.board[at('d1')], q.board[at('a1')]]).toEqual([KING, ROOK, 0]);
    const back = clone(s); playMove(back, uci('h1h2')); playMove(back, uci('h2h1')); expect(can(back)).toEqual([at('c1')]);
    const sold = clone(s); sold.phase = 'debt'; sold.debt = 10; sold.landed = at('c1'); makeSale(sold, possibleSales(sold).find((x) => x.at === at('a1'))!); sold.board[at('a1')] = ROOK; expect(can(sold)).toEqual([at('g1')]);
    const old = toJSON(s) as Partial<ReturnType<typeof toJSON>>; delete old.castle; delete old.ep; delete old.seen; expect(can(fromJSON(old as ReturnType<typeof toJSON>))).toEqual([at('c1'), at('g1')]);
  });
  it('en passant takes the pawn beside, pays for it, charges rent where it lands, and lasts one turn', () => {
    const s = newGame(1); s.board.fill(0); for (const [n, p] of [['e1', KING], ['e8', -KING], ['b5', PAWN], ['a7', -PAWN], ['h7', -PAWN], ['h2', PAWN]] as [string, number][]) s.board[at(n)] = p; s.turn = 1; s.owner[at('a6')] = 1; const c = s.cash[0];
    makeMove(s, uci('a7a5')); expect(s.ep).toBe(at('a6')); if (s.phase === 'deal') endTurn(s); const later = clone(s), r = makeMove(s, uci('b5a6')); expect([r.captured, r.victim, s.board[at('a5')], s.board[at('a6')]]).toEqual([-PAWN, at('a5'), 0, PAWN]); expect(s.cash[0]).toBe(c + PIECE_WORTH[PAWN] - baseRent(at('a6'), 0));
    playMove(later, uci('h2h3')); playMove(later, uci('h7h6')); expect(later.ep).toBe(-1); expect(pseudoTargets(later, at('b5'))).toEqual([at('b6')]);
  });
  it('a pawn becomes whatever is chosen', () => { for (const promo of [QUEEN, ROOK, BISHOP, KNIGHT]) { const s = fen('4k3/8/8/8/8/8/p7/4K3 b - -'); playMove(s, { ...uci('a2a1'), promo }); expect(s.board[0]).toBe(-promo); } });
  it('every rival castles, takes and promotes without breaking a rule', () => { let castled = 0; for (let g = 0; g < 6; g++) { const s = newGame(g + 50), rand = rng(g); while (!s.result && s.round < 60) takeTurn(s, { ...PERSONAS[g % PERSONAS.length], time: 8 }, rand, (w, x) => { if (w === 'move' && x.rook) castled++; }); for (const q of [0, 1] as const) expect(kingSquare(s, q)).toBeGreaterThanOrEqual(0); } expect(castled).toBeGreaterThan(0); }, 60000);
});

describe('movement', () => {
  it('is ordinary chess: the known number of legal lines, whatever is built', () => {
    const count = (s: State, depth: number): number => { let n = 0; for (const m of legalMoves(s)) { if (depth === 1) { n++; continue; } const t = clone(s); playMove(t, m); t.turn = t.turn ? 0 : 1; t.debt = 0; n += count(t, depth - 1); } return n; };
    for (const built of [false, true]) { const s = newGame(1); if (built) for (let i = 0; i < SQUARES; i++) if (isLot(i)) { s.owner[i] = i % 2; s.level[i] = 1 + (i % TOP); } expect([1, 2, 3, 4].map((d) => count(s, d))).toEqual([20, 400, 8902, 197281]); }
  }, 30000);
  it('lets every piece pass any building', () => {
    const s = empty(), r = sq(0, 3); s.board[r] = ROOK;
    for (const o of [0, 1]) { s.owner[sq(3, 3)] = o; s.level[sq(3, 3)] = 1; expect(pseudoTargets(s, r)).toContain(sq(6, 3)); }
  });
  it('charges rent from cash first and turns the rest into a debt', () => {
    const at = sq(4, 2), go = (cash: number, level = 2) => { const s = empty(); s.board[sq(1, 2)] = ROOK; s.owner[at] = 1; s.level[at] = level; s.cash = [cash, 100]; const toll = movesFrom(s, sq(1, 2)).find((m) => m.to === at)!.toll; makeMove(s, { from: sq(1, 2), to: at }); return { s, toll }; };
    const rent = baseRent(at, 2);
    let r = go(rent); expect(r.toll).toBe('cash'); expect(r.s.cash).toEqual([0, 100 + rent]); expect(r.s.phase).toBe('deal');
    r = go(rent - 1); expect(r.toll).toBe('sell'); expect(r.s.cash).toEqual([0, 99 + rent]); expect(r.s.debt).toBe(1); expect(r.s.phase).toBe('debt'); expect(() => endTurn(r.s)).toThrow();
    r = go(0, 4); expect(baseRent(at, 4)).toBeGreaterThan(PIECE_WORTH[ROOK] * RESALE); expect(r.toll).toBe('ruin');
  });
  it('a poor rival still gives check', () => {
    const s = empty(); s.board[sq(0, 0)] = 0; s.board[sq(4, 2)] = KING; s.board[sq(4, 5)] = -ROOK; s.owner[sq(4, 2)] = 0; s.level[sq(4, 2)] = 2; s.cash = [0, 0];
    expect(inCheck(s, 0)).toBe(true);
  });
  it('attack detection agrees with move generation in random positions', () => {
    const rand = rng(9);
    for (let g = 0; g < 30; g++) {
      const s = newGame();
      for (let i = 0; i < 40 && !s.result; i++) {
        const ms = legalMoves(s);
        if (s.phase === 'move') makeMove(s, ms[(rand() * ms.length) | 0]);
        if ((s.phase as string) === 'card') drawCard(s);
        while (s.debt && !s.result) { const x = possibleSales(s); makeSale(s, x[(rand() * x.length) | 0]); }
        if (s.result) break;
        const ds = possibleDeals(s).filter((d) => canAfford(s, d));
        if (ds.length && rand() < 0.9) makeDeal(s, ds[(rand() * ds.length) | 0]); endTurn(s);
        for (const by of [0, 1] as const) {
          for (let t = 0; t < SQUARES; t++) {
            if (!s.board[t] || (s.board[t] > 0 ? 0 : 1) === by) continue;
            let hit = false;
            for (let f = 0; f < SQUARES; f++) {
              if (s.board[f] && (s.board[f] > 0 ? 0 : 1) === by && pseudoTargets(s, f).includes(t)) hit = true;
            }
            expect(attacked(s, t, by)).toBe(hit);
          }
          expect(s.cash[by]).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
  it('promotes on the far rank', () => {
    const s = empty();
    s.board[sq(2, 6)] = PAWN;
    expect(makeMove(s, { from: sq(2, 6), to: sq(2, 7) }).promoted).toBe(true);
    expect(s.board[sq(2, 7)]).toBe(QUEEN);
  });
  it('gives pawns a double first step that only a piece can block', () => {
    const s = newGame(), a = sq(1, 1), to = () => pseudoTargets(s, a).sort((x, y) => x - y);
    expect(to()).toEqual([sq(1, 2), sq(1, 3)]);
    s.owner[sq(1, 2)] = 1; s.level[sq(1, 2)] = 1; expect(to()).toEqual([sq(1, 2), sq(1, 3)]);
    s.board[sq(1, 2)] = -KNIGHT; expect(to()).toEqual([]);
    s.board[sq(1, 2)] = 0; s.board[sq(1, 3)] = -KNIGHT; expect(to()).toEqual([sq(1, 2)]);
    expect(pseudoTargets(s, sq(5, 6)).sort((x, y) => x - y)).toEqual([sq(5, 4), sq(5, 5)]);
  });
});

describe('property', () => {
  const land = (s: State, at: number, piece = KNIGHT) => { s.board[at] = piece; s.landed = at; s.phase = 'deal'; };
  it('pays nothing for simply playing: money moves only by rent, captures and spending', () => {
    const s = newGame(); own(s, 0, 0); own(s, 6, 1); const was = [...s.cash]; s.phase = 'deal'; endTurn(s); s.phase = 'deal'; endTurn(s); expect(s.cash).toEqual(was);
  });
  it('pays the captor what the piece is worth', () => {
    for (const p of [PAWN, KNIGHT, BISHOP, ROOK, QUEEN]) { const s = empty(); s.board[sq(1, 1)] = ROOK; s.board[sq(1, 6)] = -p; const r = makeMove(s, { from: sq(1, 1), to: sq(1, 6) }); expect(r.prize).toBe(PIECE_WORTH[p]); expect(s.cash).toEqual([START_CASH[0] + PIECE_WORTH[p], START_CASH[1]]); }
  });
  it('sells only the coloured square just landed on', () => {
    const s = empty(), a = SETS[0].lots[0], b = SETS[1].lots[0]; s.board[b] = ROOK; land(s, a);
    expect(legalDeals(s)).toEqual([{ kind: 'buy', at: a, cost: priceOf(a) }]); expect(() => makeDeal(s, { kind: 'buy', at: b, cost: priceOf(b) })).toThrow();
    makeDeal(s, legalDeals(s)[0]); expect(s.owner[a]).toBe(0); expect(legalDeals(s)).toEqual([]);
    endTurn(s); expect(s.landed).toBe(-1); expect(forSale(s)).toBe(-1);
    for (let i = 0; i < SQUARES; i++) if (!isLot(i)) { const q = empty(); land(q, i); expect(possibleDeals(q)).toEqual([]); }
  });
  it('keeps a cottage from a save made under the old rule, and can sell it', () => {
    const s = empty(), a = SETS[0].lots[0]; s.owner[a] = 0; s.level[a] = 1; expect(buildBlock(s, a, 0)).toBe('set'); s.phase = 'debt'; s.debt = 5; s.landed = 0; s.board[0] = KING;
    expect(possibleSales(s)).toEqual([{ kind: 'building', at: a, gain: buildCost(a, 1) * RESALE }]); makeSale(s, possibleSales(s)[0]); expect(s.level[a]).toBe(0); expect(s.owner[a]).toBe(0);
  });
  it('needs the full colour set to build at all, builds evenly, and stops at a castle, on every set', () => {
    for (const d of SETS) {
      const s = empty(), [a, b, c] = d.lots; s.phase = 'deal'; s.cash = [99999, 0]; s.owner[a] = s.owner[b] = 0;
      const build = (l: number) => makeDeal(s, legalDeals(s).find((q) => q.kind === 'build' && q.at === l)!);
      for (const o of [-1, 1]) { s.owner[c] = o; for (const q of [a, b]) { expect(buildBlock(s, q, 0)).toBe('set'); expect(() => build(q)).toThrow(); } expect(giftSquare(s, 0)).toBe(-1); }
      s.owner[c] = 0; expect(setOwner(s, d.id)).toBe(0); build(a); expect(s.level[a]).toBe(1);
      expect(buildBlock(s, a, 0)).toBe('even'); expect(() => build(a)).toThrow(); build(b); expect(buildBlock(s, a, 0)).toBe('even'); build(c); expect(buildBlock(s, a, 0)).toBe(null);
      for (let l = 2; l <= TOP; l++) for (const q of [c, a, b]) { build(q); expect(Math.max(...d.lots.map((x) => s.level[x])) - Math.min(...d.lots.map((x) => s.level[x]))).toBeLessThanOrEqual(1); }
      for (const q of d.lots) { expect(s.level[q]).toBe(4); expect(buildBlock(s, q, 0)).toBe('max'); }
    }
  });
  it('raises rent with every building and never charges the owner', () => {
    for (const d of SETS) { const s = empty(), a = d.lots[0]; s.owner[a] = 0; let last = 0; for (let l = 0; l <= TOP; l++) { s.level[a] = l; const r = rentFor(s, a, 1); expect(r).toBeGreaterThan(last); last = r; expect(rentFor(s, a, 0)).toBe(0); } }
  });
  it('takes rent and pays the prize when a capture lands on rival land', () => {
    const s = empty(), a = SETS[3].lots[0]; s.owner[a] = 1; s.board[a] = -KNIGHT; s.board[a - N] = ROOK; const rent = rentFor(s, a, 0);
    makeMove(s, { from: a - N, to: a }); expect(s.cash).toEqual([START_CASH[0] - rent + PIECE_WORTH[KNIGHT], START_CASH[1] + rent]); expect(s.owner[a]).toBe(1);
  });
  describe('selling up', () => {
    const owe = (debt: number) => { const s = empty(); s.phase = 'debt'; s.debt = debt; s.debtTo = 1; s.landed = sq(0, 0); s.cash = [0, 0]; return s; };
    it('sells tallest first in a set, buildings before land, and property before pieces', () => {
      const s = owe(5000), [a, b, c] = SETS[3].lots; own(s, 3, 0); s.level[a] = 2; s.level[b] = s.level[c] = 1; s.board[sq(0, 1)] = PAWN;
      expect(possibleSales(s)).toEqual([{ kind: 'building', at: a, gain: buildCost(a, 2) / 2 }]);
      makeSale(s, possibleSales(s)[0]); expect(possibleSales(s).map((x) => x.at).sort((x, y) => x - y)).toEqual([a, b, c].sort((x, y) => x - y));
      expect(() => makeSale(s, { kind: 'square', at: a, gain: priceOf(a) / 2 })).toThrow(); expect(() => makeSale(s, { kind: 'piece', at: sq(0, 1), gain: 25 })).toThrow();
      for (let i = 0; i < 3; i++) makeSale(s, possibleSales(s)[0]); expect(possibleSales(s).every((x) => x.kind === 'square')).toBe(true);
      for (let i = 0; i < 3; i++) makeSale(s, possibleSales(s)[0]); expect([a, b, c].map((l) => s.owner[l])).toEqual([-1, -1, -1]);
      expect(possibleSales(s)).toEqual([{ kind: 'piece', at: sq(0, 1), gain: PIECE_WORTH[PAWN] * RESALE }]);
    });
    it('pays the creditor, gives change, and lets the turn go on', () => {
      const s = owe(60); s.board[sq(3, 1)] = KNIGHT; makeSale(s, possibleSales(s)[0]); expect(s.cash).toEqual([15, 60]); expect(s.debt).toBe(0); expect(s.phase).toBe('deal'); s.board[sq(5, 5)] = PAWN; endTurn(s); expect(s.result).toBe(null);
    });
    it('never sells the king, or a piece shielding it', () => {
      const s = owe(9999); s.board[sq(0, 3)] = QUEEN; s.board[sq(0, 6)] = -ROOK; s.board[sq(2, 1)] = PAWN; expect(possibleSales(s).map((x) => x.at)).toEqual([sq(2, 1)]);
      makeSale(s, possibleSales(s)[0]); expect(s.result).toEqual({ winner: 1, by: 'bankrupt' });
    });
    it('money is never created or lost by rent and sales', () => {
      const s = owe(300), total = () => s.cash[0] + s.cash[1]; own(s, 3, 0); s.board[sq(3, 1)] = ROOK; while (s.phase === 'debt') { const x = possibleSales(s)[0], was = total(); makeSale(s, x); expect(total()).toBe(was + x.gain); } expect(s.cash[1]).toBe(300);
    });
  });
  it('whole games between rivals: every step keeps the rules', () => {
    for (let g = 0; g < 4; g++) {
      const s = newGame(g), rand = rng(g + 3); let was = clone(s), drawn = 0;
      const sum = (q: State) => q.cash[0] + q.cash[1];
      while (!s.result && s.round < 120) {
        was = clone(s);
        takeTurn(s, { ...PERSONAS[0], time: 5 }, rand, (what, x) => {
          const gone = s.owner.reduce((n, o, i) => n + (was.owner[i] >= 0 && o !== was.owner[i] ? 1 : 0), 0);
          expect(gone).toBe(what === 'sale' && x.kind === 'square' ? 1 : 0);
          if (what === 'move') expect(sum(s)).toBe(sum(was) + x.prize); else if (what === 'deal') expect(sum(s)).toBe(sum(was) - x.cost);
          if (what === 'card') { drawn++; expect(s.board).toEqual(was.board); expect(s.drawn).toBe(was.drawn + 1); }
          expect(Math.min(...s.cash, s.debt, s.due)).toBeGreaterThanOrEqual(0); if (s.debt) expect(s.cash[s.turn]).toBe(0);
          for (const d of SETS) if (setOwner(s, d.id) >= 0 && setOwner(was, d.id) === setOwner(s, d.id)) { const l = d.lots.map((q) => s.level[q]), k = d.lots.map((q) => was.level[q]), gap = (v: number[]) => Math.max(...v) - Math.min(...v); expect(gap(l)).toBeLessThanOrEqual(Math.max(1, gap(k))); }
          was = clone(s);
        });
      }
      expect(drawn).toBe(s.drawn);
    }
  }, 60000);
});

describe('chance', () => {
  const spot = CHANCE[0];
  /** A position waiting on the given card, with some property on both sides. */
  const ready = (title: string, o: { cash?: [number, number]; round?: number; lots?: [number, 0 | 1, number][] } = {}): State => {
    const i = DECK.findIndex((c) => c.title === title); expect(i, title).toBeGreaterThanOrEqual(0);
    for (let seed = 0; ; seed++) {
      const s = empty(); s.seed = seed; if (topCard(s) !== DECK[i]) continue;
      s.board[spot] = KNIGHT; s.landed = spot; s.phase = 'card'; s.cash = [...(o.cash ?? [1000, 1000])]; s.round = o.round ?? 1; for (const [l, side, level] of o.lots ?? []) { s.owner[l] = side; s.level[l] = level; }
      return s;
    }
  };
  const [a, b, c] = SETS[3].lots, [x, y, z] = SETS[7].lots;
  const lots: [number, 0 | 1, number][] = [[a, 0, 4], [b, 0, 3], [c, 0, 3], [x, 1, 2], [y, 1, 1], [z, 1, 1], [SETS[0].lots[0], 0, 0]];

  it('draws on all three squares, before anything else, and nowhere else', () => {
    for (let at = 0; at < SQUARES; at++) {
      if (at === 0 || at === 63) continue; const s = empty(), from = at % N > 0 ? at - 1 : at + 1; if (from === 0 || from === 63) continue; s.board[from] = ROOK; makeMove(s, { from, to: at }); expect(s.phase === 'card').toBe(isChance(at));
      if (isChance(at)) { expect(() => endTurn(s)).toThrow(); expect(legalDeals(s).filter((d) => d.kind === 'buy')).toEqual([]); drawCard(s); expect(s.phase).toBe('deal'); expect(() => drawCard(s)).toThrow(); }
    }
  });
  it('a capture on Chance pays its prize and still draws', () => {
    const s = empty(); s.board[spot] = -KNIGHT; s.board[spot + 1] = ROOK; makeMove(s, { from: spot + 1, to: spot }); expect(s.cash[0]).toBe(START_CASH[0] + PIECE_WORTH[KNIGHT]); expect(s.phase).toBe('card');
  });
  it('deals each card once per shuffle, in an order fixed by the game', () => {
    const s = newGame(77), order: string[] = []; for (; s.drawn < 32; s.drawn++) order.push(topCard(s).title);
    expect(new Set(order.slice(0, 16)).size).toBe(16); expect(new Set(order.slice(16)).size).toBe(16); expect(order.slice(0, 16)).not.toEqual(order.slice(16));
    const again = fromJSON(JSON.parse(JSON.stringify(toJSON(newGame(77))))); expect(topCard(again).title).toBe(order[0]);
    const first = DECK.map(() => 0); for (let seed = 0; seed < 4800; seed++) { const g = newGame(seed); first[DECK.indexOf(topCard(g))]++; } for (const n of first) { expect(n).toBeGreaterThan(220); expect(n).toBeLessThan(380); }
  });
  it('every card does what it says', () => {
    // Drawer: castle + two mansions + bare land = 4 squares, 3 buildings, 10 levels. Rival: 3 squares, 3 buildings, 4 levels.
    const want: Record<string, [number, number]> = { 'Ship comes in': [200, 0], 'Bank error': [150, 0], 'Regatta prize': [100, 0], 'Old bond': [50, 0], 'Street fair': [60, 0], 'Friendly builder': [0, 0], 'Won the wager': [200, -200], 'Boundary claim': [150, -150], 'Income tax': [-200, 0], 'Runaway carriage': [-50, 0], 'Lost the lawsuit': [-100, 100], 'Street repairs': [-150, 0], 'Town rates': [-400, -160], 'Window tax': [-250, -100], 'Land tax': [-100, -75], 'Storm damage': [0, 0] };
    expect(Object.keys(want).sort()).toEqual(DECK.map((d) => d.title).sort());
    for (const [title, [p, q]] of Object.entries(want)) for (const round of [1, STEP, STEP + 1, STEP * 2 + 1]) {
      const k = stakes(round), s = ready(title, { lots, round, cash: [5000, 5000] }); expect(k).toBe(round <= STEP ? 1 : round <= STEP * 2 ? 2 : 3); drawCard(s); expect([title, ...s.cash]).toEqual([title, 5000 + p * k, 5000 + q * k]); expect(s.phase).toBe('deal'); expect(s.quiet).toBe(0);
    }
  });
  it('prints the amounts it charges', () => {
    for (const d of DECK) for (const k of [1, 2, 3]) {
      const nums = [...cardText(d, k).matchAll(/\$([\d,]+)/g)].map((m) => +m[1].replace(',', '')), e = d.do, exp = 'n' in e ? [Math.abs(e.n) * k] : e.kind === 'repairs' ? [e.each * k, e.castle * k] : [];
      expect(nums).toEqual(exp); expect(cardText(d, k)).not.toMatch(/[{}]/);
    }
  });
  it('the free building and the storm keep a set even', () => {
    let s = ready('Friendly builder', { lots }); expect(cardEffect(s).at).toBe(b); drawCard(s); expect([a, b, c].map((l) => s.level[l])).toEqual([4, 4, 3]);
    s = ready('Storm damage', { lots }); expect(cardEffect(s).at).toBe(a); drawCard(s); expect([a, b, c].map((l) => s.level[l])).toEqual([3, 3, 3]);
    for (const t of ['Friendly builder', 'Storm damage']) { s = ready(t); expect(cardEffect(s).at).toBe(-1); const was = [...s.level]; drawCard(s); expect([...s.level]).toEqual(was); expect(s.phase).toBe('deal'); }
  });
  it('a bill from the bank goes to the bank, one from the rival to the rival', () => {
    let s = ready('Income tax', { cash: [50, 10] }); drawCard(s); expect([s.phase, s.debt, s.debtTo, ...s.cash]).toEqual(['debt', 150, -1, 0, 10]); makeSale(s, possibleSales(s)[0]); expect([s.debt, ...s.cash]).toEqual([75, 0, 10]); expect(s.result).toEqual({ winner: 1, by: 'bankrupt' });
    s = ready('Lost the lawsuit', { cash: [50, 10] }); drawCard(s); expect([s.debt, s.debtTo, ...s.cash]).toEqual([50, 1, 0, 60]); makeSale(s, possibleSales(s)[0]); expect([s.phase, s.debt, ...s.cash]).toEqual(['deal', 0, 25, 110]);
  });
  it('bills the rival at the start of their turn, then lets them move', () => {
    const s = ready('Won the wager', { cash: [0, 60] }); s.board[sq(6, 6)] = -ROOK; s.board[sq(7, 6)] = -QUEEN; drawCard(s); expect([s.phase, s.due, s.dueTo, ...s.cash]).toEqual(['deal', 140, 0, 60, 0]);
    expect(toJSON(fromJSON(JSON.parse(JSON.stringify(toJSON(s)))))).toEqual(toJSON(s)); endTurn(s); expect([s.turn, s.phase, s.debt, s.due]).toEqual([1, 'debt', 140, 0]);
    const q = clone(s); expect(chooseTurn(q, { ...PERSONAS[2], time: 50 }, rng(1)).move).toBe(null);
    const x = possibleSales(s).find((v) => v.at === sq(7, 6))!; makeSale(s, x); expect([s.phase, s.debt, s.landed, ...s.cash]).toEqual(['move', 0, -1, 200, 85]);
  });
  it('a rival who cannot pay is bankrupt; one who pays can still be mated', () => {
    let s = ready('Won the wager', { cash: [0, 0] }); drawCard(s); endTurn(s); expect(s.result).toEqual({ winner: 0, by: 'bankrupt' });
    s = ready('Won the wager', { cash: [0, 150] }); s.board[sq(0, 7)] = ROOK; s.board[sq(1, 6)] = ROOK; s.board[sq(0, 0)] = KING; s.board[sq(7, 1)] = -KNIGHT; drawCard(s); expect(s.due).toBe(50); endTurn(s); expect(s.phase).toBe('debt'); makeSale(s, possibleSales(s)[0]); expect(s.result).toEqual({ winner: 0, by: 'checkmate' });
  });
  it('the rival plans without looking at the card on top', () => {
    const moves = new Set<string>(); for (let seed = 0; seed < 12; seed++) { const s = empty(); s.seed = seed; s.board[spot + 1] = ROOK; s.board[sq(6, 5)] = -KNIGHT; moves.add(JSON.stringify(chooseTurn(s, { ...PERSONAS[0], time: 5000, depth: 1 } as any, rng(4)).move)); } expect(moves.size).toBe(1);
  });
  it('is mildly good early and costs money once a lot is built', () => {
    const avg = (me: any, foe: any) => DECK.reduce((n, d) => n + cardMoney(d.do, me, foe, 1)[0], 0) / 16, none = { squares: 0, buildings: 0, castles: 0, levels: 0 }; expect(avg(none, none)).toBeGreaterThan(0); expect(avg({ squares: 9, buildings: 8, castles: 3, levels: 20 }, { squares: 9, buildings: 6, castles: 0, levels: 8 })).toBeLessThan(0);
    const s = ready('Old bond', { lots }); expect(estate(s.owner, s.level, 0)).toEqual({ squares: 4, buildings: 3, castles: 1, levels: 10 });
  });
});

describe('endings', () => {
  it('owning every colour set wins nothing by itself', () => {
    const s = empty(); s.phase = 'deal'; for (const d of SETS) own(s, d.id, 0); s.board[sq(2, 2)] = -PAWN; endTurn(s); expect(s.result).toBe(null);
  });
  it('checkmate', () => {
    const s = empty();
    s.board[sq(0, 6)] = ROOK; s.board[sq(1, 4)] = ROOK; s.phase = 'move';
    makeMove(s, { from: sq(1, 4), to: sq(1, 7) });
    endTurn(s);
    expect(s.result).toEqual({ winner: 0, by: 'checkmate' });
  });
  it('is a draw when nothing changes for long enough, or only kings are left', () => {
    const s = empty(); s.board[sq(3, 3)] = ROOK; s.phase = 'deal'; s.quiet = QUIET_LIMIT * 2 - 1; expect((endTurn(clone(s)), s.result)).toBe(null); s.quiet++; endTurn(s); expect(s.result).toEqual({ winner: -1, by: 'draw' });
    const k = empty(); k.phase = 'deal'; endTurn(k); expect(k.result).toEqual({ winner: -1, by: 'draw' });
  });
  it('no legal move and no check is stalemate, a draw', () => {
    const s = empty(); s.board[sq(0, 6)] = ROOK; s.board[sq(6, 0)] = ROOK; s.phase = 'deal'; endTurn(s); expect(s.result).toEqual({ winner: -1, by: 'stalemate' });
  });
  it('is a draw the third time a position comes up, but not if money or property changed in between', () => {
    const play = (spend: boolean) => { const s = newGame(1); let n = 0; for (const step of 'b1c3 b8c6 c3b1 c6b8 b1c3 b8c6 c3b1 c6b8'.split(' ')) { if (s.result) break; makeMove(s, uci(step)); if (s.phase !== 'deal') throw new Error(s.phase); if (spend) s.cash[0] -= 1; endTurn(s); n++; } return [s.result, n]; };
    expect(play(false)).toEqual([{ winner: -1, by: 'repetition' }, 8]); expect(play(true)).toEqual([null, 8]);
  });
});

describe('ai and saves', () => {
  it('finds mate in one and always returns legal turns', () => {
    const s = empty();
    s.board[sq(0, 6)] = ROOK; s.board[sq(1, 4)] = ROOK;
    const t = chooseTurn(s, { ...PERSONAS[2], time: 200 }, rng(1));
    makeMove(s, t.move!); for (const d of t.deals) makeDeal(s, d); endTurn(s);
    expect(s.result?.by).toBe('checkmate');
  });
  it('sees a mate coming next move and avoids it', () => {
    // Fool's mate setup: white must not push the g-pawn two squares.
    const s = newGame(); s.board[sq(5, 1)] = 0; s.board[sq(5, 2)] = PAWN; s.board[sq(4, 6)] = 0; s.board[sq(4, 4)] = -PAWN;
    for (const p of PERSONAS.slice(2)) for (let i = 0; i < 4; i++) { const t = chooseTurn(s, { ...p, time: 400 }, rng(i)); expect(t.move).not.toEqual({ from: sq(6, 1), to: sq(6, 3) }); }
  });
  it('pays its debts by selling, and takes ruin only when there is nothing else', () => {
    const s = empty(); s.turn = 1; s.cash = [0, 0]; for (const d of SETS) { own(s, d.id, 0); d.lots.forEach((l) => (s.level[l] = 4)); } s.board[sq(7, 7)] = 0; s.board[sq(3, 4)] = -KING; s.board[sq(7, 6)] = -PAWN;
    takeTurn(s, { ...PERSONAS[4], time: 100 }, rng(1)); expect([null, 'bankrupt']).toContain(s.result?.by ?? null); expect(s.debt >= 0).toBe(true);
  });
  it('round-trips through JSON', () => {
    const s = newGame();
    expect(toJSON(fromJSON(JSON.parse(JSON.stringify(toJSON(s)))))).toEqual(toJSON(s));
    expect(toJSON(clone(s))).toEqual(toJSON(s));
    // A saved position must not change when play goes on: take-back depends on it.
    const saved = toJSON(s), text = JSON.stringify(saved), live = fromJSON(saved); for (const g of [s, live]) { g.cash[0] -= 100; g.board[9] = 0; g.owner[20] = 1; g.level[20] = 2; } expect(JSON.stringify(saved)).toBe(text); s.cash[0] += 100;
    expect(s.cash).toEqual(START_CASH);
    expect(N).toBe(8);
  });
});

describe('a bill paid before moving', () => {
  const at = (n: string) => n.charCodeAt(0) - 97 + (+n[1] - 1) * N;
  // Blue's knight on d6 stands between the blue rook on d8 and the king on d1.
  const owing = (extra: Record<string, number>, debt: number) => { const s = newGame(3); s.board.fill(0); for (const [k, p] of Object.entries({ d1: KING, d8: -ROOK, d6: -KNIGHT, h8: -KING, a2: PAWN, ...extra })) s.board[at(k)] = p; s.cash = [100, 0]; s.turn = 0; s.due = debt; s.dueTo = -1; s.phase = 'deal'; endTurn(s); return s; };
  it('never uncovers an attack on the rival king while anything else can be sold', () => {
    const s = owing({ b7: -PAWN }, 25); expect(s.phase).toBe('debt'); const list = possibleSales(s).map((x) => x.at);
    expect(list).toContain(at('b7')); expect(list).toContain(at('d8')); expect(list).not.toContain(at('d6'));
  });
  it('passes the move if the last thing sold gives check', () => {
    const s = owing({}, 0); s.turn = 0; s.phase = 'deal'; s.board[at('d6')] = 0; endTurn(s);
    expect(s.result).toBeNull(); expect(s.phase).toBe('deal'); endTurn(s); expect(s.turn).toBe(0); expect(s.phase).toBe('move'); expect(inCheck(s, 0)).toBe(true);
  });
  it('lets the rival answer even from a position saved while it was stuck', () => {
    const s = owing({}, 0); s.board[at('d6')] = 0; s.phase = 'move'; for (const p of PERSONAS) { const t = chooseTurn(clone(s), { ...p, time: 30 }); expect(t.move).not.toBeNull(); expect(t.move!.to).not.toBe(at('d1')); }
    expect(anyTurn(s).move).not.toBeNull();
  });
});
