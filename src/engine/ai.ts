/**
 * The rival. Alpha-beta over whole turns (move, then buy and build). Inside the tree each move is paired with the
 * purchase and building a cheap estimate likes; at the root every promising pair is searched properly.
 */
import {
  N, SQUARES, MAX_ROUND, SETS_TO_WIN, PIECE_WORTH, KING, PAWN, SETS,
  districtOf, lotValue, priceOf, baseRent, buildCost, row, col,
} from './board.ts';
import type { Side } from './board.ts';
import {
  attacked, clone, endTurn, legalMoves, makeMove, other, playDeal, playMove, forSale,
  possibleDeals, pseudoTargets, rentFor, sideOf, setsHeld, lotsHeld, setOwner, buildBlock, hasMonopoly, kingSquare, winningLots,
} from './rules.ts';
import type { Deal, Move, State } from './rules.ts';

export interface Persona {
  id: string; name: string; title: string; blurb: string;
  /** Milliseconds to think, and the deepest search in turns. */
  time: number; depth: number;
  /** Random error added to root scores, in money. */
  noise: number;
  army: number; land: number; attack: number;
  /** Chance of forgetting to buy or build on a turn. A forgetful rival also misses that you are one deed from winning. */
  slack?: number;
}

export const PERSONAS: Persona[] = [
  { id: 'penny', name: 'Penny Farthing', title: 'Letting agent, first week', blurb: 'Buys whatever is nearest. Rarely looks past the next move.', time: 250, depth: 1, noise: 420, army: 0.7, land: 0.9, attack: 0.2, slack: 0.3 },
  { id: 'baron', name: 'Baron Ashlar', title: 'Old money, new hotels', blurb: 'Builds early, squeezes rents and races to complete colour sets.', time: 700, depth: 2, noise: 25, army: 1, land: 1.15, attack: 1 },
  { id: 'madame', name: 'Madame Zugzwang', title: 'Undefeated since the war', blurb: 'Reads several turns ahead and will happily trade a street for your king.', time: 1500, depth: 5, noise: 0, army: 1.15, land: 1, attack: 1.6 },
];

export interface Turn { move: Move | null; deals: Deal[] }

const PIECE_VALUE = [0, 110, 310, 320, 460, 860, 0];
const WIN = 1e6;
/** What owning 0, 1, 2... full sets is worth on the way to the winning number. */
const SET_WORTH = Array.from({ length: SETS_TO_WIN + 1 }, (_, n) => n * n * 300);
/** Share of a square's rent expected to come in over the rest of the game. */
const rentShare = (s: State) => 0.5 * Math.min(1, (MAX_ROUND - s.round) / 10);

/** Score from side 0's point of view, in money. */
export function evaluate(s: State, w: Pick<Persona, 'army' | 'land' | 'attack'>): number {
  const share = rentShare(s), score = [0, 0], sets = [0, 0];
  for (let d = 0; d < SETS.length; d++) {
    const own = [0, 0], rent = [0, 0];
    for (const l of SETS[d].lots) {
      const o = s.owner[l];
      if (o < 0) continue;
      score[o] += lotValue(l, s.level[l]) * 0.95;
      own[o]++; rent[o] += baseRent(l, s.level[l]);
    }
    for (let o = 0; o < 2; o++) {
      const full = own[o] === SETS[d].lots.length;
      score[o] += rent[o] * (full ? 2 : 1) * share;
      if (full) sets[o]++;
      else if (!own[1 - o]) score[o] += own[o] * own[o] * 30;
    }
  }
  // Cash in hand opens doors: with none, every rival square is closed to you.
  for (let o = 0; o < 2; o++) score[o] = (score[o] + SET_WORTH[Math.min(sets[o], SETS_TO_WIN)]) * w.land + Math.min(s.cash[o], 250) * 1.35 + Math.max(0, s.cash[o] - 250) * 0.95;
  for (let i = 0; i < SQUARES; i++) {
    const p = s.board[i];
    if (!p) continue;
    const o = sideOf(p), t = Math.abs(p), r = o ? N - 1 - row(i) : row(i), centre = 3 - Math.max(Math.abs(col(i) - 3), Math.abs(row(i) - 3));
    let v = PIECE_VALUE[t];
    if (t === PAWN) v += r * r * 5;
    else if (t === KING) v += r === 0 ? 40 : -12 * r;
    else v += centre * 9 + (r > 0 ? 8 : 0);
    score[o] += v * w.army;
  }
  // King safety: enemies that bear on the squares around the king.
  if (w.attack) for (let o = 0; o < 2; o++) {
    const k = kingSquare(s, o as Side);
    if (k < 0) continue;
    let heat = 0;
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
      const c = col(k) + dc, r = row(k) + dr;
      if (c >= 0 && c < N && r >= 0 && r < N && attacked(s, r * N + c, other(o as Side))) heat++;
    }
    score[o] -= heat * heat * 9 * w.attack;
  }
  return score[0] - score[1];
}

