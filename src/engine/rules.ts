/**
 * Rook & Rent rules. A turn is one chess move. If it lands on an unowned coloured square you may buy that square; then you may build.
 * Landing on a Chance square draws a card. Money comes from rent, captures and cards. A bill you can't cover in cash is a debt: sell buildings, then squares, then pieces.
 * There are two ways to win: checkmate, or a rival with nothing left to sell.
 * Functions mutate the state they are given; clone first if you need the old one.
 */
import {
  N, SQUARES, TOP, RESALE, QUIET_LIMIT, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, PIECE_WORTH, SETS, START_CASH,
  districtOf, priceOf, isChance, baseRent, buildCost, lotValue, isLot, col, row, sq, inside,
} from './board.ts';
import { DECK, cardMoney, estate, stakes } from './cards.ts';
import type { Card } from './cards.ts';
import type { Side } from './board.ts';

export type Result = { winner: Side | -1; by: 'checkmate' | 'bankrupt' | 'stalemate' | 'repetition' | 'draw' };

export interface State {
  /** Signed piece per square: positive is side 0, negative is side 1. */
  board: Int8Array;
  owner: Int8Array;
  level: Int8Array;
  cash: [number, number];
  turn: Side;
  phase: 'move' | 'card' | 'debt' | 'deal' | 'over';
  /** What the side to move still owes after handing over all its cash, and to whom: a side, or -1 for the bank. */
  debt: number; debtTo: Side | -1;
  /** The same for the other side, when a card bills both. It is settled at the start of their turn. */
  due: number; dueTo: Side | -1;
  /** Fixes the order of the Chance deck for the whole game, so taking a move back can't change the card. */
  seed: number; drawn: number;
  round: number;
  /** Where the side to move landed this turn, or -1. Only this square can be bought. */
  landed: number;
  /** Turns since anything last changed for good. */
  quiet: number;
  /** Castling still open, as bits: 1 and 2 are side 0's king and queen side, 4 and 8 side 1's. */
  castle: number;
  /** The square a pawn has just stepped over, if a rival pawn stands ready to take it there; otherwise -1. */
  ep: number;
  /** Fingerprints of the positions since the last lasting change, to spot repetition. Never edited in place: clones share it. */
  seen: readonly number[];
  result: Result | null;
}

/** `promo` is what a pawn becomes on the last row; a queen if left out. */
export interface Move { from: number; to: number; promo?: number }
export type Deal =
  | { kind: 'buy'; at: number; cost: number }
  | { kind: 'build'; at: number; cost: number };

/** Something given up to pay a debt. */
export type Sale = { kind: 'building' | 'square' | 'piece'; at: number; gain: number };

export const sideOf = (p: number): Side => (p > 0 ? 0 : 1);
export const other = (s: Side): Side => (s ? 0 : 1);

/** Small deterministic generator (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BACK = [ROOK, KNIGHT, BISHOP, QUEEN, KING, BISHOP, KNIGHT, ROOK];

export function newGame(seed = (Math.random() * 2 ** 31) | 0): State {
  const s: State = {
    board: new Int8Array(SQUARES), owner: new Int8Array(SQUARES).fill(-1), level: new Int8Array(SQUARES),
    cash: [...START_CASH], turn: 0, phase: 'move', debt: 0, debtTo: -1, due: 0, dueTo: -1, seed, drawn: 0, round: 1, landed: -1, quiet: 0, castle: 15, ep: -1, seen: [], result: null,
  };
  for (let c = 0; c < N; c++) {
    s.board[sq(c, 0)] = BACK[c]; s.board[sq(c, 1)] = PAWN;
    s.board[sq(c, N - 1)] = -BACK[c]; s.board[sq(c, N - 2)] = -PAWN;
  }
  s.seen = [fingerprint(s)];
  return s;
}

export const clone = (s: State): State => ({
  board: s.board.slice(), owner: s.owner.slice(), level: s.level.slice(), cash: [s.cash[0], s.cash[1]],
  turn: s.turn, phase: s.phase, debt: s.debt, debtTo: s.debtTo, due: s.due, dueTo: s.dueTo, seed: s.seed, drawn: s.drawn, round: s.round, landed: s.landed, quiet: s.quiet, castle: s.castle, ep: s.ep, seen: s.seen, result: s.result,
});

export const toJSON = (s: State) => ({ ...s, cash: [...s.cash] as State['cash'], board: [...s.board], owner: [...s.owner], level: [...s.level], seen: [...s.seen] });
/** Saves from before castling and en passant get the starting rights; a king or rook that has left home loses them anyway. */
export const fromJSON = (j: ReturnType<typeof toJSON>): State => ({
  ...j, castle: j.castle ?? 15, ep: j.ep ?? -1, seen: j.seen ?? [], cash: [...j.cash] as State['cash'], board: Int8Array.from(j.board), owner: Int8Array.from(j.owner), level: Int8Array.from(j.level),
});

