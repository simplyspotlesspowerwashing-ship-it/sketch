# Mayor of Bad Town (working title)

A daily comedy card game. Every day is a term in office; every night is a re-election. Your week starts the day you start: Day 1 to Day 7, one day per calendar day. Each day you face 20 cards: someone asks for something and you say yes or no. Every answer moves five meters (People, Business, Law, Press, Treasury), and you only see which way after you have answered. Keep everyone calm, get 50% tonight, keep your streak. Each real week is a themed chapter with its own long story.

```bash
npm install
npm run dev         # play locally
npm test            # engine tests (Vitest)
npm run validate    # schema and story-integrity check of the week pack
npm run sim         # 5,000 terms per bot -> reports/balance.md
npm run build:preview && npx vite preview --port 4173 &   # smoke test needs the preview build's skip links
node e2e/smoke.cjs /tmp/shots 1 390     # browser playthrough (MOTION=1 to keep animations on) to election night (dir, day offset, width)
npm run bundle                          # preview build + one self-contained dist/single.html
npm run bundle:release                  # the launch build as one HTML file: no testing shortcuts
npm run scores                          # day-score distribution by play style
```

Node 22.18+ is required: the simulator runs the TypeScript sources directly. Triple-tap the title for the dev panel (dev and preview builds only).

## The Bad Town Games site (badtowngame.com)

Home is a shuffling deck of games with real gameplay clips; clicking the front card opens that game. A button turns the card over to its description. `/games/` lists them all with thumbnails, plus `/about/` and `/suggest/`. Each game has its own page (`/<slug>/`) that loads the game in its own frame, only when opened, so games can't slow down or break each other.

- `site/games.json`: the games, in order. Name, one-line pitch, description (`about`: the back of the card and the All games page), card colour, `"status": "live"` or `"soon"`, clip shape (`wide` or `phone`), and which artifact version a copied game came from.
- `site/clips/<slug>.mp4`, `.jpg` (first frame) and `-thumb.jpg`: the clip and pictures.
- `"full": true` in `games.json` (King Tide): no bar; phones start full screen and sideways (`site/full.js`). Needs `site/clips/<slug>-icon.png`, its home-screen icon.
- `site/deck.js`, `site/site.css`, `scripts/build-site.mjs`: the deck, the look, the build.
- `site/count.js`: anonymous daily visit counts for every page, on Abacus: people, new people, each game opened, and arrivals from TikTok, Instagram and YouTube (`?utm_source=tiktok` on any page, or the short links `/tiktok`, `/instagram`, `/youtube`). The browser keeps today's counted names in `badtown.site`. Read them with `tools/Bad Town Counter.html`.
- `"board": true` in `games.json` (Longshadow): a shared leaderboard. That game keeps its times in Claude's artifact database, which doesn't exist on this site, so `site/board.js` gives it the same interface backed by a free Firebase project. The build adds one script line to the published page; the files in `games/` stay exact copies. Off until `site/firebase.json` exists: `{"project": "<project ID>", "key": "<web API key>"}` (both are public by design; `site/firestore.rules` is what protects the data). Setup: create a Firebase project, turn on Authentication > Anonymous, create a Firestore database, paste `site/firestore.rules` into its Rules tab. To remove a score or a name, delete its row under `boards/<day>/rows` in the Firestore console (and `best/<day>` if it was the fastest).
- `site/suggest.json`: create it as `{"to": "https://..."}` (a form link) to open the suggestion box.

**The games.** Mayor of Bad Town's code is this repo. The others are exact copies of their artifacts in `games/<slug>/`: never edit them here. Edit a game in its own chat, update its artifact, then copy the artifact's files over `games/<slug>/`, refresh `games/SHA256SUMS` from the fingerprints the artifact lists, and update `source.version` in `site/games.json`. The build stops if any copied file doesn't match its fingerprint.

## Layout

```
src/engine/     pure rules engine: reduce(state, action, pack, rng) -> state. No DOM.
  tuning.ts     every balance number in one place
src/content/    Zod schema with story-integrity checks, the week pack (JSON)
src/ui/         Preact screen (App.tsx), SVG art and the town map (art.tsx), storage / calendar / sound (platform.ts)
sim/            balance simulator, validator, single-file bundler
e2e/            browser smoke test
CONTENT_GUIDE.md  how to write cards and stories
```

