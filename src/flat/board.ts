/** The plain board: seen from straight above, two-tone squares, flat pieces. Ordinary page elements, no WebGL. */
import { N, SQUARES, TOP, DISTRICTS, PIECE_NAME, districtOf, isChance, col, row, sq } from '../engine/board.ts';
import type { State } from '../engine/rules.ts';
import { PIECE_ICON } from '../ui/icons.ts';
import type { Mark, View } from '../view.ts';
import '../ui/flat.css';

const HOUSE = '<svg viewBox="0 0 12 12"><path d="M6 .8 11.300 5.600H9.900v5.600H2.100V5.600H.7z"/></svg>', CASTLE = '<svg class="castle" viewBox="0 0 22 12"><path d="M1 11.300V1h2v1.600h1.700V1h2v3h2.200V2.500h1.400V4h1.400V2.500h1.400V4h2.200V1h2v1.600H19V1h2v10.300h-7.700V8.600a2.300 2.300 0 0 0-4.600 0v2.700z"/></svg>';
/** One, two or three houses, then a castle. */
export const levelIcon = (l: number) => (l >= TOP ? CASTLE : HOUSE.repeat(l));
interface Man { el: HTMLElement; p: number; x: number; y: number }

export class Flat implements View {
  readonly flat = true; speed = 1; orbit = false; onFrame: (dt: number) => void = () => {};
  private el = document.createElement('div'); private cells: HTMLElement[] = []; private lots: HTMLElement[] = []; private marks: HTMLElement[] = [];
  pieces = new Map<number, Man>(); private lifted = -1; private box = { x: 0, y: 0, s: 60 }; private titled = false;
  private tweens: { t: number; d: number; fn: (k: number) => void; done: () => void }[] = []; private on = false; private last = 0;
  private eye = () => ({ yaw: 0, pitch: 0, dist: 1, x: 0, y: 0, z: 0 });
  world = { canvas: this.el as HTMLElement, goal: this.eye(), view: this.eye(), home: { dist: 1, x: 0, z: 0 }, camera: { fov: 40 }, fit: () => ({}), settle() {}, zoom() {}, setQuality() {}, setSoft: (on: boolean) => { this.titled = on; this.layout(); } };

  constructor() {
    this.el.id = 'flat'; this.el.setAttribute('aria-label', 'The board');
    for (let s = 0; s < SQUARES; s++) {
      const c = document.createElement('div'), d = districtOf[s]; c.className = `sq ${(col(s) + row(s)) % 2 ? 'lt' : 'dk'} ${isChance(s) ? 'chance-sq' : ''}`; c.style.left = `${col(s) * 12.5}%`; c.style.top = `${(N - 1 - row(s)) * 12.5}%`;
      if (d >= 0) c.style.setProperty('--set', DISTRICTS[d].color);
      c.innerHTML = `${isChance(s) ? '<b>?</b>' : ''}${d >= 0 ? '<div class="lot"></div>' : ''}<div class="mk"></div>${col(s) === 0 ? `<i class="rank">${row(s) + 1}</i>` : ''}${row(s) === 0 ? `<i class="file">${'abcdefgh'[col(s)]}</i>` : ''}`;
      this.cells.push(c); this.lots.push(c.querySelector('.lot')!); this.marks.push(c.querySelector('.mk')!); this.el.append(c);
    }
    document.querySelector('#view')!.after(this.el); addEventListener('resize', () => this.layout());
  }
  show(on: boolean) {
    if (on === this.on) return; this.on = on;
    if (!on) { const t = this.tweens; this.tweens = []; for (const q of t) { q.fn(1); q.done(); } return; }
    this.layout(); requestAnimationFrame((t) => { this.last = t; this.loop(t); });
  }
  private loop = (now: number) => {
    if (!this.on) return; requestAnimationFrame(this.loop);
    const dt = Math.min(0.3, (now - this.last) / 1000), run = this.tweens; this.last = now; this.tweens = [];
    const left = run.filter((t) => { t.t += (dt * this.speed) / t.d; const k = Math.min(1, t.t); try { t.fn(k); } catch (e) { console.warn(e); } if (k >= 1) t.done(); return k < 1; });
    this.tweens = left.concat(this.tweens); this.onFrame(dt);
  };
  tween(d: number, fn: (k: number) => void): Promise<void> { if (!this.on) { fn(1); return Promise.resolve(); } return new Promise((done) => {
      // Phones can draw slowly, or stop drawing altogether. A timer sees the step through either way, so the game never waits on a frame.
      const q = { t: 0, d, fn, done: () => { clearTimeout(late); done(); } }, late = setTimeout(() => { const i = this.tweens.indexOf(q); if (i < 0) return; this.tweens.splice(i, 1); try { fn(1); } catch (e) { console.warn(e); } done(); }, (d / this.speed) * 1000 + 150); this.tweens.push(q);
    });
  }
  /** Pauses are shorter than in the town: there is less to watch. */
  wait(d: number) { return this.tween(d * 0.7, () => {}); }

