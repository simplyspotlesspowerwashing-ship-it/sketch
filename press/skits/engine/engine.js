// Bad Town skit engine: deterministic, frame-accurate animation for vertical social video.
// Every visual is a pure function of time t (seconds), so the renderer can step frame by frame.
export const W = 1080, H = 1920, FPS = 30;
export const INK = '#29231F', PAPER = '#FBF7EE', CREAM = '#F2EBDD';
export const GROUP = { people: '#D9653B', business: '#3F8F5A', law: '#3B6FB6', press: '#B0892A', treasury: '#7A5C9C' };

// ---------- maths ----------
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ease = {
  in: (k) => k * k * k,
  out: (k) => 1 - Math.pow(1 - k, 3),
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: (k) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  backIn: (k) => { const c = 1.7; return (c + 1) * k * k * k - c * k * k; },
};
// damped spring from 0 to 1 starting at t0; overshoots then settles
export const spring = (t, t0, { f = 2.4, d = 7 } = {}) => {
  const x = t - t0; if (x <= 0) return 0;
  return 1 - Math.exp(-d * x) * Math.cos(2 * Math.PI * f * x);
};
// a quick impulse that rings out (for squash on impact): returns -1..1 decaying
export const ring = (t, t0, { f = 3, d = 8 } = {}) => {
  const x = t - t0; if (x <= 0) return 0;
  return Math.exp(-d * x) * Math.sin(2 * Math.PI * f * x);
};
// deterministic hash noise
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };
export const rand = (seed) => hash(seed);
// keyframes: [[t, v], ...] with optional easing per segment
export const keys = (t, ks, e = ease.inOut) => {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) {
    const [t0, v0] = ks[i - 1], [t1, v1, ei] = ks[i];
    return lerp(v0, v1, (ei ?? e)(seg(t, t0, t1)));
  }
  return ks[ks.length - 1][1];
};
export const within = (t, a, b) => t >= a && t < b;

// ---------- DOM helpers ----------
export const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; parent?.appendChild(e); return e; };
const SVGNS = 'http://www.w3.org/2000/svg';
export const svgEl = (markup) => { const d = document.createElement('div'); d.innerHTML = markup.trim(); return d.firstElementChild; };
export const tf = (e, s) => { if (e._tf !== s) { e.style.transform = s; e._tf = s; } };
export const op = (e, v) => { const s = String(Math.round(clamp(v) * 1000) / 1000); if (e._op !== s) { e.style.opacity = s; e._op = s; } };
export const show = (e, on) => { const s = on ? '' : 'none'; if (e._d !== s) { e.style.display = s; e._d = s; } };

const cache = {};
export const fetchText = async (url) => (cache[url] ??= fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.text(); }));
const CAST = '/press/cast/characters';

// ---------- the stage ----------
export class Stage {
  constructor() {
    this.root = el('div', 'stage', document.body);
    this.cam = el('div', 'cam', this.root);        // camera-transformed layer
    this.world = el('div', 'world', this.cam);
    this.hud = el('div', 'hud', this.root);          // screen-space layer (captions, cut-ins)
    this.flash = el('div', 'flash', this.root);
    this.sfx = [];
    this.music = [];
    this.lines = [];
    this.actors = [];
  }
  // camera: focus point (world px) shown at screen centre, zoom, rotation (deg), shake amount (px)
  camera(t, { x = W / 2, y = H / 2, zoom = 1, rot = 0, shake = 0 } = {}) {
    const sx = shake ? noise(t * 23) * shake : 0, sy = shake ? noise(t * 29 + 9) * shake : 0;
    tf(this.cam, `translate(${W / 2 + sx}px, ${H / 2 + sy}px) rotate(${rot}deg) scale(${zoom}) translate(${-x}px, ${-y}px)`);
  }
  // sound cue at time t
  cue(t, name, opts = {}) { this.sfx.push({ t, name, ...opts }); return t; }
}