## Rules

- **Every card is a yes or a no.** Drag right to approve, left to reject (or tap, or press Y / N). Dragging part-way (or hovering a button) shows a dot on each meter the answer moves, bigger for a big move, but never which way: you work that out from the card and the characters. Effects are fixed, never random, and follow the story: spending costs the Treasury, a headline moves the Press, trade moves Business, rules and safety move the Law. Every group gets a fair share of cards (see `sim/`).
- **Not now** (button or D): twice a day, push a card back; it returns three decisions later. Not in the last four cards of the day. A rubber stamp marks the card APPROVED or REJECTED; it then turns over to show the character's face, what they said, the bars that moved and how many mayors chose the same.
- **20 cards a day, seven days a week**, the same deck for every mayor (`dayDeck`). Each day opens with its main story, has one law to sign or refuse, one catastrophe and one mini-game (sneak or ribbon); side stories fill the rest. See CONTENT_GUIDE.md.
- **Rabbit holes.** Yes and no lead to different next cards, straight away (`then`), four or five deep in a day's main story. Some consequences come back the next morning (`next`).
- **Every night is a re-election** (`src/engine/election.ts`, `endDay` and `lossEnding` in `src/engine/engine.ts`). Nobody is voted out for a wobbly day: get through all 20 cards without a meter bottoming out (or a disaster or rare ending) and you're re-elected, with a vote of at least 51%; the calmer the town, the bigger the win (13 + 0.2 × today's hidden balance score + 5 per weekly goal). A group at 15 or below (the red zone on each meter, `TUNING.recall.floor`) throws you out on the spot, and the Scrapbook page rotates by day: their recall ending, this week's voted-out ending, or one of three general voted-out endings. Too happy (100) or broke is always the recall ending. Lose and tomorrow you run again with everything at 40. With the red line at 15, typical players win about 77-82% of nights, careful ones 88-91%, random play 16-30%.
- Five meters from 0 to 100. A group at 0 or 100 recalls you; the treasury only at 0. A recall ends the day on the spot and loses tonight's vote.
- **The week's theme** (`theme` in each pack) nudges a meter or two every third card: Goose Migration Week (Law down), Heatwave (Treasury down), Festival Week (Press and Treasury down), The Big Freeze (Business down).
- **The week's saga**: one long story, one card a day from Monday (`day: 1, slot: 8`) to Sunday via `next`. Going along with it all the way leads to a **rare ending** (`ending: "rare:..."` on a choice): the day ends on the spot with a special Scrapbook page. Two per week; bots find them in about 3–6% of weeks.
- **Disasters** (`ending: "trap:..."`): once a day, pinned at a different slot each day, one card has an answer that ends the day on the spot with its own Scrapbook page (28 in all). The card text always states the danger plainly ('DO NOT FEED', 'THIN ICE. ESPECIALLY MAYORS.', 'Doug says nobody who goes in comes out'); the fatal answer is yes on some days and no on others, so neither 'always yes' nor 'always no' is safe. Randy never takes the bait.
- **Mini-games:** the sneak (hold, release while they look away; each card has its own fixed rhythm, the same every attempt, so it can be learned) and the ribbon cut (stop the swinging scissors in the gold zone before Gerald cuts it with his face; three tries).
- Pressure cards appear when a meter is very low or very high.
- **Daily score** (`src/engine/score.ts`): hidden from the player (no points on screen); it drives tonight's vote. Points for keeping the town balanced. After every card each of the five meters earns 2 if it is calm (45–55), 1 if uneasy (35–65), 0 if in danger; the treasury only counts if it runs low. Up to 10 per card, 200 a day, +30 for ending a full day with nobody in danger, −100 for a recall. The crowd % is shown but not scored.
- **Weekly goals:** three per pack (`objectives`), shown in the morning paper, at day end and behind the ★ chip; each one met adds 5% to every night's vote, so chasing them is part of the strategy.
- **Losing is winning:** every loss unlocks a collectible ending: 100 in all (8 rare, 28 disasters, 28 voted-out: 12 general plus 4 per week, and 9 recall endings per week, `low:people/week2` etc.). (tap to skip; off with reduced motion): the angry group marches you out, fans carry you off, ballots rain and an ✗ lands, a disaster flash-and-spin, or a golden morph into the culprit, then the Bugle headline. Faces follow what happened: on the result card a group's leader frowns if their group went down and smiles if it went up. Randy has a line on every ending (`src/content/randy.ts`). The ending screen celebrates it (NEW ENDING UNLOCKED, confetti, the character responsible, 'x of 84 collected', Share this ending); one you already have reads 'A CLASSIC. AGAIN.'
- **Scrapbook,** in tabs: Endings (filter: Rare, Disasters, Voted out, Recalled; hints for locked ones), Oddballs, Deeds, Record.
- **The week in review** after Sunday night: a nickname for the week, each night's result, your best day, your oddest call (lowest crowd %), the oddballs you dealt with and the endings you found.
- **Your own week.** A new player starts on Day 1 of week 1 (pack `week1`). The next day opens on a later calendar day than the one you finished the last on; missed days are just a gap, nobody plays them for you. After Day 7 comes the week in review, then the next week (packs rotate 1→4, then round again with a fresh shuffle). Everyone at the same point (say, week 2, Day 3) gets the same deck, so the crowd % still compares like with like.
- First visit: a short opening, ending with the oath (your mayor's name, what the townsfolk are called, who voted for you).
- **Home screen** (`Home` in `src/ui/App.tsx`): once the night's review is done ('Done for today') you land on a home screen: the five meters at their current levels, the animated town, tonight's result, the week so far, a live countdown that turns into 'Start Day N' at midnight, After Hours, the Scrapbook and Share. Reopening the game brings you back there.
  - **Passing cast** (`src/ui/stroll.tsx`): twelve full-body figures built from their portrait art (same heads, colours, props), with jointed limbs and their own gait. Two lanes in opposite directions; each crosses once per cycle and the next follows, so the whole cast takes turns. Lively after a good night, slow after a bad one. Keyframes are all `st-` prefixed so they can't override the town's own animations. Still for reduced motion.
  - **Real sky** (`src/ui/sky.ts`): the home-screen town follows the real time in New York (America/New_York, DST aware). Sunrise and sunset are computed for 40.7°N 74°W (NOAA approximation); the sun moves along an arc, the sky warms at dawn and dusk, and at night the moon and stars come out. The in-game town still uses the day-of-week palette.
- **New day, unfinished day**: the save remembers the date each day started (`dayOn`). Open the game on a later date with the day unfinished and Randy covers the rest of it (and any days missed), the current day starts, and a note says so.
- **After Hours** (`src/content/afterHours.ts`, cards in `src/content/afterhours.json`): the chance to fix the day's mistakes, and the testing ground for new ideas. Only after a night you win, Days 1-6, once a night. Every card is something the mayor does, not something that happens to them. Each round of 10: 3 draft laws, 3 projects for tomorrow, 3 **sealed laws** (type the answer to a riddle within 3 tries to enact the law and get a boost for tomorrow; answers ignore case, punctuation and a leading 'a'/'the') and 1 **sneak mission** (hold while they're not looking). 21 laws, 21 projects, 20 riddles and 7 sneaks, so a week of nights never repeats a card. **No endings:** the round can't recall you (the pack is `safe`, so meters stop at 16 and 99) and there are no disasters. Wherever the meters finish is where tomorrow starts (kept between 20 and 90). Check it with `node e2e/afterhours.cjs <dir> <left|right> [width] [lost]` (left gives up on riddles, right solves them).
- **Secret characters** (`secret` in each pack, `secretCheck` in `src/engine/engine.ts`): Moira the mole, Gloria the camel, The Great Zambini and Big Barry the yeti, one per week. Each needs a chain of 5-6 specific decisions on cards everyone sees (pinned morning and law cards), e.g. Moira: sign the hat law, don't build the pond, keep the cheese, make Kevin the town animal, don't fill Kevin, paper ballots. Miss one, or let Randy play a step's day, and that week's chance is gone. They arrive with a grand reveal and a branching 5-card story of bonus cards that don't count towards the day's 20. By chance about 1-4% of weeks; the Scrapbook (Oddballs tab) shows a riddle for each. `node e2e/secret-save.ts <week>` prints a save where the secret is about to appear.
- **Your profile is kept:** name, townsfolk and voters are set once (in the opening) and reused every new week; rename from the Scrapbook.
- **Endings explain themselves**: every ending shows "How it happened": which group you let fall or climb, tonight's vote and who liked you least, or the exact card and answer behind a disaster or rare ending.

