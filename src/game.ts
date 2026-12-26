/** Turns clicks into rules calls and rules results into animation. The rules live in engine/, the picture in scene/. */
import { Stage, padX, worldX, worldZ } from './scene/stage.ts';
import { detail } from './scene/noise.ts';
import type { Mark } from './scene/stage.ts';
import type { Quality } from './scene/world.ts';
import { DISTRICTS, SETS, SQUARES, MAX_ROUND, DISTRICTS_TO_WIN, LOTS_TO_CONTROL, N, PIECE_NAME, HIRE_COST, LEVEL_NAME, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, districtOf, isLot, priceOf, buildCost, baseYield, lotValue, squareName, RENT_MULT } from './engine/board.ts';
import type { PieceType, Side } from './engine/board.ts';
import {
  newGame, clone, toJSON, fromJSON, movesFrom, legalMoves, makeMove, makeDeal, endTurn, possibleDeals, canAfford, legalDeals, playMove, attacked, inCheck, hasMonopoly, setsHeld, lotsHeld, controller, winningLots, kingSquare,
  incomeOf, netWorth, sideOf, other, festivalPair, nextFestival, yieldOf, hireCost, buildBlock, rentFor,
} from './engine/rules.ts';
import type { Deal, GameEvent, Move, State } from './engine/rules.ts';
import { PERSONAS, chooseTurn } from './engine/ai.ts';
import type { Persona, Turn } from './engine/ai.ts';
import { ICON, PIECE_ICON } from './ui/icons.ts';
import { play, unlockAudio, setMusic, setSfx } from './audio.ts';
import type { Sound } from './audio.ts';

