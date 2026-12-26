import { describe, expect, it } from 'vitest';
import { DISTRICTS, SETS, SQUARES, N, districtOf, sq, KING, PAWN, ROOK, QUEEN, KNIGHT, BISHOP, LOTS_TO_CONTROL, DISTRICTS_TO_WIN, START_CASH, STIPEND, MAX_ROUND } from '../src/engine/board.ts';
import {
  newGame, clone, legalMoves, movesFrom, pseudoTargets, rentFor, attacked, makeMove, makeDeal, endTurn, possibleDeals, canAfford, legalDeals, winningLots, controller, lotsHeld, hireCost,
  hasMonopoly, incomeOf, inCheck, netWorth, yieldOf, buildBlock, toJSON, fromJSON, rng, festivalPair,
} from '../src/engine/rules.ts';
import type { State } from '../src/engine/rules.ts';
import { chooseTurn, PERSONAS } from '../src/engine/ai.ts';

const empty = (): State => {
  const s = newGame(1);
  s.board.fill(0);
  s.board[sq(0, 0)] = KING; s.board[sq(7, 7)] = -KING;
  return s;
};
const own = (s: State, d: number, side: 0 | 1) => SETS[d].lots.forEach((l) => (s.owner[l] = side));

describe('board', () => {
  it('has 48 lots in 8 districts of 6, symmetric under rotation and each in one piece', () => {
    expect(SETS).toHaveLength(8);
    for (const d of SETS) {
      expect(d.lots).toHaveLength(6);
      const seen = new Set([d.lots[0]]), todo = [d.lots[0]];
      while (todo.length) { const a = todo.pop()!; for (const b of d.lots) if (!seen.has(b) && Math.abs((a % N) - (b % N)) + Math.abs(((a / N) | 0) - ((b / N) | 0)) === 1) { seen.add(b); todo.push(b); } }
      expect(seen.size).toBe(6);
    }
    for (let s = 0; s < SQUARES; s++) {
      const a = districtOf[s], b = districtOf[SQUARES - 1 - s];
      if (a >= 0) { expect(a % 4).toBe(b % 4); expect(a).not.toBe(b); expect(DISTRICTS[a].price).toBe(DISTRICTS[b].price); }
    }
  });
  it('starts with a full chess army', () => {
    const s = newGame(1), n = (p: number) => [...s.board].filter((q) => q === p).length;
    for (const k of [1, -1]) expect([PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING].map((p) => n(p * k))).toEqual([8, 2, 2, 2, 1, 1]);
    expect(s.board.indexOf(KING) % N).toBe(s.board.indexOf(-KING) % N);
  });
});

