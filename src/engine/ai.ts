/**
 * The rival. Alpha-beta over whole turns (move, then buy and build). Inside the tree each move is paired with the
 * purchase and building a cheap estimate likes; at the root every promising pair is searched properly.
 */
import {
  N, SQUARES, TOP, PIECE_WORTH, RESALE, KING, PAWN, SETS,
  districtOf, lotValue, priceOf, baseRent, buildCost, row, col,
  isChance,
} from './board.ts';
import type { Side } from './board.ts';
import { DECK, cardMoney, estate, stakes } from './cards.ts';
import {
  attacked, clone, endTurn, legalMoves, makeMove, makeSale, makeDeal, drawCard, other, playDeal, playMove, forSale,
  possibleDeals, possibleSales, playSale, pseudoTargets, rentFor, sideOf, lotsHeld, setOwner, buildBlock, kingSquare,
} from './rules.ts';
import type { Deal, Move, Sale, State } from './rules.ts';

export interface Persona {
  id: string; name: string; title: string; blurb: string;
  /** Milliseconds to think, and the deepest search in turns. */
  time: number; depth: number;
  /** Random error added to root scores, in money. */
  noise: number;
  army: number; land: number; attack: number;
  /** Chance of forgetting to buy or build on a turn. */
  slack?: number;
  /** Chance of just playing any move that doesn't lose on the spot. */
  wander?: number;
}

/** The ids are what saved games and win counts are stored under, so they stay as they are. */
export const PERSONAS: Persona[] = [
  { id: 'lily', name: 'Lily', title: 'Beginner', blurb: 'Still learning, often moves at random.', time: 120, depth: 1, noise: 700, army: 0.6, land: 0.8, attack: 0, slack: 0.5, wander: 0.45 },
  { id: 'penny', name: 'Sam', title: 'Easy', blurb: 'Buys what’s nearest, rarely looks ahead.', time: 150, depth: 1, noise: 420, army: 0.7, land: 0.9, attack: 0.2, slack: 0.3 },
  { id: 'ben', name: 'Ben', title: 'Medium', blurb: 'Sees simple threats, slips now and then.', time: 250, depth: 2, noise: 170, army: 0.9, land: 1, attack: 0.6, slack: 0.12 },
  { id: 'baron', name: 'Claire', title: 'Hard', blurb: 'Races to complete sets and build.', time: 350, depth: 2, noise: 25, army: 1, land: 1.15, attack: 1 },
  { id: 'madame', name: 'Victor', title: 'Expert', blurb: 'Reads several turns ahead.', time: 600, depth: 5, noise: 0, army: 1.15, land: 1, attack: 1.6 },
];

export interface Turn { move: Move | null; sales: Sale[]; deals: Deal[] }

const PIECE_VALUE = [0, 110, 310, 320, 460, 860, 0];
const WIN = 1e6;
/** Share of a square's rent expected to come in over the rest of the game. */
const RENT_SHARE = 0.45;

/** Score from side 0's point of view, in money. */
export function evaluate(s: State, w: Pick<Persona, 'army' | 'land' | 'attack'>): number {
  const share = RENT_SHARE, score = [0, 0], force = [0, 0], assets = [s.cash[0], s.cash[1]];
  for (let d = 0; d < SETS.length; d++) {
    const own = [0, 0], rent = [0, 0];
    for (const l of SETS[d].lots) {
      const o = s.owner[l];
      if (o < 0) continue;
      const v = lotValue(l, s.level[l]); score[o] += v * 0.85; assets[o] += v * RESALE;
      own[o]++; rent[o] += baseRent(l, s.level[l]);
    }
    for (let o = 0; o < 2; o++) {
      const full = own[o] === SETS[d].lots.length;
      score[o] += rent[o] * share;
      if (full) score[o] += 160;
      else if (!own[1 - o]) score[o] += own[o] * own[o] * 18;
    }
  }
  // Cash in hand keeps the bailiffs away.
  for (let o = 0; o < 2; o++) score[o] = score[o] * w.land + Math.min(s.cash[o], 200) * 1.3 + Math.max(0, s.cash[o] - 200) * 0.85;
  for (let i = 0; i < SQUARES; i++) {
    const p = s.board[i];
    if (!p) continue;
    const o = sideOf(p), t = Math.abs(p), r = o ? N - 1 - row(i) : row(i), centre = 3 - Math.max(Math.abs(col(i) - 3), Math.abs(row(i) - 3));
    let v = PIECE_VALUE[t];
    if (t === PAWN) v += r * r * 5;
    else if (t === KING) v += r === 0 ? 40 + (col(i) === 2 || col(i) === 6 ? 30 : 0) + ((o ? s.castle >> 2 : s.castle) & 3 ? 14 : 0) : -12 * r;
    else v += centre * 9 + (r > 0 ? 8 : 0);
    score[o] += v * w.army; if (t !== KING && t !== PAWN) force[o] += PIECE_VALUE[t];
    assets[o] += PIECE_WORTH[t] * RESALE;
  }
  // With the heavy pieces well ahead, drive the bare king to the edge and walk the other king up to it.
  for (let o = 0; o < 2; o++) if (force[o] >= 440 && force[1 - o] <= force[o] - 300) {
    const a = kingSquare(s, o as Side), b = kingSquare(s, (1 - o) as Side), edge = Math.max(Math.abs(col(b) - 3.5), Math.abs(row(b) - 3.5)), gap = Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b));
    score[o] += (edge * 45 + (14 - gap) * 14) * (force[1 - o] ? 0.5 : 1);
  }
  // Bankruptcy loses the game too: the less a side has left to sell, the closer it is.
  for (let o = 0; o < 2; o++) score[o] -= 1100 * Math.exp(-assets[o] / 450);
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
  const left = s.cash[side] - d.cost, cost = d.cost * 0.85 + Math.max(0, 200 - left) * 0.45, dist = districtOf[d.at];
  // A building is worth its rent, and a little more for being on the way to the next.
  if (d.kind === 'build') return ((baseRent(d.at, s.level[d.at] + 1) - baseRent(d.at, s.level[d.at])) * RENT_SHARE + d.cost * 0.85) * w.land - cost;
  const mine = lotsHeld(s, dist, side), theirs = lotsHeld(s, dist, other(side));
  let gain = d.cost * 0.85 + baseRent(d.at, 0) * RENT_SHARE + 8;
  if (mine === 2) gain += 160;
  else if (!theirs) gain += (2 * mine + 1) * 18;
  // Owning one square of a set keeps it from the rival.
  if (!mine) gain += theirs === 2 ? 110 : theirs * 18;
  return gain * w.land - cost;
}

