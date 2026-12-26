/** Board geometry and every balance number in the game. No DOM, no rendering. */

export const N = 8;
export const SQUARES = N * N;
export const MAX_ROUND = 30;
/** Own this many full colour sets and the town is yours. */
export const SETS_TO_WIN = 3;

export type Side = 0 | 1;
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6;

export const PIECE_NAME = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];
/** What a piece is worth. Capture it and the bank pays you this; at midnight every survivor counts for it. */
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
  landmark: string;
}

// Rank 8 is at the top, rank 1 at the bottom. Dots are plain squares: nobody can own them. The layout has 180 degree
// symmetry, so neither side is favoured, and the two dear pairs cross the middle of the board.
const MAP = [
  '........',
  '........',
  '2557.44.',
  '25.734.6',
  '2.073.16',
  '.00.3116',
  '........',
  '........',
];

const INFO: [string, string, number, string][] = [
  ['Orchard Row', '#8fb32c', 100, 'The Cider House'],
  ['Lavender Hill', '#8f6bd1', 100, 'The Observatory'],
  ['Mill Lane', '#e2ab2f', 140, 'The Windmill'],
  ['The Old Quay', '#21a79b', 180, 'The Lighthouse'],
  ['Vineyard Steps', '#a83a6e', 100, 'The Château'],
  ['Pinewood', '#3f8a5a', 100, 'The Hunting Lodge'],
  ['Rose Gardens', '#ee86a4', 140, 'The Glasshouse'],
  ['Lantern Market', '#ee7a35', 180, 'The Clock Tower'],
];

export const districtOf: number[] = [];
for (let s = 0; s < SQUARES; s++) {
  const d = MAP[N - 1 - row(s)][col(s)];
  districtOf.push(d === '.' ? -1 : +d);
}

export const DISTRICTS: District[] = INFO.map(([name, color, price, landmark], id) => ({
  id, name, color, price, landmark,
  lots: districtOf.flatMap((d, s) => (d === id ? [s] : [])),
}));
export const SETS = DISTRICTS;

export const isLot = (s: number) => districtOf[s] >= 0;
export const priceOf = (s: number) => (isLot(s) ? DISTRICTS[districtOf[s]].price : 0);

const r5 = (n: number) => Math.round(n / 5) * 5;
/** Cost of going from level n-1 to n, as a share of the land price. */
const BUILD_FACTOR = [0, 0.5, 1, 1.5];
/** Rent per level (land, cottage, townhouses, landmark), as a share of the land price. A full set doubles it. */
const RENT_FACTOR = [0.2, 0.5, 0.9, 1.6];
export const LEVEL_NAME = ['Land', 'Cottage', 'Townhouses', 'Landmark'];
/** Nothing is paid out each round: this, rent and captures are all the money there is. */
export const START_CASH: [number, number] = [1500, 1500];

export const buildCost = (s: number, toLevel: number) => r5(priceOf(s) * BUILD_FACTOR[toLevel]);
export const baseRent = (s: number, level: number) => r5(priceOf(s) * RENT_FACTOR[level]);
/** Price paid so far for a square and its buildings. */
export function lotValue(s: number, level: number): number {
  let v = priceOf(s);
  for (let l = 1; l <= level; l++) v += buildCost(s, l);
  return v;
}
