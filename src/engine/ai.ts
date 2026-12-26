/**
 * The rival. Alpha-beta over whole turns (move + deal + income). Inside the tree each move is paired with one
 * sensible deal picked by a cheap estimate; at the root every promising deal is searched properly.
 */
import {
  N, SQUARES, MAX_ROUND, CROWN_SQUARE, HIRE_COST, KING, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, SETS, STIPEND,
  districtOf, lotValue, priceOf, baseYield, buildCost, row, col,
} from './board.ts';
import type { PieceType, Side } from './board.ts';
import {
  attacked, clone, dealBlock, endTurn, festivalPair, inCheck, legalMoves, makeMove, other, playDeal, playMove,
  possibleDeals, pseudoTargets, rentFor, sideOf, setsHeld, hasMonopoly, holdsCrown, squatted, takeoverCost, kingSquare,
} from './rules.ts';
import type { Deal, Move, State } from './rules.ts';

export interface Persona {
  id: string; name: string; title: string; blurb: string;
  /** Milliseconds to think, and the deepest search in turns. */
  time: number; depth: number;
  /** Random error added to root scores, in money. */
  noise: number;
  army: number; land: number; attack: number;
}

export const PERSONAS: Persona[] = [
  { id: 'penny', name: 'Penny Farthing', title: 'Letting agent, first week', blurb: 'Buys whatever is nearest. Rarely looks past the next move.', time: 250, depth: 1, noise: 260, army: 0.7, land: 0.9, attack: 0.2 },
  { id: 'baron', name: 'Baron Ashlar', title: 'Old money, new hotels', blurb: 'Builds early, squeezes rents and races for two whole districts.', time: 700, depth: 2, noise: 25, army: 1, land: 1.15, attack: 1 },
  { id: 'madame', name: 'Madame Zugzwang', title: 'Undefeated since the war', blurb: 'Reads several turns ahead and will happily trade a street for your king.', time: 1500, depth: 5, noise: 0, army: 1.15, land: 1, attack: 1.6 },
];

export interface Turn { move: Move | null; deal: Deal | null }

const PIECE_VALUE = [0, 110, 310, 320, 460, 860, 0];
const WIN = 1e6;

/** Score from side 0's point of view, in money. */
export function evaluate(s: State, w: Pick<Persona, 'army' | 'land' | 'attack'>): number {
  const left = MAX_ROUND - s.round;
  const horizon = Math.min(9, left);
  const fest = festivalPair(s);
  const score = [0, 0], sets = [0, 0], income = [STIPEND, STIPEND];
  for (let d = 0; d < SETS.length; d++) {
    const set = SETS[d], n = set.lots.length;
    const own = [0, 0], y = [0, 0], held = [0, 0];
    for (const l of set.lots) {
      const o = s.owner[l], p = s.board[l];
      if (p) held[sideOf(p)]++;
      if (o < 0) continue;
      score[o] += lotValue(l, s.level[l]) * 0.55;
      if (p && sideOf(p) !== o) continue;
      own[o]++; y[o] += baseYield(l, s.level[l]);
    }
    for (let o = 0; o < 2; o++) {
      const full = own[o] === n;
      income[o] += y[o] * (full ? 2 : 1) * (fest === set.pair ? 1.4 : 1);
      if (full) { sets[o]++; score[o] += 90; }
      // Progress towards a set is worth something only while the rival has no deed in it.
      else if (own[1 - o] === 0) score[o] += (own[o] * own[o] * 14 + held[o] * 5);
      else score[o] += own[o] * 6;
    }
  }
  const co = s.owner[CROWN_SQUARE];
  if (co >= 0) {
    score[co] += lotValue(CROWN_SQUARE, s.level[CROWN_SQUARE]) * 0.55 + 30;
    if (holdsCrown(s, co as Side)) income[co] += baseYield(CROWN_SQUARE, s.level[CROWN_SQUARE]);
  }
  for (let o = 0; o < 2; o++) {
    score[o] = (score[o] + income[o] * horizon + (sets[o] >= 2 ? 900 : 0)) * w.land;
    score[o] += Math.min(s.cash[o], 500) * 0.8 + Math.max(0, s.cash[o] - 500) * 0.55;
  }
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
  const left = Math.min(9, MAX_ROUND - s.round);
  const cashRate = s.cash[side] - d.cost < 60 ? 1 : 0.8;
  if (d.kind === 'hire') {
    const front = MAX_ROUND - s.round > 5 ? 1 : 0.6;
    return PIECE_VALUE[d.piece] * w.army * front * 0.9 - d.cost * (cashRate + 0.05);
  }
  const dist = districtOf[d.at];
  let mine = 0, theirs = 0, n = 1;
  if (dist < SETS.length) {
    n = SETS[dist].lots.length;
    for (const l of SETS[dist].lots) {
      if (s.owner[l] === side && !squatted(s, l)) mine++;
      else if (s.owner[l] === other(side)) theirs++;
    }
  }
  const mult = mine === n ? 2 : 1;
  let gain = 0;
  if (d.kind === 'build') {
    gain = (baseYield(d.at, s.level[d.at] + 1) - baseYield(d.at, s.level[d.at])) * mult * left + d.cost * 0.55;
    if (s.level[d.at] === 0) gain += 14;
  } else {
    gain = lotValue(d.at, s.level[d.at]) * 0.55 + baseYield(d.at, s.level[d.at]) * left;
    if (d.kind === 'takeover') { gain *= 2; theirs--; if (theirs === n - 1) gain += 160; gain -= d.cost * 0.75; }
    if (mine === n - 1 && n > 1) gain += 130 + setsHeld(s, side) * 400;
    else if (n === 1) gain += 30;
    else if (theirs === 0) gain += (2 * mine + 1) * 14;
    else if (mine === 0 && theirs >= n - 2) gain += 40;
  }
  return gain * w.land - d.cost * cashRate;
}

