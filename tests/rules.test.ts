import { describe, expect, it } from 'vitest';
import { DISTRICTS, SETS, SQUARES, N, districtOf, isLot, sq, row, KING, PAWN, ROOK, QUEEN, KNIGHT, BISHOP, PIECE_WORTH, SETS_TO_WIN, START_CASH, MAX_ROUND, priceOf, buildCost } from '../src/engine/board.ts';
import {
  newGame, clone, legalMoves, movesFrom, pseudoTargets, rentFor, attacked, makeMove, makeDeal, endTurn, possibleDeals, canAfford, legalDeals, winningLots, setOwner, forSale,
  hasMonopoly, inCheck, netWorth, buildBlock, toJSON, fromJSON, rng,
} from '../src/engine/rules.ts';
import type { State } from '../src/engine/rules.ts';
import { chooseTurn, PERSONAS } from '../src/engine/ai.ts';

const empty = (): State => {
  const s = newGame();
  s.board.fill(0);
  s.board[sq(0, 0)] = KING; s.board[sq(7, 7)] = -KING;
  return s;
};
const own = (s: State, d: number, side: 0 | 1) => SETS[d].lots.forEach((l) => (s.owner[l] = side));

describe('board', () => {
  it('has 8 colour sets of 3 touching squares in the middle four rows, symmetric under rotation', () => {
    expect(SETS).toHaveLength(8);
    for (const d of SETS) {
      expect(d.lots).toHaveLength(3);
      const near = (a: number, b: number) => Math.abs((a % N) - (b % N)) + Math.abs(row(a) - row(b)) === 1;
      expect(d.lots.filter((a) => d.lots.some((b) => near(a, b)))).toHaveLength(3);
      for (const l of d.lots) { expect(row(l)).toBeGreaterThan(1); expect(row(l)).toBeLessThan(6); }
    }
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

describe('movement', () => {
  it('lets you pass your own buildings but stops at a rival building', () => {
    const s = empty();
    const r = sq(0, 3); s.board[r] = ROOK;
    const wall = sq(2, 3);
    s.owner[wall] = 0; s.level[wall] = 1;
    expect(pseudoTargets(s, r)).toContain(sq(6, 3));
    s.owner[wall] = 1;
    expect(pseudoTargets(s, r)).toContain(wall);
    expect(pseudoTargets(s, r)).not.toContain(sq(4, 3));
  });
  it('forbids landing where you cannot pay, and charges when you can', () => {
    const s = empty();
    s.board[sq(1, 2)] = ROOK; s.owner[sq(4, 2)] = 1; s.level[sq(4, 2)] = 2;
    const rent = rentFor(s, sq(4, 2), 0);
    s.cash = [rent - 1, 100];
    expect(movesFrom(s, sq(1, 2)).find((m) => m.to === sq(4, 2))?.blocked).toBe('rent');
    s.cash = [rent, 100];
    makeMove(s, { from: sq(1, 2), to: sq(4, 2) });
    expect(s.cash).toEqual([0, 100 + rent]);
  });
  it('a rival that cannot afford the rent does not give check', () => {
    const s = empty();
    s.board[sq(0, 0)] = 0; s.board[sq(4, 2)] = KING; s.board[sq(4, 5)] = -ROOK;
    s.owner[sq(4, 2)] = 0; s.level[sq(4, 2)] = 2;
    s.cash = [0, 10];
    expect(inCheck(s, 0)).toBe(false);
    s.cash = [0, 5000];
    expect(inCheck(s, 0)).toBe(true);
  });
  it('attack detection agrees with move generation in random positions', () => {
    const rand = rng(9);
    for (let g = 0; g < 30; g++) {
      const s = newGame();
      for (let i = 0; i < 40 && !s.result; i++) {
        const ms = legalMoves(s);
        if (s.phase === 'move') makeMove(s, ms[(rand() * ms.length) | 0]);
        const ds = possibleDeals(s).filter((d) => canAfford(s, d));
        if (ds.length && rand() < 0.9) makeDeal(s, ds[(rand() * ds.length) | 0]); endTurn(s);
        for (const by of [0, 1] as const) {
          for (let t = 0; t < SQUARES; t++) {
            if (!s.board[t] || (s.board[t] > 0 ? 0 : 1) === by) continue;
            let hit = false;
            for (let f = 0; f < SQUARES; f++) {
              if (s.board[f] && (s.board[f] > 0 ? 0 : 1) === by && rentFor(s, t, by) <= s.cash[by] && pseudoTargets(s, f).includes(t)) hit = true;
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
  it('gives pawns a double first step that a piece or rival building blocks', () => {
    const s = newGame(), a = sq(1, 1), to = () => pseudoTargets(s, a).sort((x, y) => x - y);
    expect(to()).toEqual([sq(1, 2), sq(1, 3)]);
    s.owner[sq(1, 2)] = 1; s.level[sq(1, 2)] = 1; expect(to()).toEqual([sq(1, 2)]);
    s.owner[sq(1, 2)] = 0; expect(to()).toEqual([sq(1, 2), sq(1, 3)]);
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
    makeDeal(s, legalDeals(s)[0]); expect(s.owner[a]).toBe(0); expect(legalDeals(s)).toEqual([{ kind: 'build', at: a, cost: buildCost(a, 1) }]);
    endTurn(s); expect(s.landed).toBe(-1); expect(forSale(s)).toBe(-1);
    for (let i = 0; i < SQUARES; i++) if (!isLot(i)) { const q = empty(); land(q, i); expect(possibleDeals(q)).toEqual([]); }
  });
  it('needs the full colour set for anything above a cottage, on every set', () => {
    for (const d of SETS) {
      const s = empty(), [a, b, c] = d.lots; s.phase = 'deal'; s.cash = [99999, 0]; s.owner[a] = s.owner[b] = 0;
      const build = () => makeDeal(s, legalDeals(s).find((q) => q.kind === 'build' && q.at === a)!);
      build(); expect(s.level[a]).toBe(1); expect(buildBlock(s, a, 0)).toBe('set'); expect(build).toThrow();
      s.owner[c] = 1; expect(buildBlock(s, a, 0)).toBe('set'); s.owner[c] = 0; expect(setOwner(s, d.id)).toBe(0);
      build(); build(); expect(s.level[a]).toBe(3); expect(buildBlock(s, a, 0)).toBe('max'); expect(build).toThrow();
    }
  });
  it('doubles rent with the full set, raises it with every building, and never charges the owner', () => {
    const s = empty(), [a, b, c] = SETS[3].lots; s.owner[a] = s.owner[b] = 0; const one = rentFor(s, a, 1); s.owner[c] = 0; expect(rentFor(s, a, 1)).toBe(2 * one); let last = 0;
    for (const l of [0, 1, 2, 3]) { s.level[a] = l; const r = rentFor(s, a, 1); expect(r).toBeGreaterThan(last); last = r; expect(rentFor(s, a, 0)).toBe(0); }
    s.cash = [0, 5000]; s.turn = 1; s.board[a + N] = -ROOK; expect(makeMove(s, { from: a + N, to: a }).rent).toBe(last); expect(s.cash).toEqual([last, 5000 - last]);
  });
  it('takes rent and pays the prize when a capture lands on rival land', () => {
    const s = empty(), a = SETS[3].lots[0]; s.owner[a] = 1; s.board[a] = -KNIGHT; s.board[a - N] = ROOK; const rent = rentFor(s, a, 0);
    makeMove(s, { from: a - N, to: a }); expect(s.cash).toEqual([START_CASH[0] - rent + PIECE_WORTH[KNIGHT], START_CASH[1] + rent]); expect(s.owner[a]).toBe(1);
  });
  it('never takes a deed away: whole games between rivals', () => {
    for (let g = 0; g < 3; g++) {
      const s = newGame(), rand = rng(g + 3);
      while (!s.result) {
        const was = s.owner.slice(), t = chooseTurn(s, { ...PERSONAS[0], time: 5 }, rand);
        if (t.move) makeMove(s, t.move); for (const d of t.deals) makeDeal(s, d); endTurn(s);
        was.forEach((o, i) => { if (o >= 0) expect(s.owner[i]).toBe(o); }); expect(Math.min(...s.cash)).toBeGreaterThanOrEqual(0);
      }
    }
  }, 60000);
});

describe('endings', () => {
  it('owning enough full sets wins at the end of that turn', () => {
    const s = empty(); s.phase = 'deal';
    for (let d = 0; d < SETS_TO_WIN; d++) own(s, d, 0);
    const last = SETS[SETS_TO_WIN - 1].lots[2]; s.owner[last] = -1; expect(hasMonopoly(s, 0)).toBe(false);
    s.board[last - N] = ROOK; expect(winningLots(s, 0)).toContain(last); s.cash[0] = 0; expect(winningLots(s, 0)).toEqual([]); s.cash[0] = 900;
    s.board[last - N] = 0; s.board[last] = ROOK; s.landed = last; makeDeal(s, legalDeals(s).find((d) => d.kind === 'buy')!); expect(hasMonopoly(s, 0)).toBe(true);
    endTurn(s); expect(s.result).toEqual({ winner: 0, by: 'monopoly' });
  });
  it('checkmate', () => {
    const s = empty();
    s.board[sq(0, 6)] = ROOK; s.board[sq(1, 4)] = ROOK; s.phase = 'move';
    makeMove(s, { from: sq(1, 4), to: sq(1, 7) });
    endTurn(s);
    expect(s.result).toEqual({ winner: 0, by: 'checkmate' });
  });
  it('midnight goes to the richer estate', () => {
    const s = empty();
    s.round = MAX_ROUND; s.turn = 1; s.phase = 'deal'; s.cash = [900, 100];
    endTurn(s);
    expect(s.result).toEqual({ winner: 0, by: 'midnight' });
    expect(netWorth(s, 0)).toBeGreaterThan(netWorth(s, 1));
  });
  it('no legal move and no check is a pass, not a loss', () => {
    const s = empty();
    s.board[sq(0, 6)] = ROOK; s.board[sq(6, 0)] = ROOK;
    s.phase = 'deal';
    const ev = endTurn(s);
    expect(ev.some((e) => e.type === 'pass')).toBe(true);
    expect(s.phase).toBe('deal');
    expect(s.result).toBe(null);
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
  it('round-trips through JSON', () => {
    const s = newGame();
    expect(toJSON(fromJSON(JSON.parse(JSON.stringify(toJSON(s)))))).toEqual(toJSON(s));
    expect(toJSON(clone(s))).toEqual(toJSON(s));
    expect(s.cash).toEqual(START_CASH);
    expect(N).toBe(8);
  });
});

describe('midnight', () => {
  it('goes to whoever is worth more, whatever they hold', () => {
    for (const [a, b, w] of [[900, 100, 0], [100, 900, 1], [500, 500, -1]] as const) {
      const s = empty(); s.round = MAX_ROUND; s.turn = 1; s.phase = 'deal'; s.cash = [a, b]; endTurn(s);
      expect(s.result?.by).toBe('midnight'); const d = netWorth(s, 0) - netWorth(s, 1);
      expect(s.result!.winner).toBe(d === 0 ? -1 : d > 0 ? 0 : 1); if (w >= 0) expect(s.result!.winner).toBe(w);
    }
  });
});
