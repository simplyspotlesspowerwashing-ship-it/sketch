// Opens a game with our clock in it. Used by capture.mjs and the staging kits.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.svg': 'image/svg+xml' };
export async function open(shot, scale = 2) {
  const server = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] ?? 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: shot.viewport ?? { width: 540, height: 960 }, deviceScaleFactor: scale });
  page.on('pageerror', (e) => console.error('page:', e.message)); page.on('console', (m) => m.type() === 'error' && !/404|ERR_/.test(m.text()) && console.error('console:', m.text()));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.addInitScript({ path: path.join(here, 'clock.js') });
  await page.addInitScript((s) => { let a = s >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, shot.seed ?? 7);
  await page.goto(`http://127.0.0.1:${server.address().port}/${shot.url ?? `games/${shot.game}/index.html`}`, { waitUntil: 'load' });
  const face = (f, file, w) => `@font-face{font-family:'${f}';font-weight:${w};src:url(/press/social/tools/fonts/${file}.woff2)}`;
  await page.addStyleTag({ content: face('Chonburi', 'chonburi-latin-400-normal', 400) + [500, 600, 700].map((w) => face('Barlow Condensed', `barlow-condensed-latin-${w}-normal`, w)).join('') });
  if (shot.css) await page.addStyleTag({ content: shot.css });
  return { page, close: async () => { await browser.close(); server.close(); } };
}
export const tick = (page, ms, n = 1) => page.evaluate(async ([ms, n]) => { for (let i = 0; i < n; i++) await window.__tick(ms); }, [ms, n]);