class Timeout extends Error {}

class Search {
  w: Persona; deadline: number; nodes = 0;
  constructor(w: Persona, deadline: number) { this.w = w; this.deadline = deadline; }

  /** The deal used inside the tree: buy where we stand, otherwise the best building or hire. */
  quickDeal(s: State, to: number): Deal | null {
    const side = s.turn, cash = s.cash[side];
    let best: Deal | null = null, bestGain = 5;
    const offer = (d: Deal) => {
      if (d.cost > cash) return;
      const g = dealGain(s, d, side, this.w);
      if (g > bestGain) { bestGain = g; best = d; }
    };
    if (districtOf[to] >= 0) {
      if (s.owner[to] < 0) offer({ kind: 'buy', at: to, cost: priceOf(to) });
      else if (s.owner[to] !== side) offer({ kind: 'takeover', at: to, cost: takeoverCost(s, to) });
    }
    for (let i = N; i < SQUARES - N; i++) {
      if (s.owner[i] < 0) { if (s.board[i] && sideOf(s.board[i]) === side) offer({ kind: 'buy', at: i, cost: priceOf(i) }); }
      else if (s.owner[i] === side && s.level[i] < 2 && !squatted(s, i)) offer({ kind: 'build', at: i, cost: buildCost(i, s.level[i] + 1) });
    }
    return best;
  }

  negamax(s: State, depth: number, alpha: number, beta: number, ply: number): number {
    if ((++this.nodes & 255) === 0 && performance.now() > this.deadline) throw new Timeout();
    const side = s.turn, sign = side ? -1 : 1;
    const foe = other(side);
    if (attacked(s, kingSquare(s, foe), side)) return WIN - ply;
    if (hasMonopoly(s, side)) return WIN - ply;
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
        let k = cap ? 1000 + PIECE_VALUE[cap] * 4 - PIECE_VALUE[Math.abs(p)] : 0;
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
      if (!quiet) { const d = this.quickDeal(t, m.to); if (d) playDeal(t, d); }
      this.pass(t);
      const v = -this.negamax(t, depth - 1, -beta, -alpha, ply + 1);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    if (best === -Infinity) return attacked(s, kingSquare(s, side), foe) ? -WIN + ply : 0;
    return best;
  }

  /** Cheap stand-in for endTurn: flat income so the tree stays fast. */
  pass(s: State) {
    const me = s.turn;
    let inc = STIPEND;
    for (let i = N; i < SQUARES - N; i++) if (s.owner[i] === me) inc += baseYield(i, s.level[i]);
    s.cash[me] += inc;
    if (me === 1 && s.round < MAX_ROUND) s.round++;
    s.turn = other(me);
  }
}

export function chooseTurn(state: State, persona: Persona, rand: () => number = Math.random): Turn {
  const side = state.turn;
  const search = new Search(persona, performance.now() + persona.time);
  type Option = { turn: Turn; next: State; score: number; bias: number };
  const options: Option[] = [];
  const moves: (Move | null)[] = state.phase === 'move' ? legalMoves(state) : [null];
  const sign = side ? -1 : 1;
  for (const m of moves) {
    const t = clone(state);
    if (m) makeMove(t, m);
    const deals: (Deal | null)[] = [null];
    const ranked = possibleDeals(t).filter((d) => d.cost <= t.cash[side])
      .map((d) => ({ d, g: dealGain(t, d, side, persona) + (m && d.at === m.to ? 10 : 0) })).sort((a, b) => b.g - a.g);
    let hires = 0;
    for (const { d } of ranked) {
      if (d.kind === 'hire' && ++hires > 2) continue;
      if (dealBlock(t, d)) continue;
      deals.push(d);
      if (deals.length > 5) break;
    }
    for (const d of deals) {
      const u = clone(t);
      if (d) playDeal(u, d);
      endTurn(u);
      let score: number;
      if (u.result) score = u.result.winner === side ? WIN : u.result.winner === -1 ? 0 : -WIN;
      else score = sign * evaluate(u, persona);
      const bias = persona.noise * (rand() - 0.5) * 2 + rand() * 4;
      options.push({ turn: { move: m, deal: d }, next: u, score: score + bias, bias });
    }
  }
  options.sort((a, b) => b.score - a.score);
  let best = options[0];
  if (!best) return { move: null, deal: null };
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

/** Does this side have an obvious one-turn win or loss? Used by the coach, not the search. */
export const danger = (s: State, side: Side) => inCheck(s, side) || hasMonopoly(s, other(side));
export type { PieceType };
export { KNIGHT, BISHOP, ROOK, QUEEN, HIRE_COST };