// ---------------------------------------------------------------- money

/** Squares a side owns in a colour set. */
export function lotsHeld(s: State, d: number, side: Side): number {
  let n = 0;
  for (const l of SETS[d].lots) if (s.owner[l] === side) n++;
  return n;
}
/** Who owns every square of a set, or -1. */
export function setOwner(s: State, d: number): Side | -1 {
  const [a, b, c] = SETS[d].lots, o = s.owner[a];
  return o >= 0 && s.owner[b] === o && s.owner[c] === o ? (o as Side) : -1;
}
export function setsHeld(s: State, side: Side): number {
  let n = 0;
  for (let d = 0; d < SETS.length; d++) if (setOwner(s, d) === side) n++;
  return n;
}
/** Rent a square charges its owner's rival. */
export const rentOf = (s: State, at: number, level = s.level[at]): number => (s.owner[at] < 0 ? 0 : baseRent(at, level));
/** What `side` pays to land here. */
export const rentFor = (s: State, at: number, side: Side): number => (s.owner[at] < 0 || s.owner[at] === side ? 0 : rentOf(s, at));

/** Cash, plus every deed, building and piece at cost. */
export function netWorth(s: State, side: Side): number {
  let t = s.cash[side];
  for (let i = 0; i < SQUARES; i++) {
    if (s.owner[i] === side) t += lotValue(i, s.level[i]);
    const p = s.board[i];
    if (p && sideOf(p) === side) t += PIECE_WORTH[Math.abs(p)];
  }
  return t;
}

// ---------------------------------------------------------------- movement

const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALL = [...DIAG, ...ORTH];
const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const RAYS = SQUARE_RAYS();
const HOPS = Array.from({ length: SQUARES }, (_, s) => reach(s, JUMPS));
const STEPS = Array.from({ length: SQUARES }, (_, s) => reach(s, ALL));

function reach(s: number, deltas: number[][]) {
  return deltas.map(([dc, dr]) => [col(s) + dc, row(s) + dr]).filter(([c, r]) => inside(c, r)).map(([c, r]) => sq(c, r));
}
function SQUARE_RAYS() {
  return Array.from({ length: SQUARES }, (_, s) => ALL.map(([dc, dr]) => {
    const ray: number[] = [];
    for (let c = col(s) + dc, r = row(s) + dr; inside(c, r); c += dc, r += dr) ray.push(sq(c, r));
    return ray;
  }));
}

/** Every square this piece could reach, ignoring rent and king safety. */
export function pseudoTargets(s: State, from: number, out: number[] = []): number[] {
  const p = s.board[from], side = sideOf(p), type = Math.abs(p);
  const free = (t: number) => !s.board[t] || sideOf(s.board[t]) !== side;
  if (type === PAWN) {
    const dr = side ? -1 : 1, c = col(from), r = row(from) + dr;
    if (r < 0 || r >= N) return out;
    if (!s.board[sq(c, r)]) {
      out.push(sq(c, r));
      // The usual double step from the starting row.
      if (row(from) === (side ? N - 2 : 1) && !s.board[sq(c, r + dr)]) out.push(sq(c, r + dr));
    }
    for (const dc of [-1, 1]) {
      if (c + dc < 0 || c + dc >= N) continue;
      const t = sq(c + dc, r);
      if (s.board[t] ? sideOf(s.board[t]) !== side : t === s.ep && s.board[sq(c + dc, row(from))] === (side ? PAWN : -PAWN)) out.push(t);
    }
  } else if (type === KNIGHT || type === KING) {
    for (const t of (type === KNIGHT ? HOPS : STEPS)[from]) if (free(t)) out.push(t);
    if (type === KING && s.castle) castling(s, from, side, out);
  } else {
    const a = type === ROOK ? 4 : 0, b = type === BISHOP ? 4 : 8;
    for (let k = a; k < b; k++) {
      for (const t of RAYS[from][k]) {
        if (free(t)) out.push(t);
        if (s.board[t]) break;
      }
    }
  }
  return out;
}

