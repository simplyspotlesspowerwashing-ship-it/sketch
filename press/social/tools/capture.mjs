// Records a shot: node capture.mjs <shot.mjs> <outDir> [--draft] [--probe]
// A shot exports { game, url?, seconds, fps?, css?, seed?, setup(page), step?(page, t, i) }.
// Writes frames.mp4 (visually lossless) and events.json (what happened when, for the sound).
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { pathToFileURL } from 'node:url'; import { open, tick } from './page.mjs';
  const [file, out] = process.argv.slice(2), draft = process.argv.includes('--draft'), si = process.argv.indexOf('--stills'), stills = si > 0 ? process.argv[si + 1] : null; const shot = (await import(pathToFileURL(path.resolve(file)))).default;
  fs.mkdirSync(out, { recursive: true }); const fps = shot.fps ?? 30, scale = draft ? 0.5 : shot.scale ?? 1.5, { page, close } = await open(shot, scale), cdp = await page.context().newCDPSession(page);
  await shot.setup(page, tick); await page.evaluate(() => { window.__ev.length = 0; window.__t0 = window.__now() / 1000; window.__mark(); });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(stills ? 1 : fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', path.join(out, 'frames.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const N = Math.round(shot.seconds * fps), t0 = Date.now();
  const pick = stills && new Set(stills.split(',').map((x) => Math.round(+x * fps)));
  for (let i = 0; i < N; i++) {
    if (pick) await page.evaluate((v) => { window.__skip = v; }, !pick.has(i) && !pick.has(i + 1));
    if (shot.step) await shot.step(page, i / fps, i); const sp = shot.speed ? shot.speed(i / fps) : 1; await page.evaluate(([a, b]) => window.__tick(a, b), [1000 / fps * sp, 1000 / fps]);
    if (pick && !pick.has(i)) continue;
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 }); if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    if (i === 4 || i % 60 === 59) console.log(`${path.basename(file)}: ${i + 1}/${N}, ${((Date.now() - t0) / 1000 / (i + 1)).toFixed(2)}s a frame`);
  }
  const snd = await page.evaluate((s) => window.__sound(s), shot.seconds); snd.forEach((b, i) => { const d = Buffer.from(b, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(path.join(out, i ? `game${i}.wav` : 'game.wav'), Buffer.concat([h, d])); });
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  fs.writeFileSync(path.join(out, 'events.json'), JSON.stringify(await page.evaluate(() => window.__ev.map((e) => ({ ...e, t: +(e.t - window.__t0).toFixed(3) }))))); await close();
  console.log(`${path.basename(file)}: done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
