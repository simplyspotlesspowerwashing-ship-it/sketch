// Pure, deterministic swipe-card engine. No DOM, no clock, no storage.
//   reduce(state, action, pack, rng) -> new state
// Each day is a run of cards. A choice can schedule follow-up cards a few cards later; that is how
// stories build. Pinned day cards are the same for every mayor; the rest depend on your own story.
import { nightVote } from './election.ts';
import { seededRng, shuffled } from './rng.ts';
import { TUNING } from './tuning.ts';
import { DIRS, GROUPS, METERS } from './types.ts';
import type { Action, Card, Condition, Dir, MeterId, Pack, Rng, State } from './types.ts';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function findCard(pack: Pack, id: string): Card {
  const c = pack.cards.find((x) => x.id === id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}

export function holds(s: State, c: Condition | undefined): boolean {
  if (!c) return true;
  if (c.flags?.some((f) => !s.flags[f])) return false;
  if (c.any && !c.any.some((f) => s.flags[f])) return false;
  if (c.not?.some((f) => s.flags[f])) return false;
  if (c.fromDay !== undefined && s.day < c.fromDay) return false;
  for (const m of METERS) {
    if (c.min?.[m] !== undefined && s.meters[m] < c.min[m]!) return false;
    if (c.max?.[m] !== undefined && s.meters[m] > c.max[m]!) return false;
  }
  return true;
}

export const options = (card: Card): Dir[] => DIRS.filter((d) => card.options[d]);

/** Why a recall would happen now, or null. Both ends are dangerous for the four groups; the treasury only at zero. */
export function recallCause(s: State): string | null {
  for (const g of GROUPS) if (s.meters[g] <= TUNING.recall.floor) return `low:${g}`;
  for (const g of GROUPS) if (s.meters[g] >= 100) return `high:${g}`;
  if (s.meters.treasury <= TUNING.recall.floor) return 'low:treasury';
  return null;
}

function weightedPick<T>(items: T[], weight: (t: T) => number, rand: () => number): T | undefined {
  const total = items.reduce((n, t) => n + weight(t), 0);
  let r = rand() * total;
  return items.find((t) => (r -= weight(t)) < 0) ?? items[items.length - 1];
}

const isPool = (c: Card) => !c.day && !c.followUp && !c.repeat && !c.sneak && !c.ribbon;

/**
 * The day's shared running order, the same for every mayor: pinned story openers first, a pinned
 * card at its slot, and the rest dealt from the week's pool in a fixed order. Extra spares follow,
 * for positions a mayor can't use (a pinned card whose condition they don't meet).
 */
/** How far each day moves along the week's shared pool order. */
const DAY_STEP = 7;

export function dayDeck(pack: Pack, weekId: string, day: number, rng: Rng = seededRng): string[] {
  const N = TUNING.cardsPerDay;
  const order = shuffled(pack.cards.filter(isPool).map((c) => c.id), rng(`${weekId}|pool`));
  const pinned = pack.cards.filter((c) => c.day === day);
  const deck: (string | null)[] = Array.from({ length: N }, () => null);
  for (const c of pinned) if (c.slot !== undefined && c.slot < N) deck[c.slot] = c.id;
  let i = 0;
  for (const c of pinned) if (c.slot === undefined) { while (deck[i]) i++; deck[i] = c.id; }
  // each day starts the shared pool order at a different point; every other pool card is a spare,
  // so a mayor who has already met one story gets an unseen one instead (no repeats until the pool runs out)
  const used = (day - 1) * DAY_STEP;
  const spares = order.length;
  const free = deck.filter((x) => !x).length + spares;
  const deal = Array.from({ length: order.length ? free : 0 }, (_, k) => order[(used + k) % order.length]!);
  // everyone should meet a storyline early: bring up to four story starters to the front of today's deal
  const today = free - spares;
  const starts = (id: string) => Object.values(findCard(pack, id).options).some((o) => o!.then?.length || o!.next?.length);
  const front = deal.slice(0, today).filter(starts).slice(0, 4);
  const rest = deal.slice(0, today).filter((id) => !front.includes(id));
  // spread them out: one first, then every other card
  const mixed: string[] = []; while (front.length || rest.length) { if (front.length && mixed.length % 2 === 0) mixed.push(front.shift()!); else if (rest.length) mixed.push(rest.shift()!); else mixed.push(front.shift()!); }
  deal.splice(0, today, ...mixed);
  let k = 0;
  return [...deck.map((x) => x ?? deal[k++] ?? null), ...deal.slice(k)].filter((x): x is string => !!x);
}

/** The next card: the day's pinned card for this position, a due follow-up, then a pressure card if things are dire, then the shared deck. */
function drawNext(s: State, pack: Pack, rng: Rng): string | null {
  const deck = dayDeck(pack, s.weekId, s.day, rng);
  const at = deck[s.cardInDay];
  const usable = (id: string | undefined) => { if (!id) return false; const c = findCard(pack, id); return holds(s, c.requires) && !s.seen.includes(id); };
  // The day's pinned cards (story beats, the sneak moment) keep their place; follow-ups wait one card.
  if (usable(at) && findCard(pack, at!).day === s.day) return at!;
  s.queue.sort((a, b) => a.at - b.at);
  while (s.queue.length && s.queue[0]!.at <= s.count) {
    const q = s.queue.shift()!;
    if (holds(s, findCard(pack, q.cardId).requires)) return q.cardId;
  }
  const recent = s.swipes.slice(-TUNING.pressureGap).map((w) => w.cardId);
  const pressure = pack.cards.filter((c) => c.repeat && holds(s, c.requires));
  if (pressure.length && !recent.some((id) => pressure.some((c) => c.id === id) || findCard(pack, id).repeat)) {
    return weightedPick(pressure, (c) => c.weight ?? 1, rng(`${s.weekId}|pressure|${s.count}`))!.id;
  }
  if (usable(at)) return at!;
  const spare = deck.slice(TUNING.cardsPerDay).find(usable);
  if (spare) return spare;
  // The week's pool has run out: a stand-alone card comes round again rather than ending the day early.
  if (at && holds(s, findCard(pack, at).requires)) return at;
  return deck.find((id) => holds(s, findCard(pack, id).requires) && isPool(findCard(pack, id))) ?? null;
}

function startCard(s: State, pack: Pack, rng: Rng) {
  const id = drawNext(s, pack, rng);
  if (!id) { endDay(s, pack); return; }
  s.current = id;
  if (!s.seen.includes(id)) s.seen.push(id);
  s.phase = 'card';
}

/** The week's secret character: every decision in the chain made, on your own days. One wrong answer and the secret waits for another week. */
function secretCheck(s: State, pack: Pack, card: Card, dir: Dir) {
  const sec = pack.secret;
  if (!sec || s.flags[`secret:${sec.who}`]) return;
  const step = sec.steps.find(([id]) => id === card.id);
  if (!step) return;
  if (step[1] !== dir || s.flags.__randy) { s.flags[`__miss:${sec.who}`] = true; return; }
  s.flags[`__step:${card.id}`] = true;
  if (s.flags[`__miss:${sec.who}`] || !sec.steps.every(([id]) => s.flags[`__step:${id}`])) return;
  s.flags[`secret:${sec.who}`] = true;
  s.queue.push({ cardId: sec.start, at: s.count + 1 });
}

/** Night falls: the town votes. A day that ended early (recall, rare ending) is lost whatever the count. */
function endDay(s: State, pack: Pack) {
  s.current = null;
  s.phase = 'dayEnd';
  // nobody is voted out for no reason: if you got through the day (no meter bottomed out, no disaster or rare ending),
  // the town re-elects you. The vote still shows how comfortably.
  const early = s.recalledDays.includes(s.day);
  const won = !early;
  s.polls.push(won ? Math.max(nightVote(s), TUNING.vote.pass + 1) : nightVote(s));
  s.won.push(won);
  if (!won) s.flags.__reset = true;
}

function finish(s: State) {
  s.result = { daysWon: s.won.filter(Boolean).length };
  s.current = null;
  s.phase = 'results';
}

/** When a group hits zero they throw you out, and the Scrapbook page changes from day to day: their recall ending,
 *  this week's voted-out ending, or one of the three general voted-out endings. Too happy, or broke, is always the recall ending. */
function lossEnding(s: State, pack: Pack, cause: string): string {
  const [kind, g] = cause.split(':') as [string, string];
  if (kind !== 'low' || g === 'treasury') return `${cause}/${pack.id}`;
  const pick = (s.day - 1) % 3;
  if (pick === 1 && pack.endings[`outw:${g}`]) return `outw:${g}/${pack.id}`;
  if (pick === 2) return `out:${g}${['', '_2', '_3'][s.recalls % 3]}`;
  return `${cause}/${pack.id}`;
}

/** A day ends on the spot: a group recalled you, or a choice led somewhere you can't come back from. */
function endEarly(s: State, ending: string) {
  s.recalls += 1; s.endings.push(ending); s.recalledDays.push(s.day); s.current = null; s.phase = 'recalled';
}

export function newTerm(weekId: string, playerSeed: string, pack: Pack, rng: Rng = seededRng): State {
  const m = Object.fromEntries(METERS.map((k) => [k, TUNING.start])) as Record<MeterId, number>;
  const s: State = {
    v: 12, weekId, playerSeed, day: 1, cardInDay: 0, defers: TUNING.defer.perDay, count: 0, meters: m, flags: {}, queue: [], tomorrow: [], seen: [], current: null,
    phase: 'card', dayStart: { ...m }, swipes: [], recalls: 0, endings: [], recalledDays: [], objectivesDone: [],
    profile: null, daveDays: [], polls: [], won: [], result: null,
  };
  startCard(s, pack, rng);
  return s;
}

/** Can the current card be put off? Twice a day, never in the last few cards (it has to come back today). */
export const canDefer = (s: State) => s.phase === 'card' && !!s.current && s.defers > 0 && s.cardInDay < TUNING.cardsPerDay - TUNING.defer.lastSlots;

export function legalActions(s: State, pack: Pack): Action[] {
  if (s.phase === 'card' && s.current) return [...options(findCard(pack, s.current)).map((dir): Action => ({ type: 'swipe', dir })), ...(canDefer(s) ? [{ type: 'defer' } as Action] : [])];
  if (s.phase === 'recalled' || s.phase === 'dayEnd') return [{ type: 'next' }];
  return [];
}

export function reduce(state: State, action: Action, pack: Pack, rng: Rng = seededRng): State {
  const s: State = structuredClone(state);
  switch (action.type) {
    case 'setup': {
      if (s.profile) throw new Error('setup is only allowed once per term');
      const name = (t: string, f: string) => t.replace(/[<>]/g, '').trim().slice(0, 18) || f;
      s.profile = { mayor: name(action.profile.mayor, 'Mayor'), folk: name(action.profile.folk, 'Bad Towners'), base: action.profile.base };
      s.meters[action.profile.base] = clamp(s.meters[action.profile.base] + TUNING.setupBase, 1, 99);
      return s;
    }
    case 'rename': {
      if (!s.profile) throw new Error('rename before setup');
      s.profile.mayor = action.mayor.replace(/[<>]/g, '').trim().slice(0, 18) || s.profile.mayor;
      s.profile.folk = action.folk.replace(/[<>]/g, '').trim().slice(0, 18) || s.profile.folk;
      return s;
    }
    case 'next': {
      if (s.phase === 'recalled') { endDay(s, pack); s.flags.__reset = true; return s; }
      if (s.phase !== 'dayEnd') throw new Error(`illegal next in phase ${s.phase}`);
      if (s.day >= 7) { finish(s); return s; }
      s.day += 1;
      s.cardInDay = 0;
      s.defers = TUNING.defer.perDay;
      if (s.flags.__reset) { for (const k of METERS) s.meters[k] = TUNING.recall.reset; delete s.flags.__reset; }
      if (s.overnight) { for (const k of METERS) if (s.overnight[k]) s.meters[k] = clamp(s.meters[k] + s.overnight[k]!, TUNING.recall.floor + 5, 90); delete s.overnight; }
      s.dayStart = { ...s.meters };
      // yesterday's unfinished business opens the day, one card after another
      s.tomorrow.forEach((id, i) => s.queue.push({ cardId: id, at: s.count + i }));
      s.tomorrow = [];
      startCard(s, pack, rng);
      return s;
    }
    case 'overnight': {
      if (s.phase !== 'dayEnd' || s.day >= 7 || !s.won[s.day - 1]) throw new Error('After Hours only follows a night you won, before Day 7');
      const e: Partial<Record<MeterId, number>> = {};
      for (const k of METERS) { const v = Math.round(action.effects[k] ?? 0); if (v) e[k] = clamp(v, -100, 100); }
      s.overnight = e;
      return s;
    }
    case 'defer': {
      if (!canDefer(s)) throw new Error('nothing to put off');
      // the card goes to the back of the queue and returns a few decisions later; nothing changes now
      s.queue.push({ cardId: s.current!, at: s.count + TUNING.defer.back });
      s.defers -= 1;
      startCard(s, pack, rng);
      return s;
    }
    case 'swipe': {
      if (s.phase !== 'card' || !s.current) throw new Error('no card to swipe');
      const card = findCard(pack, s.current);
      const ch = card.options[action.dir];
      if (!ch) throw new Error(`card ${card.id} has no ${action.dir} option`);
      const before = { ...s.meters };
      for (const k of METERS) if (ch.effects[k]) s.meters[k] = clamp(s.meters[k] + ch.effects[k]!, 0, 100);
      // the week's theme leans on the town a little, every third card (count is this card's number before increment)
      if (s.count % 3 === 0) for (const k of METERS) if (pack.theme.drift?.[k]) s.meters[k] = clamp(s.meters[k] + pack.theme.drift[k]!, 0, 100);
      for (const f of ch.set ?? []) s.flags[f] = true;
      for (const f of ch.clear ?? []) delete s.flags[f];
      s.count += 1;
      for (const [id, n] of ch.then ?? []) s.queue.push({ cardId: id, at: s.count + Math.max(0, n - 1) });
      // tomorrow's consequences; on the last day there is no tomorrow, so they arrive now
      for (const id of ch.next ?? []) { if (s.day >= 7) s.queue.push({ cardId: id, at: s.count }); else s.tomorrow.push(id); }
      s.swipes.push({ day: s.day, cardId: card.id, dir: action.dir, before, after: { ...s.meters } });
      secretCheck(s, pack, card, action.dir);
      for (const o of pack.objectives) if (!s.objectivesDone.includes(o.id) && holds(s, o.when)) s.objectivesDone.push(o.id);
      if (pack.safe) for (const k of METERS) s.meters[k] = clamp(s.meters[k], TUNING.recall.floor + 1, 99);
      else if (ch.ending) { endEarly(s, ch.ending); return s; }
      const cause = pack.safe ? null : recallCause(s);
      // each week's recall endings are their own Scrapbook pages: 'low:people/week2'
      if (cause) { endEarly(s, lossEnding(s, pack, cause)); return s; }
      if (!card.bonus) s.cardInDay += 1; // a secret character's story is extra: it doesn't use up the day's cards
      if (s.cardInDay >= TUNING.cardsPerDay) endDay(s, pack);
      else startCard(s, pack, rng);
      return s;
    }
  }
}

export type Policy = (s: State, legal: Action[], pack: Pack, rand: () => number) => Action;

export function autoplay(state: State, policy: Policy, pack: Pack, stop: (s: State) => boolean, rng: Rng = seededRng): State {
  let s = state;
  const rand = rng(`${s.playerSeed}|${s.weekId}|bot`);
  for (let i = 0; i < 1000 && s.phase !== 'results' && !stop(s); i++) {
    const legal = legalActions(s, pack);
    if (!legal.length) break;
    s = reduce(s, policy(s, legal, pack, rand), pack, rng);
  }
  return s;
}

/** Deputy Randy runs the days you missed: he picks whatever keeps everyone calm-ish, badly, and never takes the bait. */
export const davePolicy: Policy = (s, legal, pack, rand) => {
  if (s.phase !== 'card') return legal[0]!;
  const card = findCard(pack, s.current!);
  // Randy reads the small print: he never walks into a disaster or a rare ending
  const score = (d: Dir) => (card.options[d]!.ending ? 1e6 : 0) + METERS.reduce((n, k) => n + Math.abs(s.meters[k] + (card.options[d]!.effects[k] ?? 0) - 50), 0) + rand() * 30;
  const dirs = options(card).sort((a, b) => score(a) - score(b));
  return { type: 'swipe', dir: dirs[0]! };
};

/** Advance to `today` (1 = Monday ... 7 = Sunday) with Randy covering missed days. The town comes back a bit worn but playable. */
export function coverMissedDays(state: State, pack: Pack, today: number, rng: Rng = seededRng): State {
  let s = state;
  while (s.phase !== 'results' && s.day < today) {
    if (s.phase === 'card') {
      const before = { recalls: s.recalls, endings: s.endings.length };
      s = { ...s, flags: { ...s.flags, __randy: true } };
      s = autoplay(s, davePolicy, pack, (st) => st.phase === 'dayEnd' || st.phase === 'recalled', rng);
      if (s.phase === 'results') break;
      s = structuredClone(s);
      // Randy's days don't go in your Scrapbook, and he always scrapes through the vote ("I counted them myself")
      const wasCut = s.phase === 'recalled';
      s.recalls = before.recalls; s.endings = s.endings.slice(0, before.endings); s.recalledDays = s.recalledDays.filter((d) => d !== s.day);
      if (wasCut) { s.phase = 'card'; s.current = null; }
      delete s.flags.__reset;
      delete s.flags.__randy;
      for (const k of METERS) s.meters[k] = clamp(s.meters[k], TUNING.handover.floor, TUNING.handover.ceiling);
      s.daveDays.push(s.day);
      if (s.phase !== 'dayEnd') { s.current = null; s.phase = 'dayEnd'; s.polls.push(nightVote(s)); s.won.push(true); }
      else { s.won[s.won.length - 1] = true; s.polls[s.polls.length - 1] = Math.max(s.polls[s.polls.length - 1]!, TUNING.vote.pass); }
    }
    s = reduce(s, { type: 'next' }, pack, rng);
  }
  return s;
}
