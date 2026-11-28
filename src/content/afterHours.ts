// After Hours: ten extra cards, once a night, after a night you won (Days 1-6). Its own cards, never the dailies, and all
// of them things the mayor does: 3 draft laws and 3 projects for tomorrow, 3 sealed laws you enact by typing the answer to a
// riddle, and 1 sneak mission. No endings: the round can't recall you (meters stop just above the red line). Wherever the
// meters finish is where tomorrow starts.
import type { Card, MeterId, Pack } from '../engine/types.ts';
import data from './afterhours.json' with { type: 'json' };

export const AFTER_HOURS_CARDS = 10;
const all = data.cards as unknown as Card[];
const byStory = (s: string) => all.filter((c) => c.story === s);
export const AH_LAWS = byStory('ahlaw');
export const AH_PROJECTS = byStory('ahproj');
export const AH_RIDDLES = byStory('ahriddle');
export const AH_SNEAKS = byStory('ahsneak');
export const AH_CARDS = all;

const at = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length]!;

/** The ten cards for night `round` (0, 1, 2...): a week of nights never repeats a card. */
export function afterHoursCards(round: number): Card[] {
  const three = (list: Card[], i: number) => at(list, 3 * round + i);
  return [three(AH_LAWS, 0), three(AH_PROJECTS, 0), three(AH_RIDDLES, 0), three(AH_LAWS, 1), at(AH_SNEAKS, round), three(AH_PROJECTS, 1), three(AH_RIDDLES, 1), three(AH_LAWS, 2), three(AH_PROJECTS, 2), three(AH_RIDDLES, 2)];
}

/** Riddle answers: case, spaces, punctuation and a leading 'a', 'an' or 'the' don't matter. */
export const normalAnswer = (t: string) => t.toLowerCase().replace(/[^a-z ]/g, ' ').trim().replace(/\s+/g, ' ').replace(/^((a|an|the|my|your) )+/, '');
export const solves = (c: Card, typed: string) => !!c.riddle && c.riddle.answers.some((a) => normalAnswer(a) === normalAnswer(typed));

export function afterHoursPack(base: Pack, round: number): Pack {
  const cards = afterHoursCards(round).map((c, slot): Card => ({ ...c, day: 1, slot }));
  return { id: base.id, title: 'After Hours', theme: { name: 'After Hours', text: 'Tonight\'s laws and plans shape tomorrow\'s town.' }, cards, objectives: [], endings: {}, safe: true, headlines: base.headlines, cliffhangers: base.cliffhangers };
}

/** What After Hours hands to tomorrow: the round's net change per meter. */
export function overnightFrom(start: Record<MeterId, number>, end: Record<MeterId, number>): Partial<Record<MeterId, number>> {
  const out: Partial<Record<MeterId, number>> = {};
  for (const k of Object.keys(start) as MeterId[]) {
    const d = end[k] - start[k];
    if (d) out[k] = d;
  }
  return out;
}