describe('movement', () => {
  it('lets you pass your own buildings but stops at a rival building', () => {
    const s = empty();
    const r = sq(1, 1); s.board[r] = ROOK;
    const wall = sq(3, 1);
    s.owner[wall] = 0; s.level[wall] = 1;
    expect(pseudoTargets(s, r)).toContain(sq(6, 1));
    s.owner[wall] = 1;
    expect(pseudoTargets(s, r)).toContain(wall);
    expect(pseudoTargets(s, r)).not.toContain(sq(4, 1));
  });
  it('forbids landing where you cannot pay, and charges when you can', () => {
    const s = empty();
    s.board[sq(1, 1)] = ROOK; s.owner[sq(4, 1)] = 1; s.level[sq(4, 1)] = 2;
    const rent = rentFor(s, sq(4, 1), 0);
    s.cash = [rent - 1, 100];
    expect(movesFrom(s, sq(1, 1)).find((m) => m.to === sq(4, 1))?.blocked).toBe('rent');
    s.cash = [rent, 100];
    makeMove(s, { from: sq(1, 1), to: sq(4, 1) });
    expect(s.cash).toEqual([0, 100 + rent]);
  });
  it('a rival that cannot afford the rent does not give check', () => {
    const s = empty();
    s.board[sq(0, 0)] = 0; s.board[sq(3, 1)] = KING; s.board[sq(3, 5)] = -ROOK;
    s.owner[sq(3, 1)] = 0; s.level[sq(3, 1)] = 2;
    s.cash = [0, 10];
    expect(inCheck(s, 0)).toBe(false);
    s.cash = [0, 5000];
    expect(inCheck(s, 0)).toBe(true);
  });
  it('attack detection agrees with move generation in random positions', () => {
    const rand = rng(9);
    for (let g = 0; g < 30; g++) {
      const s = newGame(g);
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
    const s = newGame(1), a = sq(3, 1), to = () => pseudoTargets(s, a).sort((x, y) => x - y);
    expect(to()).toEqual([sq(3, 2), sq(3, 3)]);
    s.owner[sq(3, 2)] = 1; s.level[sq(3, 2)] = 1; expect(to()).toEqual([sq(3, 2)]);
    s.owner[sq(3, 2)] = 0; expect(to()).toEqual([sq(3, 2), sq(3, 3)]);
    s.board[sq(3, 2)] = -KNIGHT; expect(to()).toEqual([]);
    s.board[sq(3, 2)] = 0; s.board[sq(3, 3)] = -KNIGHT; expect(to()).toEqual([sq(3, 2)]);
    expect(pseudoTargets(s, sq(5, 6)).sort((x, y) => x - y)).toEqual([sq(5, 4), sq(5, 5)]);
  });
});

describe('property', () => {
  it('pays double under control, and a visitor changes nothing', () => {
    const s = empty(), L = SETS[0].lots, lot = L[0];
    for (let i = 0; i < LOTS_TO_CONTROL - 1; i++) s.owner[L[i]] = 0;
    const one = yieldOf(s, lot); expect(controller(s, 0)).toBe(-1); expect(incomeOf(s, 0)).toBe(STIPEND + 3 * one);
    s.owner[L[3]] = 0; expect(controller(s, 0)).toBe(0); expect(yieldOf(s, lot)).toBe(one * 2); expect(incomeOf(s, 0)).toBe(STIPEND + 8 * one);
    s.board[L[1]] = -KNIGHT; expect(incomeOf(s, 0)).toBe(STIPEND + 8 * one); expect(controller(s, 0)).toBe(0);
  });
  it('needs control of the district for a landmark', () => {
    const s = empty(), lot = SETS[2].lots[0];
    s.owner[lot] = 0; s.level[lot] = 2; expect(buildBlock(s, lot, 0)).toBe('set');
    own(s, 2, 0); expect(buildBlock(s, lot, 0)).toBe(null);
  });
  it('lets you buy one lot, then build on it at once and as often as you can pay', () => {
    const s = empty(), lot = sq(3, 2); s.board[lot] = KNIGHT; s.board[sq(6, 2)] = ROOK; s.cash = [5000, 0]; s.phase = 'deal';
    makeDeal(s, legalDeals(s).find((d) => d.kind === 'buy' && d.at === lot)!);
    expect(s.owner[lot]).toBe(0); expect(s.phase).toBe('deal'); expect(s.turn).toBe(0);
    expect(legalDeals(s).some((d) => d.kind === 'buy')).toBe(false);
    expect(() => makeDeal(s, { kind: 'buy', at: sq(6, 2), cost: 80 })).toThrow();
    for (const l of [1, 2]) { makeDeal(s, legalDeals(s).find((d) => d.kind === 'build' && d.at === lot)!); expect(s.level[lot]).toBe(l); }
    endTurn(s); expect(s.turn).toBe(1); expect(s.bought).toBe(false);
  });
  it('charges rent on every landing once a lot is sold, and the bill grows with buildings', () => {
    const s = empty(), lot = sq(3, 3); s.owner[lot] = 0; let last = 0;
    for (const l of [0, 1, 2, 3]) { s.level[lot] = l; const r = rentFor(s, lot, 1); expect(r).toBeGreaterThan(last); last = r; expect(rentFor(s, lot, 0)).toBe(0); }
    s.board[sq(3, 6)] = -ROOK; s.cash = [0, 5000]; s.turn = 1; expect(makeMove(s, { from: sq(3, 6), to: lot }).rent).toBe(last); expect(s.cash).toEqual([last, 5000 - last]);
  });
  it('never takes a deed away: whole games between rivals', () => {
    for (let g = 0; g < 3; g++) {
      const s = newGame(g), rand = rng(g + 3);
      while (!s.result) {
        const was = s.owner.slice(), t = chooseTurn(s, { ...PERSONAS[0], time: 5 }, rand);
        if (t.move) makeMove(s, t.move); for (const d of t.deals) makeDeal(s, d); endTurn(s);
        was.forEach((o, i) => { if (o >= 0) expect(s.owner[i]).toBe(o); }); expect(Math.min(...s.cash)).toBeGreaterThanOrEqual(0);
      }
    }
  }, 60000);
  it('hiring gets dearer each time', () => {
    const s = newGame(1), a = hireCost(s, 0, ROOK);
    s.hires[0] = 1;
    expect(hireCost(s, 0, ROOK)).toBeGreaterThan(a);
    expect(hireCost(s, 1, ROOK)).toBe(a);
  });
});

describe('endings', () => {
  it('controlling enough districts wins at the end of that turn, and the threat is seen coming', () => {
    const s = empty(); s.cash = [900, 900]; s.phase = 'deal';
    for (let d = 0; d < DISTRICTS_TO_WIN; d++) for (let i = 0; i < LOTS_TO_CONTROL; i++) s.owner[SETS[d].lots[i]] = 0;
    const last = SETS[DISTRICTS_TO_WIN - 1].lots[LOTS_TO_CONTROL - 1]; s.owner[last] = -1;
    expect(hasMonopoly(s, 0)).toBe(false); expect(winningLots(s, 0)).not.toContain(last);
    s.board[last] = ROOK; expect(winningLots(s, 0)).toContain(last); s.cash[0] = 0; expect(winningLots(s, 0)).toEqual([]); s.cash[0] = 900;
    makeDeal(s, legalDeals(s).find((d) => d.kind === 'buy' && d.at === last)!); expect(hasMonopoly(s, 0)).toBe(true); expect(lotsHeld(s, DISTRICTS_TO_WIN - 1, 0)).toBe(LOTS_TO_CONTROL);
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
    const s = newGame(4);
    expect(toJSON(fromJSON(JSON.parse(JSON.stringify(toJSON(s)))))).toEqual(toJSON(s));
    expect(toJSON(clone(s))).toEqual(toJSON(s));
    expect(s.cash).toEqual(START_CASH);
    expect(festivalPair(s)).toBe(-1);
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
