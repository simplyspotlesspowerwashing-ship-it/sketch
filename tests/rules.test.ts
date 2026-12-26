import { describe, expect, it } from 'vitest';
import { DISTRICTS, SETS, SQUARES, N, districtOf, sq, KING, PAWN, ROOK, QUEEN, KNIGHT, CROWN_SQUARE, START_CASH, STIPEND, MAX_ROUND } from '../src/engine/board.ts';
import {
  newGame, clone, legalMoves, movesFrom, pseudoTargets, rentFor, attacked, makeMove, makeDeal, endTurn, possibleDeals, dealBlock, hireCost,
  hasMonopoly, incomeOf, inCheck, netWorth, yieldOf, buildBlock, takeoverCost, toJSON, fromJSON, rng, festivalPair, setOwner,
} from '../src/engine/rules.ts';
import type { State } from '../src/engine/rules.ts';
import { chooseTurn, PERSONAS } from '../src/engine/ai.ts';

const empty = (): State => {
  const s = newGame(1);
  s.board.fill(0);
  s.board[sq(0, 0)] = KING; s.board[sq(6, 6)] = -KING;
  return s;
};
const own = (s: State, d: number, side: 0 | 1) => SETS[d].lots.forEach((l) => (s.owner[l] = side));

describe('board', () => {
  it('has 35 lots in 8 districts plus Crown Square, symmetric under rotation', () => {
    expect(districtOf.filter((d) => d >= 0)).toHaveLength(35);
    expect(SETS).toHaveLength(8);
    for (let s = 0; s < SQUARES; s++) {
      const a = districtOf[s], b = districtOf[SQUARES - 1 - s];
      if (a >= 0 && s !== CROWN_SQUARE) { expect(a % 4).toBe(b % 4); expect(a).not.toBe(b); expect(DISTRICTS[a].price).toBe(DISTRICTS[b].price); }
    }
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
        const ds = possibleDeals(s).filter((d) => !dealBlock(s, d));
        if (ds.length && rand() < 0.9) makeDeal(s, ds[(rand() * ds.length) | 0]); else endTurn(s);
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
    s.board[sq(2, 5)] = PAWN;
    expect(makeMove(s, { from: sq(2, 5), to: sq(2, 6) }).promoted).toBe(true);
    expect(s.board[sq(2, 6)]).toBe(QUEEN);
  });
});

describe('property', () => {
  it('doubles a whole district and a squatter breaks it', () => {
    const s = empty();
    own(s, 0, 0);
    const lot = SETS[0].lots[0], before = yieldOf(s, lot);
    expect(incomeOf(s, 0)).toBe(STIPEND + 4 * before);
    s.board[SETS[0].lots[1]] = -KNIGHT;
    expect(setOwner(s, 0)).toBe(-1);
    expect(yieldOf(s, lot)).toBe(before / 2);
    expect(incomeOf(s, 0)).toBe(STIPEND + 3 * (before / 2));
  });
  it('needs the whole district for a landmark', () => {
    const s = empty(), lot = SETS[2].lots[0];
    s.owner[lot] = 0; s.level[lot] = 2;
    expect(buildBlock(s, lot, 0)).toBe('set');
    own(s, 2, 0);
    expect(buildBlock(s, lot, 0)).toBe(null);
  });
  it('takeover pays the owner and is refused if it would expose your king', () => {
    const s = empty();
    s.board[sq(0, 0)] = 0; s.board[sq(3, 1)] = KING; s.board[sq(3, 5)] = -ROOK;
    s.owner[sq(3, 1)] = 0; s.level[sq(3, 1)] = 2;
    const lot = sq(6, 2); s.owner[lot] = 1; s.board[lot] = KNIGHT;
    s.cash = [500, 10]; s.phase = 'deal';
    const cost = takeoverCost(s, lot), rent = rentFor(s, sq(3, 1), 1);
    expect(rent).toBeGreaterThan(10);
    const deal = possibleDeals(s).find((d) => d.kind === 'takeover')!;
    expect(dealBlock(s, deal)).toBe(10 + cost >= rent ? 'king' : null);
    s.board[sq(3, 5)] = 0;
    makeDeal(s, deal);
    expect(s.owner[lot]).toBe(0);
    expect(s.cash[1]).toBe(10 + cost);
  });
  it('hiring gets dearer each time', () => {
    const s = newGame(1), a = hireCost(s, 0, ROOK);
    s.hires[0] = 1;
    expect(hireCost(s, 0, ROOK)).toBeGreaterThan(a);
    expect(hireCost(s, 1, ROOK)).toBe(a);
  });
});

describe('endings', () => {
  it('monopoly wins only after surviving the rival turn', () => {
    const s = empty();
    own(s, 0, 0); own(s, 1, 0); s.phase = 'deal';
    expect(hasMonopoly(s, 0)).toBe(true);
    endTurn(s);
    expect(s.result).toBe(null);
    s.phase = 'deal'; endTurn(s);
    expect(s.result).toEqual({ winner: 0, by: 'monopoly' });
  });
  it('checkmate', () => {
    const s = empty();
    s.board[sq(0, 5)] = ROOK; s.board[sq(1, 4)] = ROOK; s.phase = 'move';
    makeMove(s, { from: sq(1, 4), to: sq(1, 6) });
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
    s.board[sq(6, 6)] = 0; s.board[sq(6, 6)] = -KING; s.board[sq(0, 5)] = ROOK; s.board[sq(5, 0)] = ROOK; s.board[sq(0, 0)] = KING;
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
    s.board[sq(0, 5)] = ROOK; s.board[sq(1, 4)] = ROOK;
    const t = chooseTurn(s, { ...PERSONAS[2], time: 200 }, rng(1));
    makeMove(s, t.move!); if (t.deal) makeDeal(s, t.deal); else endTurn(s);
    expect(s.result?.by).toBe('checkmate');
  });
  it('round-trips through JSON', () => {
    const s = newGame(4);
    expect(toJSON(fromJSON(JSON.parse(JSON.stringify(toJSON(s)))))).toEqual(toJSON(s));
    expect(toJSON(clone(s))).toEqual(toJSON(s));
    expect(s.cash).toEqual(START_CASH);
    expect(festivalPair(s)).toBe(-1);
    expect(N).toBe(7);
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
