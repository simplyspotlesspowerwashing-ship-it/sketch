/**
 * Rook & Rent rules. A turn is one chess move. If it lands on an unowned coloured square you may buy that square; then you may build.
 * Money only comes from rent and captures. Rent you can't cover in cash is a debt: sell buildings, then squares, then pieces.
 * There are two ways to win: checkmate, or a rival with nothing left to sell.
 * Functions mutate the state they are given; clone first if you need the old one.
 */
import {
  N, SQUARES, TOP, RESALE, QUIET_LIMIT, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, PIECE_WORTH, SETS, START_CASH,
  districtOf, priceOf, baseRent, buildCost, lotValue, isLot, col, row, sq, inside,
} from './board.ts';
import type { Side } from './board.ts';

export type Result = { winner: Side | -1; by: 'checkmate' | 'bankrupt' | 'draw' };

export interface State {
  /** Signed piece per square: positive is side 0, negative is side 1. */
  board: Int8Array;
  owner: Int8Array;
  level: Int8Array;
  cash: [number, number];
  turn: Side;
  phase: 'move' | 'debt' | 'deal' | 'over';
  /** Rent the side to move still owes after handing over all its cash. */
  debt: number;
  round: number;
  /** Where the side to move landed this turn, or -1. Only this square can be bought. */
  landed: number;
  /** Turns since anything last changed for good. */
  quiet: number;
  result: Result | null;
}

export interface Move { from: number; to: number }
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

export function newGame(): State {
  const s: State = {
    board: new Int8Array(SQUARES), owner: new Int8Array(SQUARES).fill(-1), level: new Int8Array(SQUARES),
    cash: [...START_CASH], turn: 0, phase: 'move', debt: 0, round: 1, landed: -1, quiet: 0, result: null,
  };
  for (let c = 0; c < N; c++) {
    s.board[sq(c, 0)] = BACK[c]; s.board[sq(c, 1)] = PAWN;
    s.board[sq(c, N - 1)] = -BACK[c]; s.board[sq(c, N - 2)] = -PAWN;
  }
  return s;
}

export const clone = (s: State): State => ({
  board: s.board.slice(), owner: s.owner.slice(), level: s.level.slice(), cash: [s.cash[0], s.cash[1]],
  turn: s.turn, phase: s.phase, debt: s.debt, round: s.round, landed: s.landed, quiet: s.quiet, result: s.result,
});

export const toJSON = (s: State) => ({ ...s, cash: [...s.cash] as State['cash'], board: [...s.board], owner: [...s.owner], level: [...s.level] });
export const fromJSON = (j: ReturnType<typeof toJSON>): State => ({
  ...j, cash: [...j.cash] as State['cash'], board: Int8Array.from(j.board), owner: Int8Array.from(j.owner), level: Int8Array.from(j.level),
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

/** A rival's building is a wall: you may stop on it (and pay), never pass it. */
const isWall = (s: State, at: number, side: Side) => s.level[at] > 0 && s.owner[at] !== side;

/** Every square this piece could reach, ignoring rent and king safety. */
export function pseudoTargets(s: State, from: number, out: number[] = []): number[] {
  const p = s.board[from], side = sideOf(p), type = Math.abs(p);
  const free = (t: number) => !s.board[t] || sideOf(s.board[t]) !== side;
  if (type === PAWN) {
    const dr = side ? -1 : 1, c = col(from), r = row(from) + dr;
    if (r < 0 || r >= N) return out;
    if (!s.board[sq(c, r)]) {
      out.push(sq(c, r));
      // The usual double step from the starting row, unless a rival building is in the way.
      if (row(from) === (side ? N - 2 : 1) && !s.board[sq(c, r + dr)] && !isWall(s, sq(c, r), side)) out.push(sq(c, r + dr));
    }
    for (const dc of [-1, 1]) {
      if (c + dc < 0 || c + dc >= N) continue;
      const t = sq(c + dc, r);
      if (s.board[t] && sideOf(s.board[t]) !== side) out.push(t);
    }
  } else if (type === KNIGHT || type === KING) {
    for (const t of (type === KNIGHT ? HOPS : STEPS)[from]) if (free(t)) out.push(t);
  } else {
    const a = type === ROOK ? 4 : 0, b = type === BISHOP ? 4 : 8;
    for (let k = a; k < b; k++) {
      for (const t of RAYS[from][k]) {
        if (free(t)) out.push(t);
        if (s.board[t] || isWall(s, t, side)) break;
      }
    }
  }
  return out;
}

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
      if (isWall(s, t, by)) break;
    }
  }
  return false;
}

export function kingSquare(s: State, side: Side): number {
  return s.board.indexOf(side ? -KING : KING);
}
export const inCheck = (s: State, side: Side) => attacked(s, kingSquare(s, side), other(side));

/** Captures (and collects for it), pays rent as far as the cash goes, promotes. No legality checks and no phase change. */
export function playMove(s: State, m: Move): { rent: number; captured: number; prize: number; promoted: boolean } {
  const p = s.board[m.from], side = sideOf(p);
  const captured = s.board[m.to], prize = PIECE_WORTH[Math.abs(captured)];
  s.cash[side] += prize;
  const rent = rentFor(s, m.to, side), paid = Math.min(rent, s.cash[side]);
  s.cash[side] -= paid; s.cash[other(side)] += paid; s.debt = rent - paid;
  s.landed = m.to;
  s.quiet = captured || rent || Math.abs(p) === PAWN ? 0 : s.quiet + 1;
  const promoted = Math.abs(p) === PAWN && row(m.to) === (side ? 0 : N - 1);
  s.board[m.to] = promoted ? (side ? -QUEEN : QUEEN) : p;
  s.board[m.from] = 0;
  return { rent, captured, prize, promoted };
}

