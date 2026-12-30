// Render a skit to MP4.
//   node press/skits/render.mjs <skit-folder> [--stills 1.2,4,7.5] [--from 0 --to 5] [--workers 4]
// Serves the repo root over HTTP, steps the skit frame by frame in Chromium, synthesises the
// soundtrack from the skit's cue list (audio.py), and muxes both with ffmpeg.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const skit = args[0];
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const stills = opt('stills', null);
const workers = +opt('workers', 4);
const silent = args.includes('--silent');
const outDir = opt('out', path.join(here, 'out'));
fs.mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] ?? 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/press/skits/${skit}/index.html${args.includes('--clean') ? '?clean' : ''}`;

const browser = await chromium.launch();
const open = async () => {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('pageerror:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.SKIT_READY === true, null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
};
const frameAt = async (page, t) => { await page.evaluate((t) => window.SKIT.render(t), t); };

const first = await open();
const info = await first.evaluate(() => ({ duration: window.SKIT.duration, fps: window.SKIT.fps, sfx: window.SKIT.sfx, music: window.SKIT.music }));
const name = path.basename(skit);

if (stills) {
  const ts = stills.split(',').map(Number);
  for (const t of ts) {
    await frameAt(first, t);
    const f = path.join(outDir, `${name}-still-${t.toFixed(2)}.png`);
    await first.screenshot({ path: f });
    console.log(f);
  }
  await browser.close(); server.close(); process.exit(0);
}

const from = +opt('from', 0), to = +opt('to', info.duration);
const n0 = Math.round(from * info.fps), n1 = Math.round(to * info.fps);
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR ?? '/tmp', `skit-${name}-`));
const pages = [first, ...(await Promise.all(Array.from({ length: workers - 1 }, open)))];
let done = 0; const total = n1 - n0;
await Promise.all(pages.map(async (page, w) => {
  for (let n = n0 + w; n < n1; n += workers) {
    await frameAt(page, n / info.fps);
    await page.screenshot({ path: path.join(tmp, `f${String(n - n0).padStart(5, '0')}.png`) });
    if (++done % 60 === 0) process.stdout.write(`${done}/${total} `);
  }
}));
console.log('frames done');
await browser.close(); server.close();

if (silent) {
  const mp4 = path.join(outDir, `${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(info.fps), '-i', path.join(tmp, 'f%05d.png'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-an', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(mp4);
  process.exit(0);
}
const cues = path.join(tmp, 'cues.json');
fs.writeFileSync(cues, JSON.stringify({ duration: to - from, offset: from, sfx: info.sfx, music: info.music }));
const wav = path.join(tmp, 'audio.wav');
execFileSync('python3', [path.join(here, 'audio.py'), cues, wav], { stdio: 'inherit' });
const mp4 = path.join(outDir, `${name}.mp4`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(info.fps), '-i', path.join(tmp, 'f%05d.png'), '-i', wav,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true, force: true });
console.log(mp4);
