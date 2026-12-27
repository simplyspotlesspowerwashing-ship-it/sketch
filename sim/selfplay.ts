/** Plays rivals against each other and prints how games end. Usage: node sim/selfplay.ts [games] [a] [b] [ms] */
import { newGame, netWorth, setsHeld, rng } from '../src/engine/rules.ts';
import { takeTurn, PERSONAS } from '../src/engine/ai.ts';
import type { State } from '../src/engine/rules.ts';

const games = +(process.argv[2] ?? 20), A = process.argv[3] ?? 'baron', B = process.argv[4] ?? 'baron', ms = +(process.argv[5] ?? 60);
const pick = (id: string) => ({ ...PERSONAS.find((p) => p.id === id)!, time: ms });
const tally: Record<string, number> = {}, deals: Record<string, number> = {};
const CAP = +(process.env.CAP ?? 120); let cards = 0, net = 0, unfinished = 0, sales = 0; const ends: number[] = []; const level = [0, 0, 0, 0, 0]; let sold = 0, sets = 0, rents = 0; let rounds = 0, captures = 0, rentPaid = 0, landmarks = 0, turns = 0, pieces = 0;
const curve: number[][] = [];
const seed0 = +(process.env.SEED ?? 0);
for (let g = 0; g < games; g++) {
  const s: State = newGame(g * 101 + seed0), rand = rng(g * 7 + 5 + seed0);
  // Swap seats every other game so the tally separates seat from skill.
  const seats = g % 2 ? [pick(B), pick(A)] : [pick(A), pick(B)];
  while (!s.result && s.round <= CAP) {
    turns++;
    takeTurn(s, seats[s.turn], rand, (what, x) => { if (what === 'move') { if (x.captured) captures++; rentPaid += x.rent; if (x.rent) rents++; } else if (what === 'sale') sales++; else if (what === 'deal') deals[x.kind] = (deals[x.kind] ?? 0) + 1; else { cards++; net += x.money[0]; } });
    if (s.turn === 0) (curve[s.round] ??= []).push(s.cash[0], s.cash[1]);
  }
  s.owner.forEach((o, i) => { if (o >= 0) { sold++; level[s.level[i]]++; } }); sets += setsHeld(s, 0) + setsHeld(s, 1); rounds += s.round; landmarks += [...s.level].filter((l) => l === 4).length;
  pieces += [...s.board].filter(Boolean).length;
  ends.push(s.round); if (!s.result) { unfinished++; if (process.env.V) console.log('unfinished', [...s.board].filter(Boolean).join(' '), s.cash); continue; }
  const w = s.result.winner, name = w < 0 ? 'draw' : seats[w].id;
  for (const k of [`by:${s.result.by}`, `seat:${w}`, `winner:${name}`]) tally[k] = (tally[k] ?? 0) + 1;
  if (process.env.V) console.log(g, s.result, 'round', s.round, 'worth', netWorth(s, 0), netWorth(s, 1), 'sets', setsHeld(s, 0), setsHeld(s, 1));
}
console.log(A, 'v', B, tally);
console.log('deals', deals);
const f = (n: number) => (n / games).toFixed(1);
console.log(`rounds ${f(rounds)}  captures ${f(captures)}  rent ${f(rentPaid)}  landmarks ${f(landmarks)}  pieces left ${f(pieces)}  turns ${turns}`);
console.log('avg cash by round', curve.map((c, i) => c && i % 4 === 0 ? `${i}:${Math.round(c.reduce((a, b) => a + b, 0) / c.length)}` : '').filter(Boolean).join(' '));
console.log(`sold ${f(sold)} of 30  full sets ${f(sets)}  levels ${level.map(f).join(' / ')}  rent payments ${f(rents)}`);
console.log(`unfinished at ${CAP}: ${unfinished}  things sold ${f(sales)}  lengths ${ends.sort((a, b) => a - b).join(' ')}`);
console.log(`cards ${f(cards)}  average card to the drawer ${(net / cards).toFixed(0)}`);