/** The king goes two squares towards an unmoved rook. Nothing may stand between them, and it may not start in, cross or reach an attacked square. */
function castling(s: State, from: number, side: Side, out: number[]) {
  const home = sq(4, side ? N - 1 : 0), rook = side ? -ROOK : ROOK, foe = other(side), bits = side ? s.castle >> 2 : s.castle; if (from !== home || !(bits & 3)) return;
  const b = s.board, k = bits & 1 && b[home + 3] === rook && !b[home + 1] && !b[home + 2], q = bits & 2 && b[home - 4] === rook && !b[home - 1] && !b[home - 2] && !b[home - 3];
  if ((!k && !q) || attacked(s, home, foe)) return;
  if (k && !attacked(s, home + 1, foe) && !attacked(s, home + 2, foe)) out.push(home + 2);
  if (q && !attacked(s, home - 1, foe) && !attacked(s, home - 2, foe)) out.push(home - 2);
}
/** Castling rights lost when anything leaves or lands on a square. */
const RIGHTS = Array.from({ length: SQUARES }, (_, i) => (({ [sq(0, 0)]: 2, [sq(4, 0)]: 3, [sq(7, 0)]: 1, [sq(0, N - 1)]: 8, [sq(4, N - 1)]: 12, [sq(7, N - 1)]: 4 }) as Record<number, number>)[i] ?? 0);

/** Can `by` capture on this square right now? */
export function attacked(s: State, at: number, by: Side): boolean {
  const sign = by ? -1 : 1, b = s.board;
  for (const t of HOPS[at]) if (b[t] === sign * KNIGHT) return true;
  for (const t of STEPS[at]) if (b[t] === sign * KING) return true;
  const pr = row(at) + (by ? 1 : -1);
  if (pr >= 0 && pr < N) {
    const c = col(at);
    if (c > 0 && b[sq(c - 1, pr)] === sign * PAWN) return true;
    if (c < N - 1 && b[sq(c + 1, pr)] === sign * PAWN) return true;
  }
  for (let k = 0; k < 8; k++) {
    const slider = sign * (k < 4 ? BISHOP : ROOK);
    for (const t of RAYS[at][k]) {
      const p = b[t];
      if (p) { if (p === slider || p === sign * QUEEN) return true; break; }
    }
  }
  return false;
}

export function kingSquare(s: State, side: Side): number {
  return s.board.indexOf(side ? -KING : KING);
}
export const inCheck = (s: State, side: Side) => attacked(s, kingSquare(s, side), other(side));

/** Captures (and collects for it), pays rent as far as the cash goes, promotes. No legality checks and no phase change. */
export function playMove(s: State, m: Move): { rent: number; captured: number; prize: number; promoted: boolean; victim: number; rook: [number, number] | null } {
  const p = s.board[m.from], side = sideOf(p);
  const type = Math.abs(p), passant = type === PAWN && col(m.from) !== col(m.to) && !s.board[m.to], victim = passant ? sq(col(m.to), row(m.from)) : m.to;
  const captured = s.board[victim], prize = PIECE_WORTH[Math.abs(captured)];
  s.cash[side] += prize;
  const rent = rentFor(s, m.to, side), paid = Math.min(rent, s.cash[side]);
  s.cash[side] -= paid; s.cash[other(side)] += paid; s.debt = rent - paid; s.debtTo = other(side);
  s.landed = m.to;
  s.quiet = captured || rent || type === PAWN ? 0 : s.quiet + 1;
  const promoted = type === PAWN && row(m.to) === (side ? 0 : N - 1);
  if (passant) s.board[victim] = 0;
  s.board[m.to] = promoted ? (side ? -1 : 1) * (m.promo ?? QUEEN) : p;
  s.board[m.from] = 0;
  const step = m.to - m.from, rook: [number, number] | null = type === KING && Math.abs(step) === 2 ? [step > 0 ? m.to + 1 : m.to - 2, (m.from + m.to) / 2] : null;
  if (rook) { s.board[rook[1]] = s.board[rook[0]]; s.board[rook[0]] = 0; }
  s.castle &= ~(RIGHTS[m.from] | RIGHTS[m.to]); s.ep = -1;
  if (type === PAWN && Math.abs(step) === 2 * N) { const foe = side ? PAWN : -PAWN, c = col(m.to); if ((c > 0 && s.board[m.to - 1] === foe) || (c < N - 1 && s.board[m.to + 1] === foe)) s.ep = (m.from + m.to) / 2; }
  return { rent, captured, prize, promoted, victim, rook };
}

