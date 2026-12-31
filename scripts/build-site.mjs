// Builds Bad Town Games around the games: home (the shuffling deck), /games/ (all games), and a page per game
// (the Bad Town Games bar with the game loading underneath in its own frame), all from site/games.json.
//   Runs after `vite build`, which puts Mayor of Bad Town in dist/mayor/play/.
//   Other games are exact copies in games/<slug>/, copied to dist/<slug>/play/ untouched. games/SHA256SUMS holds
//   the fingerprint of every file as it was handed over; the build stops if one differs, is missing or is extra.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIST = 'dist', ORIGIN = 'https://badtowngame.com';
const games = JSON.parse(readFileSync('site/games.json', 'utf8'));
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));

// ---------- the games, byte for byte ----------
const sums = new Map(readFileSync('games/SHA256SUMS', 'utf8').trim().split('\n').map((l) => { const [h, ...f] = l.split(/\s+/); return [f.join(' '), h]; }));
for (const f of walk('games').filter((x) => x !== 'games/SHA256SUMS')) if (sums.get(f) !== sha(f)) throw new Error(`${f} is not the file that was handed over (see games/SHA256SUMS)`);
for (const f of sums.keys()) if (!existsSync(f)) throw new Error(`${f} is missing`);
for (const g of games) {
  if (!/^[a-z0-9-]+$/.test(g.slug)) throw new Error(`games.json: bad slug "${g.slug}"`);
  if (g.status !== 'live') continue;
  if (existsSync(`games/${g.slug}`)) cpSync(`games/${g.slug}`, `${DIST}/${g.slug}/play`, { recursive: true });
  for (const f of [`${DIST}/${g.slug}/play/index.html`, `site/clips/${g.slug}.mp4`, `site/clips/${g.slug}.jpg`, `site/clips/${g.slug}-thumb.jpg`]) if (!existsSync(f)) throw new Error(`games.json: ${g.slug} is live but ${f} is missing`);
}

// ---------- shared files ----------
mkdirSync(DIST, { recursive: true });
cpSync('public', DIST, { recursive: true });
cpSync('site/clips', `${DIST}/clips`, { recursive: true });
for (const f of ['site.css', 'deck.js', 'full.js', 'count.js', 'board.js']) cpSync(`site/${f}`, `${DIST}/${f}`);
const v = (f) => `/${f}?v=${sha(`site/${f}`).slice(0, 10)}`;

// Shared leaderboard: a game with "board": true gets one extra line in its published page, which loads site/board.js.
// Its files in games/ stay exact copies. Off until site/firebase.json ({"project": "...", "key": "..."}, both public) exists.
const store = existsSync('site/firebase.json') ? JSON.parse(readFileSync('site/firebase.json', 'utf8')) : null;
if (store) for (const g of games.filter((x) => x.board && x.status === 'live')) {
  const f = `${DIST}/${g.slug}/play/index.html`, html = readFileSync(f, 'utf8'), out = html.replace('<head>', `<head>\n<script src="${v('board.js')}" data-project="${esc(store.project)}" data-key="${esc(store.key)}"></script>`);
  if (out === html) throw new Error(`${f} has no <head> to add the leaderboard to`);
  writeFileSync(f, out);
}