  /** Sizes the board to the window and tells the panels where they go: beside it, or stacked under it on a tall screen. */
  layout() {
    const w = innerWidth, h = innerHeight, R = document.documentElement.style, put = (o: Record<string, number>) => { for (const k in o) R.setProperty('--' + k, `${Math.round(o[k])}px`); }, fit = (n: number) => Math.max(160, Math.floor(n / 8) * 8);
    const cs = getComputedStyle(document.documentElement), safe = (k: string) => parseFloat(cs.getPropertyValue(k)) || 0, t = safe('--t'), b = safe('--b'), low = h < 560, G = 12, C = 18; let bs: number, bx: number, by: number;
    if (this.titled) { bs = fit(Math.min(h - 96, w - 640)); bx = Math.max(560, w - bs - Math.max(40, (w - 560 - bs) / 2)); by = (h - bs) / 2; }
    else if (w > h * 1.05) {
      const sw = Math.min(400, Math.max(270, w * 0.29)), strip = low ? 0 : 58; bs = fit(Math.min(h - 2 * strip - 2 * G - C, w - sw - 3 * G - C));
      bx = (w - bs - C - G * 1.5 - sw) / 2 + C; by = (h - C - bs - 2 * strip) / 2 + strip; const sx = bx + bs + G * 1.5;
      if (low) put({ px: sx, pw: (sw - 6) / 2, 'p1y': by, 'p0y': by, 'p0x': sx + (sw - 6) / 2 + 6, sx, sw, sy: by + 56, sh: bs - 56 });
      else put({ px: bx, 'p0x': bx, pw: bs, 'p1y': by - strip, 'p0y': by + bs + C, sx, sw, sy: by - strip, sh: bs + C + 2 * strip });
    } else {
      const strip = 54, room = w < 560 ? 228 : 250; bs = fit(Math.min(w - 2 * 6 - 14, h - t - b - 2 * strip - C - room)); bx = (w - bs - 14) / 2 + 14; by = t + strip + 4;
      const sy = by + bs + C + strip + 2; put({ px: bx, 'p0x': bx, pw: bs, 'p1y': by - strip, 'p0y': by + bs + C, sx: w >= 560 && bx > 54 ? bx : 8, sw: w >= 560 && bx > 54 ? bs : w - 16, sy, sh: h - b - sy - 8 });
    }
    document.body.classList.toggle('low', low && !this.titled && w > h); document.body.classList.toggle('tall', !this.titled && w <= h * 1.05);
    this.box = { x: Math.round(bx), y: Math.round(by), s: bs / 8 }; put({ bx, by, bs, s: bs / 8 });
    for (const [s, m] of this.pieces) this.place(m, col(s), N - 1 - row(s));
  }
  private place(m: Man, x: number, y: number) { m.x = x; m.y = y; m.el.style.transform = `translate(${x * this.box.s}px,${y * this.box.s}px)`; }
  private add(p: number, s: number) { const el = document.createElement('div'); this.dress(el, p); this.el.append(el); const m: Man = { el, p, x: 0, y: 0 }; this.place(m, col(s), N - 1 - row(s)); this.pieces.set(s, m); }
  private dress(el: HTMLElement, p: number) { el.className = `man ${p > 0 ? 'w' : 'b'}`; el.innerHTML = PIECE_ICON[Math.abs(p)]; el.dataset.name = PIECE_NAME[Math.abs(p)]; }