// ---------- rigged full-body characters ----------
// The cast SVGs have their feet at (0,0) and named parts: .figure .head .arm.f/.b .leg.f/.b .tail .wing .waddle .bowl .fish .wheel .claw .puff
const ORIGIN = { figure: '50% 100%', head: '50% 100%', arm: '50% 0', leg: '50% 0', tail: '100% 100%', wing: '0 50%', wings: '100% 100%', waddle: '50% 100%', bowl: '50% 100%', fish: '50% 50%', claw: '50% 100%', puff: '50% 50%', wheel: '50% 50%' };
const K = 10; // internal svg pixel density
export class Actor {
  static async load(stage, id, opts = {}) { const a = new Actor(stage, id, opts); await a.init(); return a; }
  constructor(stage, id, { parent, mouth, eyes } = {}) {
    this.stage = stage; this.id = id; this.parent = parent ?? stage.world;
    this.mouthCfg = mouth; this.eyesCfg = eyes;
    this.wrap = el('div', `actor a-${id}`, this.parent);
    this.inner = el('div', 'inner', this.wrap);
  }
  async init() {
    const src = await fetchText(`${CAST}/${this.id}/${this.id}-fullbody.svg`);
    const svg = svgEl(src);
    const [vx, vy, vw, vh] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    // pad the viewBox so swinging limbs never clip
    const pad = 30;
    svg.setAttribute('viewBox', `${vx - pad} ${vy - pad} ${vw + pad * 2} ${vh + pad * 2}`);
    svg.setAttribute('width', (vw + pad * 2) * K); svg.setAttribute('height', (vh + pad * 2) * K);
    svg.style.left = `${(vx - pad) * K}px`; svg.style.top = `${(vy - pad) * K}px`;
    svg.style.overflow = 'visible';
    this.inner.appendChild(svg);
    this.svg = svg; this.vb = { vx, vy, vw, vh };
    const q = (s) => svg.querySelector(s);
    this.p = {
      figure: q('.figure'), head: q('.head'), armF: q('.arm.f'), armB: q('.arm.b'), legF: q('.leg.f'), legB: q('.leg.b'),
      tail: q('.tail'), wing: q('.wing'), wings: q('.wings'), waddle: q('.waddle'), bowl: q('.bowl'), fish: q('.fish'),
      clawF: q('.claw.f'), clawB: q('.claw.b'), puff: q('.puff'), shadow: q('.shadow'), wheels: [...svg.querySelectorAll('.wheel')],
    };
    for (const [k, e] of Object.entries(this.p)) {
      const list = Array.isArray(e) ? e : [e];
      for (const n of list) if (n && n.classList) {
        const cls = [...n.classList].find((c) => ORIGIN[c]) ?? (k === 'figure' ? 'figure' : null);
        n.style.transformBox = 'fill-box'; n.style.transformOrigin = ORIGIN[cls] ?? '50% 50%';
      }
    }
    if (this.p.puff) this.p.puff.style.opacity = 0;
    // eyes for blinking: small round shapes inside the head (or figure for headless characters)
    const scope = this.p.head ?? this.p.fish ?? this.p.figure;
    const eyeSel = this.eyesCfg ?? 'circle';
    this.eyes = [...scope.querySelectorAll(eyeSel)].filter((c) => {
      if (this.eyesCfg) return true;
      const r = +c.getAttribute('r'); const f = (c.getAttribute('fill') || '').toLowerCase();
      return r > 0.8 && r <= 3.2 && (f === '#29231f' || f === '#fff');
    });
    for (const e of this.eyes) { e.style.transformBox = 'fill-box'; e.style.transformOrigin = '50% 50%'; }
    // mouth: an open-mouth shape we overlay while talking
    if (this.mouthCfg) {
      const { x, y, rx = 2.6, ry = 2.2, in: inside } = this.mouthCfg;
      const host = inside ? svg.querySelector(inside) : scope;
      const m = document.createElementNS(SVGNS, 'g');
      m.innerHTML = `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#5A2A22" stroke="${INK}" stroke-width="${this.mouthCfg.sw ?? 1.6}"/><ellipse cx="${x}" cy="${y + ry * 0.45}" rx="${rx * 0.6}" ry="${ry * 0.4}" fill="#D9776A"/>`;
      m.style.transformBox = 'fill-box'; m.style.transformOrigin = '50% 30%';
      host.appendChild(m); this.mouth = m; m.style.opacity = 0;
      if (this.mouthCfg.hide) this.mouthHide = [...host.querySelectorAll(this.mouthCfg.hide)];
    }
    this.stage.actors.push(this);
    this.set(0, {});
    return this;
  }
  // talk level at time t from the stage's dialogue lines (0..1 mouth openness)
  talkAt(t) {
    for (const L of this.stage.lines) if (L.who === this && t >= L.t && t < L.t + L.dur) {
      const sy = L.syll; let o = 0;
      for (const s of sy) { const x = t - s.t; if (x >= 0 && x < s.d) o = Math.max(o, Math.sin(Math.PI * x / s.d)); }
      return o;
    }
    return 0;
  }
  // set pose at time t
  set(t, o) {
    const { x = 540, y = 1400, s = 10, flip = false, rot = 0, sx = 1, sy = 1, alpha = 1, gait = null, phase = 0, amp = 1,
      head = 0, armF = null, armB = null, legF = null, legB = null, tail = null, lift = 0, blink = true, talk = true, shadow = 1, hidden = false, z = null } = o;
    show(this.wrap, !hidden); if (hidden) return;
    if (z != null && this.wrap._z !== z) { this.wrap.style.zIndex = z; this.wrap._z = z; }
    const k = s / K;
    tf(this.wrap, `translate(${x}px, ${y}px)`);
    tf(this.inner, `rotate(${rot}deg) scale(${(flip ? -1 : 1) * k * sx}, ${k * sy})`);
    op(this.wrap, alpha);
    const P = this.p;
    const talkO = talk ? this.talkAt(t) : 0;
    // idle breathing
    const br = Math.sin(t * 2 * Math.PI / 2.6 + this.id.length);
    let fig = `translateY(${-lift}px) scale(${1 - br * 0.008}, ${1 + br * 0.014})`;
    let hd = head + talkO * 5 * Math.sin(t * 19);
    let aF = 0, aB = 0, lF = 0, lB = 0, tl = Math.sin(t * 2.2) * 6;
    // gaits (cycle = phase in steps; 1 step = one leg swing)
    if (gait) {
      const ph = phase * Math.PI;
      const sw = Math.sin(ph) * 26 * amp;
      lF = sw; lB = -sw; aF = -sw * 0.9; aB = sw * 0.9;
      const bob = Math.abs(Math.sin(ph)) * 2.4 * amp;
      if (gait === 'walk' || gait === 'trot' || gait === 'plod' || gait === 'waddle') fig = `translateY(${-bob - lift}px)`;
      if (gait === 'plod') { lF *= 0.6; lB *= 0.6; }
      if (gait === 'scuttle') { lF = Math.sin(ph) * 16 * amp; lB = -lF; }
      if (gait === 'waddle' && P.waddle) tf(P.waddle, `rotate(${Math.sin(ph / 2) * 7 * amp}deg)`);
      if (gait === 'hop') {
        const c = (phase / 2) % 1; // one hop per 2 steps
        const up = Math.sin(Math.PI * c);
        const squash = c < 0.12 ? 1 - c / 0.12 : c > 0.9 ? (c - 0.9) / 0.1 : 0;
        fig = `translateY(${-up * 17 * amp - lift}px) scale(${1 + 0.16 * squash * amp}, ${1 - 0.18 * squash * amp})`;
        lF = lB = 0;
      }
      hd += Math.sin(ph / 2) * 4 * amp;
      tl = Math.sin(ph / 2) * 13 * amp;
    }
    if (P.figure) tf(P.figure, fig);
    if (P.head) tf(P.head, `rotate(${hd}deg)`);
    if (P.armF) tf(P.armF, `rotate(${armF ?? aF}deg)`);
    if (P.armB) tf(P.armB, `rotate(${armB ?? aB}deg)`);
    if (P.legF) tf(P.legF, `rotate(${legF ?? lF}deg)`);
    if (P.legB) tf(P.legB, `rotate(${legB ?? lB}deg)`);
    if (P.tail) tf(P.tail, `rotate(${tail ?? tl}deg)`);
    if (P.wing) tf(P.wing, `rotate(${o.wingRot ?? (Math.sin(t * 5) * 4 + (gait ? Math.sin(phase * Math.PI) * 8 : 0))}deg)`);
    if (P.wings) tf(P.wings, `rotate(${o.wingsRot ?? Math.sin(t * 28) * 9}deg)`);
    if (P.bowl) tf(P.bowl, `rotate(${o.bowlRot ?? Math.sin(t * 2 * Math.PI / 2.2) * 4}deg)`);
    if (P.fish) tf(P.fish, `translateX(${o.fishX ?? Math.sin(t * 2 * Math.PI / 3.2) * 2}px) ${o.fishFlip ? 'scaleX(-1)' : ''}`);
    for (const w of P.wheels) tf(w, `rotate(${o.wheel ?? 0}deg)`);
    if (P.clawF) tf(P.clawF, `rotate(${Math.sin(t * 3) * 9}deg)`);
    if (P.clawB) tf(P.clawB, `rotate(${-Math.sin(t * 3) * 9}deg)`);
    if (P.shadow) op(P.shadow, 0.22 * shadow);
    // blink: deterministic, roughly every 3s, 0.12s long
    let lid = 1;
    if (blink) {
      const per = 3.1 + (this.id.length % 3) * 0.4, ph = (t + this.id.length * 0.7) % per;
      if (ph < 0.12) lid = 0.1 + 0.9 * Math.abs(ph / 0.06 - 1);
    }
    if (o.eyes != null) lid = o.eyes;
    for (const e of this.eyes) tf(e, `scaleY(${lid})`);
    if (this.mouth) {
      const m = o.mouth ?? talkO;
      op(this.mouth, m > 0.05 ? 1 : 0); tf(this.mouth, `scale(${0.7 + m * 0.3}, ${0.35 + m * 0.75})`);
      if (this.mouthHide) for (const h of this.mouthHide) op(h, m > 0.05 ? 0 : 1);
    }
  }
}

