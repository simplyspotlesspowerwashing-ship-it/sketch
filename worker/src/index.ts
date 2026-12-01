// Mayor of Bad Town: crowd stats. A Cloudflare Worker with one D1 table of anonymous yes/no counts.
//   POST /vote   {"pack":"week1","week":"2026-11-16","card":"g1","dir":"right"}  -> 204
//   GET  /crowd?pack=week1&week=2026-11-16                                     -> {"cards":{"g1":{"left":12,"right":30}}}
//   POST /event  {"e":"visit"|"daydone"|"time","day":"2026-12-01","cohort":"2026-11-30","secs":60,"first":true} -> 204
//   GET  /stats?key=…  (JSON)   GET /dashboard?key=…  (a page): visitors, new, finished a day, time spent, came back next day
// No cookies, no IDs, no IP addresses stored: only daily counts. A visitor's 'cohort' is the date of their first visit,
// which is what lets us count who came back the next day without knowing who anyone is.

/** The parts of D1 this worker uses (so it needs no extra type packages). */
export interface D1 {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown>; all<T>(): Promise<{ results: T[] }> } };
}
export interface Env { DB: D1; ALLOWED_ORIGIN?: string; STATS_KEY?: string }

const ID = /^[A-Za-z0-9_-]{1,40}$/;
const WEEK = /^(\d{4}-\d{2}-\d{2}|r\d{1,3})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const COHORT = /^(\d{4}-\d{2}-\d{2}|before)$/; // 'before': played before tracking began, first visit unknown // a calendar week, or a round of the four weekly packs (r0 = everyone's first time through)

