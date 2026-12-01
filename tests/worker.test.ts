import { describe, expect, it } from 'vitest';
import worker from '../worker/src/index.ts';
import type { D1, Env } from '../worker/src/index.ts';

/** An in-memory stand-in for the votes table. */
function fakeDB(): D1 & { rows: Map<string, number> } {
  const rows = new Map<string, number>();
  return {
    rows,
    prepare(sql: string) {
      return {
        bind(...v: unknown[]) {
          return {
            async run() { if (sql.startsWith('INSERT')) { const k = v.slice(0, 4).join('|'); rows.set(k, (rows.get(k) ?? 0) + 1); } return {}; },
            async all<T>() { const [pack, week] = v; const results = [...rows].filter(([k]) => k.startsWith(`${pack}|${week}|`)).map(([k, n]) => { const [, , card, dir] = k.split('|'); return { card, dir, n }; }); return { results: results as T[] }; },
          };
        },
      };
    },
  };
}
const env = (): Env & { DB: ReturnType<typeof fakeDB> } => ({ DB: fakeDB(), ALLOWED_ORIGIN: 'https://badtown.example' });
const vote = (e: Env, body: unknown) => worker.fetch(new Request('https://stats/vote', { method: 'POST', body: JSON.stringify(body), headers: { origin: 'https://badtown.example' } }), e);

describe('stats worker', () => {
  it('counts votes and reports them per card', async () => {
    const e = env();
    for (let i = 0; i < 3; i++) expect((await vote(e, { pack: 'week1', week: '2026-11-16', card: 'g1', dir: 'right' })).status).toBe(204);
    await vote(e, { pack: 'week1', week: '2026-11-16', card: 'g1', dir: 'left' });
    await vote(e, { pack: 'week1', week: '2026-11-23', card: 'g1', dir: 'left' });
    const res = await worker.fetch(new Request('https://stats/crowd?pack=week1&week=2026-11-16'), e);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ cards: { g1: { left: 1, right: 3 } } });
  });
  it('rejects anything that is not a clean vote', async () => {
    const e = env();
    for (const bad of [{ pack: 'week1', week: '2026-11-16', card: 'g1', dir: 'up' }, { pack: 'week1', week: 'monday', card: 'g1', dir: 'left' }, { pack: 'x;drop', week: '2026-11-16', card: 'g1', dir: 'left' }, 'nope']) {
      expect((await vote(e, bad)).status, JSON.stringify(bad)).toBe(400);
    }
    expect(e.DB.rows.size).toBe(0);
  });
  it('answers CORS preflight for the game\'s origin', async () => {
    const res = await worker.fetch(new Request('https://stats/vote', { method: 'OPTIONS', headers: { origin: 'https://badtown.example' } }), env());
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://badtown.example');
  });
});

/** An in-memory stand-in for the daily visitor counters. */
function dailyDB(): D1 & { rows: Map<string, number> } {
  const rows = new Map<string, number>();
  return {
    rows,
    prepare(sql: string) {
      return {
        bind(...v: unknown[]) {
          return {
            async run() { if (sql.startsWith('INSERT INTO daily')) { const [day, name, k, n] = v as [string, string, string, number]; const key = `${day}|${name}|${k}`; rows.set(key, (rows.get(key) ?? 0) + n); } return {}; },
            async all<T>() { const since = v[0] as string; const results = [...rows].filter(([key]) => key.split('|')[0]! >= since).map(([key, n]) => { const [day, name, k] = key.split('|'); return { day, name, k, n }; }); return { results: results as T[] }; },
          };
        },
      };
    },
  };
}
const ev = (e: Env, body: unknown) => worker.fetch(new Request('https://stats/event', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin: 'https://badtown.example', 'content-type': 'text/plain' } }), e);
const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);

describe('visitor counts', () => {
  it('counts visitors, new visitors, finished days, time and next-day returns without any IDs', async () => {
    const e: Env & { DB: ReturnType<typeof dailyDB> } = { DB: dailyDB(), ALLOWED_ORIGIN: 'https://badtown.example', STATS_KEY: 'sekrit' };
    const d1 = iso(2), d2 = iso(1);
    // day 1: three new visitors and one from before tracking; two of the new ones finish a day; 10 minutes in all
    for (let i = 0; i < 3; i++) expect((await ev(e, { e: 'visit', day: d1, cohort: d1 })).status).toBe(204);
    await ev(e, { e: 'visit', day: d1, cohort: 'before' });
    await ev(e, { e: 'daydone', day: d1, cohort: d1, first: true });
    await ev(e, { e: 'daydone', day: d1, cohort: d1, first: true });
    await ev(e, { e: 'daydone', day: d1, cohort: 'before', first: false });
    await ev(e, { e: 'time', day: d1, cohort: d1, secs: 600 });
    // day 2: one of day 1's new visitors comes back, plus a new one
    await ev(e, { e: 'visit', day: d2, cohort: d1 });
    await ev(e, { e: 'visit', day: d2, cohort: d2 });
    const res = await worker.fetch(new Request('https://stats/stats?key=sekrit'), e);
    expect(res.status).toBe(200);
    const r = (await res.json()) as { days: { day: string; visitors: number; new: number; returning: number; finishedADay: number; newWhoFinishedADay: number; avgMinutes: number; newWhoCameBackNextDay: number | null }[]; totals: { newWhoCameBackNextDay: number } };
    const first = r.days.find((x) => x.day === d1)!;
    expect(first).toMatchObject({ visitors: 4, new: 3, returning: 1, finishedADay: 3, newWhoFinishedADay: 67, avgMinutes: 2.5, newWhoCameBackNextDay: 33 });
    expect(r.days.find((x) => x.day === d2)!.new).toBe(1);
    const page = await worker.fetch(new Request('https://stats/dashboard?key=sekrit'), e);
    expect(await page.text()).toContain('came back the next day');
  });
  it('keeps the numbers private and rejects junk', async () => {
    const e: Env & { DB: ReturnType<typeof dailyDB> } = { DB: dailyDB(), STATS_KEY: 'sekrit' };
    expect((await worker.fetch(new Request('https://stats/stats?key=wrong'), e)).status).toBe(404);
    expect((await worker.fetch(new Request('https://stats/dashboard'), { DB: dailyDB() })).status).toBe(404); // no key set: never served
    for (const bad of [{ e: 'visit', day: 'today', cohort: iso(0) }, { e: 'visit', day: iso(0), cohort: 'x;drop' }, { e: 'time', day: iso(0), cohort: iso(0), secs: 99999 }, { e: 'hack', day: iso(0), cohort: iso(0) }, 'nope']) {
      expect((await ev(e, bad)).status, JSON.stringify(bad)).toBe(400);
    }
    expect(e.DB.rows.size).toBe(0);
  });
});
