/** Board geometry and every balance number in the game. No DOM, no rendering. */

export const N = 8;
export const SQUARES = N * N;
/** Rounds from one dawn to the next. Only the light changes: the game itself has no time limit. */
export const DAY = 24;

export type Side = 0 | 1;
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6;

export const PIECE_NAME = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];
/** What a piece is worth: the bank pays this to whoever captures it, or to its owner when it is sold to cover a debt. */
export const PIECE_WORTH = [0, 50, 150, 150, 250, 450, 0];

export const sq = (c: number, r: number) => r * N + c;
export const col = (s: number) => s % N;
export const row = (s: number) => (s / N) | 0;
export const squareName = (s: number) => 'abcdefgh'[col(s)] + (row(s) + 1);
export const inside = (c: number, r: number) => c >= 0 && c < N && r >= 0 && r < N;

export interface District {
  id: number;
  name: string;
  color: string;
  price: number;
  lots: number[];
}

// Rank 8 is at the top, rank 1 at the bottom. Dots are plain squares: the two ranks each army starts on. Question marks
// are Chance. Nobody can own either. Each digit is a colour set of three touching squares; turning the board round swaps
// each set for one at the same price.
const MAP = [
  '........',
  '........',
  '11479995',
  '14477?55',
  '00?33226',
  '08883266',
  '........',
  '........',
];

const INFO: [string, string, number][] = [
  ['Orchard Row', '#93c01f', 60],
  ['Lavender Hill', '#9a62e0', 80],
  ['Mill Lane', '#f5c518', 100],
  ['The Old Quay', '#0fa893', 120],
  ['Vineyard Steps', '#b01e68', 100],
  ['Pinewood', '#1f7a3d', 60],
  ['Rose Gardens', '#f58ab4', 80],
  ['Lantern Market', '#f47b20', 120],
  ['Timber Yard', '#82481f', 80],
  ['Fountain Court', '#7fd4f5', 80],
];

export const districtOf: number[] = [];
export const CHANCE: number[] = [];
for (let s = 0; s < SQUARES; s++) {
  const d = MAP[N - 1 - row(s)][col(s)];
  districtOf.push(d === '.' || d === '?' ? -1 : parseInt(d, 16));
  if (d === '?') CHANCE.push(s);
}

export const DISTRICTS: District[] = INFO.map(([name, color, price], id) => ({
  id, name, color, price,
  lots: districtOf.flatMap((d, s) => (d === id ? [s] : [])),
}));
export const SETS = DISTRICTS;

export const isLot = (s: number) => districtOf[s] >= 0;
export const isChance = (s: number) => CHANCE.includes(s);
export const priceOf = (s: number) => (isLot(s) ? DISTRICTS[districtOf[s]].price : 0);

const r5 = (n: number) => Math.round(n / 5) * 5;
export const TOP = 4;
export const LEVEL_NAME = ['Land', 'Cottage', 'Townhouses', 'Mansion', 'Castle'];
/** Cost of going from level n-1 to n, as a share of the land price. */
const BUILD_FACTOR = [0, 0.5, 0.75, 1, 1.5];
/** Rent per level, as a share of the land price. Bare land is nearly free to cross; a castle is ruinous. */
const RENT_FACTOR = [0.15, 0.5, 1.3, 2.8, 5];
/** What the bank gives back for a building or a square sold to pay a debt. */
export const RESALE = 0.5;
/** Nothing is paid out each round: this, rent and captures are all the money there is. */
export const START_CASH: [number, number] = [1500, 1500];
/** Rounds with no capture, pawn move, rent, purchase or building before the game is called a draw. */
export const QUIET_LIMIT = 40;

export const buildCost = (s: number, toLevel: number) => r5(priceOf(s) * BUILD_FACTOR[toLevel]);
export const baseRent = (s: number, level: number) => r5(priceOf(s) * RENT_FACTOR[level]);
/** Price paid so far for a square and its buildings. */
export function lotValue(s: number, level: number): number {
  let v = priceOf(s);
  for (let l = 1; l <= level; l++) v += buildCost(s, l);
  return v;
}