const page = ({ title, description, path, noindex, cls = '', og = '/og-games.jpg', viewport = ', viewport-fit=cover', head = '', icon = '/apple-touch-icon.png', count = '', body }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1${viewport}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${ORIGIN}${path}">`}
<meta name="theme-color" content="#14162E">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="${icon}">
<link rel="preload" href="/fonts/fredoka.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${v('site.css')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bad Town Games">
<meta property="og:url" content="${ORIGIN}${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${ORIGIN}${og}">
<meta name="twitter:card" content="summary_large_image">${head}
</head>
<body class="${cls}"${count ? ` data-count="${count}"` : ''}>
<script src="${v('count.js')}"></script>
${body}
</body>
</html>
`;
const write = (path, html) => { mkdirSync(`${DIST}${path}`, { recursive: true }); writeFileSync(`${DIST}${path}index.html`, html); };
const LINKS = [['/games/', 'All games'], ['/suggest/', 'Suggest a game'], ['/about/', 'About us']];
const links = (at) => LINKS.map(([to, label]) => `<a href="${to}"${to === at ? ' aria-current="page"' : ''}>${label}</a>`).join('');
const logo = '<a class="logo" href="/" aria-label="Bad Town Games, home"><b>Bad Town</b><i>Games</i></a>';
// the site's own pages get every link (on a phone the last two move to the bottom); a game's page only gets the way back
const bar = (at) => `<header class="bar">${logo}<nav class="links" aria-label="Main">${links(at)}</nav></header>`;
const foot = (at) => `<nav class="foot" aria-label="More">${links(at)}</nav>`;
const gameBar = (name) => `<header class="bar"><span class="here">${logo}<span class="name">${esc(name)}</span></span><a class="to" href="/games/">All games</a></header>`;
const star = (box) => `<svg viewBox="${box}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="260" height="467" fill="#F4DFFA"/><path class="sway" d="M130 124l34 82 90 6-69 58 22 88-77-48-77 48 22-88-69-58 90-6z" fill="#C65BE0"/><circle cx="110" cy="244" r="9" fill="#14162E"/><circle cx="150" cy="244" r="9" fill="#14162E"/><path d="M112 272q18 16 36 0" fill="none" stroke="#14162E" stroke-width="8" stroke-linecap="round"/></svg>`;
const turnIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3.5L3 10M3 4v6h6M4 13a8 8 0 0 0 14.5 3.5L21 14M21 20v-6h-6"/></svg>';
const live = (g) => g.status === 'live';

// ---------- home ----------
// The front opens the game wherever it is clicked; a separate button turns the card over to its description, which opens the game too.
const card = (g, i) => `<article class="game p${Math.min(i, 4)}" style="--card: ${esc(g.color)}"${i ? ' inert' : ''}>
<div class="flip">
  <div class="face front"><a class="hit" href="/${g.slug}/">
    <span class="words"><h2>${esc(g.name)}</h2><p>${esc(g.pitch)}</p>${live(g) ? '<span class="cta">Play</span>' : '<span class="soon-tag">Coming soon</span>'}</span>
    <span class="view"><span class="screen ${live(g) ? g.clip : 'phone'}">${live(g) ? `<video src="/clips/${g.slug}.mp4" poster="/clips/${g.slug}.jpg" muted loop playsinline preload="${i ? 'none' : 'auto'}" aria-hidden="true"></video>` : star('0 0 260 467')}</span></span>
  </a>${g.about ? `<button class="turn" type="button">${turnIcon}Flip to see what it's about</button>` : ''}</div>${g.about ? `
  <div class="face rear" inert><a class="hit" href="/${g.slug}/"><h2>${esc(g.name)}</h2><p>${esc(g.about)}</p><span class="cta">Play</span></a><button class="turn" type="button">${turnIcon}Flip back</button></div>` : ''}
</div>
</article>`;
write('/', page({ title: 'Bad Town Games · Free browser games', description: `Free games you can play in your browser: ${games.filter(live).map((g) => g.name).join(', ')}.`, path: '/', count: 'home', body: `${bar('/')}
<main class="home">
<h1 hidden>Bad Town Games</h1>
<section class="deck" aria-label="Games">
${games.map(card).join('\n')}
</section>
<div class="dots">${games.map((g) => `<button class="dot" aria-label="Show ${esc(g.name)}"><i></i></button>`).join('')}<button class="pause">Pause</button></div>
</main>
${foot('/')}
<script src="${v('deck.js')}"></script>` }));

// ---------- all games ----------
write('/games/', page({ title: 'All games · Bad Town Games', description: `Every game at Bad Town Games: ${games.filter(live).map((g) => g.name).join(', ')}.`, path: '/games/', body: `${bar('/games/')}
<main class="all">
<h1>All games</h1>
<ul>
${games.map((g) => `<li><a class="line" href="/${g.slug}/"><span class="thumb" style="background: ${esc(g.color)}">${live(g) ? `<img src="/clips/${g.slug}-thumb.jpg" alt="">` : star('0 150 260 180')}</span><h2>${esc(g.name)}</h2><p>${esc(g.about ?? g.pitch)}</p>${live(g) ? '<span class="go">Play</span>' : '<span class="wait">Coming soon</span>'}</a></li>`).join('\n')}
</ul>
</main>
${foot('/games/')}` }));

// ---------- about us, suggest a game ----------
write('/about/', page({ title: 'About us · Bad Town Games', description: 'Bad Town Games makes free games you can play in your browser.', path: '/about/', body: `${bar('/about/')}
<main class="note">
<h1>About us</h1>
<p>Bad Town Games makes free games you play in your browser. There are ${['no', 'one', 'two', 'three', 'four', 'five', 'six'][games.filter(live).length] ?? games.filter(live).length} so far: ${games.filter(live).map((g) => `<a href="/${g.slug}/">${esc(g.name)}</a>`).join(', ').replace(/, ([^,]*)$/, ' and $1')}. They have nothing in common except us.</p>
<p>You don't need an account. Your progress is saved in your own browser, so if you clear it, it's gone.</p>
<p>We're working on the next one. If you know what it should be, <a href="/suggest/">tell us</a>.</p>
</main>
${foot('/about/')}` }));
// site/suggest.json: {"to": "https://… or mailto:…"} once there is somewhere for ideas to go
const to = existsSync('site/suggest.json') ? JSON.parse(readFileSync('site/suggest.json', 'utf8')).to : '';
write('/suggest/', page({ title: 'Suggest a game · Bad Town Games', description: 'Got an idea for a game? Tell Bad Town Games.', path: '/suggest/', noindex: !to, body: `${bar('/suggest/')}
<main class="note">
<h1>Suggest a game</h1>
${to ? `<p>Tell us what you'd want to play. One sentence is plenty. Two of our games are about a goose and a flying cow, so don't hold back.</p>
<a class="cta" href="${esc(to)}">Send your idea</a>` : `<p>We want your ideas for the next game. The suggestion box isn't open yet, so hold that thought and check back soon.</p>
<a class="cta" href="/games/">Play something meanwhile</a>`}
</main>
${foot('/suggest/')}` }));

// ---------- each game's page ----------
// a "full" game: no bar, and its own home-screen app (opens full screen and sideways)
const fullHead = (g) => {
  writeFileSync(`${DIST}/${g.slug}/app.webmanifest`, JSON.stringify({ id: `/${g.slug}/`, name: g.name, short_name: g.name, description: g.pitch, start_url: `/${g.slug}/`, scope: `/${g.slug}/`, display: 'fullscreen', orientation: 'landscape', background_color: '#14162E', theme_color: '#14162E', icons: [{ src: `/clips/${g.slug}-icon.png`, sizes: '512x512', type: 'image/png' }] }));
  return `\n<link rel="manifest" href="/${g.slug}/app.webmanifest">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="${esc(g.name)}">`;
};
const fullBody = (g) => `<a id="back" href="/games/" aria-label="All games"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>
<div id="gate" hidden><div class="start"><h1>${esc(g.name)}</h1><button class="cta" id="go" type="button">Play</button><p class="hint">For full screen on iPhone: tap Share, then Add to Home Screen.</p></div>
<div class="sideways"><h1>Turn your phone sideways</h1><p>Not turning? Switch off rotation lock.</p></div><a class="out" href="/games/">All games</a></div>
`;
const first = games.find(live);
for (const g of games) write(`/${g.slug}/`, page(live(g) ? {
  title: `${g.name} · Bad Town Games`, description: g.pitch, path: `/${g.slug}/`, cls: 'playing', count: g.slug, og: g.slug === 'mayor' ? '/og.png' : `/clips/${g.slug}.jpg`,
  // The game loads only here, in its own frame. It gets the keyboard as soon as it is ready, and whenever the player comes back to the tab.
  ...(g.full && { viewport: '', head: fullHead(g), icon: `/clips/${g.slug}-icon.png` }),
  body: `${g.full ? fullBody(g) : gameBar(g.name)}
<main class="stage"><iframe id="play" src="/${g.slug}/play/" title="${esc(g.name)}" allow="autoplay; fullscreen; clipboard-write; gamepad" allowfullscreen></iframe></main>
<script>(() => { const f = document.getElementById('play'), go = () => { if (document.activeElement === document.body || document.activeElement === f) f.contentWindow.focus(); }; f.addEventListener('load', go); addEventListener('focus', go); })();</script>${g.full ? `\n<script src="${v('full.js')}"></script>` : ''}`,
} : {
  title: `${g.name} · Bad Town Games`, description: g.pitch, path: `/${g.slug}/`, noindex: true,
  body: `${gameBar(g.name)}
<main class="soon" style="background: ${esc(g.color)}"><div><h1>Not ready yet.</h1><p>${esc(g.pitch)} The others all work.</p><a class="cta" href="/${first.slug}/">Play ${esc(first.name)}</a></div>${star('0 0 260 467')}</main>`,
}));

// ---------- short links for profiles: /tiktok, /instagram, /youtube ----------
for (const s of ['tiktok', 'instagram', 'youtube']) write(`/${s}/`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Bad Town Games</title>
<script>location.replace('/?utm_source=${s}');</script><meta http-equiv="refresh" content="1;url=/?utm_source=${s}"></head>
<body><a href="/?utm_source=${s}">Bad Town Games</a></body></html>
`);

// ---------- sitemap ----------
const today = new Date().toISOString().slice(0, 10);
writeFileSync(`${DIST}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', '/games/', '/about/', ...games.filter(live).map((g) => `/${g.slug}/`)].map((u) => `  <url><loc>${ORIGIN}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
console.log(`site: home, all games, ${games.length} game pages (${games.filter(live).length} live); ${sums.size} handed-over files verified`);