function cors(env: Env, req: Request): Record<string, string> {
  const allowed = (env.ALLOWED_ORIGIN ?? '*').split(',').map((s) => s.trim());
  const origin = req.headers.get('origin') ?? '';
  const allow = allowed.includes('*') ? '*' : allowed.includes(origin) ? origin : allowed[0]!;
  return { 'access-control-allow-origin': allow, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
}
const json = (body: unknown, status: number, headers: Record<string, string>) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const h = cors(env, req);
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });

    if (req.method === 'POST' && url.pathname === '/vote') {
      let b: { pack?: unknown; week?: unknown; card?: unknown; dir?: unknown };
      try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400, h); }
      const { pack, week, card, dir } = b;
      if (typeof pack !== 'string' || !ID.test(pack) || typeof week !== 'string' || !WEEK.test(week) || typeof card !== 'string' || !ID.test(card) || (dir !== 'left' && dir !== 'right')) return json({ error: 'bad vote' }, 400, h);
      await env.DB.prepare('INSERT INTO votes (pack, week, card, dir, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (pack, week, card, dir) DO UPDATE SET n = n + 1').bind(pack, week, card, dir).run();
      return new Response(null, { status: 204, headers: h });
    }

    if (req.method === 'GET' && url.pathname === '/crowd') {
      const pack = url.searchParams.get('pack') ?? '', week = url.searchParams.get('week') ?? '';
      if (!ID.test(pack) || !WEEK.test(week)) return json({ error: 'bad query' }, 400, h);
      const { results } = await env.DB.prepare('SELECT card, dir, n FROM votes WHERE pack = ?1 AND week = ?2').bind(pack, week).all<{ card: string; dir: 'left' | 'right'; n: number }>();
      const cards: Record<string, { left: number; right: number }> = {};
      for (const r of results) (cards[r.card] ??= { left: 0, right: 0 })[r.dir] = r.n;
      return json({ cards }, 200, { ...h, 'cache-control': 'public, max-age=60' });
    }

    if (req.method === 'POST' && url.pathname === '/event') {
      // sent as text/plain so the browser needs no preflight; the body is still JSON
      let b: { e?: unknown; day?: unknown; cohort?: unknown; secs?: unknown; first?: unknown };
      try { b = JSON.parse(await req.text()); } catch { return json({ error: 'bad json' }, 400, h); }
      const { e, day, cohort } = b;
      if (typeof day !== 'string' || !DATE.test(day) || typeof cohort !== 'string' || !COHORT.test(cohort)) return json({ error: 'bad event' }, 400, h);
      const adds: [string, string, number][] = [];
      if (e === 'visit') {
        adds.push(['visitors', 'all', 1], ['cohort', cohort, 1]);
        if (cohort === day) adds.push(['new', 'all', 1]);
      } else if (e === 'daydone') {
        adds.push(['daydone', 'all', 1]);
        if (b.first === true) adds.push(['first_done', cohort, 1]);
      } else if (e === 'time') {
        const secs = Number(b.secs);
        if (!Number.isInteger(secs) || secs < 1 || secs > 1800) return json({ error: 'bad event' }, 400, h);
        adds.push(['seconds', 'all', secs]);
      } else return json({ error: 'bad event' }, 400, h);
      for (const [name, k, n] of adds) await env.DB.prepare('INSERT INTO daily (day, name, k, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (day, name, k) DO UPDATE SET n = n + ?4').bind(day, name, k, n).run();
      return new Response(null, { status: 204, headers: h });
    }

    if (req.method === 'GET' && (url.pathname === '/stats' || url.pathname === '/dashboard')) {
      // private: only with the STATS_KEY secret; without one set, the numbers are not served at all
      if (!env.STATS_KEY || url.searchParams.get('key') !== env.STATS_KEY) return json({ error: 'not found' }, 404, h);
      const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days') ?? 30) || 30));
      const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
      const { results } = await env.DB.prepare('SELECT day, name, k, n FROM daily WHERE day >= ?1').bind(since).all<{ day: string; name: string; k: string; n: number }>();
      const report = summarise(results);
      if (url.pathname === '/stats') return json(report, 200, { ...h, 'cache-control': 'no-store' });
      return new Response(dashboard(report), { status: 200, headers: { ...h, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    }

    if (url.pathname === '/') return json({ ok: true, service: 'bad-town-stats' }, 200, h);
    return json({ error: 'not found' }, 404, h);
  },
};

export interface DayStats { day: string; visitors: number; new: number; returning: number; finishedADay: number; newWhoFinishedADay: number | null; avgMinutes: number | null; newWhoCameBackNextDay: number | null }

const nextDay = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
const pct = (a: number, b: number) => (b > 0 ? Math.round((100 * a) / b) : null);

/** Daily counters to a day-by-day report. Rates are percentages of that day's new visitors. */
export function summarise(rows: { day: string; name: string; k: string; n: number }[]): { days: DayStats[]; totals: { visitors: number; new: number; finishedADay: number; avgMinutes: number | null; newWhoFinishedADay: number | null; newWhoCameBackNextDay: number | null } } {
  const get = (day: string, name: string, k = 'all') => rows.find((r) => r.day === day && r.name === name && r.k === k)?.n ?? 0;
  const dates = [...new Set(rows.map((r) => r.day))].sort().reverse();
  const today = new Date().toISOString().slice(0, 10);
  const days = dates.map((d): DayStats => {
    const visitors = get(d, 'visitors'), fresh = get(d, 'new');
    const back = nextDay(d) <= today ? pct(get(nextDay(d), 'cohort', d), fresh) : null; // tomorrow hasn't happened yet
    return { day: d, visitors, new: fresh, returning: visitors - fresh, finishedADay: get(d, 'daydone'), newWhoFinishedADay: pct(get(d, 'first_done', d), fresh), avgMinutes: visitors ? Math.round((get(d, 'seconds') / visitors / 60) * 10) / 10 : null, newWhoCameBackNextDay: back };
  });
  const sum = (f: (x: DayStats) => number) => days.reduce((n, x) => n + f(x), 0);
  const closed = days.filter((x) => x.newWhoCameBackNextDay !== null);
  const visitors = sum((x) => x.visitors), fresh = sum((x) => x.new);
  return {
    days,
    totals: {
      visitors, new: fresh, finishedADay: sum((x) => x.finishedADay),
      avgMinutes: visitors ? Math.round((sum((x) => get(x.day, 'seconds')) / visitors / 60) * 10) / 10 : null,
      newWhoFinishedADay: pct(sum((x) => get(x.day, 'first_done', x.day)), fresh),
      newWhoCameBackNextDay: pct(closed.reduce((n, x) => n + get(nextDay(x.day), 'cohort', x.day), 0), closed.reduce((n, x) => n + x.new, 0)),
    },
  };
}

function dashboard(r: ReturnType<typeof summarise>): string {
  const t = r.totals, cell = (v: number | null, unit = '') => (v === null ? '–' : `${v}${unit}`);
  const rows = r.days.map((d) => `<tr><td>${d.day}</td><td>${d.visitors}</td><td>${d.new}</td><td>${d.returning}</td><td>${d.finishedADay}</td><td>${cell(d.newWhoFinishedADay, '%')}</td><td>${cell(d.avgMinutes)}</td><td>${cell(d.newWhoCameBackNextDay, '%')}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Bad Town: visitors</title>
<style>body{font-family:system-ui,sans-serif;background:#FBF7EE;color:#29231F;margin:24px auto;max-width:960px;padding:0 16px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0}.tile{background:#fff;border:2px solid #29231F;border-radius:12px;padding:10px 12px}.tile b{display:block;font-size:26px}.tile small{color:#6B6257}table{border-collapse:collapse;width:100%;background:#fff;font-size:14px}th,td{border-bottom:1px solid #D9CDB6;padding:6px 8px;text-align:right}th:first-child,td:first-child{text-align:left}th{font-size:12px;color:#6B6257}</style></head>
<body><h1>Mayor of Bad Town: visitors</h1><p>Last ${r.days.length} days with any visits. Anonymous daily counts; no cookies, IDs or IP addresses are stored. Dates are each player's own local date.</p>
<div class="tiles"><div class="tile"><b>${t.visitors}</b><small>visits (one per person per day)</small></div><div class="tile"><b>${t.new}</b><small>new visitors</small></div><div class="tile"><b>${cell(t.newWhoFinishedADay, '%')}</b><small>of new visitors finished a day</small></div><div class="tile"><b>${cell(t.newWhoCameBackNextDay, '%')}</b><small>of new visitors came back the next day</small></div><div class="tile"><b>${cell(t.avgMinutes)}</b><small>minutes per visitor per day</small></div><div class="tile"><b>${t.finishedADay}</b><small>days finished</small></div></div>
<table><tr><th>Date</th><th>Visitors</th><th>New</th><th>Returning</th><th>Days finished</th><th>New who finished a day</th><th>Avg minutes</th><th>New who came back next day</th></tr>${rows}</table></body></html>`;
}
