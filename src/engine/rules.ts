/**
 * Rook & Rent rules. A turn is one chess move, then up to one purchase, one hire and as much building as you can pay for, then income is collected.
 * A deed never changes hands: whoever buys a lot keeps it for the rest of the game.
 * Functions mutate the state they are given; clone first if you need the old one.
 */
import {
  N, SQUARES, MAX_ROUND, DISTRICTS_TO_WIN, LOTS_TO_CONTROL, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, HIRE_COST, SETS, STIPEND,
  START_CASH, HIRE_RISE, RENT_MULT, FIRST_FESTIVAL, FESTIVAL_EVERY, FESTIVAL_LENGTH,
  districtOf, priceOf, baseYield, buildCost, lotValue, col, row, sq, inside,
} from './board.ts';
import type { PieceType, Side } from './board.ts';

export type Result = { winner: Side | -1; by: 'checkmate' | 'monopoly' | 'midnight' };

export interface State {
  /** Signed piece per square: positive is side 0, negative is side 1. */
  board: Int8Array;
  owner: Int8Array;
  level: Int8Array;
  cash: [number, number];
  /** Pieces hired so far; each one raises the next price. */
  hires: [number, number];
  turn: Side;
  phase: 'move' | 'deal' | 'over';
  round: number;
  /** What the side to move has already used up this turn. */
  bought: boolean;
  hired: boolean;
  /** Order in which the four district pairs hold a festival. */
  festivals: number[];
  result: Result | null;
}

export interface Move { from: number; to: number }
export type Deal =
  | { kind: 'buy'; at: number; cost: number }
  | { kind: 'build'; at: number; cost: number }
  | { kind: 'hire'; at: number; cost: number; piece: PieceType };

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

export function newGame(seed = 1): State {
  const s: State = {
    board: new Int8Array(SQUARES), owner: new Int8Array(SQUARES).fill(-1), level: new Int8Array(SQUARES),
    cash: [...START_CASH], hires: [0, 0], turn: 0, phase: 'move', round: 1, bought: false, hired: false, festivals: [0, 1, 2, 3], result: null,
  };
  for (let c = 0; c < N; c++) {
    s.board[sq(c, 0)] = BACK[c]; s.board[sq(c, 1)] = PAWN;
    s.board[sq(c, N - 1)] = -BACK[c]; s.board[sq(c, N - 2)] = -PAWN;
  }
  const rand = rng(seed);
  for (let i = 3; i > 0; i--) {
    const j = (rand() * (i + 1)) | 0;
    [s.festivals[i], s.festivals[j]] = [s.festivals[j], s.festivals[i]];
  }
  return s;
}

export const clone = (s: State): State => ({
  board: s.board.slice(), owner: s.owner.slice(), level: s.level.slice(), cash: [s.cash[0], s.cash[1]], hires: [s.hires[0], s.hires[1]],
  turn: s.turn, phase: s.phase, round: s.round, bought: s.bought, hired: s.hired, festivals: s.festivals, result: s.result,
});

export const toJSON = (s: State) => ({ ...s, board: [...s.board], owner: [...s.owner], level: [...s.level] });
export const fromJSON = (j: ReturnType<typeof toJSON>): State => ({
  ...j, board: Int8Array.from(j.board), owner: Int8Array.from(j.owner), level: Int8Array.from(j.level),
});

// ---------------------------------------------------------------- money

/** The pair of districts holding a festival in this round, or -1. */
export function festivalPair(s: State, round = s.round): number {
  const k = round - FIRST_FESTIVAL;
  if (k < 0 || k % FESTIVAL_EVERY >= FESTIVAL_LENGTH) return -1;
  return s.festivals[((k / FESTIVAL_EVERY) | 0) % 4];
}
export function nextFestival(s: State): { pair: number; round: number } | null {
  for (let r = s.round + 1; r <= MAX_ROUND; r++) {
    if (festivalPair(s, r) >= 0 && festivalPair(s, r - 1) < 0) return { pair: festivalPair(s, r), round: r };
  }
  return null;
}

