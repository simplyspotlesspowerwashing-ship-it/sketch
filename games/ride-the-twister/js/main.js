'use strict';
/* Page glue: loading, input, HUD, end card, quality control. */
{
  const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), DBG = Q.has('dbg');
  const store = { get: k => { try { return localStorage.getItem('twister.' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('twister.' + k, v); } catch (e) { } } };
  const feet = y => Math.max(0, Math.round((y - 14.6) * 12000 / (EYE - 14.6) / 10) * 10), fmt = n => n.toLocaleString('en-US');
  let R, G, S = new Sound(), best = +store.get('best') || 0, runs = +store.get('runs') || 0, paused = false, slow = 1, last = 0, endAt = 0, shot = false, tipState = '';
  const cv = $('view');

  const ROPE = '<svg viewBox="0 0 48 40" fill="none" stroke="#f0d79c" stroke-width="3" stroke-linecap="round"><ellipse cx="21" cy="11" rx="17" ry="8" transform="rotate(-8 21 11)"/><path d="M34 14c4 2 5 4 3 6s-7 2-8 5 3 5 7 5 6 3 3 7"/><circle cx="34" cy="14.5" r="2.6" fill="#f0d79c" stroke="none"/></svg>';
  const ICON = { on: '<svg viewBox="0 0 24 24" fill="none" stroke="#f6ecd2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>', off: '<svg viewBox="0 0 24 24" fill="none" stroke="#f6ecd2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5m0-5l-5 5"/></svg>', pause: '<svg viewBox="0 0 24 24" fill="#f6ecd2"><path d="M7 5h3.5v14H7zM13.500 5H17v14h-3.500z"/></svg>' };
  $('pause').innerHTML = ICON.pause;
  const setSound = v => { S.setOn(v); $('snd').innerHTML = v ? ICON.on : ICON.off; $('snd').setAttribute('aria-label', v ? 'Sound on' : 'Sound off'); store.set('snd', v ? 1 : 0); };
  setSound(store.get('snd') !== '0');

  const size = () => { const w = innerWidth, h = innerHeight; let d = Math.min(devicePixelRatio || 1, 2) * R.q.scale; const cap = 3800000; if (w * h * d * d > cap) d = Math.sqrt(cap / (w * h)); R.resize(Math.max(2, Math.round(w * d)), Math.max(2, Math.round(h * d))); };
  const call = s => { const c = $('call'); c.textContent = s; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); };
  const tip = s => { if (s === tipState) return; tipState = s; if (s) $('tip').textContent = s; $('tip').classList.toggle('on', !!s); };
  const drawRopes = () => { $('ropes').innerHTML = Array.from({ length: MAXROPES }, (_, i) => i).map(i => ROPE.replace('<svg', `<svg class="${i < G.ropes ? '' : 'used'}"`)).join(''); };

  function start() {
    S.init(); if (G.mode === 'title') { $('title').classList.add('gone'); setTimeout(() => $('title').hidden = true, 600); } else { G.reset((Math.random() * 1e9) | 0); R.intro = 9; R.pose = null; R.chunks = []; R.cam.th = 0; R.cam.y = 10; }
    G.start(); shot = false; endAt = 0; slow = 1; $('end').hidden = true; for (const k of ['hud', 'alt', 'tape', 'ropes', 'pause']) $(k).hidden = false; $('bestmark').style.bottom = Math.min(100, best / 120) + '%'; $('bestmark').hidden = !best; drawRopes(); cv.focus();
  }
  const NAME = { bus: 'the school bus', house: 'the farmhouse', truck: 'the pickup', tractor: 'the tractor', cow: 'the cow', hay: 'the hay bale', barn: 'the barn roof', tree: 'the oak tree', tramp: 'the trampoline', outhouse: 'the outhouse', shark: 'the shark', tub: 'the bathtub', duck: 'the giant duck', piano: 'the piano', ufo: 'the flying saucer', dino: 'the dinosaur', donut: 'the donut', sedan: 'the car', camper: 'the camper', boat: 'the fishing boat', tank: 'the propane tank', bin: 'the grain bin', fridge: 'the fridge', roof: 'the tin roof', table: 'the picnic table', dumpster: 'the dumpster', sign: 'the highway sign' };
  /* something different to say every time, picked from whatever this ride actually did */
  const pickLine = (key, L) => { const seen = (store.get(key) || "").split(",").filter(Boolean), fresh = L.filter(l => !seen.includes(l[0])), P = fresh.length ? fresh : L.filter(l => l[0] !== seen[seen.length - 1]); const q = P[Math.floor(Math.random() * P.length)] || L[0]; store.set(key, (fresh.length ? seen : []).concat(q[0]).slice(-14).join(",")); return q[1]; };
  function boast(win, d) {
    const s = d.s, cows = s.cows === 1 ? 'one cow' : `${s.cows} cows`, cl = s.mantles || 0, la = s.caught || 0, L = [], add = (id, ok, t) => { if (ok) L.push([id, t]); };
    if (win) {
      add('w1', 1, `I rode a tornado all the way out the top in ${d.tm}.`); add('w2', 1, `12,000 feet straight up, ${s.leaps} leaps, and not a single plan. I beat the twister.`); add('w3', s.cows > 0, `Out through the eye of a tornado in ${d.tm}. ${cows[0].toUpperCase() + cows.slice(1)} helped.`); add('w4', 1, `The tornado picked me up. I got off at the top.`);
      add('w5', cl > 2, `Climbed ${cl} flying objects by my fingertips and walked out the top of a tornado.`); add('w6', 1, `Weather report: sunny at 12,000 feet. I checked in person.`); add('w7', 1, `Some people chase tornadoes. I finished one in ${d.tm}.`); add('w8', la > 1, `${la} lassos, ${s.leaps} leaps, one tornado. It lost.`);
    } else {
      add('l1', 1, `I made it ${d.ft} feet up a tornado before I missed ${d.near} by ${d.by}.`); add('l2', 1, `${d.ft} feet up a tornado and the thing that got me was ${d.near}.`); add('l3', 1, `Last seen at ${d.ft} feet, reaching for ${d.near}. Tell my family I looked cool.`); add('l4', d.miss <= 6, `${d.by[0].toUpperCase() + d.by.slice(1)}. That is how close I was to ${d.near} at ${d.ft} feet.`);
      add('l5', s.cows > 1, `Rode ${cows} through a tornado to ${d.ft} feet. The cows are fine. I am not.`); add('l6', s.cows === 1, `Rode one cow to ${d.ft} feet inside a tornado. She was the better pilot.`); add('l7', s.leaps > 9, `${s.leaps} leaps between flying junk, ${d.ft} feet of tornado, one bad decision.`); add('l8', d.sec > 45, `Survived ${d.tm} inside a tornado. How long would you last?`);
      add('l9', cl > 1, `Hauled myself onto ${cl} flying objects by my fingertips and still fell out of a tornado at ${d.ft} feet.`); add('l10', la > 1, `Caught ${la} lassos in a tornado. Needed ${la + 1}.`); add('l11', s.booted > 0, `Kicked ${s.booted === 1 ? 'a man' : s.booted + ' people'} off flying furniture at ${d.ft} feet. The tornado took it personally.`); add('l12', d.rec, `New personal best: ${d.ft} feet up a tornado. My insurance does not cover this.`);
      add('l13', d.n < 1500, `Got ${d.ft} feet up a tornado. I have been higher on a ladder.`); add('l14', d.n > 5000, `${d.ft} feet up a tornado. Planes were looking at me funny.`); add('l15', d.n > 8500, `I could see the sun at the top of the tornado. Then I missed ${d.near}.`); add('l16', 1, `Tornado 1, me 0. But I got to ${d.ft} feet. Your turn.`);
    }
    return pickLine('said', L) + ' #RideTheTwister';
  }
  let brag = '';
  function finish(win) {
    const ft = win ? 12000 : feet(G.stats.best + 14.6), s = G.stats, rec = ft > best; if (rec) { best = ft; store.set('best', ft); } store.set('runs', ++runs);
    const sec = Math.round(G.runT), tm = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), near = G.near ? NAME[G.near.p.kind] : 'everything', by = G.near ? Math.max(1, Math.round(G.near.miss * 3.3)) : 0;
    $('head').textContent = win ? 'You rode the twister' : rec && runs > 1 ? `New best: ${fmt(ft)} feet` : `Lost at ${fmt(ft)} feet`;
    $('why').textContent = win ? `Out through the eye in ${tm}, still in one piece.` : `Missed ${near} by ${by === 1 ? 'one foot' : by + ' feet'}.` + (rec || !best ? '' : ` Your best is ${fmt(best)}.`);
    $('cap').textContent = win ? '12,000 feet over Kansas' : pickLine('cap', [['a', `Last seen at ${fmt(ft)} feet, looking for ${near}`], ['b', `${fmt(ft)} feet up, moments before the ground`], ['c', `Exhibit A: ${near}, just out of reach`], ['d', `Local man leaves tornado at ${fmt(ft)} feet`], ['e', `Witnesses describe the leap as "optimistic"`]]);
    const st = [[s.leaps, s.leaps === 1 ? 'leap' : 'leaps'], [s.cows, s.cows === 1 ? 'cow ridden' : 'cows ridden'], [s.caught || 0, s.caught === 1 ? 'lasso caught' : 'lassos caught'], [s.mantles || 0, s.mantles === 1 ? 'ledge climbed' : 'ledges climbed'], [tm, 'in the air']]; $('stats').innerHTML = st.map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('');
    brag = boast(win, { ft: fmt(ft), n: ft, tm, sec, near, by: by === 1 ? 'one foot' : by + ' feet', miss: by, s, rec: rec && runs > 1 });
    $('copy').textContent = 'Copy my brag'; $('end').hidden = false; $('hud').hidden = true; $('pause').hidden = true; tip(''); $('again').focus({ preventScroll: true });
  }
  function snapshot() {
    const c = $('snap').getContext('2d'), win = G.mode === 'win', b = 1.6; let w = Math.min(R.w, R.h * b), h = w / b; const z = win ? 1.25 : Math.max(1, 1.9 * h / R.h); w /= z; h /= z;
    const q = M.proj(R.vp, V.add(R.feet, [0, 1.6, 0])), x = (q[0] * .5 + .5) * R.w, y = (.5 - q[1] * .5) * R.h; c.drawImage(cv, clamp(x - w * .5, 0, R.w - w), clamp(y - h * (win ? .45 : .62), 0, R.h - h), w, h, 0, 0, 640, 400); shot = true;
  }
  const press = () => { if (paused) return; if (G.mode === 'title') return start(); if (G.mode === 'play') { if (R.vis < .55) return; S.init(); G.tap(); } else if (endAt && performance.now() - endAt > 500 && !$('end').hidden) start(); };
  const setPause = v => { if (G.mode !== 'play' && v) return; paused = v; $('paused').hidden = !v; if (S.ctx) v ? S.ctx.suspend() : S.ctx.resume(); if (v) $('resume').focus(); };

  function hud() {
    const f = feet(G.pl.y); $('feet').textContent = fmt(f); $('mine').style.bottom = clamp(f / 120, 0, 100) + '%';
    if (G.mode !== 'play' || R.vis < .9) { tip(''); return; } const pl = G.pl, L = G.stats.leaps;
    if (pl.state === 'hang') tip((G.stats.mantles || 0) < 3 ? 'Press to pull yourself up' : 'Climb!'); else if (L < 3 && pl.state === 'ride') tip(G.aim ? 'Leap now' : 'Wait for the arrow, then leap'); else if (L === 3 && pl.state === 'ride') tip('Learn the timing. The arrow is about to go.'); else if (runs < 3 && !(G.stats.mantles > 1) && pl.state === 'air' && pl.stateT > .12 && G.under()) tip('Press to grab the edge'); else if (runs < 3 && G.stats.ropes === 0 && pl.state === 'air' && pl.vy < -9 && !G.aim && G.ropes) tip('Press again to throw your lasso'); else tip('');
  }
  function events() {
    for (const e of G.ev) { R.event(e, G); S.event(e); if (e.type === 'leap' && G.stats.leaps === 5) call('No more arrows. Good luck.'); if (e.type === 'gainrope' || e.type === 'rope' || e.type === 'catch') drawRopes(); if (e.type === 'catch') call(G.stats.caught === 1 ? 'Lasso caught! Saved for later' : '+1 lasso'); if (e.type === 'bucked') call('It bites!'); if (e.type === 'slid') call('Slippery!'); if (e.type === 'land' && !met[e.p.kind] && QUIRK[e.p.kind]) { met[e.p.kind] = 1; call(QUIRK[e.p.kind]); } if (e.type === 'boot') call('Booted!'); if (e.type === 'shoved') call('Shoved off!'); if (e.type === 'thrown') call(e.why === 'bolt' ? 'Struck!' : 'It broke up!'); if (e.type === 'boing') call('Boing!'); if (e.type === 'win') { call('The eye!'); for (const k of ['alt', 'tape', 'ropes']) $(k).hidden = true; } if (e.type === 'lost') { slow = .4; snapPending = 2; } if (e.type === 'land' && G.stats.cows && e.p.kind === 'cow' && G.stats.cows % 3 === 0) call(G.stats.cows + ' cows!'); }
    G.ev.length = 0;
  }
  const met = {}, QUIRK = { shark: 'A shark. Get off!', tub: 'A bathtub', piano: 'A piano', ufo: 'Free lift!', dino: 'A dinosaur', donut: 'A giant donut' };
  let snapPending = 0;
  function advance(dt) { let d = dt * slow; const n = Math.max(1, Math.ceil(d / .0125)); for (let i = 0; i < n; i++) { if (G.mode === 'title' || R.vis > .5 || G.mode !== 'play') G.step(d / n); else { G.mode = 'title'; G.step(d / n); G.mode = 'play'; } if (DBG && Q.has('auto') && autopilot(G)) G.tap(); } events(); R.update(G, d); }
  function after(dt) { if (G.mode === 'dead' || G.mode === 'win') { slow = damp(slow, 1, .6, dt); const w = G.mode === 'win'; if (!shot && G.pl.stateT > (w ? 2.6 : .3)) { if (DBG) R.render(G); snapshot(); } if (!endAt && G.pl.stateT > (w ? 5.6 : 1.25)) { endAt = performance.now(); finish(w); } } }

  /* keep it smooth: drop storm resolution first, then everything */
  const FULL = { scale: 1, vol: 250000, steps: 54, bits: 700, rain: 1500, msaa: 4 };
  /* the soft storm march is the costly part and hides it best, so it gives way long before the picture does */
  const TIERS = [{}, { vol: 170000, steps: 48 }, { scale: .88, vol: 130000, steps: 44 }, { scale: .76, vol: 105000, steps: 42, bits: 600, rain: 1100 }, { scale: .62, vol: 85000, steps: 40, bits: 450, rain: 800, msaa: 2 }, { scale: .48, vol: 70000, steps: 36, bits: 300, rain: 600, msaa: 2 }];
  let tier = 0, base = 0, times = [], gpu = [], before = 0, hold = 0, target = 18;
  const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  function setTier(n) { tier = n; Object.assign(R.q, FULL, TIERS[n]); size(); times.length = gpu.length = 0; }
  /* Sharpness is only traded away on evidence. With a GPU clock: step down while a frame really
     costs too much, and back up when the browser itself is holding the page to 30 a second.
     Without one: judge by frame spacing, and undo everything if stepping down did not help. */
  function govern(ms) {
    times.push(ms); if (times.length < 40) return; const m = mid(times), g = gpu.length > 8 ? mid(gpu) : 0; times.length = gpu.length = 0;
    if (g) {
      if (g > target && m > 18 && tier < TIERS.length - 1) return setTier(Math.min(TIERS.length - 1, tier + (g > target * 2 ? 2 : 1)));
      if (m > 30 && g < 14 && tier > base && target < 20) { target = 29; return setTier(tier - 1); }
      if (target > 20 && m > 30 && g < 17 && tier > base) setTier(tier - 1); return;
    }
    if (hold > 0) { hold--; return; }
    if (m <= 21.5) { before = 0; return; }
    if (!before) before = m;
    if (tier < TIERS.length - 1) setTier(tier + 1);
    else if (m > before * .88) { before = 0; setTier(base); hold = 40; }
  }

  function frame(now) {
    requestAnimationFrame(frame); const raw = now - last; last = now; if (paused || document.hidden) { times.length = 0; return; } const dt = Math.min(raw / 1000, .05); if (raw < 200) govern(raw);
    advance(dt); R.render(G); after(dt); hud(); S.update(G, G.pl.state === 'air' || G.pl.state === 'lost' ? sat(-G.pl.vy / 30) : 0);
  }

  const boot = async () => {
    const wait = () => DBG ? 0 : new Promise(r => setTimeout(r, 16)); try { await wait(); $('bar').style.width = '30%'; await wait(); await wait(); R = new Renderer(cv, { keep: true }); } catch (e) { console.error(e); $('load').innerHTML = '<p>This storm needs WebGL 2.<br>Try a current version of Chrome, Safari, Edge or Firefox.</p>'; return; }
    $('bar').style.width = '90%'; R.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; R.onGpu = v => gpu.push(v); R.onFar = () => S.event({ type: 'far' }); G = new Game((Math.random() * 1e9) | 0); if (matchMedia('(pointer:coarse)').matches) base = 2; setTier(base);
    addEventListener('resize', () => { size(); R.render(G); }); cv.tabIndex = -1; cv.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
    addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') return setPause(!paused); if (e.code === 'KeyM') return setSound(!S.on); if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') && e.target.tagName !== 'BUTTON') { e.preventDefault(); press(); } });
    $('go').onclick = start; $('again').onclick = start; $('resume').onclick = () => setPause(false); $('pause').onclick = () => setPause(true); $('snd').onclick = () => { setSound(!S.on); $('snd').blur(); }; $('copy').onclick = async () => { try { await navigator.clipboard.writeText(brag); $('copy').textContent = 'Copied'; } catch (e) { $('why').textContent = brag; $('copy').textContent = 'Copy it from above'; } };
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') setPause(true); }); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); $('load').classList.remove('gone'); $('load').innerHTML = '<p>The graphics driver let go. Reload to ride again.</p>'; });
    if (DBG && !Q.has('live')) return debug(); if (DBG) { window.G = G; window.R = R; if (Q.has('watch')) watch(); } R.update(G, .016); R.render(G); $('load').classList.add('gone'); last = performance.now(); requestAnimationFrame(frame);
  };

  /* test harness, local files only: ?dbg&auto&seed=3&t=12&w=..&n=6&dt=0.016 */
  function debug() {
    const n = +(Q.get('n') || 1), dt = +(Q.get('dt') || .0166), T = +(Q.get('t') || 3); let sd = 5; Math.random = rngFrom(sd); G = new Game(+(Q.get('seed') || 3)); if (Q.has('h')) { G.ry = +Q.get('h'); G.pl.on.y0 = G.ry; G.pieces.length = 1; } $('load').hidden = true; window.G = G; window.R = R;
    if (Q.has('tier')) setTier(+Q.get('tier')); for (const k of ['vol', 'steps', 'scale', 'msaa']) if (Q.has(k)) R.q[k] = +Q.get(k);
    size(); const cols = +(Q.get('cols') || Math.ceil(Math.sqrt(n))), sc = +(Q.get('sc') || 1 / cols); R.update(G, .016); if (Q.has('play')) { $('title').hidden = true; G.start(); $('hud').hidden = false; drawRopes(); if (!Q.has('swoop')) { R.intro = 9; } if (Q.has('h')) G.last = G.ry; }
    if (Q.has('bounds')) { const c = Geo.prototype.vert, B = { cow: buildCow, bus: buildBus, truck: buildTruck, house: buildHouse, tractor: buildTractor, hay: buildHay, barn: buildBarn, tramp: buildTramp, outhouse: buildOuthouse, tree: buildUproot, shark: buildShark, tub: buildTub, piano: buildPiano, ufo: buildUfo, dino: buildDino, donut: buildDonut, ...REAL }; for (const k in B) { const P = []; Geo.prototype.vert = function (p, ...a) { P.push(M.pt(this.m, p)); return c.call(this, p, ...a); }; B[k](); const K = KIND[k], q = P.filter(p => p[1] > K.top - .9), x = q.map(p => p[0]), z = q.map(p => p[2]), y = P.map(p => p[1]), ax = P.map(p => p[0]); console.log('BOUNDS', k, 'w', K.w, 'top x', Math.min(...x).toFixed(2), Math.max(...x).toFixed(2), 'z', Math.max(...z).toFixed(2), 'all x', Math.min(...ax).toFixed(2), Math.max(...ax).toFixed(2), 'y', Math.min(...y).toFixed(2), Math.max(...y).toFixed(2), 'top', K.top); } Geo.prototype.vert = c; }
    if (Q.has('model')) return modelView();
    let t = 0; const log = [], taps = (Q.get("taps") || "").split(",").filter(Boolean).map(Number); while (t < T) { advance(1 / 60); after(1 / 60); t += 1 / 60; if (taps.length && t >= taps[0]) { taps.shift(); G.tap(); } if (!Q.has('keep') && G.mode === 'dead' && !Q.has('die')) { log.push('dead@' + t.toFixed(1) + ' y=' + G.pl.y.toFixed(0)); break; } }
    if (Q.has("gl")) glcheck(); if (Q.has("cost")) return cost(); if (Q.has("bench")) return bench(); if (Q.has("snd")) return sound();
    if (n === 1) { R.render(G); hud(); } else { const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; c.style.cssText = 'position:fixed;inset:0;z-index:99'; const x = c.getContext('2d'); document.body.append(c); for (let i = 0; i < n; i++) { R.render(G); const w = c.width * sc, h = c.height * sc; const z = +(Q.get('zoom') || 1), sw = R.w / z, sh = R.h / z, cx = +(Q.get('cx') || .5), cy = +(Q.get('cy') || .5); x.drawImage(cv, (R.w - sw) * cx, (R.h - sh) * cy, sw, sh, (i % cols) * w, Math.floor(i / cols) * h, w, h); const k = Math.max(1, Math.round(dt * 60)); for (let j = 0; j < k; j++) { advance(dt / k); after(dt / k); } } }
    document.title = 'done ' + log.join(' ') + ' mode=' + G.mode + ' y=' + G.pl.y.toFixed(1);
  }
  /* unattended real-time run: play, crash, replay, pause, and report the frame rate */
  function watch() { let l = performance.now(), b = [], m = '', runsN = 0; $('go').click(); if (!Q.has('auto')) setInterval(() => G.tap(), 700); const f = n => { b.push(n - l); l = n; if (b.length === 120) { const mx = Math.max(...b); b.sort((x, y) => x - y); console.log('LIVE', (n / 1000).toFixed(0) + 's', 'median', b[60].toFixed(1), 'p95', b[114].toFixed(1), 'max', mx.toFixed(0), 'tier', tier, R.w + 'x' + R.h, G.mode, Math.round(G.pl.y * FT) + 'ft'); b = []; } if (G.mode !== m) { m = G.mode; console.log('LIVE mode', m); } if (!$('end').hidden && !G.seen) { G.seen = 1; const d = $('snap').getContext('2d').getImageData(0, 0, 640, 400).data; let q = 0; for (let i = 0; i < d.length; i += 400) q += d[i]; console.log('LIVE end card:', $('head').textContent, '|', $('why').textContent, '|', $('stats').textContent, '| photo brightness', (q / (d.length / 400)).toFixed(0), '| best', localStorage.length); setTimeout(() => { G.seen = 0; $('again').click(); if (++runsN === 1) setTimeout(() => { const y = G.t; setPause(true); setTimeout(() => { console.log('LIVE pause holds', y !== G.t ? Math.abs(G.t - y) < .1 : true); setPause(false); }, 500); }, 1500); }, 900); } requestAnimationFrame(f); }; requestAnimationFrame(f); }
  /* true cost of a frame: render, then force the GPU to finish */
  function cost() { const gl = R.gl, b = new Uint8Array(4), sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); };     if (Q.has('exp')) {
      const run = (n) => { for (let i = 0; i < 4; i++) R.render(G); sync(); const a = []; for (let i = 0; i < 16; i++) { const t = performance.now(); R.render(G); sync(); a.push(performance.now() - t); } a.sort((x, y) => x - y); console.log('COST', n, a[8].toFixed(1), 'min', a[0].toFixed(1)); };
      const re = () => { R.w = 0; size(); }, keep = R.p.vol, none = { trees: 0 };
      run('full'); R.q.steps = 1; run('no volume'); for (const k of [20, 45]) { R.q.steps = k; run('steps' + k); } R.q.steps = 60; const m = R.q.msaa; R.q.msaa = 2; re(); run('msaa2'); R.q.msaa = m; re();
      const t = R.trees; R.trees = []; run('no trees'); R.trees = t; const b = R.q.bits; R.q.bits = 1; run('no bits'); R.q.bits = b; const y = R.groundM.n; const ps = G.pieces; G.pieces = [G.pl.on].filter(Boolean); run('no pieces'); G.pieces = ps;
       run('full again'); for (const k of [1, 2, 3, 4]) { setTier(k); run('tier' + k); } return;
    }
    if (Q.has('pp')) { const A = {}; let t0; R.mark = n => { { const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, n === 'scene' ? R.rs : fb); if (n !== 'final' && n !== 'shadow') gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); if (n === 'final') sync(); } const t = performance.now(); (A[n] = A[n] || []).push(t - t0); t0 = t; }; for (let i = 0; i < 40; i++) { sync(); t0 = performance.now(); R.render(G); R.mark('final'); } R.mark = 0; console.log('COST', Object.entries(A).map(([n, v]) => n + ' ' + v.sort((x, y) => x - y)[20].toFixed(1)).join(', ')); return; }
    for (const k of (Q.get('cost') || '0,1,2,3,4').split(',').map(Number)) { setTier(k); for (let i = 0; i < 12; i++) R.render(G); sync(); const a = [], c = [], u = []; for (let i = 0; i < 40; i++) { let t = performance.now(); advance(1 / 60); u.push(performance.now() - t); t = performance.now(); R.render(G); c.push(performance.now() - t); sync(); a.push(performance.now() - t); } for (const z of [a, c, u]) z.sort((x, y) => x - y); console.log('COST tier', k, R.w + 'x' + R.h, 'frame', a[20].toFixed(1), 'p95', a[38].toFixed(1), 'submit', c[20].toFixed(1), 'update', u[20].toFixed(1)); } }
  /* cannot listen from here, so render the mix offline and measure it */
  async function sound() {
    const SR = 44100, run = async (len, fn, mute) => { const c = new OfflineAudioContext(1, SR * len, SR), z = new Sound(); z.init(c); if (mute) z[mute] = () => { }; for (let t = .05; t < len; t += .05) c.suspend(t).then(() => { fn(z, t); c.resume(); }); return (await c.startRendering()).getChannelData(0); };
    const db = (d, a, b) => { let q = 0, p = 0; for (let i = a * SR | 0; i < b * SR; i++) { q += d[i] * d[i]; p = Math.max(p, Math.abs(d[i])); } return (10 * Math.log10(q / ((b - a) * SR) + 1e-12)).toFixed(1) + 'dB pk ' + p.toFixed(2); };
    for (const h of [20, 160, 310]) { const g = { t: 0, mode: 'play', pl: { y: h } }, f = z => { g.t += .05; z.update(g, 0); }; console.log('SND h', h, 'mix', db(await run(6, f), 2, 6), 'wind only', db(await run(6, f, 'beat'), 2, 6)); }
    const g = { t: 0, mode: 'play', pl: { y: 60 } }, L = [['leap'], ['land', 'metal'], ['land', 'wood'], ['land', 'cow'], ['rope'], ['boot'], ['shoved'], ['charge'], ['strike'], ['break'], ['lost'], ['win'], ['gainrope'], ['norope'], ['boing']];
    await Promise.all(L.map(async ([e, s]) => { let done = 0; const d = await run(3, (z, t) => { g.t += .05; z.update(g, 0); if (t > 1.5 && !done) { done = 1; z.event({ type: e, hit: .6, p: { K: { snd: s } } }); } }); console.log('SND', e, s || '', db(d, 1.55, 1.9), 'before', db(d, 1, 1.5)); }));
  }
  /* logic-only runs: how high do players of varying skill get? */
  function bench() { for (const [name, miss, delay, base = 0] of [["newcomer", .5, .2, .3], ["human", .25, .14, .2], ["shaky", .22, .16], ["fair", .1, .08], ["sharp", .03, .03], ["perfect", 0, 0]]) { const hs = [], ts = [], why = {}; let wins = 0; for (let s = 1; s <= 60; s++) { const g = new Game(s * 7919), r = rngFrom(s); g.start(); let q = -1, t = 0; while (g.mode === "play" && t < 400) { g.step(1 / 60); t += 1 / 60; for (const e of g.ev) if (e.why || e.type === "shoved") why[e.why || e.type] = (why[e.why || e.type] || 0) + 1; g.ev.length = 0; if (q < 0 && (autopilot(g) || g.pl.state === "ride" && g.pl.stateT > .4 && r() < miss / 60)) q = base + r() * delay * 2; if (q >= 0 && (q -= 1 / 60) < 0) { q = -1; g.tap(); } } if (g.mode === "win") wins++; hs.push(feet(g.stats.best + 14.6)); ts.push(t); } hs.sort((a, b) => a - b); ts.sort((a, b) => a - b); console.log("BENCH", name, "median", hs[30], "p90", hs[54], "wins", wins + "/60", "t", ts[30].toFixed(0) + "s max " + ts[59].toFixed(0), JSON.stringify(why)); } }
  function glcheck() { const gl = R.gl, st = {}; const names = ["drawArrays","drawElements","drawElementsInstanced","blitFramebuffer","texImage2D","bufferData","uniformMatrix4fv","renderbufferStorageMultisample"]; for (const k of names) { const f = gl[k].bind(gl); gl[k] = (...a) => { f(...a); const e = gl.getError(); if (e && !st[k + e]) { st[k + e] = 1; console.error("GL", k, e, gl.checkFramebufferStatus(gl.FRAMEBUFFER), new Error().stack.split("\n").slice(2, 5).join("|")); } }; } R.render(G); const px = new Float32Array(4); for (const [n, t] of [["col", R.t.col], ["vol", R.t.vol], ["comp", R.t.comp], ["bl", R.t.bl[0]]]) { const f = R.fbo(t); for (const [u, v] of [[.5, .5], [.2, .4], [.5, .05], [.8, .9]]) { gl.readPixels(t.w * u | 0, t.h * v | 0, 1, 1, gl.RGBA, gl.FLOAT, px); console.log(n, u, v, [...px].map(x => x.toFixed(3)).join(" ")); } } gl.bindFramebuffer(gl.FRAMEBUFFER, null); const b = new Uint8Array(4); gl.readPixels(R.w/2, R.h/2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); console.log("SCREEN", [...b].join(), R.w, R.h); }
  /* turntable for one model: ?dbg&model=cow&yaw=.6 */
  function modelView() { const k = Q.get('model'), p = G.pieces[0]; G.start(); $('title').hidden = true; $('hud').hidden = true; G.pieces = [p]; p.kind = k in KIND ? k : 'truck'; p.K = KIND[p.kind]; p.yaw0 = +(Q.get('yaw') || .5); p.ph = p.ph2 = 0; G.t = 0; const D = +(Q.get('d') || 9), hh = +(Q.get('h2') || 1.5), y = +(Q.get('h') || 8); R.intro = 9; for (let i = 0; i < 40; i++) { advance(1 / 60); } if (Q.has('rival')) R.riders[0] = R.riders[1]; if (Q.has('hang')) { p.life = 1e9; G.pl.stateT = 1; if (Q.has('under')) { G.pl.state = 'air'; G.pl.on = null; G.pl.y = p.y + LIP[p.kind][0] * (p.K.s || 1) - HANG - .25; G.pl.vy = 0; for (let i = 0; i < 24; i++) R.update(G, .016); } G.grab(p); events();  for (let i = 0; i < +Q.get('hang') * 60; i++) advance(1 / 60); if (Q.has('m')) { G.tap(); for (let i = 0; i < +Q.get('m') * 60; i++) advance(1 / 60); } } G.pieces = [p]; const o = R.pos(p.th, p.y, p.R, G.t), z = [Math.sin(p.th), 0, Math.cos(p.th)]; const f = k === 'rider' ? V.add(R.feet, [0, 1.3, 0]) : o; R.cam.eye = V.add(f, V.add(V.mul(z, D), [0, hh, 0])); R.cam.at = V.add(f, [0, +(Q.get('up') || 0), 0]); R.cam.fov = .75; R.trauma = 0; R.cam.roll = 0; R.render(G); document.title = 'done'; }
  boot();
}