// ---------- portrait cut-ins (for characters without full-body art, and reaction shots) ----------
export class Portrait {
  static async load(stage, id, opts = {}) { const p = new Portrait(stage, id, opts); await p.init(); return p; }
  constructor(stage, id, { name, color = INK, parent, size = 520 } = {}) {
    this.stage = stage; this.id = id; this.size = size;
    this.wrap = el('div', 'portrait', parent ?? stage.hud);
    this.wrap.style.width = this.wrap.style.height = `${size}px`;
    this.face = el('div', 'face', this.wrap);
    this.moods = {};
    if (name) { this.tag = el('div', 'nametag', this.wrap, name); this.tag.style.background = color; }
  }
  async init() {
    for (const m of ['neutral', 'pleased', 'annoyed']) {
      const s = svgEl(await fetchText(`${CAST}/${this.id}/${this.id}-${m}.svg`));
      s.setAttribute('width', '100%'); s.setAttribute('height', '100%');
      // make clip ids unique per mood so stacked copies don't clash
      s.innerHTML = s.innerHTML.replaceAll(`clip-${this.id}`, `clip-${this.id}-${m}`);
      const d = el('div', 'mood', this.face); d.appendChild(s); this.moods[m] = d;
    }
    this.set(0, { hidden: true });
    return this;
  }
  talkAt(t) {
    for (const L of this.stage.lines) if (L.who === this && t >= L.t && t < L.t + L.dur) {
      let o = 0; for (const s of L.syll) { const x = t - s.t; if (x >= 0 && x < s.d) o = Math.max(o, Math.sin(Math.PI * x / s.d)); }
      return o;
    }
    return 0;
  }
  // in/out: times of entrance/exit; mood can be a string
  set(t, { x = 540, y = 760, s = 1, rot = 0, mood = 'neutral', hidden = false, enter = null, exit = null, from = 'pop' } = {}) {
    let k = 1, r = rot, dx = 0;
    if (enter != null) {
      if (t < enter) hidden = true;
      const e = spring(t, enter, { f: 2.2, d: 8 });
      if (from === 'pop') { k = e; r += (1 - e) * -25; }
      if (from === 'left') dx = (e - 1) * 900;
      if (from === 'right') dx = (1 - e) * 900;
    }
    if (exit != null && t >= exit) { const e = ease.backIn(seg(t, exit, exit + 0.28)); k *= 1 - e; if (e >= 1) hidden = true; }
    show(this.wrap, !hidden); if (hidden) return;
    const talk = this.talkAt(t);
    const bob = talk * 0.035;
    tf(this.wrap, `translate(${x - this.size / 2 + dx}px, ${y - this.size / 2}px) rotate(${r}deg) scale(${s * k * (1 + bob * 0.4)}, ${s * k * (1 + bob)})`);
    for (const [m, d] of Object.entries(this.moods)) show(d, m === mood);
  }
}