/** What landing somewhere would mean for the purse: paid from cash, something has to be sold, or bankruptcy. */
export type Toll = 'cash' | 'sell' | 'ruin';
/** All reachable squares for a piece. `blocked` marks those that would leave its own king in check. */
export function movesFrom(s: State, from: number): { to: number; rent: number; toll: Toll; blocked: boolean }[] {
  const side = sideOf(s.board[from]);
  return pseudoTargets(s, from).filter((to) => Math.abs(s.board[to]) !== KING).map((to) => {
    const rent = rentFor(s, to, side), t = clone(s);
    playMove(t, { from, to });
    const blocked = inCheck(t, side);
    return { to, rent, blocked, toll: !t.debt ? 'cash' : !blocked && covers(t) ? 'sell' : 'ruin' };
  });
}
/** What a pawn can become, best first. */
export const PROMOTIONS = [QUEEN, ROOK, BISHOP, KNIGHT];
export function legalMoves(s: State, side: Side = s.turn): Move[] {
  const out: Move[] = [];
  for (let i = 0; i < SQUARES; i++) {
    if (!s.board[i] || sideOf(s.board[i]) !== side) continue;
    const last = Math.abs(s.board[i]) === PAWN && row(i) === (side ? 1 : N - 2);
    for (const m of movesFrom(s, i)) if (!m.blocked) { if (last) for (const promo of PROMOTIONS) out.push({ from: i, to: m.to, promo }); else out.push({ from: i, to: m.to }); }
  }
  return out;
}

// ---------------------------------------------------------------- debts

/** Everything the side to move could sell right now. Buildings and squares go first; pieces only once no property is left. */
export function possibleSales(s: State): Sale[] {
  const side = s.turn, out: Sale[] = [], checked = inCheck(s, side);
  for (const d of SETS) {
    let top = 0; for (const l of d.lots) if (s.owner[l] === side) top = Math.max(top, s.level[l]);
    const full = setOwner(s, d.id) === side;
    for (const l of d.lots) {
      if (s.owner[l] !== side) continue;
      // A full set comes down as evenly as it went up, and keeps its land until the last building is gone.
      if (s.level[l] > 0) { if (!full || s.level[l] === top) out.push({ kind: 'building', at: l, gain: Math.round(buildCost(l, s.level[l]) * RESALE) }); }
      else if (!full || !top) out.push({ kind: 'square', at: l, gain: Math.round(priceOf(l) * RESALE) });
    }
  }
  if (out.length) return out;
  // A bill settled before moving must not uncover an attack on the rival's king: it would be there for the taking.
  const early = s.landed < 0, unmask: Sale[] = [];
  for (let i = 0; i < SQUARES; i++) {
    const p = s.board[i], t = Math.abs(p);
    if (!p || t === KING || sideOf(p) !== side) continue;
    // A piece that is shielding its king has to stay.
    s.board[i] = 0; const open = inCheck(s, side), bare = early && inCheck(s, other(side)); s.board[i] = p;
    if (!open || checked) (bare ? unmask : out).push({ kind: 'piece', at: i, gain: Math.round(PIECE_WORTH[t] * RESALE) });
  }
  return out.length ? out : unmask;
}
export function playSale(s: State, x: Sale): void {
  const me = s.turn, paid = Math.min(s.debt, x.gain);
  if (x.kind === 'building') s.level[x.at]--; else if (x.kind === 'square') s.owner[x.at] = -1; else { s.board[x.at] = 0; s.castle &= ~RIGHTS[x.at]; }
  s.debt -= paid; if (s.debtTo !== -1) s.cash[s.debtTo] += paid; s.cash[me] += x.gain - paid;
}
/** Would selling everything clear the debt? */
function covers(s: State): boolean {
  const t = clone(s);
  while (t.debt > 0) { const x = possibleSales(t); if (!x.length) return false; playSale(t, x[0]); }
  return true;
}