/** Rough worth of a deal without playing it. */
function dealGain(s: State, d: Deal, side: Side, w: Persona): number {
  const share = rentShare(s), left = s.cash[side] - d.cost, cost = d.cost * 0.95 + Math.max(0, 250 - left) * 0.45;
  const dist = districtOf[d.at], mult = setOwner(s, dist) === side ? 2 : 1;
  if (d.kind === 'build') return ((baseRent(d.at, s.level[d.at] + 1) - baseRent(d.at, s.level[d.at])) * mult * share + d.cost * 0.95) * w.land - cost;
  const mine = lotsHeld(s, dist, side), theirs = lotsHeld(s, dist, other(side));
  let gain = d.cost * 0.95 + baseRent(d.at, 0) * share;
  if (mine === 2) gain += 300 * (2 * setsHeld(s, side) + 1);
  else if (!theirs) gain += (2 * mine + 1) * 30;
  // Owning one square of a set keeps it from the rival for good.
  if (!mine) gain += theirs === 2 ? 150 * (2 * setsHeld(s, other(side)) + 1) : theirs * 30;
  return gain * w.land - cost;
}

/** The building worth most right now, or null when none earns its keep. */
function bestBuild(s: State, side: Side, w: Persona, maxLevel: number): Deal | null {
  let best: Deal | null = null, bestGain = 5;
  for (const set of SETS) for (const i of set.lots) {
    if (s.owner[i] !== side || s.level[i] >= maxLevel) continue;
    const d: Deal = { kind: 'build', at: i, cost: buildCost(i, s.level[i] + 1) };
    if (d.cost > s.cash[side] || buildBlock(s, i, side)) continue;
    const g = dealGain(s, d, side, w);
    if (g > bestGain) { bestGain = g; best = d; }
  }
  return best;
}

class Timeout extends Error {}

class Search {
  w: Persona; deadline: number; nodes = 0;
  constructor(w: Persona, deadline: number) { this.w = w; this.deadline = deadline; }

  /** The purchase and building used inside the tree: whatever looks best at a glance. */
  quickDeals(s: State): void {
    const side = s.turn;
    const at = forSale(s);
    if (at >= 0 && priceOf(at) <= s.cash[side]) { const d: Deal = { kind: 'buy', at, cost: priceOf(at) }; if (dealGain(s, d, side, this.w) > 0) playDeal(s, d); }
    for (let n = 0; n < 2; n++) { const b = bestBuild(s, side, this.w, 2); if (!b) break; playDeal(s, b); }
  }

