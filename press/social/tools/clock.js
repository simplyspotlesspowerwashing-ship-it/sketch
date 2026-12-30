// Runs inside the page before the game. Replaces every clock with one we step by hand, so a slow
// machine still records perfectly smooth footage. window.__tick(ms) moves the game on by ms.
(() => {
  let now = 0, id = 1, raf = new Map(), timers = new Map();
  const real = { perf: performance.now.bind(performance), date: Date.now.bind(Date), st: setTimeout.bind(window) }, epoch = 1767000000000;
  performance.now = () => now; Date.now = () => epoch + now;
  window.requestAnimationFrame = (f) => { raf.set(++id, f); return id; };
  window.cancelAnimationFrame = (i) => raf.delete(i);
  window.setTimeout = (f, d = 0, ...a) => { timers.set(++id, { f, at: now + Math.max(0, +d || 0), a }); return id; };
  window.setInterval = (f, d = 0, ...a) => { timers.set(++id, { f, at: now + Math.max(1, +d || 0), a, every: Math.max(1, +d || 0) }); return id; };
  window.clearTimeout = window.clearInterval = (i) => timers.delete(i);
  const born = new WeakMap();
  const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  window.__real = real; window.__now = () => now; window.__ev = [];
  window.__log = (type, o = {}) => window.__ev.push({ t: now / 1000, type, ...o });
  // The game's own sound, rendered in step with the frames.
  const Off = window.OfflineAudioContext, SR = 48000, LEN = 150, ctxs = [], rs = Off.prototype.resume, sp = Off.prototype.suspend;
  const quant = (t) => Math.round(t * SR / 128) * 128 / SR;
  window.AudioContext = window.webkitAudioContext = function () {
    const c = new Off({ numberOfChannels: 2, length: SR * LEN, sampleRate: SR }); c.__t = 0; ctxs.push(c);
    c.resume = c.suspend = c.close = () => Promise.resolve(); Object.defineProperty(c, 'state', { get: () => 'running' }); c.baseLatency = 0; return c;
  };
  const listen = async (ms) => { for (const c of ctxs) { c.__t += ms / 1000; if (c.__t > LEN - .1) continue; const p = sp.call(c, quant(c.__t)); if (!c.__run) c.__run = c.startRendering(); else rs.call(c); await p; } };
  window.__mark = () => { for (const c of ctxs) c.__from = c.__t; };
  window.__sound = async (sec) => { const out = []; for (const c of ctxs) { if (!c.__run) continue; rs.call(c); const b = await c.__run, a = Math.round((c.__from ?? 0) * SR), n = Math.round(sec * SR), v = new Int16Array(n * 2), L = b.getChannelData(0), R = b.getChannelData(1); for (let i = 0; i < n; i++) { v[2 * i] = Math.max(-1, Math.min(1, L[a + i] || 0)) * 32767; v[2 * i + 1] = Math.max(-1, Math.min(1, R[a + i] || 0)) * 32767; } let q = ''; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i += 32768) q += String.fromCharCode(...u.subarray(i, i + 32768)); out.push(btoa(q)); } return out; };
  window.__tick = async (ms, heard = ms) => {
    now += ms;
    for (let n = 0; n < 50; n++) {
      const due = [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at); if (!due.length) break;
      for (const [i, t] of due) { if (!timers.has(i)) continue; if (t.every) t.at += t.every; else timers.delete(i); try { t.f(...t.a); } catch (e) { console.error(e); } }
      await breathe();
    }
    const q = [...raf.values()]; raf.clear(); for (const f of q) try { f(now); } catch (e) { console.error(e); }
    await breathe();
    await listen(heard);
    for (const a of document.getAnimations()) { if (!born.has(a)) born.set(a, now); try { a.pause(); a.currentTime = now - born.get(a); } catch {} }
  };
})();