/** What landing somewhere would mean for the purse: paid from cash, something has to be sold, or bankruptcy. */
export type Toll = 'cash' | 'sell' | 'ruin';
/** All reachable squares for a piece. `blocked` marks those that would leave its own king in check. */
export function movesFrom(s: State, from: number): { to: number; rent: number; toll: Toll; blocked: boolean }[] {
  const side = sideOf(s.board[from]);
  return pseudoTargets(s, from).map((to) => {
    const rent = rentFor(s, to, side), t = clone(s);
    playMove(t, { from, to });
    const blocked = inCheck(t, side);
    return { to, rent, blocked, toll: !t.debt ? 'cash' : !blocked && covers(t) ? 'sell' : 'ruin' };
  });
}
export function legalMoves(s: State, side: Side = s.turn): Move[] {
  const out: Move[] = [];
  for (let i = 0; i < SQUARES; i++) {
    if (!s.board[i] || sideOf(s.board[i]) !== side) continue;
    for (const m of movesFrom(s, i)) if (!m.blocked) out.push({ from: i, to: m.to });
  }
  return out;
}

// ---------------------------------------------------------------- debts

/** Everything the side to move could sell right now. Buildings and squares go first; pieces only once no property is left. */
export function possibleSales(s: State): Sale[] {
  const side = s.turn, out: Sale[] = [];
  for (const d of SETS) {
    let top = 0; for (const l of d.lots) if (s.owner[l] === side) top = Math.max(top, s.level[l]);
    const full = setOwner(s, d.id) === side;
    for (const l of d.lots) {
      if (s.owner[l] !== side) continue;
      // A full set comes down as evenly as it went up, and keeps its land until the last building is gone.
      // A building shielding its owner's king has to stay, like a pinned piece.
      if (s.level[l] > 0) { if ((!full || s.level[l] === top) && !(s.level[l] === 1 && bares(s, l, side))) out.push({ kind: 'building', at: l, gain: Math.round(buildCost(l, s.level[l]) * RESALE) }); }
      else if (!full || !top) out.push({ kind: 'square', at: l, gain: Math.round(priceOf(l) * RESALE) });
    }
  }
  if (out.length) return out;
  for (let i = 0; i < SQUARES; i++) {
    const p = s.board[i], t = Math.abs(p);
    if (!p || t === KING || sideOf(p) !== side) continue;
    // A piece that is shielding its king has to stay.
    s.board[i] = 0; const open = inCheck(s, side); s.board[i] = p;
    if (!open) out.push({ kind: 'piece', at: i, gain: PIECE_WORTH[t] });
  }
  return out;
}
/** Would knocking this cottage down open a line onto the king? */
function bares(s: State, l: number, side: Side) { s.level[l] = 0; const open = inCheck(s, side); s.level[l] = 1; return open; }
export function playSale(s: State, x: Sale): void {
  const me = s.turn, paid = Math.min(s.debt, x.gain);
  if (x.kind === 'building') s.level[x.at]--; else if (x.kind === 'square') s.owner[x.at] = -1; else s.board[x.at] = 0;
  s.debt -= paid; s.cash[other(me)] += paid; s.cash[me] += x.gain - paid;
}
/** Would selling everything clear the debt? */
function covers(s: State): boolean {
  const t = clone(s);
  while (t.debt > 0) { const x = possibleSales(t); if (!x.length) return false; playSale(t, x[0]); }
  return true;
}

// ---------------------------------------------------------------- deals

/** Why a square can't be built on, or null if it can (ignoring cash). Anything above a cottage needs the full colour set, and a set goes up evenly. */
export function buildBlock(s: State, at: number, side: Side): 'max' | 'set' | 'even' | 'owner' | null {
  if (s.owner[at] !== side) return 'owner';
  if (s.level[at] >= TOP) return 'max';
  if (setOwner(s, districtOf[at]) !== side) return s.level[at] >= 1 ? 'set' : null;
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
  afterDebt(s);
  return r;
}
/** Moves on once the debt is clear, or ends the game if it never can be. */
function afterDebt(s: State) {
  if (!s.debt) s.phase = 'deal';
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

/** Hands over the turn and checks every way the game can end. */
export function endTurn(s: State): GameEvent[] {
  const me = s.turn, foe = other(me), ev: GameEvent[] = [];
  if (s.result) return ev;
  if (s.debt) throw new Error('debt not settled');
  s.turn = foe;
  if (me === 1) s.round++;
  s.phase = 'move'; s.landed = -1;
  const over = (winner: Side | -1, by: Result['by']) => {
    s.result = { winner, by }; s.phase = 'over';
    ev.push({ type: 'over', result: s.result });
    return ev;
  };
  const stuck = legalMoves(s).length === 0;
  if (stuck && inCheck(s, foe)) return over(me, 'checkmate');
  if (s.quiet >= QUIET_LIMIT * 2 || s.board.every((p) => !p || Math.abs(p) === KING)) return over(-1, 'draw');
  if (stuck) { s.quiet++; s.phase = 'deal'; ev.push({ type: 'pass', side: foe }); }
  return ev;
}