  negamax(s: State, depth: number, alpha: number, beta: number, ply: number): number {
    if ((++this.nodes & 255) === 0 && performance.now() > this.deadline) throw new Timeout();
    const side = s.turn, sign = side ? -1 : 1;
    const foe = other(side);
    if (attacked(s, kingSquare(s, foe), side)) return WIN - ply;
    if (hasMonopoly(s, foe)) return -WIN + ply;
    const quiet = depth <= 0;
    let best = -Infinity;
    if (quiet) {
      best = sign * evaluate(s, this.w);
      if (best >= beta || depth <= -4) return best;
      if (best > alpha) alpha = best;
    }
    const moves: { from: number; to: number; k: number }[] = [];
    const buf: number[] = [];
    for (let i = 0; i < SQUARES; i++) {
      const p = s.board[i];
      if (!p || sideOf(p) !== side) continue;
      buf.length = 0;
      pseudoTargets(s, i, buf);
      for (const to of buf) {
        const cap = Math.abs(s.board[to]);
        if (quiet && !cap) continue;
        const rent = rentFor(s, to, side);
        if (rent > s.cash[side]) continue;
        let k = cap ? 1000 + (PIECE_VALUE[cap] + PIECE_WORTH[cap]) * 4 - PIECE_VALUE[Math.abs(p)] : 0;
        if (s.owner[to] < 0 && districtOf[to] >= 0) k += priceOf(to);
        moves.push({ from: i, to, k: k - rent });
      }
    }
    if (!moves.length) return quiet ? best : attacked(s, kingSquare(s, side), foe) ? -WIN + ply : sign * evaluate(s, this.w);
    moves.sort((a, b) => b.k - a.k);
    for (const m of moves) {
      const t = clone(s);
      playMove(t, m);
      if (attacked(t, kingSquare(t, side), foe)) continue;
      if (!quiet) this.quickDeals(t);
      this.pass(t);
      const v = -this.negamax(t, depth - 1, -beta, -alpha, ply + 1);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    if (best === -Infinity) return attacked(s, kingSquare(s, side), foe) ? -WIN + ply : 0;
    return best;
  }

  /** Cheap stand-in for endTurn. */
  pass(s: State) {
    if (s.turn === 1 && s.round < MAX_ROUND) s.round++;
    s.turn = other(s.turn); s.landed = -1;
  }
}

export function chooseTurn(state: State, persona: Persona, rand: () => number = Math.random): Turn {
  const side = state.turn;
  const search = new Search(persona, performance.now() + persona.time);
  type Option = { turn: Turn; next: State; score: number; bias: number };
  const options: Option[] = [];
  const moves: (Move | null)[] = state.phase === 'move' ? legalMoves(state) : [null];
  const sign = side ? -1 : 1, idle = !!persona.slack && rand() < persona.slack;
  for (const m of moves) {
    const t = clone(state);
    if (m) makeMove(t, m);
    const top = (u: State, buying: boolean, n: number): (Deal | null)[] => {
      if (idle) return [null];
      const ranked = possibleDeals(u).filter((d) => (d.kind === 'buy') === buying && d.cost <= u.cash[side])
        .map((d) => ({ d, g: dealGain(u, d, side, persona) })).sort((a, b) => b.g - a.g);
      return [null, ...ranked.slice(0, n).map((r) => r.d)];
    };
    for (const buy of top(t, true, 2)) {
      const u = clone(t);
      if (buy) playDeal(u, buy);
      for (const build of top(u, false, 2)) {
        const v = clone(u), deals = [buy, build].filter((d) => d !== null);
        if (build) playDeal(v, build);
        // With money to spare, keep building.
        if (build) for (let n = 0; n < 5; n++) { const more = bestBuild(v, side, persona, 3); if (!more) break; playDeal(v, more); deals.push(more); }
        endTurn(v);
        let score: number;
        if (v.result) score = v.result.winner === side ? WIN : v.result.winner === -1 ? 0 : -WIN;
        else score = sign * evaluate(v, persona);
        const bias = persona.noise * (rand() - 0.5) * 2 + rand() * 4 - (!persona.slack && !v.result && winningLots(v, other(side)).length ? 5e4 : 0);
        options.push({ turn: { move: m, deals }, next: v, score: score + bias, bias });
      }
    }
  }
  options.sort((a, b) => b.score - a.score);
  let best = options[0];
  if (!best) return { move: null, deals: [] };
  if (best.next.result && best.score >= WIN / 2) return best.turn;
  let pool = options.slice(0, 160);
  try {
    for (let depth = 1; depth <= persona.depth; depth++) {
      let alpha = -Infinity;
      const scored: Option[] = [];
      let top = pool[0];
      for (const o of pool) {
        const v = o.next.result ? o.score : -search.negamax(o.next, depth - 1, -Infinity, -(alpha - o.bias), 1) + o.bias;
        scored.push({ ...o, score: v });
        if (v > alpha) { alpha = v; top = o; best = o; }
      }
      best = top;
      pool = scored.sort((a, b) => b.score - a.score).slice(0, Math.max(24, 110 >> depth));
      if (alpha > WIN / 2) break;
    }
  } catch (e) { if (!(e instanceof Timeout)) throw e; }
  return best.turn;
}
