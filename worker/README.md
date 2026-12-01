# Bad Town stats

A Cloudflare Worker with two D1 tables:

- `votes`: how many mayors answered each card yes or no, so the game can show real "% of mayors did this" numbers.
- `daily`: anonymous visitor counts per day: visitors, new visitors, days finished, time spent, and how many new visitors came back the next day.

It stores no cookies, IDs or IP addresses: only dates and counts.

## Deploy (about ten minutes, needs a Cloudflare account)

```bash
cd worker
npx wrangler login
npx wrangler d1 create bad-town-stats
```

Copy the `database_id` it prints into `wrangler.toml`, then:

```bash
npx wrangler d1 execute bad-town-stats --remote --file=schema.sql
npx wrangler secret put STATS_KEY
npx wrangler deploy
```

`STATS_KEY` is a password you choose for the visitor dashboard. Without it, the numbers are never served. (If the worker is already deployed, re-running the `d1 execute` line adds the new `daily` table and leaves the votes alone.)

It prints the worker's URL, for example `https://bad-town-stats.<you>.workers.dev`. `ALLOWED_ORIGIN` in `wrangler.toml` is already set to `https://badtowngame.com` and `https://www.badtowngame.com`.

Build the game with that URL:

```bash
VITE_STATS_URL=https://bad-town-stats.<you>.workers.dev npm run build
```

## How the game uses it

- After every answer the game sends `POST /vote` and does not wait for it. Offline answers are simply not counted.
- At the start of each day it fetches `GET /crowd?pack=…&week=…`. A card shows the real share once at least 30 mayors have answered it (`MIN_SAMPLE` in `src/ui/platform.ts`). Until then it shows the simulated share, marked "preview".
- Without `VITE_STATS_URL` the game is a preview build: simulated shares only, plus a "skip to the next day" link and a developer panel (triple-tap the title) for testing.

## Visitor dashboard

Open `https://bad-town-stats.<you>.workers.dev/dashboard?key=<your STATS_KEY>` (or `/stats?key=…` for JSON; add `&days=90` for more history). Per day:

| Column | Meaning |
|---|---|
| Visitors | People who opened the game that day (one per browser per day) |
| New | Of those, first visit ever |
| Returning | Visitors minus new |
| Days finished | Days played through to the night's vote (Randy's covered days don't count) |
| New who finished a day | % of that day's new visitors who finished a day on their first day |
| Avg minutes | Time with the game on screen, per visitor |
| New who came back next day | % of that day's new visitors who opened it again the next day |

How it stays anonymous: the game keeps two dates in the browser (`badtown.seen`): its first visit and its last. Each ping sends today's date and the first-visit date, nothing else. "Came back next day" is counted as visitors today whose first visit was yesterday, divided by yesterday's new visitors. Players who played before tracking existed are counted as `before`, not as new. Dates are each player's local date.

## Limits

There is no protection against someone scripting fake votes or visits. For a small launch that is acceptable; if it matters later, add Cloudflare's rate limiting rule on `/vote` or Turnstile.