  sync(s: State) { for (const m of this.pieces.values()) m.el.remove(); this.pieces.clear(); this.lifted = -1; s.board.forEach((p, i) => { if (p) this.add(p, i); }); this.syncLots(s); }
  /** A lot shows three things and no figures: its set's colour, who owns it, and what is built. */
  syncLots(s: State) {
    this.lots.forEach((l, i) => {
      if (!l) return; const o = s.owner[i], lv = s.level[i], k = `${o}/${lv}`; if (l.dataset.k === k) return;
      l.dataset.k = k; l.className = `lot ${o < 0 ? '' : `own o${o}`}`; l.innerHTML = levelIcon(lv);
    }); this.stand();
  }
  private stand() { this.cells.forEach((c, i) => c.classList.toggle('occ', this.pieces.has(i))); }
  async move(from: number, to: number, promotedTo: number, onHit: () => void, victimAt = to) {
    const m = this.pieces.get(from)!, victim = this.pieces.get(victimAt), x0 = m.x, y0 = m.y, x1 = col(to), y1 = N - 1 - row(to), far = Math.hypot(x1 - x0, y1 - y0);
    this.lifted = -1; this.pieces.delete(from); this.pieces.delete(victimAt); this.pieces.set(to, m); m.el.classList.remove('up'); m.el.classList.add('go');
    // The browser runs the slide itself, so it stays even when the page is busy. The wait beside it keeps the game in step.
    const d = far < 0.8 ? 0.06 : 0.2, a = m.el.style.transform; this.place(m, x1, y1); if (this.on) m.el.animate([{ transform: a }, { transform: m.el.style.transform }], { duration: (d * 1000) / this.speed, easing: 'cubic-bezier(.25,.8,.35,1)' });
    await this.wait(d / 0.7);
    victim?.el.remove(); m.el.classList.remove('go'); this.stand(); onHit();
    if (promotedTo && promotedTo !== m.p && this.pieces.get(to) === m) { m.p = promotedTo; this.dress(m.el, promotedTo); this.stand(); }
  }
  async leave(at: number) { const m = this.pieces.get(at); if (!m) return; this.pieces.delete(at); await this.tween(0.25, (t) => { m.el.style.opacity = String(1 - t); }); m.el.remove(); this.stand(); }
  private flash(at: number) { const c = this.cells[at]; if (!c) return; c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
  async claimed(at: number) { this.flash(at); }
  chanceAt(at: number) { this.flash(at); }
  built(at: number) { this.flash(at); }
  pay() {} fireworks() {}
  mark(list: Iterable<[number, Mark]>) { const m = new Map(list); this.marks.forEach((q, s) => { const k = m.get(s), c = k ? `mk ${k}${k === 'go' && this.pieces.has(s) ? ' take' : ''}` : 'mk'; if (q.className !== c) q.className = c; }); }
  setLift(s: number) {
    const was = this.pieces.get(this.lifted); if (was) { was.el.classList.remove('up'); this.place(was, col(this.lifted), N - 1 - row(this.lifted)); }
    this.lifted = s;
  }
  setHover() {}
  drag(x: number, y: number) { const m = this.pieces.get(this.lifted); if (!m) return; m.el.classList.add('up'); this.place(m, (x - this.box.x) / this.box.s - 0.5, (y - this.box.y) / this.box.s - 0.5); }
  pick(px: number, py: number) { const c = Math.floor((px - this.box.x) / this.box.s), r = N - 1 - Math.floor((py - this.box.y) / this.box.s); return c >= 0 && c < N && r >= 0 && r < N ? sq(c, r) : -1; }
  private at(s: number, dx: number, dy: number): [number, number] { return [this.box.x + (col(s) + dx) * this.box.s, this.box.y + (N - 1 - row(s) + dy) * this.box.s]; }
  screenOf(s: number) { return this.at(s, 0.5, 0.5); }
  /** Plus and minus buttons sit in the corner. Rent goes in the middle of an empty square, or at the foot of a piece. */
  labelAt(s: number, corner = false) { return corner ? this.at(s, 0.82, 0.82) : this.at(s, 0.5, this.pieces.has(s) ? 0.84 : 0.5); }
  floatAt(s: number, k: number) { return this.at(s, 0.5, 0.35 - k * 0.6); }
}
