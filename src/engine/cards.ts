/** The Chance deck. Every amount a card can move is here. */
import { SQUARES, TOP, STEP } from './board.ts';

/** Just what a card needs to know about a side's property. */
export interface Estate { squares: number; buildings: number; castles: number; levels: number }
export type Effect =
  | { kind: 'bank'; n: number } // from the bank, or to it when negative
  | { kind: 'rival'; n: number } // from the rival, or to them when negative
  | { kind: 'claim'; n: number } // the rival pays you per building of theirs
  | { kind: 'squares'; n: number } // the bank pays per square owned
  | { kind: 'repairs'; each: number; castle: number } // tax per building, more for a castle
  | { kind: 'rates'; n: number } // both sides pay per building level
  | { kind: 'land'; n: number } // both sides pay per square owned
  | { kind: 'gift' } // one free building
  | { kind: 'storm' }; // the dearest building loses a level
export interface Card { title: string; text: string; do: Effect }

/**
 * Early on a card is mildly good news. Once a player has built a lot the taxes bite, and several cards bill the rival too,
 * so leaving Chance to the other side has a price.
 */
export const DECK: Card[] = [
  { title: 'Ship comes in', text: 'Your cargo sells well. Collect {200}.', do: { kind: 'bank', n: 200 } },
  { title: 'Bank error', text: 'The bank miscounts in your favour. Collect {150}.', do: { kind: 'bank', n: 150 } },
  { title: 'Regatta prize', text: 'You win the harbour race. Collect {100}.', do: { kind: 'bank', n: 100 } },
  { title: 'Old bond', text: 'A forgotten bond pays out. Collect {50}.', do: { kind: 'bank', n: 50 } },
  { title: 'Street fair', text: 'Stalls fill your streets. Collect {15} for every square you own.', do: { kind: 'squares', n: 15 } },
  { title: 'Friendly builder', text: 'One of your squares is built up a level for free.', do: { kind: 'gift' } },
  { title: 'Won the wager', text: 'Your rival bet against you. They pay you {200}.', do: { kind: 'rival', n: 200 } },
  { title: 'Boundary claim', text: 'Your rival built over the line. They pay you {50} for each of their buildings.', do: { kind: 'claim', n: 50 } },
  { title: 'Income tax', text: 'The tax office catches up with you. Pay {200}.', do: { kind: 'bank', n: -200 } },
  { title: 'Runaway carriage', text: 'You pay for the broken windows. Pay {50}.', do: { kind: 'bank', n: -50 } },
  { title: 'Lost the lawsuit', text: 'The judge sides with your rival. Pay them {100}.', do: { kind: 'rival', n: -100 } },
  { title: 'Street repairs', text: 'Pay {25} for each of your buildings, and {100} for each castle.', do: { kind: 'repairs', each: 25, castle: 100 } },
  { title: 'Town rates', text: 'Both players pay {40} for every building level they own.', do: { kind: 'rates', n: 40 } },
  { title: 'Window tax', text: 'Both players pay {25} for every building level they own.', do: { kind: 'rates', n: 25 } },
  { title: 'Land tax', text: 'Both players pay {25} for every square they own.', do: { kind: 'land', n: 25 } },
  { title: 'Storm damage', text: 'Your dearest building loses a level.', do: { kind: 'storm' } },
];

/** Every amount is multiplied by the stage of the game: normal for the first 24 rounds, double for the next 24, and so on, so long games come to a head. */
export const stakes = (round: number) => 1 + Math.floor((round - 1) / STEP);
/** The card's words with today's amounts in them. */
export const cardText = (c: Card, times: number) => c.text.replace(/\{(\d+)\}/g, (_, n) => '$' + (+n * times).toLocaleString('en-US'));
/** Money the drawer and the rival each gain or lose. */
export function cardMoney(e: Effect, me: Estate, foe: Estate, times: number): [number, number] {
  const [a, b] = plain(e, me, foe); return [a * times, b * times];
}
function plain(e: Effect, me: Estate, foe: Estate): [number, number] {
  switch (e.kind) {
    case 'bank': return [e.n, 0];
    case 'rival': return [e.n, -e.n];
    case 'claim': return [e.n * foe.buildings, -e.n * foe.buildings];
    case 'squares': return [e.n * me.squares, 0];
    case 'repairs': return [-e.each * (me.buildings - me.castles) - e.castle * me.castles, 0];
    case 'rates': return [-e.n * me.levels, -e.n * foe.levels];
    case 'land': return [-e.n * me.squares, -e.n * foe.squares];
    default: return [0, 0];
  }
}
export function estate(owner: ArrayLike<number>, level: ArrayLike<number>, side: number): Estate {
  const e = { squares: 0, buildings: 0, castles: 0, levels: 0 };
  for (let i = 0; i < SQUARES; i++) if (owner[i] === side) { e.squares++; if (level[i]) { e.buildings++; e.levels += level[i]; if (level[i] === TOP) e.castles++; } }
  return e;
}