/** Sells whatever hurts least until the debt is paid. False if there isn't enough to sell. */
export function settle(s: State, log?: Sale[]): boolean {
  while (s.debt > 0) {
    const all = possibleSales(s); if (!all.length) return false;
    let best = all[0], bestLoss = Infinity;
    for (const x of all) {
      const over = Math.max(0, x.gain - s.debt), d = districtOf[x.at];
      const loss = x.kind === 'piece' ? PIECE_VALUE[Math.abs(s.board[x.at])] - over * 0.85
        : x.kind === 'building' ? buildCost(x.at, s.level[x.at]) * 0.85 + (baseRent(x.at, s.level[x.at]) - baseRent(x.at, s.level[x.at] - 1)) * RENT_SHARE - over * 0.85
          : priceOf(x.at) * 0.85 + (setOwner(s, d) === s.turn ? 160 : lotsHeld(s, d, other(s.turn)) ? 25 : lotsHeld(s, d, s.turn) * 18) - over * 0.85;
      const rate = loss / Math.min(x.gain, s.debt); if (rate < bestLoss) { bestLoss = rate; best = x; }
    }
    playSale(s, best); log?.push(best);
  }
  return true;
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

/** Landing on Chance, for planning: the average of the whole deck. The rival never looks at the card on top. False if that ruins them. */
function average(s: State, side: Side): boolean {
  const me = estate(s.owner, s.level, side), foe = estate(s.owner, s.level, other(side)); let a = 0, b = 0; const times = stakes(s.round);
  for (const c of DECK) { const [x, y] = cardMoney(c.do, me, foe, times); a += x; b += y; }
  const left = s.cash[other(side)] + Math.round(b / DECK.length); s.cash[side] += Math.round(a / DECK.length); s.cash[other(side)] = Math.max(0, left); s.due = Math.max(0, -left);
  if (s.cash[side] >= 0) return true;
  s.debt = -s.cash[side]; s.debtTo = -1; s.cash[side] = 0; return settle(s);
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
    for (let n = 0; n < 2; n++) { const b = bestBuild(s, side, this.w, TOP); if (!b) break; playDeal(s, b); }
  }

  negamax(s: State, depth: number, alpha: number, beta: number, ply: number): number {
    if ((++this.nodes & 255) === 0 && performance.now() > this.deadline) throw new Timeout();
    const side = s.turn, sign = side ? -1 : 1;
    if (s.debt) return -WIN + ply;
    const foe = other(side);
    if (attacked(s, kingSquare(s, foe), side)) return WIN - ply;
    // Never stop on a check: look at every way out, so a coming mate is seen.
    const checked = depth <= 0 && depth > -3 && attacked(s, kingSquare(s, side), foe), quiet = depth <= 0 && !checked;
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
        let k = cap ? 1000 + (PIECE_VALUE[cap] + PIECE_WORTH[cap]) * 4 - PIECE_VALUE[Math.abs(p)] : 0;
        if (s.owner[to] < 0 && districtOf[to] >= 0) k += priceOf(to); else if (isChance(to)) k += 40;
        moves.push({ from: i, to, k: k - rent });
      }
    }
    if (!moves.length) return quiet ? best : attacked(s, kingSquare(s, side), foe) ? -WIN + ply : sign * evaluate(s, this.w);
    moves.sort((a, b) => b.k - a.k);
    for (const m of moves) {
      const t = clone(s);
      playMove(t, m);
      if (attacked(t, kingSquare(t, side), foe)) continue;
      if (t.debt && !settle(t)) { best = Math.max(best, -WIN + ply); continue; }
      if (isChance(m.to) && !average(t, side)) { best = Math.max(best, -WIN / 4); continue; }
      if (depth > 0) this.quickDeals(t);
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
    if (s.turn === 1) s.round++;
    s.turn = other(s.turn); s.landed = -1; s.debt = s.due; s.debtTo = -1; s.due = 0;
    // Still owing afterwards means they are finished.
    if (s.debt) settle(s);
  }
}