// ---------- dialogue: captions + babble voice + mouth sync ----------
// say(stage, who, t, text, opts) registers a line; returns end time.
export function say(stage, who, t, text, { voice, rate = 13, hold = 0.7, label, color, dir = false, y = null } = {}) {
  const words = text.split(/\s+/);
  const syll = []; const wordT = [];
  let tt = t + 0.05;
  words.forEach((w, i) => {
    wordT.push(tt);
    const n = Math.max(1, Math.round(w.replace(/[^a-z]/gi, '').length / 2.6));
    for (let k = 0; k < n; k++) { const d = 1 / rate * (0.85 + rand(i * 13 + k) * 0.3); if (!dir) syll.push({ t: tt, d }); tt += d; }
    if (dir) tt += 0.09;
    tt += /[.,!?…]$/.test(w) ? (dir ? 0.25 : 0.22) : 0.03;
  });
  const dur = tt - t + hold;
  stage.lines.push({ who, t, dur, text, words, wordT, syll, label, color, dir, end: tt, yOverride: y });
  if (!dir && voice) stage.cue(t, 'babble', { voice, syll: syll.map((s) => [+(s.t - t).toFixed(3), +s.d.toFixed(3)]), text });
  return t + dur;
}

export class Captions {
  constructor(stage, { y = 1240 } = {}) {
    this.stage = stage;
    this.box = el('div', 'caption', stage.hud); this.box.style.top = `${y}px`; this.box.dataset.top = y;
    this.label = el('div', 'speaker', this.box);
    this.text = el('div', 'ctext', this.box);
    this.dirBox = el('div', 'direction', stage.hud);
    this.cur = null; this.curDir = null;
  }
  render(t) {
    const L = this.stage.lines.find((L) => !L.dir && t >= L.t && t < L.t + L.dur);
    const D = this.stage.lines.find((L) => L.dir && t >= L.t && t < L.t + L.dur);
    this._one(t, L, this.box, this.text, this.label, 'cur');
    this._one(t, D, this.dirBox, this.dirBox, null, 'curDir');
  }
  _one(t, L, box, text, label, key) {
    show(box, !!L); if (!L) { this[key] = null; return; }
    if (this[key] !== L) {
      this[key] = L;
      text.innerHTML = L.words.map((w) => `<span class="w">${w}</span>`).join(' ');
      if (label) { label.textContent = L.label ?? ''; label.style.background = L.color ?? INK; show(label, !!L.label); }
      box.style.top = L.yOverride != null ? `${L.yOverride}px` : (box.dataset.top ? `${box.dataset.top}px` : '');
    }
    const spans = text.children;
    for (let i = 0; i < spans.length; i++) {
      const e = spring(t, L.wordT[i] - 0.02, { f: 3, d: 10 });
      tf(spans[i], `translateY(${(1 - e) * 26}px) scale(${0.6 + 0.4 * e})`);
      op(spans[i], t >= L.wordT[i] - 0.02 ? Math.min(1, (t - L.wordT[i] + 0.02) * 12) : 0);
    }
    const out = seg(t, L.t + L.dur - 0.15, L.t + L.dur);
    const inn = spring(t, L.t, { f: 2.5, d: 10 });
    tf(box, `translateX(-50%) scale(${(0.85 + 0.15 * inn) * (1 - out * 0.1)})`);
    op(box, 1 - out);
  }
}

