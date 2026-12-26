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

// Rank 8 is at the top, rank 1 at the bottom. Dots are plain squares, question marks are Chance: nobody can own either.
// Each other character is a colour set. Two Chance squares mirror each other; the third is on the side that moves second.
const MAP = [
  '........',
  '.55..94.',
  '2?579944',
  '2aa73?b6',
  '2a?73bb6',
  '00883116',
  '.08..1..',
  '........',
];

const INFO: [string, string, number][] = [
  ['Orchard Row', '#8fb32c', 60],
  ['Lavender Hill', '#8f6bd1', 60],
  ['Mill Lane', '#e8b92f', 80],
  ['The Old Quay', '#17a596', 120],
  ['Vineyard Steps', '#a3245f', 60],
  ['Pinewood', '#2f7a48', 60],
  ['Rose Gardens', '#f190b0', 80],
  ['Lantern Market', '#f07a2c', 120],
  ['Timber Yard', '#7b4a28', 80],
  ['Fountain Court', '#8fd6f2', 80],
  ['Foundry Lane', '#26262a', 100],
  ['Birch Walk', '#f7f4ea', 100],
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
