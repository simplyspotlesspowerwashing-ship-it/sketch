// Builds the Bad Town hub around the games: the home page (one card per game), each game's page (the Bad Town
// top bar with the game loading underneath) and the coming-soon pages, all from site/games.json.
//   Runs after `vite build`, which puts Mayor of Bad Town in dist/mayor/play/.
//   A game with "status": "live" must have its built code in dist/<slug>/play/ (index.html), or the build stops.
// Site-wide files (CNAME, fonts, icons, robots, 404) come from public/; the hub's own from site/.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIST = 'dist';
const ORIGIN = 'https://badtowngame.com';
const games = JSON.parse(readFileSync('site/games.json', 'utf8'));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
for (const g of games) {
  if (!/^[a-z0-9-]+$/.test(g.slug)) throw new Error(`games.json: bad slug "${g.slug}" (lower case letters, digits and - only)`);
  if (g.status === 'live' && !existsSync(`${DIST}/${g.slug}/play/index.html`)) throw new Error(`games.json: ${g.slug} is live but ${DIST}/${g.slug}/play/index.html is missing (build the game first)`);
}

// shared files: public/ (site-wide), then the hub's fonts, covers and stylesheet
mkdirSync(DIST, { recursive: true });
cpSync('public', DIST, { recursive: true });
cpSync('site/fonts', `${DIST}/fonts`, { recursive: true });
cpSync('site/covers', `${DIST}/covers`, { recursive: true });
const css = readFileSync('site/site.css');
writeFileSync(`${DIST}/site.css`, css);
const cssUrl = `/site.css?v=${createHash('sha256').update(css).digest('hex').slice(0, 10)}`;

const head = ({ title, description, path, noindex }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${ORIGIN}${path}">`}
<meta name="theme-color" content="#F4F2ED">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${cssUrl}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bad Town">
<meta property="og:url" content="${ORIGIN}${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${ORIGIN}/og.png">
<meta name="twitter:card" content="summary_large_image">
</head>`;

const logo = (label = 'Bad Town, all games') => `<a class="logo" href="/" aria-label="${esc(label)}"><span>Bad Town</span></a>`;

// ---------- home ----------
const card = (g) => {
  const live = g.status === 'live';
  const cover = g.cover
    ? `<img src="/${esc(g.cover)}" alt="${esc(g.coverAlt ?? '')}" loading="lazy">`
    : `<b style="color: ${esc(g.ink)}" aria-hidden="true">${esc(g.short)}</b>`;
  return `<a class="card ${live ? 'live' : ''}" href="/${g.slug}/">
  <div class="cover" style="background: ${esc(g.color)}">${cover}${live ? '<span class="tag">PLAY NOW</span>' : ''}</div>
  <div class="card-body"><h2>${esc(g.name)}</h2><p>${esc(g.pitch)}</p><span class="go ${live ? '' : 'soon'}">${live ? 'Play →' : 'Coming soon'}</span></div>
</a>`;
};
writeFileSync(`${DIST}/index.html`, `${head({ title: 'Bad Town · Small free browser games', description: 'Quick, funny games you can play in five minutes. No downloads, no sign-up. Pick one and play.', path: '/' })}
<body>
<header class="site-head"><div class="wrap">${logo('Bad Town, home')}<nav aria-label="Main"><a href="#games">Games</a><a href="#about">About</a></nav></div></header>
<main>
<section class="hero wrap">
  <div>
    <p class="kicker">Free browser games</p>
    <h1>${games.length === 5 ? 'Five' : games.length} small games.<br>Pick one.</h1>
    <p class="lede">Quick, funny games you can play in five minutes. No downloads, no sign-up. Open one and you're playing.</p>
  </div>
  <a class="btn primary" href="#games">Browse the games ↓</a>
</section>
<section id="games" class="games wrap" aria-label="Games">
${games.map(card).join('\n')}
</section>
<section id="about" class="about"><div class="wrap"><h2>Made at Bad Town.</h2><p>Bad Town makes small, silly games you can play in a few minutes, free, in your browser. New ones turn up here when they're ready.</p></div></section>
</main>
<footer class="site-foot"><div class="wrap"><span>© Bad Town · badtowngame.com</span><span>Free to play. No sign-up.</span></div></footer>
</body>
</html>
`);

// ---------- each game's page ----------
const topbar = (g) => `<header class="topbar"><div class="wrap">
  <div class="here">${logo()}<div class="name"><b>${esc(g.name)}</b><small>${esc(g.kind)}</small></div></div>
  <nav aria-label="Games">
    ${games.map((o) => `<a class="chip" href="/${o.slug}/" style="background: ${esc(o.color)}; color: ${esc(o.ink)}"${o.slug === g.slug ? ' aria-current="page"' : ''} aria-label="${esc(o.name)}${o.status === 'live' ? '' : ', coming soon'}">${esc(o.short)}</a>`).join('\n    ')}
    <a class="back" href="/">← All games</a>
  </nav>
</div></header>`;

const firstLive = games.find((x) => x.status === 'live');
for (const g of games) {
  mkdirSync(`${DIST}/${g.slug}`, { recursive: true });
  const body = g.status === 'live'
    // the game itself only loads here, when this page is opened
    ? `<main class="stage" aria-label="${esc(g.name)}"><iframe src="/${g.slug}/play/" title="${esc(g.name)}" allow="autoplay; clipboard-write; fullscreen" allowfullscreen></iframe></main>`
    : `<main class="soon">
  <div class="badge" style="background: ${esc(g.color)}; color: ${esc(g.ink)}" aria-hidden="true">${esc(g.short)}</div>
  <h1>This game isn't here yet.</h1>
  <p>When it's ready it will load right here, under this bar. ${esc(g.pitch)}</p>
  <div class="row">${firstLive ? `<a class="btn primary" href="/${firstLive.slug}/">Play ${esc(firstLive.name)}</a>` : ''}<a class="btn plain" href="/">All games</a></div>
</main>`;
  writeFileSync(`${DIST}/${g.slug}/index.html`, `${head({ title: `${g.name} · Bad Town`, description: g.pitch, path: `/${g.slug}/`, noindex: g.status !== 'live' })}
<body class="game-page">
${topbar(g)}
${body}
</body>
</html>
`);
}

// ---------- sitemap: the home page and every live game ----------
const today = new Date().toISOString().slice(0, 10);
const urls = ['/', ...games.filter((x) => x.status === 'live').map((x) => `/${x.slug}/`)];
writeFileSync(`${DIST}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${ORIGIN}${u}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>${u === '/' ? '1.0' : '0.9'}</priority></url>`).join('\n')}
</urlset>
`);
console.log(`site: home + ${games.length} game pages (${games.filter((x) => x.status === 'live').length} live) in ${DIST}/`);