/** Lots a side owns in a district. */
export function lotsHeld(s: State, d: number, side: Side): number {
  let n = 0;
  for (const l of SETS[d].lots) if (s.owner[l] === side) n++;
  return n;
}
/** Who controls a district, or -1. Deeds are permanent, so control never changes once won. */
export function controller(s: State, d: number): Side | -1 {
  return lotsHeld(s, d, 0) >= LOTS_TO_CONTROL ? 0 : lotsHeld(s, d, 1) >= LOTS_TO_CONTROL ? 1 : -1;
}
export function setsHeld(s: State, side: Side): number {
  let n = 0;
  for (let d = 0; d < SETS.length; d++) if (controller(s, d) === side) n++;
  return n;
}
/** Reach this and the game is won on the spot. */
export const hasMonopoly = (s: State, side: Side) => setsHeld(s, side) >= DISTRICTS_TO_WIN;

export const hireCost = (s: State, side: Side, piece: number) => Math.round((HIRE_COST[piece] * (1 + HIRE_RISE * s.hires[side])) / 10) * 10;

/** What a lot pays its owner each round: more with buildings, double under control, double again in a festival. */
export function yieldOf(s: State, at: number): number {
  const o = s.owner[at], d = districtOf[at];
  if (o < 0) return 0;
  return baseYield(at, s.level[at]) * (controller(s, d) === o ? 2 : 1) * (festivalPair(s) === SETS[d].pair ? 2 : 1);
}
/** What `side` pays to land here. */
export function rentFor(s: State, at: number, side: Side): number {
  const o = s.owner[at];
  return o < 0 || o === side ? 0 : yieldOf(s, at) * RENT_MULT;
}
export function incomeOf(s: State, side: Side): number {
  let t = STIPEND;
  for (let i = N; i < SQUARES - N; i++) if (s.owner[i] === side) t += yieldOf(s, i);
  return t;
}
/** Cash, plus every deed, building and piece at cost. Decides the game at midnight. */
export function netWorth(s: State, side: Side): number {
  let t = s.cash[side];
  for (let i = 0; i < SQUARES; i++) {
    if (s.owner[i] === side) t += lotValue(i, s.level[i]);
    const p = s.board[i];
    if (p && sideOf(p) === side) t += HIRE_COST[Math.abs(p)];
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

/** Can `by` capture on this square right now? A piece that can't afford the rent is no threat. */
export function attacked(s: State, at: number, by: Side): boolean {
  if (rentFor(s, at, by) > s.cash[by]) return false;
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

/** Pays rent, captures, promotes. No legality checks and no phase change. */
export function playMove(s: State, m: Move): { rent: number; captured: number; promoted: boolean } {
  const p = s.board[m.from], side = sideOf(p);
  const rent = rentFor(s, m.to, side);
  s.cash[side] -= rent; s.cash[other(side)] += rent;
  const captured = s.board[m.to];
  const promoted = Math.abs(p) === PAWN && row(m.to) === (side ? 0 : N - 1);
  s.board[m.to] = promoted ? (side ? -QUEEN : QUEEN) : p;
  s.board[m.from] = 0;
  return { rent, captured, promoted };
}

export type Blocked = 'rent' | 'king';
/** All reachable squares for a piece, with the reason when a move is not allowed. */
export function movesFrom(s: State, from: number): { to: number; rent: number; blocked: Blocked | null }[] {
  const side = sideOf(s.board[from]);
  return pseudoTargets(s, from).map((to) => {
    const rent = rentFor(s, to, side);
    if (rent > s.cash[side]) return { to, rent, blocked: 'rent' as const };
    const t = clone(s);
    playMove(t, { from, to });
    return { to, rent, blocked: inCheck(t, side) ? ('king' as const) : null };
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

// ---------------------------------------------------------------- deals

/** Why a lot can't be built on, or null if it can (ignoring cash). */
export function buildBlock(s: State, at: number, side: Side): 'max' | 'set' | 'owner' | null {
  if (s.owner[at] !== side) return 'owner';
  if (s.level[at] >= 3) return 'max';
  if (s.level[at] === 2 && controller(s, districtOf[at]) !== side) return 'set';
  return null;
}

/** Every deal the side could still make this turn if it had the money. */
export function possibleDeals(s: State, side: Side = s.turn): Deal[] {
  const out: Deal[] = [];
  for (let i = N; i < SQUARES - N; i++) {
    if (s.owner[i] < 0) { if (!s.bought && s.board[i] && sideOf(s.board[i]) === side) out.push({ kind: 'buy', at: i, cost: priceOf(i) }); }
    else if (!buildBlock(s, i, side)) out.push({ kind: 'build', at: i, cost: buildCost(i, s.level[i] + 1) });
  }
  const home = side ? SQUARES - N : 0;
  if (!s.hired) for (let i = home; i < home + N; i++) {
    if (s.board[i]) continue;
    for (const piece of [PAWN, KNIGHT, BISHOP, ROOK, QUEEN] as PieceType[]) out.push({ kind: 'hire', at: i, cost: hireCost(s, side, piece), piece });
  }
  return out;
}

export function playDeal(s: State, d: Deal): void {
  const side = s.turn;
  s.cash[side] -= d.cost;
  if (d.kind === 'buy') { s.owner[d.at] = side; s.bought = true; return; }
  if (d.kind === 'build') s.level[d.at]++;
  else { s.hired = true; s.board[d.at] = side ? -d.piece : d.piece; s.hires[side]++; }
}
export const canAfford = (s: State, d: Deal) => d.cost <= s.cash[s.turn];
export const legalDeals = (s: State) => possibleDeals(s).filter((d) => canAfford(s, d));

/** Lots `side` could step onto and buy on its next turn to win the game. */
export function winningLots(s: State, side: Side): number[] {
  if (setsHeld(s, side) !== DISTRICTS_TO_WIN - 1) return [];
  const open = SETS.filter((d) => lotsHeld(s, d.id, side) === LOTS_TO_CONTROL - 1).flatMap((d) => d.lots).filter((l) => s.owner[l] < 0 && priceOf(l) <= s.cash[side]);
  if (!open.length) return [];
  const reach = new Set<number>();
  s.board.forEach((p, i) => { if (p && sideOf(p) === side) { reach.add(i); for (const t of pseudoTargets(s, i)) reach.add(t); } });
  return open.filter((l) => reach.has(l));
}

// ---------------------------------------------------------------- turn flow

export type GameEvent =
  | { type: 'collect'; side: Side; amount: number }
  | { type: 'pass'; side: Side }
  | { type: 'over'; result: Result };

export function makeMove(s: State, m: Move) {
  if (s.phase !== 'move') throw new Error('not the move phase');
  const r = playMove(s, m);
  s.phase = 'deal';
  return r;
}
/** One deal. The turn stays open so a lot can be bought and built on in one go; call endTurn when done. */
export function makeDeal(s: State, d: Deal): void {
  if (s.phase !== 'deal') throw new Error('not the deal phase');
  if ((d.kind === 'buy' && s.bought) || (d.kind === 'hire' && s.hired)) throw new Error('already done this turn');
  playDeal(s, d);
}

/** Collects income, hands over the turn and checks every way the game can end. */
export function endTurn(s: State): GameEvent[] {
  const me = s.turn, foe = other(me), ev: GameEvent[] = [];
  const amount = incomeOf(s, me);
  s.cash[me] += amount;
  ev.push({ type: 'collect', side: me, amount });
  s.turn = foe;
  if (me === 1) s.round++;
  s.phase = 'move'; s.bought = s.hired = false;
  const over = (winner: Side | -1, by: Result['by']) => {
    s.result = { winner, by }; s.phase = 'over';
    ev.push({ type: 'over', result: s.result });
    return ev;
  };
  if (hasMonopoly(s, me)) { s.round = Math.min(s.round, MAX_ROUND); return over(me, 'monopoly'); }
  if (s.round > MAX_ROUND) {
    s.round = MAX_ROUND;
    const a = netWorth(s, 0), b = netWorth(s, 1);
    return over(a === b ? -1 : a > b ? 0 : 1, 'midnight');
  }
  const stuck = legalMoves(s).length === 0;
  if (stuck && inCheck(s, foe)) return over(me, 'checkmate');
  if (stuck) { s.phase = 'deal'; ev.push({ type: 'pass', side: foe }); }
  return ev;
}