const $ = (n: number) => '$' + n.toLocaleString('en-US');
const store = { get<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem('rr.' + k) ?? 'null') ?? d; } catch { return d; } }, set(k: string, v: unknown) { try { localStorage.setItem('rr.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
interface Tag { el: HTMLElement; x: number; y: number; z: number ; w?: number }

export class Game {
  stage: Stage; ui = document.querySelector<HTMLElement>('#ui')!; tagBox = document.querySelector<HTMLElement>('#tags')!;
  state: State | null = null; mode: 'ai' | 'duo' = 'ai'; persona: Persona = PERSONAS[0]; busy = false; screen: 'title' | 'play' | 'over' = 'title';
  sel = -1; focus = -1; hiring: PieceType | 0 = 0; hoverSq = -1; inspect = -1; private history: ReturnType<typeof toJSON>[] = []; private log: string[] = []; private lastMove: Move | null = null; private tags: Tag[] = []; private sheet: string | null = null; private run = 0; private ledger = false; private shown = [0, 0]; private stats = { rent: [0, 0], taken: [0, 0] };
  private worker: Worker | null = null; private waiting = new Map<number, (t: Turn) => void>(); private ask = 0;
  opts = store.get('opts', { quality: 'auto' as Quality | 'auto', sfx: true, music: true, danger: true }); private auto: Quality;

  constructor() {
    const phone = Math.min(innerWidth, innerHeight) < 600 || /Android|iPhone|iPad/.test(navigator.userAgent);
    this.auto = store.get('auto', phone ? 'medium' : 'high') as Quality;
    const forced = new URLSearchParams(location.search).get('q') as Quality | null;
    const first = forced ?? (this.opts.quality === 'auto' ? this.auto : this.opts.quality); detail.k = { high: 1, medium: 0.6, low: 0.35 }[first];
    this.stage = new Stage(document.querySelector('#view')!, first);
    this.stage.onFrame = () => this.placeTags();
    this.stage.onSlow = () => { if (forced || this.opts.quality !== 'auto' || this.auto === 'low') return; this.auto = this.auto === 'high' ? 'medium' : 'low'; store.set('auto', this.auto); this.stage.world.setQuality(this.auto); };
    setSfx(this.opts.sfx); setMusic(this.opts.music);
    try { this.worker = new Worker(new URL('./engine/ai.worker.ts', import.meta.url), { type: 'module' }); this.worker.onmessage = (e) => { this.waiting.get(e.data.id)?.(e.data.turn); this.waiting.delete(e.data.id); }; this.worker.onerror = () => { this.worker = null; for (const [, f] of this.waiting) f(chooseTurn(this.state!, this.persona)); this.waiting.clear(); }; } catch { this.worker = null; }
    this.bind(); this.title();
    void document.fonts.ready.then(() => setTimeout(() => document.body.classList.add('ready'), 250));
  }
  private say(s: string) { document.querySelector('#live')!.textContent = s; }
  private name(s: Side) { return this.mode === 'duo' ? ['Coral', 'Blue'][s] : s ? this.persona.name : 'You'; }
  private human(s: Side) { return this.mode === 'duo' || s === 0; }

  // ------------------------------------------------------------ screens
  title() {
    this.run++; document.querySelector('.moment')?.remove(); this.screen = 'title'; this.sheet = null; this.sel = this.focus = this.inspect = -1; this.busy = false; this.clearTags(); this.stage.mark([]);
    // A lived-in town behind the menu, late in the afternoon.
    const s = newGame(3), sqr = (n: string) => n.charCodeAt(0) - 97 + (+n[1] - 1) * N;
    for (let i = N; i < SQUARES - N; i++) { const r = (i / N) | 0, k = (i * 37 + r * 11) % 17; if (k === 3 || k === 11) continue; s.owner[i] = r < 4 === (k !== 7) ? 0 : 1; s.level[i] = [2, 1, 2, 3, 0, 2, 1, 2][k % 8]; }
    s.board.fill(0); for (const [q, p] of [['b1', ROOK], ['d1', KING], ['a3', KNIGHT], ['d3', PAWN], ['c4', BISHOP], ['f3', QUEEN], ['g2', PAWN], ['g8', -ROOK], ['e8', -KING], ['d5', -KNIGHT], ['f6', -PAWN], ['g5', -QUEEN], ['h6', -BISHOP], ['b7', -PAWN]] as [string, number][]) s.board[sqr(q)] = p;
    this.stage.world.setSoft(true); this.stage.sync(s); this.stage.setTime(0.655, true); this.stage.orbit = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tall = innerWidth < 720; Object.assign(this.stage.world.goal, { yaw: 0.62, pitch: tall ? 0.42 : 0.36, dist: tall ? 25 : 17, x: tall ? 0 : -2.7, y: tall ? -4.4 : 0.1, z: 0 }); this.aimTitle(); Object.assign(this.stage.world.view, this.stage.world.goal);
    this.draw();
  }
  /** Keep the island to the right of the menu while the camera circles. */
  private aimTitle() { const g = this.stage.world.goal; if (innerWidth < 720) return; const d = Math.min(3.3, 1.2 + innerWidth / innerHeight); g.x = -Math.cos(g.yaw) * d; g.z = Math.sin(g.yaw) * d; }
  start(mode: 'ai' | 'duo', persona?: Persona, saved?: { state: ReturnType<typeof toJSON>; log: string[]; history: ReturnType<typeof toJSON>[]; stats: Game['stats'] }) {
    this.run++; this.mode = mode; if (persona) this.persona = persona; this.screen = 'play'; this.busy = false; this.sheet = null; this.sel = this.focus = this.inspect = -1; this.hiring = 0; this.lastMove = null;
    this.state = saved ? fromJSON(saved.state) : newGame((Math.random() * 1e9) | 0); this.history = saved?.history ?? []; this.log = saved?.log ?? []; this.stats = saved?.stats ?? { rent: [0, 0], taken: [0, 0] }; this.shown = [...this.state.cash];
    this.stage.orbit = false; this.stage.world.setSoft(false); this.stage.sync(this.state); this.clock(!saved); this.resetView(); play('place');
    if (!saved && !store.get('seen', false)) { store.set('seen', true); this.sheet = 'help'; }
    this.begin();
  }
  private clock(now = false) { const s = this.state!; this.stage.setTime(Math.min(1, (s.round - 1 + s.turn * 0.5) / (MAX_ROUND - 0.5)), now); }
  resetView() {
    const w = innerWidth, h = innerHeight, small = w < 720, flat = h <= 560 && !small, side = w > 1140 ? 268 : small ? 5 : 80;
    // Leave room for the panels that are actually on screen at this size.
    const r = small ? { l: side, r: w - side, t: 142, b: h - 192 } : flat ? { l: 200, r: w - 200, t: 8, b: h - 62 } : { l: side, r: w - side, t: 142, b: h - 108 };
    Object.assign(this.stage.world.goal, this.stage.world.fit(small ? 0.07 : 0.24, small ? 0.98 : 0.92, r));
  }
  /** A save from an older build or a half-written one is dropped, never half-loaded. */
  private readSave(): any {
    const g = store.get<any>('save', null); if (!g) return null;
    const fits = (j: any) => j && [j.board, j.owner, j.level].every((a) => Array.isArray(a) && a.length === SQUARES && a.every(Number.isInteger)) && Array.isArray(j.cash) && j.cash.length === 2 && j.cash.every(Number.isFinite) && j.round >= 1 && j.round <= MAX_ROUND && (j.turn === 0 || j.turn === 1) && (j.phase === 'move' || j.phase === 'deal') && j.board.includes(KING) && j.board.includes(-KING);
    if ((g.mode === 'duo' || PERSONAS.some((p) => p.id === g.persona)) && fits(g.state) && Array.isArray(g.history) && g.history.every(fits) && Array.isArray(g.log) && g.stats?.rent?.length === 2 && g.stats?.taken?.length === 2) return g;
    store.set('save', null); return null;
  }
  save() { const s = this.state; if (!s || s.result) store.set('save', null); else store.set('save', { mode: this.mode, persona: this.persona.id, state: toJSON(s), log: this.log.slice(0, 4), history: this.history.slice(-8), stats: this.stats }); }

  // ------------------------------------------------------------ turns
  private begin() {
    const s = this.state!; this.sel = this.focus = -1; this.hiring = 0;
    if (s.result) { this.finish(); return; }
    if (this.human(s.turn)) {
      this.busy = false;
      if (s.phase === 'move') { const j = toJSON(s); if (JSON.stringify(this.history.at(-1)) !== JSON.stringify(j)) this.history.push(j); if (inCheck(s, s.turn)) play('check'); }
      this.save(); if (s.phase === 'deal') { if (!s.bought && !s.hired && !legalDeals(s).length) { void this.endTurn(); return; } this.openDeals(); } this.draw();
    } else { this.busy = true; this.save(); this.draw(); void this.rival(); }
  }
  private think(s: State): Promise<Turn> {
    if (!this.worker) return new Promise((r) => setTimeout(() => r(chooseTurn(s, this.persona)), 30));
    return new Promise((r) => { const id = ++this.ask; this.waiting.set(id, r); this.worker!.postMessage({ id, state: toJSON(s), persona: this.persona.id }); });
  }
  private async rival() {
    const run = this.run, s = this.state!, [t] = await Promise.all([this.think(clone(s)), this.stage.wait(0.55)]);
    if (run !== this.run) return;
    if (t.move) await this.doMove(t.move);
    if (run !== this.run) return;
    for (const d of t.deals) {
      this.stage.mark([[d.at, 'deal']]); await this.stage.wait(0.35); if (run !== this.run) return;
      await this.doDeal(d); if (run !== this.run) return;
    }
    await this.endTurn();
  }
  async doMove(m: Move) {
    const s = this.state!, me = s.turn, p = s.board[m.from], run = this.run; this.busy = true; this.sel = -1; this.inspect = -1;
    const before = s.owner[m.to], r = makeMove(s, m); this.lastMove = m; this.clearTags(); this.stage.mark([]); this.draw();
    if (r.captured) this.stats.taken[me]++; this.stats.rent[other(me)] += r.rent;
    this.log.unshift(`<b>${this.name(me)}</b> ${r.captured ? `took a ${PIECE_NAME[Math.abs(r.captured)].toLowerCase()} on` : `${PIECE_NAME[Math.abs(p)].toLowerCase()} to`} ${squareName(m.to)}${r.rent ? `, paid ${$(r.rent)} rent` : ''}${r.promoted ? ', made queen' : ''}`);
    await this.stage.move(m.from, m.to, s.board[m.to], () => play(r.captured ? 'capture' : 'place'));
    if (run !== this.run) return;
    if (r.rent) {
      this.card(`<div class="due p${before}"><header>Rent due</header><p><b>${this.name(me)}</b> landed on <b>${this.mine(before as Side)}</b> ${s.level[m.to] ? LEVEL_NAME[s.level[m.to]].toLowerCase() : 'land'}, ${squareName(m.to)}</p><strong class="num">${$(r.rent)}</strong><p class="to">paid to ${this.name(before as Side) === 'You' ? 'you' : this.name(before as Side)}</p></div>`, 2.1);
      this.say(`${this.name(me)} paid ${$(r.rent)} rent`); this.stage.pay(m.to, before, 4 + r.rent / 30); play('pay'); this.float(m.to, `−${$(r.rent)}`, true); this.draw(); await this.stage.wait(this.human(me) ? 1 : 1.5);
    }
  }
  private mine(s: Side) { return this.name(s) === 'You' ? 'your' : `${this.name(s)}’s`; }
  /** A card over the board for the moments that matter: a sale, or rent changing hands. */
  private card(html: string, seconds: number) {
    document.querySelector('.moment')?.remove(); const el = document.createElement('div'); el.className = 'moment'; el.innerHTML = html; el.style.setProperty('--life', `${seconds}s`); document.body.append(el); setTimeout(() => el.remove(), seconds * 1000);
  }
  /** One purchase, building or hire. The turn stays open afterwards. */
  async doDeal(d: Deal) {
    const s = this.state!, me = s.turn, run = this.run, lot = isLot(d.at) ? DISTRICTS[districtOf[d.at]] : null, before = lot ? controller(s, lot.id) : -1, levelTo = d.kind === 'build' ? s.level[d.at] + 1 : 0;
    this.busy = true; this.focus = -1; this.hiring = 0; this.inspect = -1; this.clearTags(); this.stage.mark([]); makeDeal(s, d);
    const text = d.kind === 'buy' ? `bought ${squareName(d.at)}, ${lot!.name}` : d.kind === 'build' ? `built ${levelTo === 3 ? lot!.landmark : levelTo === 2 ? 'townhouses' : 'a cottage'} on ${squareName(d.at)}` : `hired a ${PIECE_NAME[d.piece].toLowerCase()}`;
    this.log.unshift(`<b>${this.name(me)}</b> ${text}`); this.say(`${this.name(me)} ${text}`); this.float(d.at, `−${$(d.cost)}`, true);
    play((d.kind === 'build' ? (levelTo === 3 ? 'landmark' : 'build') : d.kind === 'hire' ? 'hire' : 'buy') as Sound); this.draw();
    if (d.kind === 'hire') await this.stage.hire(me ? -d.piece : d.piece, d.at);
    else {
      this.stage.syncLots(s);
      if (d.kind === 'build') { this.stage.built(d.at); await this.stage.wait(1.3); }
      else {
        this.card(`<div class="sold p${me}"><header style="background:${lot!.color}"><h3>${lot!.name}</h3><span>${squareName(d.at)}</span></header><dl><dt>Pays the owner</dt><dd>${$(yieldOf(s, d.at))} a round</dd><dt>Rent to land here</dt><dd>${$(rentFor(s, d.at, other(me)))}</dd></dl><i>Sold</i><footer>${this.name(me) === 'You' ? 'Yours' : `${this.name(me)}’s`} for the rest of the game</footer></div>`, 2);
        void this.stage.claimed(d.at, me); await this.stage.wait(this.human(me) ? 1.05 : 1.35);
      }
    }
    if (run !== this.run) return;
    if (lot && controller(s, lot.id) !== before) { this.toast(`${this.name(me)} ${this.name(me) === 'You' ? 'control' : 'controls'} ${lot.name}. Income and rent there double.`); this.stage.mark(lot.lots.filter((l) => s.owner[l] === me).map((l) => [l, 'deal'] as [number, Mark])); play('coin'); await this.stage.wait(0.9); if (run !== this.run) return; this.stage.mark([]); }
    if (!this.human(me)) return;
    if (hasMonopoly(s, me) || !legalDeals(s).length) { await this.stage.wait(0.25); if (run === this.run) await this.endTurn(); return; }
    this.busy = false; this.save(); this.openDeals(d.at); this.draw();
  }
  async endTurn() {
    const s = this.state!, me = s.turn, run = this.run, paying: number[] = []; this.busy = true; this.focus = -1; this.hiring = 0; this.inspect = -1; this.clearTags(); this.stage.mark([]);
    const got = endTurn(s).find((e: GameEvent) => e.type === 'collect');
    for (let i = 0; i < SQUARES; i++) if (s.owner[i] === me) paying.push(i);
    if (got && got.type === 'collect' && got.amount) { this.stage.coins(paying); if (paying.length) play('coin'); this.draw(); await this.stage.wait(0.35 + Math.min(0.5, paying.length * 0.03)); }
    if (run !== this.run) return;
    this.clock(); this.begin();
  }
  private finish() {
    const r = this.state!.result!; this.busy = true; this.save();
    const youWin = this.mode === 'duo' ? r.winner >= 0 : r.winner === 0; const w = store.get<Record<string, number>>('wins', {});
    if (this.mode === 'ai' && youWin) { w[this.persona.id] = (w[this.persona.id] ?? 0) + 1; store.set('wins', w); }
    this.clearTags(); this.stage.mark(r.by === 'checkmate' ? [[kingSquare(this.state!, other(r.winner as Side)), 'check']] : r.by === 'monopoly' ? SETS.flatMap((d) => (controller(this.state!, d.id) === r.winner ? d.lots.filter((l) => this.state!.owner[l] === r.winner).map((l) => [l, 'deal'] as [number, Mark]) : [])) : []);
    this.draw(); play(youWin ? 'win' : 'lose'); if (r.winner >= 0) this.stage.fireworks(r.winner);
    const run = this.run; void this.stage.wait(1.5).then(() => { if (run !== this.run) return; this.screen = 'over'; this.draw(); Object.assign(this.stage.world.goal, { pitch: 0.62, yaw: this.stage.world.goal.yaw + 0.25 }); if (innerWidth > 900) this.stage.world.goal.x = 2.4; });
  }
  undo() {
    if (!this.state || this.screen === 'title') return; const s = this.state;
    if (this.busy && !s.result) return;
    if (s.phase === 'move') this.history.pop();
    const j = this.history.at(-1); if (!j) return;
    this.run++; document.querySelector('.moment')?.remove(); this.screen = 'play'; this.sheet = null; this.state = fromJSON(j); this.shown = [...this.state.cash]; this.lastMove = null; this.log.unshift('Move taken back'); this.stage.sync(this.state); this.clock(); this.resetView(); play('tick'); this.begin();
  }

  // ------------------------------------------------------------ input
  private bind() {
    const c = this.stage.world.canvas, pts = new Map<number, { x: number; y: number }>(); let moved = 0, downSq = -1, pinch = 0, dragPiece = false, sliding = false, mid = { x: 0, y: 0 };
    const slide = (dx: number, dy: number) => { const g = this.stage.world.goal, k = (2 * g.dist * Math.tan((this.stage.world.camera.fov * Math.PI) / 360)) / innerHeight, c = Math.cos(g.yaw), s = Math.sin(g.yaw), f = dy / Math.max(0.4, Math.sin(g.pitch)); g.x = Math.max(-4, Math.min(4, g.x - (dx * c + f * s) * k)); g.z = Math.max(-4, Math.min(4, g.z - (f * c - dx * s) * k)); };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    const at = (e: PointerEvent) => this.stage.pick(e.clientX, e.clientY, this.sel >= 0 ? (s) => this.targets().some((t) => t.to === s) : undefined);
    c.addEventListener('pointerdown', (e) => { unlockAudio(); c.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); sliding = e.button > 0 || e.shiftKey; if (sliding) { moved = 99; dragPiece = false; } else if (pts.size === 1) { moved = 0; downSq = this.stage.pick(e.clientX, e.clientY); dragPiece = this.canPick(downSq); } else { moved = 99; dragPiece = false; } pinch = 0; });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse') this.over(at(e)); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
      const g = this.stage.world.goal;
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), q = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (pinch && this.screen !== 'title') { slide(q.x - mid.x, q.y - mid.y); } mid = q; if (pinch) g.dist = Math.min(30, Math.max(6, (g.dist * pinch) / d)); pinch = d; return; }
      if (sliding) { if (this.screen !== 'title') slide(dx, dy); return; }
      if (dragPiece) { if (moved > 10) { if (this.sel !== downSq) this.choose(downSq); this.over(at(e)); c.style.cursor = 'grabbing'; } return; }
      if (moved > 8 && this.screen !== 'title') { g.yaw -= dx * 0.0055; g.pitch = Math.min(1.45, Math.max(0.25, g.pitch + dy * 0.0045)); }
    });
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return; c.style.cursor = '';
      if (e.type === 'pointercancel') return;
      const s = at(e);
      if (moved < 10) this.click(s); else if (dragPiece && this.sel >= 0 && s !== downSq) this.click(s, true);
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => this.over(-1));
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (this.screen === 'title') return; const g = this.stage.world.goal; g.dist = Math.min(30, Math.max(6, g.dist * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0016))); }, { passive: false });
    addEventListener('pointerdown', () => unlockAudio());
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) { if (e.key === 'z') this.undo(); return; }
      const k = e.key.toLowerCase();
      if (k === 'escape') { if (this.sheet) { this.sheet = null; this.draw(); } else { this.sel = -1; this.hiring = 0; this.inspect = -1; this.draw(); } }
      else if (this.sheet || this.screen !== 'play') return;
      else if (k === 'u') this.undo(); else if (k === 'c') this.resetView();
      else if (k === 'e' && !this.busy && this.state?.phase === 'deal') void this.endTurn();
      else if (k === 'b' && !this.busy) this.confirm();
      else if (k === 'h' && !this.busy && this.state?.phase === 'deal') { this.hiring = this.hiring ? 0 : PAWN; this.draw(); }
      else if (k === 'arrowleft') this.stage.world.goal.yaw -= 0.2; else if (k === 'arrowright') this.stage.world.goal.yaw += 0.2;
    });
    this.ui.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b && !(b as HTMLButtonElement).disabled) { unlockAudio(); this.act(b.dataset.a!, b.dataset.v ?? ''); } else if ((e.target as HTMLElement).classList.contains('veil') && this.sheet) { this.sheet = null; this.draw(); } });
    this.ui.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.ledger [data-v]'); if (b) this.stage.mark(DISTRICTS[+b.dataset.v!].lots.map((l) => [l, 'pick'] as [number, Mark])); });
    this.ui.addEventListener('pointerout', (e) => { if ((e.target as HTMLElement).closest('.ledger')) this.marks(); });
    addEventListener('resize', () => { if (this.screen === 'play') this.resetView(); this.draw(); });
  }
  private canPick(s: number) { const st = this.state; return !!st && this.screen === 'play' && !this.busy && st.phase === 'move' && s >= 0 && st.board[s] !== 0 && sideOf(st.board[s]) === st.turn; }
  private over(s: number) {
    if (s === this.hoverSq) return; this.hoverSq = s; const pickable = this.canPick(s), target = this.sel >= 0 && this.targets().some((t) => t.to === s && !t.blocked);
    this.stage.setHover(pickable ? s : -1); const deal = this.state?.phase === 'deal' && !this.busy && this.deals().some((d) => d.at === s);
    this.stage.world.canvas.style.cursor = pickable || target || deal ? 'pointer' : '';
    if (this.screen === 'play') this.drawDeed();
  }
  private targets() { return this.sel >= 0 && this.state ? movesFrom(this.state, this.sel) : []; }
  private deals() { const s = this.state!; return s.phase === 'deal' ? possibleDeals(s).filter((d) => d.kind !== 'hire' && (canAfford(s, d) || d.at === this.lastMove?.to)) : []; }
  private choose(s: number) { this.sel = s; this.inspect = -1; this.stage.setLift(s); play('lift'); this.draw(); }
  private click(s: number, drag = false) {
    const st = this.state; if (!st || this.screen !== 'play' || this.busy) { if (this.screen === 'play' && s >= 0) { this.inspect = this.inspect === s ? -1 : s; this.drawDeed(); } return; }
    if (st.phase === 'move') {
      const t = this.targets().find((q) => q.to === s);
      if (t && !t.blocked) { void this.playerMove({ from: this.sel, to: s }); return; }
      if (t) { play('no'); this.toast(t.blocked === 'rent' ? `Rent there is ${$(t.rent)}. You have ${$(st.cash[st.turn])}.` : inCheck(st, st.turn) ? 'That leaves your king in check.' : 'That would expose your king.'); return; }
      if (this.canPick(s) && s !== this.sel) { this.choose(s); return; }
      if (drag) { this.stage.setLift(this.sel); return; }
      this.sel = -1; this.stage.setLift(-1); this.inspect = s === this.inspect || s < 0 || !isLot(s) ? -1 : s; this.draw(); return;
    }
    if (this.hiring) { const d = possibleDeals(st).find((q) => q.kind === 'hire' && q.at === s && q.piece === this.hiring); if (d && canAfford(st, d)) { void this.doDeal(d); return; } }
    if (this.deals().some((d) => d.at === s)) { this.hiring = 0; this.focus = s; play('tick'); this.draw(); return; }
    this.inspect = s === this.inspect || s < 0 || !isLot(s) ? -1 : s; this.draw();
  }
  private async playerMove(m: Move) {
    const run = this.run; await this.doMove(m); if (run !== this.run) return;
    const s = this.state!; if (!legalDeals(s).length) { const at = isLot(m.to) && s.owner[m.to] < 0; if (at) this.toast(`${squareName(m.to)} costs ${$(priceOf(m.to))}. You have ${$(s.cash[s.turn])}.`); await this.endTurn(); return; }
    this.busy = false; this.openDeals(); this.draw();
  }
  /** Points at the most useful deal: the lot just landed on, then a building there, then anything affordable. */
  private openDeals(just = this.lastMove?.to ?? -1) {
    const s = this.state!, all = this.deals(), ok = all.filter((d) => canAfford(s, d)), here = all.find((d) => d.at === just);
    this.focus = (here && (canAfford(s, here) || !ok.length) ? here : ok.find((d) => d.kind === 'buy') ?? ok.sort((a, b) => a.cost - b.cost)[0] ?? here)?.at ?? -1;
  }
  private confirm() { const s = this.state!; if (s.phase !== 'deal') return; const d = this.deals().find((q) => q.at === this.focus); if (d && canAfford(s, d)) void this.doDeal(d); }
  private act(a: string, v: string) {
    const s = this.state; if (a !== 'confirm') play('tick');
    if (a === 'new') this.start('ai', PERSONAS[+v]); else if (a === 'duo') this.start('duo');
    else if (a === 'continue') { const g = this.readSave(); if (g) this.start(g.mode, PERSONAS.find((p) => p.id === g.persona), g); }
    else if (a === 'again') this.start(this.mode, this.persona); else if (a === 'title') this.title();
    else if (a === 'sheet') { this.sheet = v || null; this.draw(); } else if (a === 'undo') this.undo(); else if (a === 'cam') this.resetView();
    else if (a === 'ledger') { this.ledger = !this.ledger; this.draw(); }
    else if (a === 'confirm') this.confirm(); else if (a === 'end' && !this.busy) void this.endTurn();
    else if (a === 'hire') { this.hiring = this.hiring ? 0 : ([PAWN, KNIGHT, BISHOP, ROOK, QUEEN] as PieceType[]).filter((p) => hireCost(s!, s!.turn, p) <= s!.cash[s!.turn]).pop() ?? PAWN; this.draw(); }
    else if (a === 'piece') { this.hiring = +v as PieceType; const h = possibleDeals(s!).filter((d) => d.kind === 'hire' && d.piece === this.hiring && canAfford(s!, d)); if (h.length === 1) void this.doDeal(h[0]); else this.draw(); }
    else if (a === 'opt') { const [k, x] = v.split('='); const o = this.opts as Record<string, unknown>; o[k] = x === 'true' ? true : x === 'false' ? false : x; store.set('opts', o); if (k === 'sfx') setSfx(this.opts.sfx); if (k === 'music') setMusic(this.opts.music); if (k === 'quality') this.stage.world.setQuality(this.opts.quality === 'auto' ? this.auto : this.opts.quality); this.draw(); }
  }

  // ------------------------------------------------------------ board markers
  private clearTags() { for (const t of this.tags) if (!t.el.classList.contains('float')) t.el.remove(); this.tags = this.tags.filter((t) => t.el.classList.contains('float')); }
  private tag(s: number, text: string, cls: string, h = 0.05) { const el = document.createElement('div'); el.className = 'tag ' + cls; el.textContent = text; this.tagBox.append(el); this.tags.push({ el, x: padX(s), y: h, z: worldZ(s) + 0.25 }); }
  private float(s: number, text: string, neg = false) { const el = document.createElement('div'); el.className = 'tag float' + (neg ? ' neg' : ''); el.textContent = text; this.tagBox.append(el); const t: Tag = { el, x: worldX(s), y: 0.9, z: worldZ(s) }; this.tags.push(t); void this.stage.tween(1.5, (k) => { t.y = 0.9 + k * 0.7; el.style.opacity = String(Math.min(1, (1 - k) * 2.5)); }).then(() => { el.remove(); this.tags = this.tags.filter((q) => q !== t); }); }
  private placeTags() {
    if (this.screen === 'title') this.aimTitle();
    const put: [number, number, number][] = [];
    for (const t of this.tags) {
      const [px, py] = this.stage.project(t.x, t.y, t.z), half = (t.w ??= t.el.offsetWidth) / 2 + 14, x = Math.max(half, Math.min(innerWidth - half, px)); let y = py;
      // Neighbouring tags step down instead of covering each other.
      if (!t.el.classList.contains('float')) { for (const [a, b, w] of put) if (Math.abs(a - x) < w + half - 25 && Math.abs(b - y) < 21) y = b + 21; put.push([x, y, half]); }
      t.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
  /** What a move would lead to: the piece can be taken there, or it breaks the rival's winning hold. */
  private look(to: number) {
    const s = this.state!, foe = other(s.turn), c = clone(s); playMove(c, { from: this.sel, to });
    // Landing on open land counts as buying it if you can.
    if (isLot(to) && c.owner[to] < 0 && priceOf(to) <= c.cash[s.turn]) c.owner[to] = s.turn;
    return { risk: this.opts.danger && attacked(c, to, foe), saves: winningLots(s, foe).length > 0 && !winningLots(c, foe).length, wins: hasMonopoly(c, s.turn) };
  }
  private marks() {
    const s = this.state, m = new Map<number, Mark>(); this.clearTags();
    if (!s || this.screen !== 'play') { if (this.screen === 'title') this.stage.mark([]); return; }
    if (this.lastMove) { m.set(this.lastMove.from, 'last'); m.set(this.lastMove.to, 'last'); }
    if (!s.result && s.phase === 'move') for (const side of [0, 1] as Side[]) if (inCheck(s, side)) m.set(kingSquare(s, side), 'check');
    if (!this.busy && !s.result && s.phase === 'move') winningLots(s, other(s.turn)).forEach((l) => m.set(l, 'set'));
    if (!this.busy && s.phase === 'move' && this.sel >= 0) {
      m.set(this.sel, 'pick');
      for (const t of this.targets()) {
        const foe = s.board[t.to] !== 0;
        if (t.blocked) { if (t.blocked === 'rent') this.tag(t.to, `${$(t.rent)} rent`, 'no'); continue; }
        const { risk, saves, wins } = this.look(t.to);
        const free = isLot(t.to) && s.owner[t.to] < 0;
        m.set(t.to, foe ? 'take' : t.rent ? 'rent' : free ? 'buy' : 'free');
        const text = wins ? `Wins, ${$(priceOf(t.to))}` : saves ? `Block${t.rent ? `, −${$(t.rent)}` : ''}` : foe ? (t.rent ? `Take, −${$(t.rent)}` : 'Take') : t.rent ? `−${$(t.rent)} rent` : free ? $(priceOf(t.to)) : '';
        if (text) this.tag(t.to, text, (saves || wins ? 'save' : foe ? 'take' : t.rent ? 'rent' : 'buy') + (risk ? ' risk' : '')); else if (risk) this.tag(t.to, '', 'dot');
      }
    }
    if (!this.busy && s.phase === 'deal') {
      if (this.hiring) { for (const d of possibleDeals(s)) if (d.kind === 'hire' && d.piece === this.hiring && canAfford(s, d)) m.set(d.at, 'free'); }
      else for (const d of this.deals()) { const f = d.at === this.focus; if (f) m.set(d.at, 'deal'); this.tag(d.at, $(d.cost), (d.kind === 'build' ? 'build ' : d.kind === 'buy' ? 'buy ' : '') + 'deal ' + (f ? 'focus ' : '') + (canAfford(s, d) ? '' : 'no')); }
    }
    this.stage.mark(m); this.stage.setLift(this.sel);
  }

  // ------------------------------------------------------------ interface
  toast(t: string) { this.ui.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; this.ui.append(d); setTimeout(() => d.remove(), 2700); this.say(t); }
  private draw() {
    const keep = this.ui.querySelector('.toast'), id = (document.activeElement as HTMLElement | null)?.dataset?.a, scroll = this.ui.querySelector('.sheet')?.scrollTop ?? 0;
    this.ui.innerHTML = (this.screen === 'title' ? this.titleHTML() : this.playHTML()) + (this.screen === 'over' ? this.overHTML() : '') + (this.sheet === 'help' ? this.helpHTML() : this.sheet === 'menu' ? this.menuHTML() : '');
    if (keep) this.ui.append(keep); if (id && id !== 'sheet') this.ui.querySelector<HTMLElement>(`[data-a="${id}"]`)?.focus({ preventScroll: true });
    const sh = this.ui.querySelector('.sheet'); if (sh) sh.scrollTop = scroll;
    this.marks(); if (this.screen === 'play') this.drawDeed();
  }
  private titleHTML() {
    const w = store.get<Record<string, number>>('wins', {}), save = this.readSave();
    return `<section class="title"><div><h1>Rook<br>& Rent</h1><p class="lede">Chess, on a town that’s for sale. Land on a square and buy it. It’s yours for the whole game: build on it, and charge your rival rent.</p>
      <div class="rivals">${PERSONAS.map((p, i) => `<button class="rival" data-a="new" data-v="${i}">${PIECE_ICON[[PAWN, ROOK, QUEEN][i]]}<div><b>${p.name}</b><span>${p.blurb}</span></div><em>${w[p.id] ? `${w[p.id]} won` : ['Easy', 'Medium', 'Hard'][i]}</em></button>`).join('')}</div>
      <div class="row">${save ? '<button class="btn go" data-a="continue">Continue game</button>' : ''}<button class="btn" data-a="duo">Two players</button><button class="btn" data-a="sheet" data-v="help">How to play</button><button class="btn" data-a="sheet" data-v="menu">Settings</button></div></div></section>`;
  }
  private playHTML() {
    const s = this.state!, H = 6 + ((s.round - 1) / (MAX_ROUND - 1)) * 17.99, hh = Math.floor(H), mm = Math.floor(((H - hh) * 60) / 5) * 5, time = `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`;
    const player = (i: Side) => { const held = setsHeld(s, i), deeds = s.owner.filter((o) => o === i).length, bump = this.shown[i] !== s.cash[i]; this.shown[i] = s.cash[i]; return `<section class="panel player p${i} ${s.turn === i && !s.result ? 'on' : ''}"><div class="crest">${PIECE_ICON[i ? (this.mode === 'ai' ? [PAWN, ROOK, QUEEN][PERSONAS.indexOf(this.persona)] : KING) : KING]}</div><div><div class="name"><span>${this.name(i)}</span><span class="deeds">${deeds} ${deeds === 1 ? 'deed' : 'deeds'}</span></div><div class="cash num ${bump ? 'bump' : ''}">${$(s.cash[i])}<small>+${$(incomeOf(s, i))}<span class="w">a round</span></small></div><div class="sub"><span class="seals" role="img" aria-label="${Math.min(held, DISTRICTS_TO_WIN)} of ${DISTRICTS_TO_WIN} districts">${Array.from({ length: DISTRICTS_TO_WIN }, (_, k) => `<i class="${k < held ? 'on' : ''}"></i>`).join('')}</span><span>${Math.min(held, DISTRICTS_TO_WIN)} of ${DISTRICTS_TO_WIN}<span class="w"> districts</span></span></div></div></section>`; };
    const a = Math.PI * (1 - (s.round - 1 + s.turn * 0.5) / (MAX_ROUND - 0.5)), sx = 100 + Math.cos(a) * 88, sy = 44 - Math.sin(a) * 38, night = H >= 19.5;
    const f = festivalPair(s), nf = nextFestival(s), pair = f >= 0 ? f : nf?.pair ?? -1, names = pair >= 0 ? [DISTRICTS[pair], DISTRICTS[pair + 4]] : [];
    const fest = pair < 0 || s.result ? '' : `<div class="fest ${f >= 0 ? 'now' : ''}" title="${names[0].name} and ${names[1].name} pay double during the festival">${names.map((d) => `<i style="background:${d.color}"></i>`).join('')}${f >= 0 ? 'Festival: double pay' : `Festival in ${nf!.round - s.round} ${nf!.round - s.round === 1 ? 'round' : 'rounds'}`}</div>`;
    // Pips fill from the left for one side and from the right for the other, so each row reads as a tug of war.
    const ledger = `<nav class="panel ledger ${this.ledger ? 'open' : ''}" aria-label="Districts"><p>Own ${LOTS_TO_CONTROL} of 6 lots to control a district</p>${SETS.map((d) => { const a = lotsHeld(s, d.id, 0), b = lotsHeld(s, d.id, 1), c = controller(s, d.id); return `<button data-a="none" data-v="${d.id}" class="${c >= 0 ? 'full f' + c : ''}"><span class="sw" style="background:${d.color}"></span><span>${d.name}${pair === d.pair && !s.result ? `<em class="${f >= 0 ? 'now' : ''}">${f >= 0 ? '×2' : 'soon'}</em>` : ''}</span><span class="pips" aria-label="${this.name(0)} ${a}, ${this.name(1)} ${b}">${d.lots.map((_, i) => `<i class="${i < a ? 'o0' : i >= d.lots.length - b ? 'o1' : ''}"></i>`).join('')}</span></button>`; }).join('')}</nav>`;
    return `${player(0)}${player(1)}<section class="panel clock"><svg viewBox="0 0 200 46" aria-hidden="true"><path d="M12 44A88 38 0 0 1 188 44" fill="none" stroke="rgba(255,244,222,.25)" stroke-width="3" stroke-linecap="round" pathLength="1"/><path d="M12 44A88 38 0 0 1 188 44" fill="none" stroke="${night ? '#9fb6ff' : '#ffcf5c'}" stroke-width="3" stroke-linecap="round" pathLength="1" stroke-dasharray="${((s.round - 1 + s.turn * 0.5) / (MAX_ROUND - 0.5)).toFixed(3)} 2"/>${night ? `<circle cx="${sx}" cy="${sy}" r="8" fill="#e6ecff"/><circle cx="${sx + 3.5}" cy="${sy - 2.500}" r="6.500" fill="#1a2b45"/>` : `<circle cx="${sx}" cy="${sy}" r="8" fill="#ffcf5c"/>`}</svg><b class="num">${time}</b><span>Round ${s.round} of ${MAX_ROUND}</span>${fest}</section>${ledger}
      ${this.log.length ? `<aside class="panel feed">${this.log.slice(0, 4).map((l) => `<p>${l}</p>`).join('')}</aside>` : ''}<div id="deed"></div>
      <div class="panel tools"><button class="only-small" data-a="ledger" aria-label="Districts" title="Districts">${ICON.book}</button><button data-a="undo" aria-label="Take back (U)" title="Take back (U)" ${this.canUndo() ? '' : 'disabled'}>${ICON.undo}</button><button data-a="cam" aria-label="Reset view (C)" title="Reset view (C)">${ICON.cam}</button><button data-a="sheet" data-v="help" aria-label="How to play" title="How to play">${ICON.help}</button><button data-a="sheet" data-v="menu" aria-label="Menu" title="Menu">${ICON.menu}</button></div>${this.screen === 'play' ? this.dockHTML() : ''}`;
  }
  private canUndo() { const s = this.state!; return !this.busy && (s.phase === 'deal' ? this.history.length > 0 : this.history.length > 1); }
  private dockHTML() {
    const s = this.state!, me = s.turn, foe = other(me), cash = s.cash[me], early = s.round <= 2 && this.human(me);
    if (s.result) return '';
    const wrap = (h: string, al = '') => `<section class="panel dock">${al}${h}</section>`;
    if (!this.human(me)) return wrap(`<p class="hint">${this.persona.name} is ${s.phase === 'move' ? 'thinking' : 'making a deal'}…</p>`);
    if (this.busy) return wrap(`<p class="hint idle">&nbsp;</p>`);
    let al = '';
    if (s.phase === 'move' && inCheck(s, me)) al = `<div class="alert">Check. ${this.mode === 'duo' ? this.name(me) + "'s" : 'Your'} king can be taken.</div>`;
    else if (s.phase === 'move') {
      const names = (l: number[]) => [...new Set(l.map((q) => DISTRICTS[districtOf[q]].name))].join(' or '), at = (l: number[]) => l.slice(0, 4).map(squareName).join(', '), bad = winningLots(s, foe), good = winningLots(s, me).filter((l) => legalMoves(s).some((q) => q.to === l) || (s.board[l] && sideOf(s.board[l]) === me));
      if (good.length) al = `<div class="alert good">One more lot in ${names(good)} wins you the town: ${at(good)}.</div>`;
      else if (bad.length) al = `<div class="alert">${this.name(foe)} can win next turn by buying in ${names(bad)} (${at(bad)}). Buy it first, or take the piece.</div>`;
    }
    if (s.phase === 'move') {
      if (this.sel < 0) return wrap(`<p class="hint">${this.mode === 'duo' ? `<b>${this.name(me)} to move.</b> ` : ''}${early && s.round === 1 ? 'Pick up one of your pieces. They move exactly as in chess.' : early ? `Landing on open land lets you buy it. Own ${LOTS_TO_CONTROL} lots in a district and it pays double.` : `${this.mode === 'duo' ? '' : '<b>Your move.</b> '}Choose a piece.`}</p>`, al);
      const p = Math.abs(s.board[this.sel]), t = this.targets(), ok = t.filter((q) => !q.blocked).length, poor = t.some((q) => q.blocked === 'rent');
      return wrap(`<p class="hint">${ok ? (early ? '<b>Gold</b> squares are for sale, <b>green</b> are free to stand on, <b>orange</b> charge rent. A red dot means that piece could be taken there.' : `<b>${PIECE_NAME[p]}.</b> ${ok} ${ok === 1 ? 'square' : 'squares'} to choose from.${poor ? ' Grey tags are rents you can’t afford.' : ''}${t.some((q) => !q.blocked && this.look(q.to).risk) ? ' Red dot: it can be taken there.' : ''}`) : `<b>${PIECE_NAME[p]}.</b> No ${poor ? 'affordable' : 'legal'} moves from here.`}</p>`, al);
    }
    const d = this.deals().find((q) => q.at === this.focus), short = !!d && !canAfford(s, d); let what = `<div class="what grow"><b>${this.deals().length ? 'Build more, or end your turn' : 'Nothing left to buy or build'}</b><span>${this.deals().length ? 'Tap a price on the board.' : 'Hire a piece, or end your turn.'}</span></div>`, go = '';
    if (this.hiring) { const c = hireCost(s, me, this.hiring); what = `<div class="what grow"><b>Hire a ${PIECE_NAME[this.hiring].toLowerCase()}, ${$(c)}</b><span>${c <= cash ? 'Tap a green square on your home row to place it.' : 'You can’t afford this one yet.'}</span></div>`; }
    else if (d) {
      const D = DISTRICTS[districtOf[d.at]], sqn = squareName(d.at), t = clone(s); if (d.cost <= cash) t.cash[me] = cash; const before = incomeOf(s, me); if (d.kind === 'build') t.level[d.at]++; else t.owner[d.at] = me; const gain = incomeOf(t, me) - before, lvl = s.level[d.at];
      const have = lotsHeld(t, D.id, me), spoiled = lotsHeld(t, D.id, foe) > D.lots.length - LOTS_TO_CONTROL, rent = $(rentFor(t, d.at, foe)), thing = ['Cottage', 'Townhouses', D.landmark][lvl];
      const head = d.kind === 'buy' ? `Buy ${D.name}, ${sqn}` : `${s.bought && d.at === this.lastMove?.to && !lvl ? 'Now build a cottage' : thing} on ${sqn}`;
      const sub = short ? `Costs ${$(d.cost)}. You have ${$(cash)}.` : d.kind === 'build' ? `Rent goes up to ${rent}, income +${$(gain)}.${lvl ? '' : ' Blocks rival lines.'}` : `Yours for the whole game. Rivals pay ${rent} to land here. ${have === LOTS_TO_CONTROL ? 'Wins you the district.' : have > LOTS_TO_CONTROL ? '' : spoiled ? '' : `${have} of ${LOTS_TO_CONTROL} for the district.`}`;
      what = `<div class="what grow" style="--d:${D.color}"><b>${head}</b><span>${sub}</span></div>`; go = `<button class="btn go" data-a="confirm" ${short ? 'disabled' : ''}>${d.kind === 'build' ? 'Build' : 'Buy'} ${$(d.cost)}<kbd>B</kbd></button>`;
    }
    const canHire = possibleDeals(s).some((q) => q.kind === 'hire'), canBuy = this.deals().some((q) => q.kind === 'buy');
    const steps = `<ol class="steps"><li class="done">Move</li><li class="${s.bought ? 'done' : canBuy ? 'on' : 'off'}">${s.bought ? 'Bought' : 'Buy'}</li><li class="${!canBuy || s.bought ? 'on' : ''}">Build</li><li>End turn</li></ol>`;
    return wrap(`${steps}<div class="row act">${what}${go}<button class="btn ${this.hiring ? 'on' : ''}" data-a="hire" ${canHire ? '' : `disabled title="${s.hired ? 'One hire a turn' : 'Your home row is full'}"`}>Hire</button><button class="btn" data-a="end">End turn<kbd>E</kbd></button></div>${this.hiring ? `<div class="hires">${[PAWN, KNIGHT, BISHOP, ROOK, QUEEN].map((p) => { const c = hireCost(s, me, p); return `<button data-a="piece" data-v="${p}" class="${this.hiring === p ? 'on' : ''}" ${c > cash ? 'disabled' : ''}>${PIECE_ICON[p]}${PIECE_NAME[p]}<small class="num">${$(c)}</small></button>`; }).join('')}</div>` : ''}`, al);
  }
  private drawDeed() {
    const box = this.ui.querySelector('#deed'); if (!box || !this.state) return; const s = this.state, touch = matchMedia('(hover: none)').matches;
    const at = this.inspect >= 0 ? this.inspect : !touch && this.hoverSq >= 0 && isLot(this.hoverSq) ? this.hoverSq : this.focus >= 0 && !this.hiring && !this.busy ? this.focus : -1;
    if (at < 0 || this.screen !== 'play') { box.innerHTML = ''; return; }
    const D = DISTRICTS[districtOf[at]], o = s.owner[at], y = yieldOf(s, at), mult = o >= 0 && baseYield(at, s.level[at]) ? y / baseYield(at, s.level[at]) : 1;
    const rows = [0, 1, 2, 3].map((l) => `<tr class="${o >= 0 && s.level[at] === l ? 'at' : ''}"><td>${l === 3 ? D.landmark.replace('The ', '') : LEVEL_NAME[l]}</td><td>${$(l ? buildCost(at, l) : priceOf(at))}</td><td>${$(baseYield(at, l) * mult)}</td><td>${$(baseYield(at, l) * mult * RENT_MULT)}</td></tr>`).join('');
    const note = o < 0 ? 'For sale to whoever lands on it first.' : `${this.name(o as Side) === 'You' ? 'Yours' : `${this.name(o as Side)}’s`} for the rest of the game.${mult >= 4 ? ' District control and festival: four times.' : mult === 2 ? (controller(s, D.id) === o ? ' District controlled: pays double.' : ' Festival: pays double.') : ''}${buildBlock(s, at, o as Side) === 'set' ? ` The landmark needs ${LOTS_TO_CONTROL} lots here.` : ''}`;
    box.innerHTML = `<article class="deed ${o >= 0 ? 'o' + o : ''} ${this.inspect < 0 ? 'tuck' : ''}"><header style="background:${D.color}"><h3>${D.name}</h3><p>${squareName(at)}</p></header><table><tr><th></th><th>Cost</th><th>Pays</th><th>Rent</th></tr>${rows}</table><footer>${note}</footer></article>`;
  }
  private helpHTML() {
    const art = [
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#8fb65a"/><rect x="21" y="0" width="20" height="62" fill="#efe5cc"/><path d="M31 52V14m-8 9 8-9 8 9" stroke="#d9553b" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#ffd976"/><rect x="12" y="11" width="38" height="40" rx="4" fill="#fffdf8"/><rect x="12" y="11" width="38" height="12" rx="4" fill="#2f8fc4"/><path d="M19 31h24M19 38h24M19 45h14" stroke="#14263c" stroke-width="3" stroke-linecap="round"/></svg>',
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#bfe0ee"/><path d="M10 30 24 17l14 13v22H10z" fill="#fff4de"/><path d="M7 31 24 14l17 17" fill="none" stroke="#d9553b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><rect x="20" y="37" width="8" height="15" fill="#3a70b8"/><path d="M59 40H46m5-6-6 6 6 6" stroke="#14263c" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#14263c"/><path d="M16 48h30l-3-8H19zM20 38h22l4-16-8 6-7-13-7 13-8-6z" fill="#ffcf5c"/></svg>'];
    const rows: [string, string][] = [
      ['Move one piece', 'A full chess army with the usual moves, including the pawn’s double first step. There is no castling or en passant. Protect your king.'],
      ['Then buy and build', 'Buy one open lot that a piece of yours stands on. It stays yours for the whole game. Then build on any of your lots, as often as you can pay: cottage, townhouses, landmark.'],
      ['Landing on a lot costs rent', 'Whoever lands on a rival’s lot pays rent, more with buildings on it. A move you can’t pay for isn’t allowed, not even to take a king. Buildings also stop rival rooks, bishops and queens from passing.'],
      ['Three ways to win', `Checkmate. Or control ${DISTRICTS_TO_WIN} districts by owning ${LOTS_TO_CONTROL} of the 6 lots in each. Or be worth more when the clock reaches midnight.`]];
    return `<div class="veil"><section class="sheet" role="dialog" aria-label="How to play"><button class="x" data-a="sheet" aria-label="Close">${ICON.close}</button><h2>How to play</h2><ul class="rules">${rows.map(([h, t], i) => `<li>${art[i]}<div><b>${h}</b><span>${t}</span></div></li>`).join('')}</ul><p style="font-size:15px;color:#3d4c61;margin-bottom:20px">Drag the background to turn the board, right-drag or use two fingers to slide it, scroll or pinch to zoom.</p><button class="btn go" data-a="sheet">${this.screen === 'title' ? 'Close' : 'Play'}</button></section></div>`;
  }
  private menuHTML() {
    const o = this.opts, seg = (k: string, list: [string, string][], cur: unknown) => `<div class="seg">${list.map(([v, l]) => `<button class="btn ${String(cur) === v ? 'on' : ''}" aria-pressed="${String(cur) === v}" data-a="opt" data-v="${k}=${v}">${l}</button>`).join('')}</div>`, yn: [string, string][] = [['true', 'On'], ['false', 'Off']];
    return `<div class="veil"><section class="sheet" role="dialog" aria-label="Settings"><button class="x" data-a="sheet" aria-label="Close">${ICON.close}</button><h2>${this.screen === 'title' ? 'Settings' : 'Paused'}</h2><div class="opts"><div>Sound effects${seg('sfx', yn, o.sfx)}</div><div>Music${seg('music', yn, o.music)}</div><div>Warn when a square is under attack${seg('danger', yn, o.danger)}</div><div>Graphics${seg('quality', [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], o.quality)}</div></div>${this.screen === 'title' ? '' : '<div class="row"><button class="btn go" data-a="sheet">Resume</button><button class="btn" data-a="again">Restart</button><button class="btn" data-a="title">Leave game</button></div>'}</section></div>`;
  }
  private overHTML() {
    const s = this.state!, r = s.result!, w = r.winner as Side | -1, win = w < 0 ? 'Dead heat' : this.mode === 'duo' ? `${this.name(w === 1 ? 1 : 0)} wins` : w ? `${this.persona.name} wins` : 'You win', side: Side = w === 1 ? 1 : 0, L = this.name(side), l = this.name(other(side));
    const by = r.by === 'checkmate' ? `Checkmate in round ${s.round}. ${l === 'You' ? 'Your' : l + '’s'} king has nowhere left to go.` : r.by === 'monopoly' ? `Monopoly. ${L} ${L === 'You' ? 'control' : 'controls'} ${DISTRICTS_TO_WIN} districts, and with them the town.` : w < 0 ? 'Midnight, and the two estates are worth exactly the same.' : 'Midnight. The richer estate takes the town.';
    const part = (i: Side) => { let deeds = 0, army = 0; for (let q = 0; q < SQUARES; q++) { if (s.owner[q] === i) deeds += lotValue(q, s.level[q]); const p = s.board[q]; if (p && sideOf(p) === i) army += HIRE_COST[Math.abs(p)]; } return [s.cash[i], deeds, army, netWorth(s, i)]; }, a = part(0), b = part(1), T = ['Cash', 'Deeds and buildings', 'Pieces', 'Worth'];
    const line = (n: string, x: string, y: string) => `<tr><td>${n}</td><td>${x}</td><td>${y}</td></tr>`;
    return `<div class="veil end"><section class="sheet over" role="dialog" aria-label="Result"><h2>${win}</h2><p class="by">${by}</p><table><tr><th></th><th>${this.name(0)}</th><th>${this.name(1).split(' ')[0]}</th></tr>${line('Rent collected', $(this.stats.rent[0]), $(this.stats.rent[1]))}${line('Pieces taken', String(this.stats.taken[0]), String(this.stats.taken[1]))}${T.map((n, i) => line(n, $(a[i]), $(b[i]))).join('')}</table><div class="row"><button class="btn go" data-a="again">Play again</button><button class="btn" data-a="undo">Take back</button><button class="btn" data-a="title">Menu</button></div></section></div>`;
  }
}