// ---------------------------------------------------------------- chance

/** The card on top of the deck. It is shuffled again after every sixteen. */
export function topCard(s: State): Card {
  const n = DECK.length, r = rng(s.seed + Math.floor(s.drawn / n) * 7919), order = DECK.map((_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  return DECK[order[s.drawn % n]];
}
/** Square a free building would go on: the dearest that can be built. -1 if none. */
export function giftSquare(s: State, side: Side): number {
  let best = -1; for (let i = 0; i < SQUARES; i++) if (!buildBlock(s, i, side) && (best < 0 || buildCost(i, s.level[i] + 1) > buildCost(best, s.level[best] + 1))) best = i;
  return best;
}
/** Square a storm would hit: the dearest building, tallest in its set so the set stays even. */
export function stormSquare(s: State, side: Side): number {
  let best = -1;
  for (const d of SETS) { const full = setOwner(s, d.id) === side, top = Math.max(...d.lots.map((l) => s.level[l])); for (const l of d.lots) if (s.owner[l] === side && s.level[l] && (!full || s.level[l] === top) && (best < 0 || lotValue(l, s.level[l]) > lotValue(best, s.level[best]))) best = l; }
  return best;
}
/** What the top card does in this position: money for the drawer and the rival, and the square it changes. */
export function cardEffect(s: State): { card: Card; money: [number, number]; at: number } {
  const card = topCard(s), me = s.turn, k = card.do.kind;
  return { card, money: cardMoney(card.do, estate(s.owner, s.level, me), estate(s.owner, s.level, other(me)), stakes(s.round)), at: k === 'gift' ? giftSquare(s, me) : k === 'storm' ? stormSquare(s, me) : -1 };
}
export function drawCard(s: State) {
  if (s.phase !== 'card') throw new Error('no card to draw');
  const r = cardEffect(s), me = s.turn, foe = other(me), k = r.card.do.kind, toRival = k === 'rival' || k === 'claim';
  s.drawn++; s.quiet = 0;
  if (r.at >= 0) s.level[r.at] += k === 'gift' ? 1 : -1;
  const [a, b] = r.money;
  for (const [side, n] of [[me, a], [foe, b]] as [Side, number][]) {
    if (n >= 0) { if (!toRival) s.cash[side] += n; continue; }
    const paid = Math.min(-n, s.cash[side]), left = -n - paid, to: Side | -1 = toRival ? other(side) : -1;
    s.cash[side] -= paid; if (to !== -1) s.cash[to] += paid;
    if (side === me) { s.debt = left; s.debtTo = to; } else { s.due = left; s.dueTo = to; }
  }
  afterDebt(s);
  return r;
}

// ---------------------------------------------------------------- deals

/** Why a square can't be built on, or null if it can (ignoring cash). Building needs the full colour set, and a set goes up evenly. */
export function buildBlock(s: State, at: number, side: Side): 'max' | 'set' | 'even' | 'owner' | null {
  if (s.owner[at] !== side) return 'owner';
  if (s.level[at] >= TOP) return 'max';
  if (setOwner(s, districtOf[at]) !== side) return 'set';
  for (const l of SETS[districtOf[at]].lots) if (s.level[l] < s.level[at]) return 'even';
  return null;
}
/** The square just landed on, if it is still for sale; otherwise -1. */
export const forSale = (s: State) => (s.landed >= 0 && isLot(s.landed) && s.owner[s.landed] < 0 ? s.landed : -1);

/** Every deal the side could still make this turn if it had the money. */
export function possibleDeals(s: State, side: Side = s.turn): Deal[] {
  const out: Deal[] = [], at = forSale(s);
  if (at >= 0) out.push({ kind: 'buy', at, cost: priceOf(at) });
  for (const d of SETS) for (const i of d.lots) if (!buildBlock(s, i, side)) out.push({ kind: 'build', at: i, cost: buildCost(i, s.level[i] + 1) });
  return out;
}

export function playDeal(s: State, d: Deal): void {
  s.quiet = 0;
  s.cash[s.turn] -= d.cost;
  if (d.kind === 'buy') s.owner[d.at] = s.turn;
  else s.level[d.at]++;
}
export const canAfford = (s: State, d: Deal) => d.cost <= s.cash[s.turn];
export const legalDeals = (s: State) => possibleDeals(s).filter((d) => canAfford(s, d));

// ---------------------------------------------------------------- turn flow

export type GameEvent =
  | { type: 'pass'; side: Side }
  | { type: 'over'; result: Result };

export function makeMove(s: State, m: Move) {
  if (s.phase !== 'move') throw new Error('not the move phase');
  const r = playMove(s, m);
  if (isChance(m.to)) s.phase = 'card'; else afterDebt(s);
  return r;
}
/** Moves on once the debt is clear, or ends the game if it never can be. */
function afterDebt(s: State) {
  if (!s.debt) { if (s.landed >= 0) s.phase = 'deal'; else startTurn(s); }
  else if (possibleSales(s).length) s.phase = 'debt';
  else { s.phase = 'over'; s.result = { winner: other(s.turn), by: 'bankrupt' }; }
}
export function makeSale(s: State, x: Sale): void {
  if (s.phase !== 'debt') throw new Error('nothing owed');
  if (!possibleSales(s).some((q) => q.kind === x.kind && q.at === x.at && q.gain === x.gain)) throw new Error('not allowed');
  playSale(s, x);
  afterDebt(s);
}
/** One deal. The turn stays open so a square can be bought and built on in one go; call endTurn when done. */
export function makeDeal(s: State, d: Deal): void {
  if (s.phase !== 'deal') throw new Error('not the deal phase');
  if (!legalDeals(s).some((q) => q.kind === d.kind && q.at === d.at && q.cost === d.cost)) throw new Error('not allowed');
  playDeal(s, d);
}

/** Hands over the turn. A bill left over from the rival's card is settled before anything else. */
export function endTurn(s: State): GameEvent[] {
  const me = s.turn;
  if (s.result) return [];
  if (s.debt || s.phase === 'card') throw new Error('turn not finished');
  s.turn = other(me);
  if (me === 1) s.round++;
  s.landed = -1; s.debt = s.due; s.debtTo = s.dueTo; s.due = 0; s.dueTo = -1;
  if (s.debt) { afterDebt(s); return s.result ? [{ type: 'over', result: s.result }] : []; }
  return startTurn(s);
}
/** A number that stands for everything about a position that matters for repetition: board, property, money, whose turn, and rights. */
function fingerprint(s: State): number {
  let a = 2166136261, b = 5381; const mix = (n: number) => { a = Math.imul(a ^ n, 16777619); b = (Math.imul(b, 33) ^ n) | 0; };
  for (let i = 0; i < SQUARES; i++) { mix(s.board[i] + 8); mix((s.owner[i] + 1) * 8 + s.level[i]); }
  mix(s.cash[0]); mix(s.cash[1]); mix(s.turn); mix(s.castle); mix(s.ep + 1); return (a >>> 0) * 1048576 + (b >>> 12);
}
/** Opens the move phase, or ends the game: mate, stalemate, the third time a position comes up, or a long stretch in which nothing changes. */
export function startTurn(s: State): GameEvent[] {
  const side = s.turn,
    // Having had to sell the last piece hiding the rival's king counts as giving check: the move passes.
    gave = inCheck(s, other(side)), stuck = gave || legalMoves(s).length === 0, over = (winner: Side | -1, by: Result['by']): GameEvent[] => { s.result = { winner, by }; s.phase = 'over'; return [{ type: 'over', result: s.result }]; };
  s.phase = 'move';
  if (stuck && !gave && inCheck(s, side)) return over(other(side), 'checkmate');
  if (stuck && !gave) return over(-1, 'stalemate');
  const now = fingerprint(s); s.seen = s.quiet ? [...s.seen, now] : [now];
  if (s.seen.filter((x) => x === now).length >= 3) return over(-1, 'repetition');
  if (s.quiet >= QUIET_LIMIT * 2 || s.board.every((p) => !p || Math.abs(p) === KING)) return over(-1, 'draw');
  if (gave) { s.quiet++; s.ep = -1; s.phase = 'deal'; return [{ type: 'pass', side }]; }
  return [];
}
