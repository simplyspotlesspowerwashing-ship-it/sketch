/** Board geometry and every balance number in the game. No DOM, no rendering. */

export const N = 7;
export const SQUARES = N * N;
export const MAX_ROUND = 24;
/** A monopoly is this many whole districts. */
export const DISTRICTS_TO_WIN = 2;

export type Side = 0 | 1;
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6;

export const PIECE_NAME = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];
/** What it costs to hire a piece on your home rank. */
export const HIRE_COST = [0, 100, 260, 260, 380, 640, 0];
/** Every hire makes the next one this much dearer. */
export const HIRE_RISE = 0.4;

export const sq = (c: number, r: number) => r * N + c;
export const col = (s: number) => s % N;
export const row = (s: number) => (s / N) | 0;
export const squareName = (s: number) => 'abcdefg'[col(s)] + (row(s) + 1);
export const inside = (c: number, r: number) => c >= 0 && c < N && r >= 0 && r < N;

export interface District {
  id: number;
  name: string;
  color: string;
  price: number;
  lots: number[];
  landmark: string;
  /** Districts are paired by symmetry; a festival always lifts both of a pair. */
  pair: number;
}

const CROWN = 8;
const HOME = 9;

// Rank 7 is at the top, rank 1 at the bottom. The layout has 180 degree symmetry, so neither side is favoured.
const MAP = [
  '9999999',
  '5566644',
  '5576644',
  '3338777',
  '0022311',
  '0022211',
  '9999999',
];

const INFO: [string, string, number, string][] = [
  ['Orchard Row', '#8fb32c', 80, 'The Cider House'],
  ['Lavender Hill', '#8f6bd1', 80, 'The Observatory'],
  ['Mill Lane', '#e2ab2f', 100, 'The Windmill'],
  ['The Old Quay', '#21a79b', 140, 'The Lighthouse'],
  ['Vineyard Steps', '#a83a6e', 80, 'The Château'],
  ['Pinewood', '#3f8a5a', 80, 'The Hunting Lodge'],
  ['Rose Gardens', '#ee86a4', 100, 'The Glasshouse'],
  ['Lantern Market', '#ee7a35', 140, 'The Clock Tower'],
  ['Crown Square', '#c9a44a', 200, 'The Exchange'],
];

export const districtOf: number[] = [];
for (let s = 0; s < SQUARES; s++) {
  const d = +MAP[N - 1 - row(s)][col(s)];
  districtOf.push(d === HOME ? -1 : d);
}

export const DISTRICTS: District[] = INFO.map(([name, color, price, landmark], id) => ({
  id, name, color, price, landmark,
  lots: districtOf.flatMap((d, s) => (d === id ? [s] : [])),
  pair: id === CROWN ? -1 : id % 4,
}));
/** The centre lot belongs to no set. */
export const CROWN_SQUARE = DISTRICTS[CROWN].lots[0];
export const SETS = DISTRICTS.slice(0, CROWN);

export const isLot = (s: number) => districtOf[s] >= 0;
export const priceOf = (s: number) => (isLot(s) ? DISTRICTS[districtOf[s]].price : 0);

const r5 = (n: number) => Math.round(n / 5) * 5;
/** Cost of going from level n-1 to n, as a share of the lot price. */
const BUILD_FACTOR = [0, 0.75, 1.25, 2];
/** Yearly yield per level (bare deed, cottage, townhouse, landmark), as a share of the lot price. */
const YIELD_FACTOR = [0.1, 0.2, 0.32, 0.5];
export const LEVEL_NAME = ['Deed only', 'Cottage', 'Townhouses', 'Landmark'];
export const RENT_MULT = 5;
export const TAKEOVER_MULT = 1.5;
export const STIPEND = 20;
export const START_CASH: [number, number] = [340, 300];

export const buildCost = (s: number, toLevel: number) => r5(priceOf(s) * BUILD_FACTOR[toLevel]);
export const baseYield = (s: number, level: number) => r5(priceOf(s) * YIELD_FACTOR[level]);
/** Price paid so far for a lot and its buildings. */
export function lotValue(s: number, level: number): number {
  let v = priceOf(s);
  for (let l = 1; l <= level; l++) v += buildCost(s, l);
  return v;
}

export const FIRST_FESTIVAL = 4, FESTIVAL_EVERY = 5, FESTIVAL_LENGTH = 3;