## Endings roadmap (for later)

Today: recall and voted-out endings come round every week; daily disasters come round with their week; the 8 rare endings come from each week's saga, so each is reachable once per four-week round. Next step: give every ending several routes (different cards on different days and weeks can lead to it), keeping the rarity, so a player who plays long enough can collect them all.

## Weeks

Four week packs (`src/content/packs/week1.json` … `week4.json`), about 650 cards in all. Week 1 runs the week of `LAUNCH_MONDAY` (`src/content/index.ts`), week 2 the next, and so on; after week 4 they repeat. Each pack has a theme, seven main stories, seven laws, seven catastrophes, seven mini-games, a saga with two rare endings, oddball debuts, a pool of side stories and its own recall endings. Add a pack by writing `weekN.json`, running `PACK=weekN node sim/crowd.ts`, and listing it in `PACKS`.

Balance (`PACK=weekN npm run sim`, 200–300 weeks per bot), nights re-elected: random play 4–7%; a reader bot that guesses each answer's direction from the text but not its size, misjudges one card in five and spots 85% of warnings 33–51%; bots that can see exact effects (players can't) 30–65% (careful) and 53–78% (expert: every warning, Not now, goals). Week 1 is the easiest; week 2 (Heatwave) the hardest.

Card supply (`npm run supply`): every week fills seven full days of 20 cards; a player who survives every day sees no repeated cards (week 4: 0.08 per week). That is 28 days of unique play at launch; week 5 repeats week 1 (with a new shuffle of side stories).

