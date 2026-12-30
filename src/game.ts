/** Turns clicks into rules calls and rules results into animation. The rules live in engine/, the picture in scene/. */
import { Flat, levelIcon } from './flat/board.ts';
import type { Mark, Quality, View } from './view.ts';
import { row, DISTRICTS, SETS, SQUARES, STEP, TOP, QUIET_LIMIT, START_CASH, N, PIECE_NAME, PIECE_WORTH, LEVEL_NAME, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, districtOf, isLot, isChance, priceOf, buildCost, baseRent, lotValue, squareName } from './engine/board.ts';
import type { Side } from './engine/board.ts';
import {
  newGame, clone, toJSON, fromJSON, movesFrom, makeMove, makeDeal, makeSale, possibleSales, cardEffect, drawCard, endTurn, possibleDeals, canAfford, legalDeals, inCheck, setsHeld, lotsHeld, setOwner, kingSquare,
  PROMOTIONS, startTurn, legalMoves, netWorth, sideOf, other, buildBlock, rentFor, rentOf,
} from './engine/rules.ts';
import type { Deal, Move, Sale, State } from './engine/rules.ts';
import { DECK, cardText, stakes } from './engine/cards.ts';
import { PERSONAS, chooseTurn, anyTurn } from './engine/ai.ts';
import type { Persona, Turn } from './engine/ai.ts';
import { ICON, PIECE_ICON } from './ui/icons.ts';
import { play, unlockAudio, setMusic, setSfx } from './audio.ts';
import type { Sound } from './audio.ts';