export function chooseTurn(state: State, persona: Persona, rand: () => number = Math.random): Turn {
  const side = state.turn;
  // A bill comes first. What to do next is a fresh decision once it is paid.
  if (state.phase === 'debt') { const sales: Sale[] = []; settle(clone(state), sales); return { move: null, sales, deals: [] }; }
  const search = new Search(persona, performance.now() + (state.phase === 'move' ? persona.time : Math.min(persona.time, 200)));
  type Option = { turn: Turn; next: State; score: number; bias: number };
  const options: Option[] = [];
  const moves: (Move | null)[] = state.phase === 'move' ? legalMoves(state) : [null];
  const sign = side ? -1 : 1, idle = !!persona.slack && rand() < persona.slack;
  for (const m of moves) {
    if (options.length && performance.now() > search.deadline + 150) break; // a very slow machine goes with what it has looked at
    const t = clone(state), sales: Sale[] = [];
    if (m) makeMove(t, m);
    if (t.debt && !settle(t, sales)) { options.push({ turn: { move: m, sales, deals: [] }, next: t, score: -WIN, bias: 0 }); t.result ??= { winner: other(side), by: 'bankrupt' }; continue; }
    const card = t.phase === 'card', ruined = card && !average(t, side);
    if (ruined) { t.debt = 0; t.debtTo = -1; }
    if (!t.result) t.phase = 'deal';
    const top = (u: State, buying: boolean, n: number): (Deal | null)[] => {
      if (idle || card) return [null];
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
        if (build) for (let n = 0; n < 8; n++) { const more = bestBuild(v, side, persona, TOP); if (!more) break; playDeal(v, more); deals.push(more); }
        endTurn(v);
        // The rival may start by settling a bill.
        if (v.debt && !v.result) { if (settle(v)) v.phase = 'move'; else v.result = { winner: side, by: 'bankrupt' }; }
        let score: number;
        if (v.result) score = v.result.winner === side ? WIN : v.result.winner < 0 ? 0 : -WIN;
        else score = sign * evaluate(v, persona);
        const bias = persona.noise * (rand() - 0.5) * 2 + rand() * 4 - (ruined ? 3000 : 0);
        options.push({ turn: { move: m, sales, deals }, next: v, score: score + bias, bias });
      }
    }
  }
  options.sort((a, b) => b.score - a.score);
  let best = options[0];
  if (!best) return { move: null, sales: [], deals: [] };
  if (persona.wander && rand() < persona.wander) { const safe = options.filter((o) => o.score > -WIN / 2); if (safe.length) return safe[(rand() * safe.length) | 0].turn; }
  if (best.next.result && best.score >= WIN / 2) return best.turn;
  let pool = options.slice(0, 160);
  try {
    // Fewer pieces, fewer moves: look further ahead so endings get finished.
    const men = state.board.reduce((n, p) => n + (p ? 1 : 0), 0), deepest = persona.depth + (persona.depth > 1 ? (men < 9 ? 3 : men < 14 ? 2 : men < 20 ? 1 : 0) : men < 9 ? 1 : 0);
    for (let depth = 1; depth <= deepest; depth++) {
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

/** A plain answer that needs no search: pay what is owed, or the cheapest legal move. Used if the search ever fails, so a game can't stop dead. */
export function anyTurn(s: State): Turn {
  const sales: Sale[] = []; if (s.phase === 'debt') { settle(clone(s), sales); return { move: null, sales, deals: [] }; }
  const side = s.turn, m = s.phase === 'move' ? legalMoves(s).sort((a, b) => rentFor(s, a.to, side) - rentFor(s, b.to, side))[0] ?? null : null; return { move: m, sales, deals: [] };
}

/** Plays one whole turn for the side to move, cards and debts included. `seen` hears about each step. */
export function takeTurn(s: State, persona: Persona, rand?: () => number, seen: (what: 'move' | 'card' | 'sale' | 'deal', x: any) => void = () => {}): void {
  const side = s.turn;
  while (!s.result && s.turn === side) {
    if (s.phase === 'card') { seen('card', drawCard(s)); continue; }
    const debt = s.phase === 'debt', t = chooseTurn(s, persona, rand);
    if (t.move) seen('move', makeMove(s, t.move));
    for (const x of t.sales) if (!s.result) { makeSale(s, x); seen('sale', x); }
    if (debt || (s.phase as string) === 'card' || s.result) continue;
    for (const d of t.deals) { makeDeal(s, d); seen('deal', d); }
    endTurn(s);
  }
}