// ---------- big on-screen hook text ----------
export class Title {
  constructor(stage, html, { y = 300, size = 92, rot = -2.5, bg = PAPER, fg = INK } = {}) {
    this.e = el('div', 'title', stage.hud, html);
    Object.assign(this.e.style, { top: `${y}px`, fontSize: `${size}px`, background: bg, color: fg });
    this.rot = rot;
  }
  render(t, t0, t1) {
    const on = t >= t0 && t < t1; show(this.e, on); if (!on) return;
    const e = spring(t, t0, { f: 2, d: 7 }), out = ease.backIn(seg(t, t1 - 0.25, t1));
    tf(this.e, `translateX(-50%) rotate(${this.rot + (1 - e) * 8}deg) scale(${e * (1 - out)})`);
  }
}

// ---------- end card ----------
export function endCard(stage, { tagline = '20 problems a day. Yes or no.', cta = 'Play now · badtowngame.com', cast = ['randy', 'gerald', 'bev', 'clive'] } = {}) {
  const c = el('div', 'endcard', stage.hud, `
    <div class="cast">${cast.map((id) => `<img src="${CAST}/${id}/${id}-pleased.png">`).join('')}</div>
    <div class="logo"><span class="of">Mayor of</span><span class="pill">Bad Town</span></div>
    <div class="tag">${tagline}</div>
    <div class="cta">${cta}</div>`);
  return {
    render(t, t0) {
      const on = t >= t0; show(c, on); if (!on) return;
      const a = ease.out(seg(t, t0, t0 + 0.25)); op(c, a);
      const cs = [...c.querySelectorAll('.cast img')];
      cs.forEach((im, i) => tf(im, `scale(${spring(t, t0 + 0.15 + i * 0.07, { f: 2.4, d: 8 })}) rotate(${Math.sin((t - t0) * 3 + i) * 4}deg)`));
      const lg = c.querySelector('.logo'), tg = c.querySelector('.tag'), ct = c.querySelector('.cta');
      tf(lg, `scale(${spring(t, t0 + 0.05, { f: 2, d: 7 })}) rotate(-2deg)`);
      op(tg, seg(t, t0 + 0.35, t0 + 0.55)); tf(tg, `translateY(${(1 - ease.out(seg(t, t0 + 0.35, t0 + 0.7))) * 30}px)`);
      const p = spring(t, t0 + 0.6, { f: 2.2, d: 7 }); tf(ct, `scale(${p * (1 + 0.03 * Math.sin((t - t0) * 8))})`);
    },
  };
}

// ---------- particles / props ----------
export function burst(parent, n, mk) { return Array.from({ length: n }, (_, i) => { const e = svgEl(mk(i)); parent.appendChild(e); return e; }); }

// register the skit with the renderer
export function register({ stage, duration, render, music }) {
  stage.sfx.sort((a, b) => a.t - b.t);
  window.SKIT = { duration, fps: FPS, render, sfx: stage.sfx, music: music ?? null };
  window.SKIT_READY = true;
}