const $ = (n: number) => '$' + n.toLocaleString('en-US');
/** Sets light enough to need dark lettering on their deed. */
const pale = (id: number) => (id === 9 || id === 2 || id === 6 ? 'pale' : '');
const store = { get<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem('rr.' + k) ?? 'null') ?? d; } catch { return d; } }, set(k: string, v: unknown) { try { localStorage.setItem('rr.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
interface Tag { el: HTMLElement; s: number; k: number; to?: string; float: boolean; w?: number }
type Look = '3d' | '2d';
const forced = new URLSearchParams(location.search).get('q') as Quality | null, asked = new URLSearchParams(location.search).get('view') as Look | null;

/** The piece shown beside each rival, weakest first. */
const RANKS = [PAWN, KNIGHT, BISHOP, ROOK, QUEEN];
export class Game {
  stage: View; private views: Partial<Record<Look, View>> = {}; private switching = false; ui = document.querySelector<HTMLElement>('#ui')!; tagBox = document.querySelector<HTMLElement>('#tags')!;
  state: State | null = null; mode: 'ai' | 'duo' = 'ai'; persona: Persona = PERSONAS[0]; busy = false; screen: 'title' | 'play' | 'over' = 'title';
  sel = -1; focus = -1; hoverSq = -1; inspect = -1; private history: ReturnType<typeof toJSON>[] = []; private log: string[] = []; private lastMove: Move | null = null; private tags: Tag[] = []; private sheet: string | null = null; private run = 0; private ledger = false; private shown = [0, 0]; private stats = { rent: [0, 0], taken: [0, 0] };
  private worker: Worker | null = null; private waiting = new Map<number, (t: Turn | null) => void>(); private ask = 0; private lost = 0; private ready = false;
  opts = store.get('opts', { quality: 'medium' as Quality, sfx: true, music: true, hints: true, view: '3d' as Look });

  constructor() {
    if (!['high', 'medium', 'low'].includes(this.opts.quality)) this.opts.quality = 'medium'; // saved when there was an automatic setting
    this.stage = this.views['2d'] = new Flat();
    setSfx(this.opts.sfx); setMusic(this.opts.music);
    this.hire(); setInterval(() => this.watch(), 1000);
    this.bind(); this.bindBoard(this.stage.world.canvas);
  }
  /** Starts with the chosen board. If the town can't be drawn on this machine, the plain board takes over. */
  static async open() {
    const g = new Game(), want = asked ?? g.opts.view; let failed = false;
    if (want === '2d') g.adopt(g.stage); else try { g.adopt(await g.town()); } catch (e) { console.warn(e); failed = true; g.adopt(g.stage); }
    if (failed) g.toast('This browser can’t draw the 3D town, so here is the 2D board.', 5);
    void document.fonts.ready.then(() => setTimeout(() => document.body.classList.add('ready'), 250));
    return g;
  }
  /** The 3D scene is only downloaded and built the first time it is wanted. */
  private async town(): Promise<View> {
    if (this.views['3d']) return this.views['3d'];
    const [{ Stage }, { detail }] = await Promise.all([import('./scene/stage.ts'), import('./scene/noise.ts')]), first = forced ?? this.opts.quality; detail.k = { high: 1, medium: 0.6, low: 0.35 }[first];
    const v = new Stage(document.querySelector('#view')!, first); this.bindBoard(v.world.canvas);
    v.world.canvas.addEventListener('webglcontextlost', () => this.dropTown(v));
    return (this.views['3d'] = v);
  }
  /** The device took its graphics memory back, which leaves the town blank. The game carries on in 2D, and the town is built afresh if asked for. */
  private dropTown(v: View) {
    if (this.views['3d'] !== v) return; delete this.views['3d'];
    if (this.stage === v) { this.adopt(this.views['2d']!); this.draw(); this.toast('Your device ran short of graphics memory, so here’s the 2D board. Your game carries on.', 6); }
    const c = v.world.canvas, n = c.cloneNode() as HTMLElement; n.removeAttribute('style'); c.replaceWith(n);
  }
  private lastFault = '';
  /** Last resort if something unforeseen goes wrong in a turn: redraw from the game's own record and carry on, so a fault never ends the game. */
  private rescue(e: unknown, force = false) {
    console.warn(e); const s = this.state; if (!s || this.screen !== 'play') return; const spot = `${s.round}/${s.turn}/${s.phase}`, again = force || spot === this.lastFault, side = s.turn; this.lastFault = spot; this.run++; this.dropCard();
    // The same fault twice, or no sign of life: finish the rival's turn without any show.
    if (again && !this.human(side)) for (let n = 0; n < 60 && !s.result && s.turn === side; n++) { if (s.phase === 'card') drawCard(s); else if (s.phase === 'debt') makeSale(s, possibleSales(s)[0]); else if (s.phase === 'move') { const m = anyTurn(s).move; if (m) makeMove(s, m); else startTurn(s); } else endTurn(s); }
    this.stage.sync(s); this.begin();
  }
  private pulse = ''; private still = 0;
  /** Looks in every second. If the game is busy but nothing in it has changed for six, the turn is finished without any show. */
  private watch() {
    const s = this.state, busy = s && this.screen === 'play' && this.busy && !s.result, now = busy ? [this.run, s.round, s.turn, s.phase, s.debt, s.cash, this.log.length].join() : '';
    this.still = busy && now === this.pulse ? this.still + 1 : 0; this.pulse = now; if (this.still >= 6) { this.still = 0; this.rescue('The turn stopped, so it was finished.', true); }
  }
  /** Puts a board on screen in place of the other. The game itself, even a rival's turn in progress, carries on. */
  private adopt(v: View) {
    const old = this.stage; if (old !== v) { v.speed = old.speed; old.show(false); } this.stage = v; v.onFrame = () => this.placeTags(); document.body.classList.toggle('flat', v.flat); v.show(true);
    for (const t of this.tags) t.el.remove(); this.tags = []; this.hoverSq = -1;
    if (this.screen === 'title' || !this.state) { this.title(); return; }
    v.orbit = false; v.world.setSoft(false); v.sync(this.state); this.resetView(); this.draw();
  }
  async setView(look: Look) {
    if (this.switching || this.stage.flat === (look === '2d')) return; this.switching = true;
    try {
      if (look === '3d' && !this.views['3d']) { this.toast('Building the town…', 20); await new Promise((r) => setTimeout(r, 60)); }
      const v = look === '2d' ? this.views['2d']! : await this.town(); this.ui.querySelector('.toast')?.remove(); this.adopt(v); this.opts.view = look; store.set('opts', this.opts); this.draw();
    } catch (e) { console.warn(e); this.toast('This browser can’t draw the 3D town.', 4); }
    this.switching = false;
  }
  private say(s: string) { document.querySelector('#live')!.textContent = s; }
  private name(s: Side) { return this.mode === 'duo' ? ['Coral', 'Blue'][s] : s ? this.persona.name : 'You'; }
  private human(s: Side) { return this.mode === 'duo' || s === 0; }

  // ------------------------------------------------------------ screens
  title() {
    this.run++; document.querySelector('.moment')?.remove(); this.dropCard(); this.screen = 'title'; this.sheet = null; this.sel = this.focus = this.inspect = -1; this.busy = false; this.clearTags(); this.stage.mark([]);
    // A lived-in town behind the menu, late in the afternoon.
    const s = newGame(), sqr = (n: string) => n.charCodeAt(0) - 97 + (+n[1] - 1) * N;
    for (const d of SETS) d.lots.forEach((l, i) => { s.owner[l] = [0, 2, 3, 6, 8].includes(d.id) ? 0 : 1; s.level[l] = [[4, 3, 3], [2, 2, 1], [1, 1, 0]][d.id % 3][i]; });
    s.board.fill(0); for (const [q, p] of [['b1', ROOK], ['d1', KING], ['a3', KNIGHT], ['d3', PAWN], ['c4', BISHOP], ['f3', QUEEN], ['g2', PAWN], ['g8', -ROOK], ['e8', -KING], ['d5', -KNIGHT], ['f6', -PAWN], ['g5', -QUEEN], ['h6', -BISHOP], ['b7', -PAWN]] as [string, number][]) s.board[sqr(q)] = p;
    this.stage.world.setSoft(true); this.stage.sync(s); this.stage.orbit = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tall = innerWidth < 720; Object.assign(this.stage.world.goal, { yaw: 0.62, pitch: tall ? 0.42 : 0.36, dist: tall ? 25 : 17, x: tall ? 0 : -2.7, y: tall ? -4.4 : 0.1, z: 0 }); this.aimTitle(); Object.assign(this.stage.world.view, this.stage.world.goal);
    this.draw();
  }
  /** Keep the island to the right of the menu while the camera circles. */
  private aimTitle() { const g = this.stage.world.goal; if (innerWidth < 720) return; const d = Math.min(3.3, 1.2 + innerWidth / innerHeight); g.x = -Math.cos(g.yaw) * d; g.z = Math.sin(g.yaw) * d; }
  start(mode: 'ai' | 'duo', persona?: Persona, saved?: { state: ReturnType<typeof toJSON>; log: string[]; history: ReturnType<typeof toJSON>[]; stats: Game['stats'] }) {
    this.run++; this.dropCard(); this.mode = mode; if (persona) this.persona = persona; this.screen = 'play'; this.busy = false; this.sheet = null; this.sel = this.focus = this.inspect = -1; this.lastMove = null;
    this.state = saved ? fromJSON(saved.state) : newGame(); this.history = saved?.history ?? []; this.log = (saved?.log ?? []).map((l: string) => l.replace(/Penny Farthing|Baron Ashlar|Madame Zugzwang/g, this.persona.name)); // saves from before the rivals were renamed
    this.stats = saved?.stats ?? { rent: [0, 0], taken: [0, 0] }; this.shown = [...this.state.cash];
    this.stage.orbit = false; this.stage.world.setSoft(false); this.stage.sync(this.state); this.resetView(); play('place');
    if (!saved && !store.get('seen', false)) { store.set('seen', true); this.sheet = 'help'; }
    this.begin();
  }
  /** The town always sits in the same late sun. All that changes with the rounds is how much Chance cards are worth. */
  private stakes() { const k = stakes(this.state!.round); if (k > stakes(this.state!.round - 1) && this.state!.turn === 0) this.toast(`Round ${this.state!.round}. Chance cards now count ${['', '', 'double', 'triple'][k] ?? `${k} times`}.`, 3.4); }
  /** Frames the whole board. With `keep`, only the zoom limits are refreshed and the player's own view is left alone. */
  private moved = false;
  resetView(keep = false) {
    const w = innerWidth, h = innerHeight, small = w < 720, flat = h <= 560 && !small, side = w > 1140 ? 268 : small ? 5 : 80;
    // Leave room for the panels that are actually on screen at this size.
    const r = small ? { l: side, r: w - side, t: 142, b: h - 192 } : flat ? { l: 200, r: w - 200, t: 8, b: h - 62 } : { l: side, r: w - side, t: 142, b: h - 108 };
    const f = this.stage.world.fit(small ? 0.07 : 0.24, small ? 0.98 : 0.92, r); Object.assign(this.stage.world.home, { dist: f.dist, x: f.x, z: f.z });
    if (!keep) { Object.assign(this.stage.world.goal, f); this.moved = false; }
  }
  /** A save from an older build or a half-written one is dropped, never half-loaded. */
  private readSave(): any {
    const g = store.get<any>('save6', null); if (!g) return null;
    const fits = (j: any) => j && [j.board, j.owner, j.level].every((a) => Array.isArray(a) && a.length === SQUARES && a.every(Number.isInteger)) && Array.isArray(j.cash) && j.cash.length === 2 && j.cash.every(Number.isFinite) && j.round >= 1 && Number.isFinite(j.debt) && Number.isFinite(j.quiet) && (j.turn === 0 || j.turn === 1) && (j.phase === 'move' || j.phase === 'deal' || j.phase === 'card' || (j.phase === 'debt' && j.debt > 0)) && [j.due, j.debtTo, j.dueTo, j.seed, j.drawn].every(Number.isFinite) && Number.isInteger(j.landed) && j.owner.every((o: number, i: number) => o === -1 || isLot(i)) && j.board.includes(KING) && j.board.includes(-KING);
    if ((g.mode === 'duo' || PERSONAS.some((p) => p.id === g.persona)) && fits(g.state) && Array.isArray(g.history) && g.history.every(fits) && Array.isArray(g.log) && g.stats?.rent?.length === 2 && g.stats?.taken?.length === 2) return g;
    store.set('save6', null); return null;
  }
  save() { const s = this.state; if (!s || s.result) store.set('save6', null); else store.set('save6', { mode: this.mode, persona: this.persona.id, state: toJSON(s), log: this.log.slice(0, 40), history: this.history.slice(-8), stats: this.stats }); }

  // ------------------------------------------------------------ turns
  private begin() {
    const s = this.state!; this.sel = this.focus = -1; this.promo = null;
    if (!s.result && s.phase === 'move' && !legalMoves(s).length) startTurn(s); // a save from before stalemate was a draw
    if (s.result) { this.finish(); return; }
    if (this.human(s.turn)) {
      this.busy = false;
      if (s.phase === 'move') { const j = toJSON(s); if (JSON.stringify(this.history.at(-1)) !== JSON.stringify(j)) this.history.push(j); if (inCheck(s, s.turn)) play('check'); }
      this.save(); if (s.phase === 'debt') this.openSales(); if (s.phase === 'card') { void this.doCard(); return; } if (s.phase === 'deal') { if (!legalDeals(s).length) { void this.endTurn(); return; } this.openDeals(); } this.draw();
    } else { this.busy = true; this.save(); this.draw(); void this.rival(); }
  }
  /** Starts the thinking off the main thread. After two failures the page does it itself, in short bursts. */
  private hire() {
    this.worker = null; this.ready = false; if (this.lost >= 2) return;
    try {
      const w = new Worker(new URL('./engine/ai.worker.ts', import.meta.url), { type: 'module' }); this.worker = w;
      w.onmessage = (e) => { if (e.data.ready) { if (this.worker === w) this.ready = true; return; } const f = this.waiting.get(e.data.id); this.waiting.delete(e.data.id); f?.(e.data.turn); };
      w.onerror = () => { if (this.worker === w) this.fire(); };
    } catch { this.lost = 2; }
  }
  private fire() { this.worker?.terminate(); this.lost++; this.hire(); for (const [id, f] of [...this.waiting]) { this.waiting.delete(id); f(null); } }
  /**
   * Asks the worker for a turn. Phones can kill a worker in a background tab without a word, so it gets little longer than
   * it needs before being replaced, and the page answers that turn itself, briefly enough not to be felt.
   */
  private think(s: State): Promise<Turn> {
    const here = () => { try { return chooseTurn(s, { ...this.persona, time: Math.min(this.persona.time, 120) }); } catch (e) { console.warn(e); return anyTurn(s); } };
    return new Promise((done) => {
      if (!this.worker || !this.ready) { setTimeout(() => done(here()), 30); return; }
      const id = ++this.ask, late = setTimeout(() => { if (this.waiting.has(id)) this.fire(); }, this.persona.time + 600);
      this.waiting.set(id, (t) => { clearTimeout(late); if (t) this.lost = 0; done(t ?? here()); }); this.worker.postMessage({ id, state: toJSON(s), persona: this.persona.id });
    });
  }
  /** The rival's whole turn. Each card and each bill is a fresh decision, so it thinks again after them. */
  private async rival() {
    const run = this.run, s = this.state!, side = s.turn, gone = () => run !== this.run;
    while (!s.result && s.turn === side) {
      if (s.phase === 'card') { await this.doCard(); if (gone()) return; continue; }
      const debt = s.phase === 'debt', [t] = await Promise.all([this.think(clone(s)), this.stage.wait(0.3)]); if (gone()) return;
      if (!t.move && s.phase === 'move') t.move = anyTurn(s).move; if (t.move) { await this.doMove(t.move); if (gone()) return; }
      for (const x of t.sales) {
        if (s.result) break;
        this.stage.mark([[x.at, 'deal']]); await this.stage.wait(0.1); if (gone()) return;
        await this.doSale(x); if (gone()) return;
      }
      if (debt || s.phase !== 'deal' || s.result) { this.draw(); continue; }
      for (const d of t.deals) {
        await this.doDeal(d); if (gone()) return;
      }
      await this.endTurn(); return;
    }
    this.begin();
  }
  /** Turns over the top Chance card. Nothing before it can be taken back, or a bad card could be dodged. A person taps to accept it; the rival's is shown for a moment. */
  async doCard() {
    const s = this.state!, me = s.turn, run = this.run, { card, money, at } = cardEffect(s); this.busy = true; this.history = []; this.clearTags(); this.stage.mark([[s.landed, 'deal']]); this.draw();
    const times = stakes(s.round), good = money[0] > 0 || (money[0] === 0 && card.do.kind === 'gift');
    document.querySelector('.moment')?.remove(); this.dropCard(); const el = document.createElement('div'); el.className = 'chance'; const both = card.do.kind === 'rates' || card.do.kind === 'land';
    const none = at < 0 && card.do.kind === 'gift' ? 'You have nothing that can be built up.' : at < 0 && card.do.kind === 'storm' ? 'No building to damage.' : '';
    el.innerHTML = `<div class="flip"><div class="back"><i>?</i></div><article class="${good ? 'good' : 'bad'}"><header>Chance${times > 1 ? `<span>×${times}</span>` : ''}</header><h3>${card.title}</h3><p>${cardText(card, times)}</p><strong class="num">${money[0] ? `${money[0] > 0 ? '+' : '−'}${$(Math.abs(money[0]))}` : at >= 0 ? squareName(at) : card.do.kind === 'gift' || card.do.kind === 'storm' ? '' : '$0'}</strong><footer>${none || (both ? `${this.name(other(me))} ${this.name(other(me)) === 'You' ? 'pay' : 'pays'} ${$(-money[1])}` : this.human(me) && this.mode === 'ai' ? '&nbsp;' : `Drawn by ${this.name(me)}`)}</footer></article></div>`;
    document.body.append(el); this.stage.chanceAt(s.landed); play('card'); this.say(`Chance. ${card.title}. ${cardText(card, times)}`);
    if (this.human(me)) { this.save(); await this.stage.wait(0.8); if (run === this.run) { this.busy = false; this.draw(); } return; }
    await this.stage.wait(1.9); if (run === this.run) await this.takeCard();
  }
  private dropCard() { document.querySelectorAll('.chance').forEach((e) => { if (e.classList.contains('out')) return; e.classList.add('out'); setTimeout(() => e.remove(), 260); }); }
  /** Does what the card says. */
  private async takeCard() {
    const s = this.state!, me = s.turn, foe = other(me), run = this.run, spot = s.landed, times = stakes(s.round), kind = cardEffect(s).card.do.kind; this.busy = true; this.dropCard();
    const { card, money, at } = drawCard(s), [a, b] = money, big = (side: Side, n: number) => { if (n) this.float(side === me ? spot : kingSquare(s, side), `${n > 0 ? '+' : '−'}${$(Math.abs(n))}`, n < 0); };
    this.log.unshift(`<b>${this.name(me)}</b> drew ${card.title}${a ? `, ${a > 0 ? '+' : '−'}${$(Math.abs(a))}` : at >= 0 ? ` on ${squareName(at)}` : ''}`);
    big(me, a); big(foe, b); play(a > 0 ? 'coin' : at >= 0 ? 'build' : 'pay'); this.draw();
    if (kind === 'rival' || kind === 'claim') this.stage.pay(a > 0 ? kingSquare(s, foe) : spot, a > 0 ? me : foe, 4 + (Math.abs(a) / times) / 30);
    if (at >= 0) { this.stage.syncLots(s); this.stage.built(at); this.stage.mark([[at, 'deal']]); }
    await this.stage.wait(this.human(me) ? (at >= 0 ? 1.3 : 0.8) : 0.5); if (run !== this.run) return;
    if (!this.human(me)) return;
    if (s.result) { this.begin(); return; }
    if (s.phase === 'debt') { this.busy = false; this.save(); this.openSales(); this.draw(); return; }
    await this.settled();
  }
  async doMove(m: Move) {
    const s = this.state!, me = s.turn, p = s.board[m.from], run = this.run; this.busy = true; this.sel = -1; this.inspect = -1;
    const before = s.owner[m.to], r = makeMove(s, m); this.lastMove = m; this.clearTags(); this.stage.mark([]); this.draw();
    if (r.captured) this.stats.taken[me]++; this.stats.rent[other(me)] += r.rent - s.debt;
    this.log.unshift(r.rook ? `<b>${this.name(me)}</b> castled ${m.to > m.from ? 'king' : 'queen'} side` : `<b>${this.name(me)}</b> ${r.captured ? `took a ${PIECE_NAME[Math.abs(r.captured)].toLowerCase()} on` : `${PIECE_NAME[Math.abs(p)].toLowerCase()} to`} ${squareName(m.to)}${r.victim !== m.to ? ' en passant' : ''}${r.prize ? `, +${$(r.prize)}` : ''}${r.rent ? `, ${s.debt ? 'owes' : 'paid'} ${$(r.rent)} rent` : ''}${r.promoted ? `, now a ${PIECE_NAME[Math.abs(s.board[m.to])].toLowerCase()}` : ''}`);
    await Promise.all([this.stage.move(m.from, m.to, s.board[m.to], () => play(r.captured ? 'capture' : 'place'), r.victim), r.rook && this.stage.move(r.rook[0], r.rook[1], 0, () => {})]);
    if (run !== this.run) return;
    if (r.prize) { this.float(m.to, `+${$(r.prize)}`); play('coin'); this.draw(); if (r.rent) await this.stage.wait(0.7); if (run !== this.run) return; }
    if (r.rent) {
      this.card(`<div class="due p${before}"><header>Rent due</header><p><b>${this.name(me)}</b> landed on <b>${this.mine(before as Side)}</b> ${s.level[m.to] ? LEVEL_NAME[s.level[m.to]].toLowerCase() : 'land'}, ${squareName(m.to)}</p><strong class="num">${$(r.rent)}</strong><p class="to">${s.debt ? `${$(r.rent - s.debt)} paid, ${$(s.debt)} still owed` : `paid to ${this.name(before as Side) === 'You' ? 'you' : this.name(before as Side)}`}</p></div>`, 2.1, `${this.name(me)} ${s.debt ? `${this.name(me) === 'You' ? 'owe' : 'owes'} ${this.name(before as Side) === 'You' ? 'you' : this.name(before as Side)}` : `paid ${this.name(before as Side) === 'You' ? 'you' : this.name(before as Side)}`} ${$(r.rent)} rent for landing on ${squareName(m.to)}.`);
      this.say(`${this.name(me)} ${s.debt ? 'can’t cover' : 'paid'} ${$(r.rent)} rent`); const paid = r.rent - s.debt; if (paid) { this.stage.pay(m.to, before, 4 + paid / 30); this.float(m.to, `−${$(paid)}`, true); } play(paid ? 'pay' : 'no'); this.draw(); await this.stage.wait(1);
    }
  }
  /** The building at a level, as you'd say it. */
  private a(level: number) { return ['', 'a cottage', 'townhouses', 'a mansion', 'a castle'][level]; }
  private mine(s: Side) { return this.name(s) === 'You' ? 'your' : `${this.name(s)}’s`; }
  /** A card over the board for the moments that matter: a sale, or rent changing hands. */
  private card(html: string, seconds: number, plain: string) {
    if (this.stage.flat) { this.toast(plain, seconds + 0.5); return; }
    document.querySelector('.moment')?.remove(); const el = document.createElement('div'); el.className = 'moment'; el.innerHTML = html; el.style.setProperty('--life', `${seconds}s`); document.body.append(el); setTimeout(() => el.remove(), seconds * 1000);
  }
  /** Gives something up to pay a debt. */
  async doSale(x: Sale) {
    const s = this.state!, me = s.turn, run = this.run, foe = other(me), what = x.kind === 'building' ? LEVEL_NAME[s.level[x.at]].toLowerCase() : x.kind === 'piece' ? PIECE_NAME[Math.abs(s.board[x.at])].toLowerCase() : 'square', owed = s.debt;
    this.busy = true; this.focus = -1; this.clearTags(); this.stage.mark([]); const to = s.debtTo, rent = to === foe && s.landed >= 0 && !isChance(s.landed); makeSale(s, x); const paid = owed - s.debt; if (rent) this.stats.rent[foe] += paid;
    const text = x.kind === 'square' ? `gave up ${squareName(x.at)}, ${DISTRICTS[districtOf[x.at]].name}, for ${$(x.gain)}` : `sold the ${what} on ${squareName(x.at)} for ${$(x.gain)}`;
    this.log.unshift(`<b>${this.name(me)}</b> ${text}`); this.say(`${this.name(me)} ${text}`); this.float(x.at, `+${$(x.gain)}`); play('pay'); this.draw();
    if (x.kind === 'piece') void this.stage.leave(x.at); else this.stage.syncLots(s);
    if (to === foe) this.stage.pay(x.at, foe, 3 + paid / 40); await this.stage.wait(this.human(me) ? 0.7 : 0.35);
    if (run !== this.run || !this.human(me)) return;
    if (s.result) { this.begin(); return; }
    if (s.phase === 'debt') { this.busy = false; this.save(); this.openSales(); this.draw(); return; }
    this.toast('Paid in full.'); if (s.landed < 0) { this.begin(); return; } await this.settled();
  }
  /** One purchase or building. The turn stays open afterwards. */
  async doDeal(d: Deal) {
    const s = this.state!, me = s.turn, run = this.run, lot = DISTRICTS[districtOf[d.at]], before = setOwner(s, lot.id), levelTo = s.level[d.at] + 1;
    this.busy = true; this.focus = -1; this.inspect = -1; this.clearTags(); this.stage.mark([]); makeDeal(s, d);
    const text = d.kind === 'buy' ? `bought ${squareName(d.at)}, ${lot.name}` : `built ${this.a(levelTo)} on ${squareName(d.at)}`;
    this.log.unshift(`<b>${this.name(me)}</b> ${text}`); this.say(`${this.name(me)} ${text}`); this.float(d.at, `−${$(d.cost)}`, true);
    play((d.kind === 'build' ? (levelTo === TOP ? 'landmark' : 'build') : 'buy') as Sound); this.draw(); this.stage.syncLots(s);
    if (d.kind === 'build') { this.stage.built(d.at); await this.stage.wait(this.human(me) ? 1.3 : 0.3); }
    else {
      this.card(`<div class="sold p${me}"><header class="${pale(lot.id)}" style="background:${lot.color}"><h3>${lot.name}</h3><span>${squareName(d.at)}</span></header><dl><dt>Rent to land here</dt><dd>${$(rentFor(s, d.at, other(me)))}</dd><dt>Squares of this colour</dt><dd>${lotsHeld(s, lot.id, me)} of ${lot.lots.length}</dd></dl><i>Sold</i><footer>${this.name(me) === 'You' ? 'Yours' : `${this.name(me)}’s`} to keep, unless a debt forces a sale</footer></div>`, 2, `${this.name(me)} bought ${squareName(d.at)}, ${lot.name}. ${lotsHeld(s, lot.id, me)} of ${lot.lots.length} of this colour.`);
      void this.stage.claimed(d.at, me); await this.stage.wait(this.human(me) ? 1.05 : 0.5);
    }
    if (run !== this.run) return;
    if (setOwner(s, lot.id) !== before) { this.toast(`${this.name(me)} ${this.name(me) === 'You' ? 'own' : 'owns'} all of ${lot.name}, and can now build it up evenly to castles.`, 4); this.stage.mark(lot.lots.map((l) => [l, 'deal'] as [number, Mark])); play('coin'); await this.stage.wait(this.human(me) ? 1 : 0.5); if (run !== this.run) return; this.stage.mark([]); }
    if (!this.human(me)) return;
    if (!legalDeals(s).length) { await this.stage.wait(0.25); if (run === this.run) await this.endTurn(); return; }
    this.busy = false; this.save(); this.openDeals(d.at); this.draw();
  }
  async endTurn() {
    const s = this.state!, run = this.run; this.busy = true; this.focus = -1; this.inspect = -1; this.clearTags(); this.stage.mark([]); endTurn(s); this.draw();
    await this.stage.wait(0.2); if (run !== this.run) return;
    this.stakes(); this.begin();
  }
  private finish() {
    const r = this.state!.result!; this.busy = true; this.save();
    const youWin = this.mode === 'duo' ? r.winner >= 0 : r.winner === 0; const w = store.get<Record<string, number>>('wins', {});
    if (this.mode === 'ai' && youWin) { w[this.persona.id] = (w[this.persona.id] ?? 0) + 1; store.set('wins', w); }
    this.clearTags(); this.stage.mark(r.by === 'checkmate' ? [[kingSquare(this.state!, other(r.winner as Side)), 'check']] : []);
    this.draw(); play(youWin ? 'win' : r.winner < 0 ? 'check' : 'lose'); if (r.winner >= 0) this.stage.fireworks(r.winner);
    const run = this.run; void this.stage.wait(1.5).then(() => { if (run !== this.run) return; this.screen = 'over'; this.draw(); Object.assign(this.stage.world.goal, { pitch: 0.62, yaw: this.stage.world.goal.yaw + 0.25 }); this.moved = false; if (innerWidth > 900) this.stage.world.goal.x = 2.4; });
  }
  undo() {
    if (!this.state || this.screen === 'title') return; const s = this.state;
    if (this.busy && !s.result) return;
    if (s.phase === 'move') { if (this.history.length < 2) return; this.history.pop(); }
    const j = this.history.at(-1); if (!j) return;
    this.run++; document.querySelector('.moment')?.remove(); this.dropCard(); this.screen = 'play'; this.sheet = null; this.state = fromJSON(j); this.shown = [...this.state.cash]; this.lastMove = null; this.log.unshift('Move taken back'); this.stage.sync(this.state); if (!this.moved) this.resetView(); play('tick'); this.begin();
  }

  // ------------------------------------------------------------ input
  /** Turns the view, slides it, zooms it. The flat board stays put. */
  private zoom = (f: number, x: number, y: number) => { if (this.screen !== 'play') return; this.moved = true; this.stage.world.zoom(f, x, y); };
  private bindBoard(c: HTMLElement) {
    const zoom = this.zoom, pts = new Map<number, { x: number; y: number }>(); let moved = 0, downSq = -1, pinch = 0, dragPiece = false, sliding = false, multi = false, mid = { x: 0, y: 0 };
    const slide = (dx: number, dy: number) => { const g = this.stage.world.goal, k = (2 * g.dist * Math.tan((this.stage.world.camera.fov * Math.PI) / 360)) / innerHeight, c = Math.cos(g.yaw), s = Math.sin(g.yaw), f = dy / Math.max(0.4, Math.sin(g.pitch)); g.x -= (dx * c + f * s) * k; g.z -= (f * c - dx * s) * k; this.moved = true; this.stage.world.settle(); };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    const at = (e: PointerEvent) => this.stage.pick(e.clientX, e.clientY, this.sel >= 0 ? (s) => this.targets().some((t) => t.to === s) : undefined);
    c.addEventListener('pointerdown', (e) => { unlockAudio(); c.setPointerCapture(e.pointerId); if (e.isPrimary) pts.clear(); /* a first finger means any other on record was lifted unseen */ pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); sliding = e.button > 0 || e.shiftKey; if (pts.size === 1) multi = false; if (sliding) { moved = 99; dragPiece = false; } else if (pts.size === 1) { moved = 0; downSq = this.stage.pick(e.clientX, e.clientY); dragPiece = this.canPick(downSq); } else { moved = 99; multi = true; if (dragPiece) { dragPiece = false; this.stage.setLift(this.sel); } } pinch = 0; });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse') this.over(at(e)); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
      const g = this.stage.world.goal;
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), q = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (pinch && this.screen !== 'title') { slide(q.x - mid.x, q.y - mid.y); } mid = q; if (pinch && d > 1) zoom(pinch / d, q.x, q.y); pinch = d; return; }
      // After a pinch the finger still down does nothing, so the board doesn't lurch as the hand lifts.
      if (multi) return;
      if (sliding) { if (this.screen !== 'title') slide(dx, dy); return; }
      if (dragPiece) { if (moved > 10) { if (this.sel !== downSq) this.choose(downSq); this.stage.drag(e.clientX, e.clientY); this.over(at(e)); c.style.cursor = 'grabbing'; } return; }
      if (moved > 8 && this.screen !== 'title') { this.moved = true; g.yaw -= dx * 0.0055; g.pitch = Math.min(1.45, Math.max(0.25, g.pitch + dy * 0.0045)); }
    });
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return; c.style.cursor = '';
      pinch = 0; if (e.type !== 'pointerup' || multi) { if (dragPiece) this.stage.setLift(this.sel); return; }
      const s = at(e);
      if (moved < 10) this.click(s); else if (dragPiece && this.sel >= 0 && s !== downSq) this.click(s, true); else if (dragPiece) this.stage.setLift(this.sel);
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
    c.addEventListener('pointerleave', () => this.over(-1));
  }
  private bind() {
    const zoom = this.zoom;
    // One handler for the whole page: over a panel the wheel still zooms the board, and a trackpad pinch never zooms the page itself.
    addEventListener('wheel', (e) => {
      if ((e.target as HTMLElement).closest?.('.sheet, .title, .side') && !e.ctrlKey) return; e.preventDefault(); if (this.sheet) return;
      const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1); zoom(Math.exp(e.ctrlKey ? Math.max(-25, Math.min(25, d)) * 0.011 : Math.max(-140, Math.min(140, d)) * 0.0017), e.clientX, e.clientY);
    }, { passive: false });
    // Safari reports trackpad pinches as gestures.
    let scale = 1; const touch = matchMedia('(pointer: coarse)').matches;
    for (const k of ['gesturestart', 'gesturechange', 'gestureend']) addEventListener(k, (e) => { e.preventDefault(); const g = e as unknown as { scale: number; clientX: number; clientY: number }; if (k === 'gesturestart') scale = 1; else if (!touch && !this.sheet && g.scale > 0) { zoom(scale / g.scale, g.clientX, g.clientY); scale = g.scale; } }, { passive: false });
    addEventListener('pointerdown', () => unlockAudio());
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) { if (e.key === 'z') this.undo(); return; }
      const k = e.key.toLowerCase();
      if (k === 'escape') { if (this.sheet) { this.sheet = null; this.draw(); } else { this.promo = null; this.sel = -1; this.inspect = -1; this.draw(); } }
      else if (this.sheet || this.screen !== 'play') return;
      else if (k === 'u') this.undo(); else if (k === 'c') this.resetView();
      else if (k === 'e' && !this.busy && this.state?.phase === 'deal') void this.endTurn();
      else if (k === 'b' && !this.busy) this.confirm();
      else if (k === '+' || k === '=') zoom(0.8, innerWidth / 2, innerHeight / 2); else if (k === '-' || k === '_') zoom(1.25, innerWidth / 2, innerHeight / 2);
      else if (k === 'arrowleft' || k === 'arrowright') { this.moved = true; this.stage.world.goal.yaw += k === 'arrowleft' ? -0.2 : 0.2; }
    });
    this.ui.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b && !(b as HTMLButtonElement).disabled) { unlockAudio(); this.act(b.dataset.a!, b.dataset.v ?? ''); } else if ((e.target as HTMLElement).classList.contains('veil') && this.sheet) { this.sheet = null; this.draw(); } });
    this.ui.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.ledger [data-v]'); if (b) this.stage.mark(DISTRICTS[+b.dataset.v!].lots.map((l) => [l, 'pick'] as [number, Mark])); });
    this.ui.addEventListener('pointerout', (e) => { if ((e.target as HTMLElement).closest('.ledger')) this.marks(); });
    addEventListener('unhandledrejection', (e) => this.rescue(e.reason));
    let wide = innerWidth > innerHeight;
    addEventListener('resize', () => { const turned = innerWidth > innerHeight !== wide; wide = innerWidth > innerHeight; if (this.screen === 'play') this.resetView(this.moved && !turned); this.draw(); });
  }
  private canPick(s: number) { const st = this.state; return !!st && this.screen === 'play' && !this.busy && st.phase === 'move' && s >= 0 && st.board[s] !== 0 && sideOf(st.board[s]) === st.turn; }
  private over(s: number) {
    if (s === this.hoverSq) return; this.hoverSq = s; const pickable = this.canPick(s), target = this.sel >= 0 && this.targets().some((t) => t.to === s && !t.blocked);
    this.stage.setHover(pickable ? s : -1); const deal = !this.busy && !!this.state && (this.deals().some((d) => d.at === s) || this.sales().some((d) => d.at === s));
    this.stage.world.canvas.style.cursor = pickable || target || deal ? 'pointer' : '';
    if (this.screen === 'play') this.drawDeed();
  }
  private targets() { return this.sel >= 0 && this.state ? movesFrom(this.state, this.sel) : []; }
  private deals() { const s = this.state!; return s.phase === 'deal' ? possibleDeals(s).filter((d) => d.kind === 'buy' || canAfford(s, d)) : []; }
  private sales() { const s = this.state!; return s.phase === 'debt' ? possibleSales(s) : []; }
  private choose(s: number) { this.sel = s; this.inspect = -1; this.stage.setLift(s); play('lift'); this.draw(); }
  private dare = -1;
  private promo: Move | null = null;
  private click(s: number, drag = false) {
    this.promo = null;
    const st = this.state; if (!st || this.screen !== 'play' || this.busy) { if (this.screen === 'play' && s >= 0) { this.inspect = this.inspect === s ? -1 : s; this.drawDeed(); } return; }
    if (st.phase === 'move') {
      const t = this.targets().find((q) => q.to === s);
      if (t && !t.blocked) {
        // One slip shouldn't end the game: a move that can't be paid for has to be made twice.
        if (t.toll === 'ruin' && this.dare !== s) { this.dare = s; this.stage.setLift(this.sel); play('no'); this.toast(`The rent there is ${$(t.rent)}. Even selling everything you couldn’t pay it, and you’d be bankrupt. Tap again to go anyway.`, 5); return; }
        this.dare = -1; const m = { from: this.sel, to: s };
        if (Math.abs(st.board[m.from]) === PAWN && (row(s) === 0 || row(s) === N - 1)) { this.promo = m; this.stage.setLift(this.sel); this.draw(); return; }
        void this.playerMove(m); return;
      }
      if (t) { play('no'); this.stage.setLift(this.sel); this.toast(inCheck(st, st.turn) ? 'That leaves your king in check.' : 'That would expose your king.'); return; }
      this.dare = -1;
      if (this.canPick(s) && s !== this.sel) { this.choose(s); return; }
      if (drag) { this.stage.setLift(this.sel); return; }
      if (this.sel < 0 && isChance(s) && !st.board[s]) this.toast('Chance: land here to draw a card.');
      this.sel = -1; this.stage.setLift(-1); this.inspect = s === this.inspect || s < 0 || !isLot(s) ? -1 : s; this.draw(); return;
    }
    if (st.phase === 'card') return;
    if (st.phase === 'debt') { if (this.sales().some((d) => d.at === s)) { this.focus = s; play('tick'); this.draw(); } else { const w = this.whyKeep(s); if (w) { play('no'); this.toast(w, 3.4); } } return; }
    if (this.deals().some((d) => d.at === s)) { this.focus = s; play('tick'); this.draw(); return; }
    const why = this.whyNot(s); if (why) { play('no'); this.toast(why, 3.4); }
    this.inspect = s === this.inspect || s < 0 || !isLot(s) ? -1 : s; this.draw();
  }
  /** Plain reason the chosen piece can't move. */
  private whyStuck(reach: number): string {
    const s = this.state!, king = Math.abs(s.board[this.sel]) === KING, check = inCheck(s, s.turn);
    if (!reach) return 'It’s boxed in and can’t move yet.'; if (king) return 'Every square it could reach is under attack.';
    return check ? 'You’re in check, and it can’t stop that.' : 'It has to stay: it’s shielding your king.';
  }
  /** Plain reason something can't be sold right now. */
  private whyKeep(at: number): string {
    const s = this.state!, me = s.turn, list = this.sales(), p = at < 0 ? 0 : s.board[at]; if (at < 0) return '';
    if (s.owner[at] === me) return s.level[at] ? 'Buildings in a full set come down evenly. Sell from the tallest first.' : 'Sell the buildings in this set before its land.';
    if (p && sideOf(p) === me) return list.some((x) => x.kind !== 'piece') ? 'Pieces can only be sold once you have no squares left.' : Math.abs(p) === KING ? 'The king can’t be sold.' : 'That piece is shielding your king.';
    return 'That isn’t yours to sell.';
  }
  /** Plain reason a square can't be bought or built on right now, for the side to move. */
  private whyNot(at: number): string {
    const s = this.state!, me = s.turn, sqn = squareName(at); if (at < 0) return '';
    if (at !== s.landed && s.board[at] && sideOf(s.board[at]) === me && s.owner[at] !== me) return 'You’ve already moved. End your turn when you’re done.';
    if (isChance(at)) return at === s.landed ? '' : 'Chance squares can’t be bought. Land on one to draw a card.';
    if (!isLot(at)) return `${sqn} is a plain square. Only coloured squares are for sale.`;
    const D = DISTRICTS[districtOf[at]], o = s.owner[at];
    if (o < 0) return at !== s.landed ? `To buy ${sqn}, land a piece on it.` : priceOf(at) > s.cash[me] ? `${sqn} costs ${$(priceOf(at))}. You have ${$(s.cash[me])}.` : '';
    if (o !== me) return `${this.name(o as Side)} ${this.name(o as Side) === 'You' ? 'own' : 'owns'} ${sqn}, so it can’t be bought.`;
    const block = buildBlock(s, at, me);
    if (block === 'max') return `${sqn} is fully built.`;
    if (block === 'set') return `To build here you need all ${D.lots.length} ${D.name} squares. You own ${lotsHeld(s, D.id, me)}.`;
    if (block === 'even') { const low = D.lots.filter((l) => s.level[l] < s.level[at]).map(squareName); return `Build evenly: ${low.join(' and ')} ${low.length > 1 ? 'need' : 'needs'} ${this.a(s.level[at])} first.`; }
    const cost = buildCost(at, s.level[at] + 1); return cost > s.cash[me] ? `Building on ${sqn} costs ${$(cost)}. You have ${$(s.cash[me])}.` : '';
  }
  private async playerMove(m: Move) {
    const run = this.run; await this.doMove(m); if (run !== this.run) return;
    const s = this.state!;
    if (s.result) { this.begin(); return; }
    if (s.phase === 'card') { await this.doCard(); return; }
    if (s.phase === 'debt') { this.busy = false; this.save(); this.openSales(); this.draw(); return; }
    await this.settled();
  }
  /** The move is paid for: offer what can be bought or built. */
  private async settled() {
    const s = this.state!, at = s.landed;
    // Nothing affordable to do: say why, then pass the turn.
    if (!legalDeals(s).length) { if (isLot(at) || s.round <= 3) this.toast(this.whyNot(at), 3.4); await this.endTurn(); return; }
    this.busy = false; this.openDeals(); this.draw();
  }
  /** Offers the square just landed on or just built on. Anything else waits to be picked on the board. */
  private openDeals(just = this.state!.landed) { this.focus = this.deals().find((d) => d.at === just)?.at ?? -1; }
  private openSales() { this.focus = this.sales()[0]?.at ?? -1; }
  private confirm() { const s = this.state!; if (s.phase === 'card') { if (!this.busy) void this.takeCard(); return; } if (s.phase === 'debt') { const x = this.sales().find((q) => q.at === this.focus); if (x) void this.doSale(x); return; } if (s.phase !== 'deal') return; const d = this.deals().find((q) => q.at === this.focus); if (d && canAfford(s, d)) void this.doDeal(d); }
  private act(a: string, v: string) {
    if (a !== 'confirm') play('tick');
    if (a === 'new') this.start('ai', PERSONAS[+v]); else if (a === 'duo') this.start('duo');
    else if (a === 'continue') { const g = this.readSave(); if (g) this.start(g.mode, PERSONAS.find((p) => p.id === g.persona), g); }
    else if (a === 'again') this.start(this.mode, this.persona); else if (a === 'title') this.title();
    else if (a === 'sheet') { this.sheet = v || null; this.draw(); } else if (a === 'undo') this.undo(); else if (a === 'cam') this.resetView();
    else if (a === 'ledger') { this.ledger = !this.ledger; this.draw(); }
    else if (a === 'promo') { const m = this.promo; this.promo = null; if (m && !this.busy) void this.playerMove({ ...m, promo: +v }); }
    else if (a === 'confirm') this.confirm(); else if (a === 'end' && !this.busy) void this.endTurn();
    else if (a === 'opt') { const [k, x] = v.split('='); const o = this.opts as Record<string, unknown>; if (k !== 'view') o[k] = x === 'true' ? true : x === 'false' ? false : x; store.set('opts', o); if (k === 'sfx') setSfx(this.opts.sfx); if (k === 'music') setMusic(this.opts.music); if (k === 'view') { void this.setView(x as Look); return; } if (k === 'quality') this.stage.world.setQuality(this.opts.quality); this.draw(); }
  }

  // ------------------------------------------------------------ board markers
  private clearTags() { for (const t of this.tags) if (!t.el.classList.contains('float')) t.el.remove(); this.tags = this.tags.filter((t) => t.el.classList.contains('float')); }
  private tag(s: number, text: string, cls: string) { const el = document.createElement('div'); el.className = `tag ${cls}`; el.textContent = text; this.tagBox.append(el); this.tags.push({ el, s, k: 0, float: false }); }
  private float(s: number, text: string, neg = false) { const el = document.createElement('div'); el.className = 'tag float' + (neg ? ' neg' : ''); el.textContent = text; this.tagBox.append(el); const t: Tag = { el, s, k: 0, float: true }; this.tags.push(t); void this.stage.tween(1.5, (k) => { t.k = k; el.style.opacity = String(Math.min(1, (1 - k) * 2.5)); }).then(() => { el.remove(); this.tags = this.tags.filter((q) => q !== t); }); }
  private placeTags() {
    if (this.screen === 'title') this.aimTitle();
    const put: [number, number, number][] = [];
    for (const t of this.tags) {
      const [px, py] = t.float ? this.stage.floatAt(t.s, t.k) : this.stage.labelAt(t.s, t.el.classList.contains('add')), half = (t.w ??= t.el.offsetWidth) / 2 + (this.stage.flat ? 2 : 14), x = Math.max(half, Math.min(innerWidth - half, px)); let y = py;
      // Neighbouring tags step down instead of covering each other.
      if (!t.float && !this.stage.flat) { for (const [a, b, w] of put) if (Math.abs(a - x) < w + half - 25 && Math.abs(b - y) < 21) y = b + 21; put.push([x, y, half]); }
      const to = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; if (to !== t.to) t.el.style.transform = t.to = to;
    }
  }
  private marks() {
    const s = this.state, m = new Map<number, Mark>(); this.clearTags();
    if (!s || this.screen !== 'play') { if (this.screen === 'title') this.stage.mark([]); return; }
    if (this.lastMove) { m.set(this.lastMove.from, 'last'); m.set(this.lastMove.to, 'last'); }
    if (!s.result && s.phase === 'move' && inCheck(s, s.turn)) m.set(kingSquare(s, s.turn), 'check');
    if (!this.busy && s.phase === 'move' && this.sel >= 0) {
      m.set(this.sel, 'pick');
      // Every square the piece may go to looks the same. Judging which is good, or dangerous, is the player's job.
      for (const t of this.targets()) {
        if (this.opts.hints && !t.blocked) m.set(t.to, 'go');
        if (t.rent && !t.blocked) this.tag(t.to, this.stage.flat ? $(t.rent) : `${$(t.rent)} rent`, 'rent');
      }
    }
    if (!this.busy && s.phase === 'deal') for (const d of this.deals()) { const f = d.at === this.focus; if (f) m.set(d.at, 'deal'); if (this.stage.flat) { if (d.kind === 'build' && !f) this.tag(d.at, '+', 'deal add'); } else this.tag(d.at, $(d.cost), `${d.kind} deal ${f ? 'focus ' : ''}${canAfford(s, d) ? '' : 'no'}`); }
    if (!this.busy && s.phase === 'debt') for (const x of this.sales()) { const f = x.at === this.focus; if (f) m.set(x.at, 'deal'); if (this.stage.flat) { if (!f) this.tag(x.at, '−', 'deal sale add'); } else this.tag(x.at, `+${$(x.gain)}`, `deal sale ${f ? 'focus' : ''}`); }
    this.stage.mark(m); this.stage.setLift(this.sel);
  }

  // ------------------------------------------------------------ interface
  toast(t: string, seconds = 2.7) { if (!t) return; this.ui.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; d.style.animationDuration = `${seconds}s`; this.ui.append(d); setTimeout(() => d.remove(), seconds * 1000); this.say(t); }
  /** Swaps in only the panels that changed, so a click doesn't rebuild the page or restart what is moving. */
  private patch(box: Element, html: string | DocumentFragment | Element) {
    let from: DocumentFragment | Element; if (typeof html === 'string') { const t = document.createElement('template'); t.innerHTML = html; from = t.content; } else from = html;
    const old = [...box.children].filter((e) => !e.classList.contains('toast')), now = [...from.children];
    if (old.length !== now.length) { for (const e of old) e.remove(); box.prepend(...now); return; }
    old.forEach((e, i) => { const n = now[i]; if ((e.id === 'deed' && n.id === 'deed') || e.isEqualNode(n)) return; if (e.className === 'side' && n.className === 'side') this.patch(e, n); else e.replaceWith(n); });
  }
  private draw() {
    const id = (document.activeElement as HTMLElement | null)?.dataset?.a, scroll = this.ui.querySelector('.sheet')?.scrollTop ?? 0;
    this.patch(this.ui, (this.screen === 'title' ? this.titleHTML() : this.playHTML()) + (this.screen === 'over' ? this.overHTML() : '') + (this.sheet === 'help' ? this.helpHTML() : this.sheet === 'menu' ? this.menuHTML() : ''));
    if (id && id !== 'sheet') this.ui.querySelector<HTMLElement>(`[data-a="${id}"]`)?.focus({ preventScroll: true });
    const sh = this.ui.querySelector('.sheet'); if (sh) sh.scrollTop = scroll;
    this.marks(); if (this.screen === 'play') this.drawDeed();
  }
  private lookButtons() { return ([['3d', '3D town'], ['2d', '2D board']] as [Look, string][]).map(([v, l]) => { const on = this.stage.flat === (v === '2d'); return `<button class="btn ${on ? 'on' : ''}" aria-pressed="${on}" data-a="opt" data-v="view=${v}">${l}</button>`; }).join(''); }
  private titleHTML() {
    const w = store.get<Record<string, number>>('wins', {}), save = this.readSave();
    return `<section class="title"><div><h1>Rook <br>& Rent</h1><p class="lede">Chess, on a town that’s for sale. Land on a coloured square and buy it. Collect a colour, build it up to castles, and charge your rival rent until they’re broke.</p>
      <div class="seg views" role="group" aria-label="Board">${this.lookButtons()}</div>
      <div class="rivals">${PERSONAS.map((p, i) => `<button class="rival" data-a="new" data-v="${i}">${PIECE_ICON[RANKS[i]]}<div><b>${p.name}</b><span>${p.blurb}</span></div><em>${w[p.id] ? `${w[p.id]} won` : p.title}</em></button>`).join('')}</div>
      <div class="row">${save ? '<button class="btn go" data-a="continue">Continue game</button>' : ''}<button class="btn" data-a="duo">Two players</button><button class="btn" data-a="sheet" data-v="help">How to play</button><button class="btn" data-a="sheet" data-v="menu">Settings</button></div></div></section>`;
  }
  private playHTML() {
    const s = this.state!;
    const player = (i: Side) => { const held = setsHeld(s, i), deeds = s.owner.filter((o) => o === i).length, bump = this.shown[i] !== s.cash[i]; this.shown[i] = s.cash[i]; return `<section class="panel player p${i} ${s.turn === i && !s.result ? 'on' : ''}"><div class="crest">${PIECE_ICON[i ? (this.mode === 'ai' ? RANKS[PERSONAS.indexOf(this.persona)] : KING) : KING]}</div><div><div class="name"><span>${this.name(i)}</span></div><div class="cash num ${bump ? 'bump' : ''}">${$(s.cash[i])}</div><div class="sub"><span>${deeds} ${deeds === 1 ? 'square' : 'squares'}</span><span class="${held ? 'sets' : ''}">${held} ${held === 1 ? 'full set' : 'full sets'}</span></div></div></section>`; };
    const ledger = `<nav class="panel ledger ${this.ledger ? 'open' : ''}" aria-label="Colour sets"><p>Own all 3 of a colour to build</p>${SETS.map((d) => { const c = setOwner(s, d.id); return `<button data-a="none" data-v="${d.id}" class="${c >= 0 ? 'full f' + c : ''}"><span class="sw" style="background:${d.color}"></span><span>${d.name}</span><span class="pips" aria-label="${this.name(0)} ${lotsHeld(s, d.id, 0)}, ${this.name(1)} ${lotsHeld(s, d.id, 1)}">${d.lots.map((l) => `<i class="${s.owner[l] >= 0 ? 'o' + s.owner[l] : ''}"></i>`).join('')}</span></button>`; }).join('')}${this.stage.flat ? `<div class="key"><span><i></i>For sale</span><span><i class="o0"></i>${this.name(0) === 'You' ? 'Yours' : this.name(0)}</span><span><i class="o1"></i>${this.name(1)}</span></div>` : ''}</nav>`;
    const look = `<button data-a="opt" data-v="view=${this.stage.flat ? '3d' : '2d'}" aria-label="${this.stage.flat ? 'Switch to the 3D town' : 'Switch to the 2D board'}" title="${this.stage.flat ? 'Switch to the 3D town' : 'Switch to the 2D board'}">${this.stage.flat ? ICON.town : ICON.flat}</button>`;
    const tools = `<div class="panel tools"><button class="only-small" data-a="ledger" aria-label="Colour sets" title="Colour sets">${ICON.book}</button><button data-a="undo" aria-label="Take back (U)" title="Take back (U)" ${this.canUndo() ? '' : 'disabled'}>${ICON.undo}</button>${this.stage.flat ? '' : `<button data-a="cam" aria-label="Reset view (C)" title="Reset view (C)">${ICON.cam}</button>`}${look}<button data-a="sheet" data-v="help" aria-label="How to play" title="How to play">${ICON.help}</button><button data-a="sheet" data-v="menu" aria-label="Menu" title="Menu">${ICON.menu}</button></div>`, dock = this.screen === 'play' ? this.dockHTML() : '';
    if (this.stage.flat) { const x = stakes(s.round); return `${player(1)}${player(0)}<div class="side"><div class="panel bar"><span>Round ${s.round}${x > 1 ? `<small>${innerWidth < 560 ? 'Cards' : 'Chance'} ×${x}</small>` : ''}</span>${tools}</div>${dock}${ledger}<aside class="panel feed">${this.log.slice(0, 40).map((l) => `<p>${l}</p>`).join('')}</aside><div id="deed"></div></div>`; }
    return `${player(0)}${player(1)}<section class="panel clock"><span>Round ${s.round}</span>${stakes(s.round) > 1 ? `<small>Chance ×${stakes(s.round)}</small>` : ''}</section>${ledger}
      ${this.log.length ? `<aside class="panel feed">${this.log.slice(0, 4).map((l) => `<p>${l}</p>`).join('')}</aside>` : ''}<div id="deed"></div>
      ${tools}${dock}`;
  }
  private canUndo() { const s = this.state!; return !this.busy && s.phase !== 'card' && (s.phase !== 'move' ? this.history.length > 0 : this.history.length > 1); }
  private dockHTML() {
    const s = this.state!, me = s.turn, foe = other(me), cash = s.cash[me];
    if (s.result) return '';
    const wrap = (h: string, al = '') => `<section class="panel dock">${al}${h}</section>`;
    if (!this.human(me)) return wrap(`<p class="hint">${this.persona.name} is ${s.phase === 'move' ? 'thinking' : s.phase === 'card' ? 'drawing a card' : s.phase === 'debt' ? `selling up to pay ${$(s.debt)}` : 'making a deal'}…</p>`);
    if (this.busy) return wrap(`<p class="hint idle">&nbsp;</p>`);
    if (s.phase === 'move') {
      const al = inCheck(s, me) ? `<div class="alert">${this.mode === 'duo' ? `${this.name(me)} is` : 'You are'} in check.</div>` : '', who = this.mode === 'duo' ? `<b>${this.name(me)} to move.</b> ` : '<b>Your move.</b> ';
      if (this.promo) return wrap(`<div class="row act promo"><div class="what grow"><b>Your pawn becomes a…</b></div>${PROMOTIONS.map((p) => `<button class="btn" data-a="promo" data-v="${p}">${PIECE_ICON[p]}${PIECE_NAME[p]}</button>`).join('')}</div>`, al);
      if (this.sel < 0) return wrap(`<p class="hint">${who}${s.round <= 2 ? 'Land on a coloured square and you can buy it.' : 'Choose a piece.'}</p>`, al);
      const t = this.targets(), ok = t.some((q) => !q.blocked);
      return wrap(`<p class="hint"><b>${PIECE_NAME[Math.abs(s.board[this.sel])]}.</b> ${ok ? 'Choose where it goes.' : this.whyStuck(t.length)}</p>`, al);
    }
    if (s.phase === 'card') {
      const { card, money, at } = cardEffect(s), n = money[0];
      return wrap(`<div class="row act"><div class="what grow" style="--d:#a67be0"><b>${card.title}</b><span>${cardText(card, stakes(s.round))}</span></div><button class="btn go" data-a="confirm">${n > 0 ? `Collect ${$(n)}` : n < 0 ? `Pay ${$(-n)}` : at >= 0 && card.do.kind === 'gift' ? 'Build it' : 'OK'}<kbd>B</kbd></button></div>`);
    }
    if (s.phase === 'debt') {
      const list = this.sales(), x = list.find((q) => q.at === this.focus), sqn = x ? squareName(x.at) : '', pieces = list[0]?.kind === 'piece';
      const name = !x ? '' : x.kind === 'building' ? `the ${LEVEL_NAME[s.level[x.at]].toLowerCase()} on ${sqn}` : x.kind === 'square' ? `${sqn}, ${DISTRICTS[districtOf[x.at]].name}` : `your ${PIECE_NAME[Math.abs(s.board[x.at])].toLowerCase()} on ${sqn}`;
      const tail = !x ? '' : x.gain >= s.debt ? ` Clears the debt${x.gain > s.debt ? ` and leaves you ${$(x.gain - s.debt)}` : ''}.` : ` You would still owe ${$(s.debt - x.gain)}.`;
      return wrap(`<div class="row act"><div class="what grow" style="--d:var(--alert)"><b>${x ? `Sell ${name}?` : 'Choose something to sell'}</b><span>${pieces ? 'No property left, so pieces have to go.' : `Tap ${this.stage.flat ? 'any − on the board' : 'any price on the board'} to sell that instead.`}${tail}</span></div><button class="btn go" data-a="confirm" ${x ? '' : 'disabled'}>Sell ${x ? `+${$(x.gain)}` : ''}<kbd>B</kbd></button></div>`, `<div class="alert">${this.mode === 'duo' ? `${this.name(me)} owes` : 'You owe'} ${s.debtTo === foe && s.landed >= 0 && !isChance(s.landed) ? `${$(s.debt)} rent` : `${s.debtTo === foe ? (this.name(foe) === 'You' ? 'you' : this.name(foe)) : 'the bank'} ${$(s.debt)}${s.landed < 0 ? ' from their card' : ''}`}</div>`);
    }
    const all = this.deals(), d = all.find((q) => q.at === this.focus), short = !!d && !canAfford(s, d); let what: string, go = '';
    if (d) {
      const D = DISTRICTS[districtOf[d.at]], sqn = squareName(d.at), t = clone(s), lvl = s.level[d.at]; if (d.kind === 'build') t.level[d.at]++; else t.owner[d.at] = me;
      const have = lotsHeld(t, D.id, me), rent = $(rentFor(t, d.at, foe));
      const head = d.kind === 'buy' ? `Buy ${sqn}, ${D.name}?` : `Build ${this.a(lvl + 1)} on ${sqn}?`;
      const sub = short ? `It costs ${$(d.cost)}. You have ${$(cash)}.` : d.kind === 'build' ? `Rent there goes from ${$(rentOf(s, d.at))} to ${rent}.` : `Your rival pays ${rent} to land here. ${have === D.lots.length ? 'Completes the set, so you can build.' : `${have} of the ${D.lots.length} you need to build.`}`;
      what = `<div class="what grow" style="--d:${D.color}"><b>${head}</b><span>${sub}</span></div>`; go = `<button class="btn go" data-a="confirm" ${short ? 'disabled' : ''}>${d.kind === 'build' ? 'Build' : 'Buy'} ${$(d.cost)}<kbd>B</kbd></button>`;
    } else what = `<div class="what grow"><b>Build, or end your turn</b><span>${this.whyNot(s.landed)} ${this.stage.flat ? 'Tap a +' : 'Tap a house price'} to build there.</span></div>`;
    return wrap(`<div class="row act">${what}${go}<button class="btn ${go && !short ? '' : 'go'}" data-a="end">End turn<kbd>E</kbd></button></div>`);
  }
  private drawDeed() {
    const box = this.ui.querySelector('#deed'); if (!box || !this.state) return; const s = this.state, touch = matchMedia('(hover: none)').matches;
    const at = this.inspect >= 0 ? this.inspect : this.stage.flat ? -1 : !touch && this.hoverSq >= 0 && isLot(this.hoverSq) ? this.hoverSq : this.focus >= 0 && !this.busy && isLot(this.focus) ? this.focus : -1;
    if (at < 0 || this.screen !== 'play') { if (box.firstChild) box.innerHTML = ''; return; }
    const D = DISTRICTS[districtOf[at]], o = s.owner[at], full = setOwner(s, D.id) >= 0;
    const rows = [0, 1, 2, 3, 4].map((l) => `<tr class="${o >= 0 && s.level[at] === l ? 'at' : ''}"><td>${LEVEL_NAME[l]}${this.stage.flat && l ? ` <span class="lv">${levelIcon(l)}</span>` : ''}</td><td>${$(l ? buildCost(at, l) : priceOf(at))}</td><td>${$(baseRent(at, l))}</td></tr>`).join('');
    const note = `${o < 0 ? 'For sale. Land here to buy it.' : `${this.name(o as Side) === 'You' ? 'Yours' : `${this.name(o as Side)}’s`}.`} ${full ? 'Full set: build it up evenly.' : `Building needs all ${D.lots.length} squares of this colour.`}`;
    box.innerHTML = `<article class="deed ${o >= 0 ? 'o' + o : ''} ${this.inspect < 0 ? 'tuck' : ''}"><header class="${pale(D.id)}" style="background:${D.color}"><h3>${D.name}</h3><p>${squareName(at)}</p></header><table><tr><th></th><th>Cost</th><th>Rent</th></tr>${rows}</table><footer>${note}</footer></article>`;
  }
  private helpHTML() {
    const art = [
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#8fb65a"/><rect x="21" y="0" width="20" height="62" fill="#efe5cc"/><path d="M31 52V14m-8 9 8-9 8 9" stroke="#d9553b" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#ffd976"/><rect x="12" y="11" width="38" height="40" rx="4" fill="#fffdf8"/><rect x="12" y="11" width="38" height="12" rx="4" fill="#2f8fc4"/><path d="M19 31h24M19 38h24M19 45h14" stroke="#14263c" stroke-width="3" stroke-linecap="round"/></svg>',
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#bfe0ee"/><path d="M10 30 24 17l14 13v22H10z" fill="#fff4de"/><path d="M7 31 24 14l17 17" fill="none" stroke="#d9553b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><rect x="20" y="37" width="8" height="15" fill="#3a70b8"/><path d="M59 40H46m5-6-6 6 6 6" stroke="#14263c" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#4a3576"/><path d="M21 24a10 10 0 1 1 15 9c-4 2-5 4-5 8" stroke="#ffcf5c" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="31" cy="50" r="4" fill="#ffcf5c"/></svg>',
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#d9553b"/><circle cx="25" cy="37" r="14" fill="#ffcf5c"/><path d="M25 29v16" stroke="#9a6a10" stroke-width="4" stroke-linecap="round"/><path d="M46 14v26m-7-8 7 8 7-8" stroke="#fff4de" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '<svg viewBox="0 0 62 62"><rect width="62" height="62" fill="#14263c"/><path d="M16 48h30l-3-8H19zM20 38h22l4-16-8 6-7-13-7 13-8-6z" fill="#ffcf5c"/></svg>'];
    const rows: [string, string][] = [
      ['Move one piece', 'A full chess army with the usual moves, with castling, en passant and your choice of piece when a pawn reaches the last row. To castle, move the king two squares towards the rook.'],
      ['Land on a colour to buy it', 'If the square you land on is coloured and nobody owns it, you can buy it. It stays yours even if your piece leaves or is taken. A red square is yours and a blue one is your rival’s. The two rows each side starts on are never for sale.'],
      ['Build to raise the rent', 'Once you own all 3 squares of a colour you can build on them, after any move: cottage, townhouses, mansion, castle. They go up evenly, so each square needs a cottage before any gets townhouses. There is no limit on how many colours you own. A rival who lands on your square pays you rent.'],
      ['Chance', `Landing on a gold question mark draws one of ${DECK.length} cards: windfalls, taxes, repairs for every building you own, or a bill for your rival. Amounts double after round ${STEP}, triple after round ${STEP * 2}, and so on.`],
      ['Sell up if you can’t pay', `A bill you can’t cover has to be raised by selling, at half price: buildings and squares first, then your pieces. Taking a rival piece pays its full worth: ${[PAWN, KNIGHT, BISHOP, ROOK, QUEEN].map((p) => `${PIECE_NAME[p].toLowerCase()} ${$(PIECE_WORTH[p])}`).join(', ')}.`],
      ['Two ways to win', `Checkmate the king, or bankrupt your rival so they have nothing left to sell. You each start with ${$(START_CASH[0])} and get no pay between turns. It’s a draw if a player has no legal move but isn’t in check, if the same position comes up three times, or if nothing changes for ${QUIET_LIMIT} rounds.`]];
    return `<div class="veil"><section class="sheet" role="dialog" aria-label="How to play"><button class="x" data-a="sheet" aria-label="Close">${ICON.close}</button><h2>How to play</h2><ul class="rules">${rows.map(([h, t], i) => `<li>${art[i]}<div><b>${h}</b><span>${t}</span></div></li>`).join('')}</ul><p style="font-size:15px;color:#3d4c61;margin-bottom:20px">${this.stage.flat ? 'Tap a piece and then a square, or drag it. The strip on a square is its set’s colour, and the houses on it are what’s built there. Red squares are yours, blue ones your rival’s. Tap an empty square to see its prices and rent.' : 'Drag the background to turn the board, right-drag or use two fingers to slide it, scroll or pinch to zoom in on the spot you point at.'}</p><button class="btn go" data-a="sheet">${this.screen === 'title' ? 'Close' : 'Play'}</button></section></div>`;
  }
  private menuHTML() {
    const o = this.opts, seg = (k: string, list: [string, string][], cur: unknown) => `<div class="seg">${list.map(([v, l]) => `<button class="btn ${String(cur) === v ? 'on' : ''}" aria-pressed="${String(cur) === v}" data-a="opt" data-v="${k}=${v}">${l}</button>`).join('')}</div>`, yn: [string, string][] = [['true', 'On'], ['false', 'Off']];
    return `<div class="veil"><section class="sheet" role="dialog" aria-label="Settings"><button class="x" data-a="sheet" aria-label="Close">${ICON.close}</button><h2>${this.screen === 'title' ? 'Settings' : 'Paused'}</h2><div class="opts"><div>Board<div class="seg">${this.lookButtons()}</div></div><div>Sound effects${seg('sfx', yn, o.sfx)}</div><div>Music${seg('music', yn, o.music)}</div><div>Show where a piece can move${seg('hints', yn, o.hints)}</div>${this.stage.flat ? '' : `<div>Graphics${seg('quality', [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], o.quality)}</div>`}</div>${this.screen === 'title' ? '' : '<div class="row"><button class="btn go" data-a="sheet">Resume</button><button class="btn" data-a="again">Restart</button><button class="btn" data-a="title">Leave game</button></div>'}</section></div>`;
  }
  private overHTML() {
    const s = this.state!, r = s.result!, w = r.winner as Side | -1, win = w < 0 ? 'A draw' : this.mode === 'duo' ? `${this.name(w === 1 ? 1 : 0)} wins` : w ? `${this.persona.name} wins` : 'You win', side: Side = w === 1 ? 1 : 0, l = this.name(other(side));
    const by = r.by === 'checkmate' ? `Checkmate in round ${s.round}. ${l === 'You' ? 'Your' : l + '’s'} king has nowhere left to go.` : r.by === 'bankrupt' ? `Bankrupt in round ${s.round}. ${l} ${l === 'You' ? 'have' : 'has'} nothing left to sell.` : r.by === 'stalemate' ? `Stalemate. ${this.name(s.turn)} ${this.name(s.turn) === 'You' ? 'have' : 'has'} no legal move, but ${this.name(s.turn) === 'You' ? 'aren’t' : 'isn’t'} in check.` : r.by === 'repetition' ? 'The same position came up three times.' : s.quiet >= QUIET_LIMIT * 2 ? `Nothing changed for ${QUIET_LIMIT} rounds.` : 'Only the two kings are left.';
    const part = (i: Side) => { let deeds = 0, army = 0; for (let q = 0; q < SQUARES; q++) { if (s.owner[q] === i) deeds += lotValue(q, s.level[q]); const p = s.board[q]; if (p && sideOf(p) === i) army += PIECE_WORTH[Math.abs(p)]; } return [s.cash[i], deeds, army, netWorth(s, i)]; }, a = part(0), b = part(1), T = ['Cash', 'Squares and buildings', 'Pieces', 'Worth'];
    const line = (n: string, x: string, y: string) => `<tr><td>${n}</td><td>${x}</td><td>${y}</td></tr>`;
    return `<div class="veil end"><section class="sheet over" role="dialog" aria-label="Result"><h2>${win}</h2><p class="by">${by}</p><table><tr><th></th><th>${this.name(0)}</th><th>${this.name(1).split(' ')[0]}</th></tr>${line('Rent collected', $(this.stats.rent[0]), $(this.stats.rent[1]))}${line('Pieces taken', String(this.stats.taken[0]), String(this.stats.taken[1]))}${T.map((n, i) => line(n, $(a[i]), $(b[i]))).join('')}</table><div class="row"><button class="btn go" data-a="again">Play again</button><button class="btn" data-a="undo">Take back</button><button class="btn" data-a="title">Menu</button></div></section></div>`;
  }
}