## Launch

```bash
npm install
npm run check                     # all packs valid, types, tests
PACK=week1 npm run sim            # balance report (repeat for week2..week4)
npm run crowd                     # regenerate simulated crowd shares for every pack
```

- **Visitor counts** (`trackVisit`, `trackDayDone`, `startTimeTracking` in `src/ui/platform.ts`): anonymous daily counters on Abacus (abacus.jasoncameron.dev, namespace `badtowngame-com`, no account), the same way as the urge-helper site. Per day: visitors, new visitors, days finished, new visitors who finished their first day, new visitors who came back the next day, minutes on screen; plus running totals. Only counts on badtowngame.com itself. No cookies or IDs: the browser keeps its first and last visit dates in `badtown.seen`. The owner reads them with a private page, `tools/Bad Town Counter.html` (open the file in a browser; it is not part of the site). Counters a day old stop being hit and expire after about six months.
1. **Stats service** (optional but recommended): deploy `worker/` (see `worker/README.md`). It gives you a URL. It powers the real "% of mayors" numbers.
2. **Domain:** the game lives at https://badtowngame.com (set in `index.html` for link previews, and in `worker/wrangler.toml` as the only site allowed to send votes).
3. **Build:** `VITE_STATS_URL=<worker url> npm run build`. Without the stats URL the game still works; the "% of mayors" figures are then simulated estimates and are labelled "estimate". Testing shortcuts (skip a day, dev panel) only exist in `npm run dev` and `npm run build:preview`, never in `npm run build`.
4. **Hosting:** GitHub Pages. `.github/workflows/deploy.yml` checks, builds and publishes on every push to the default branch; `public/CNAME` claims badtowngame.com. One-time: repo Settings → Pages → Source: GitHub Actions, then Custom domain `badtowngame.com` and Enforce HTTPS. DNS at Namecheap (Domain List → Manage → Advanced DNS): delete the parking records, then add A records for host `@` to 185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153, and a CNAME for host `www` to `simplyspotlesspowerwashing-ship-it.github.io.` For real crowd numbers, add a repo Actions variable `VITE_STATS_URL` with the stats worker's URL.
5. **Share preview image:** `og:image` points at https://badtowngame.com/og.png.

What players' devices store: one save in `localStorage` (their progress, names and scrapbook). Nothing else. The game loads nothing from third parties: fonts and art are bundled.

`npm run bundle` makes a preview build and writes `dist/single.html`, one self-contained file for sharing a preview.
