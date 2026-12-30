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
  constructor(stage, id, { parent, mouth, eyes, calm = false, src = null } = {}) {
    this.stage = stage; this.id = id; this.src = src; this.parent = parent ?? stage.world; this.calm = calm;
    this.mouthCfg = mouth; this.eyesCfg = eyes;
    this.wrap = el('div', `actor a-${id}`, this.parent);
    this.inner = el('div', 'inner', this.wrap);
  }
  async init() {
    const src = await fetchText(this.src ?? `${CAST}/${this.id}/${this.id}-fullbody.svg`);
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
    if (!this.eyesCfg && svg.dataset.eyes) this.eyesCfg = svg.dataset.eyes;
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
    this.legLen = this.p.legF ? this.p.legF.getBBox().height : 12;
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
    const liftU = lift / Math.max(0.01, s); // lift is given in screen px
    tf(this.wrap, `translate(${x}px, ${y}px)`);
    tf(this.inner, `rotate(${rot}deg) scale(${(flip ? -1 : 1) * k * sx}, ${k * sy})`);
    op(this.wrap, alpha);
    const P = this.p;
    const talkO = talk ? this.talkAt(t) : 0;
    // idle breathing
    const br = Math.sin(t * 2 * Math.PI / 2.6 + this.id.length);
    let fig = this.calm ? `translateY(${-liftU}px)` : `translateY(${-liftU}px) scale(${1 - br * 0.008}, ${1 + br * 0.014})`;
    let hd = head + (this.calm ? 0 : talkO * 5 * Math.sin(t * 19));
    let aF = 0, aB = 0, lF = 0, lB = 0, tl = this.calm ? 0 : Math.sin(t * 2.2) * 6;
    // gaits (cycle = phase in steps; 1 step = one leg swing)
    if (gait) {
      const ph = phase * Math.PI;
      const sw = Math.sin(ph) * 26 * amp;
      lF = sw; lB = -sw; aF = -sw * 0.9; aB = sw * 0.9;
      const bob = Math.abs(Math.sin(ph)) * 2.4 * amp;
      if (gait === 'walk' || gait === 'trot' || gait === 'plod' || gait === 'waddle') fig = `translateY(${-bob - liftU}px)`;
      if (gait === 'run') fig = `translateY(${-bob * 2.2 - liftU}px)`;
      if (gait === 'plod') { lF *= 0.6; lB *= 0.6; }
      if (gait === 'scuttle') { lF = Math.sin(ph) * 16 * amp; lB = -lF; }
      if (gait === 'waddle' && P.waddle) tf(P.waddle, `rotate(${Math.sin(ph / 2) * 7 * amp}deg)`);
      if (gait === 'hop') {
        const c = (phase / 2) % 1; // one hop per 2 steps
        const up = Math.sin(Math.PI * c);
        const squash = c < 0.12 ? 1 - c / 0.12 : c > 0.9 ? (c - 0.9) / 0.1 : 0;
        fig = `translateY(${-up * 17 * amp - liftU}px) scale(${1 + 0.16 * squash * amp}, ${1 - 0.18 * squash * amp})`;
        lF = lB = 0;
      }
      hd += Math.sin(ph / 2) * 4 * amp;
      tl = Math.sin(ph / 2) * 13 * amp;
    }
    if (talkO > 0.02 && !this.mouth && !this.calm) fig += ` scale(${1 - talkO * 0.025}, ${1 + talkO * 0.045})`;
    if (P.figure) tf(P.figure, fig);
    if (P.head) tf(P.head, `rotate(${hd}deg)`);
    if (P.armF) tf(P.armF, `rotate(${armF ?? aF}deg)`);
    if (P.armB) tf(P.armB, `rotate(${armB ?? aB}deg)`);
    if (P.legF) tf(P.legF, `rotate(${legF ?? lF}deg)`);
    if (P.legB) tf(P.legB, `rotate(${legB ?? lB}deg)`);
    if (P.tail) tf(P.tail, `rotate(${tail ?? tl}deg)`);
    if (P.wing) tf(P.wing, `rotate(${o.wingRot ?? ((this.calm ? 0 : Math.sin(t * 5) * 4) + (gait ? Math.sin(phase * Math.PI) * 8 : 0))}deg)`);
    if (P.wings) tf(P.wings, `rotate(${o.wingsRot ?? (this.calm ? 0 : Math.sin(t * 28) * 9)}deg)`);
    if (P.bowl) tf(P.bowl, `rotate(${o.bowlRot ?? Math.sin(t * 2 * Math.PI / 2.2) * 4}deg)`);
    if (P.fish) tf(P.fish, `translateX(${o.fishX ?? Math.sin(t * 2 * Math.PI / 3.2) * 2}px) ${o.fishFlip ? 'scaleX(-1)' : ''}`);
    for (const w of P.wheels) tf(w, `rotate(${o.wheel ?? 0}deg)`);
    if (P.clawF) tf(P.clawF, `rotate(${Math.sin(t * 3) * 9}deg)`);
    if (P.clawB) tf(P.clawB, `rotate(${-Math.sin(t * 3) * 9}deg)`);
    if (P.shadow) op(P.shadow, 0.22 * shadow);
    // blink: deterministic, roughly every 3s, 0.12s long
    let lid = 1;
    if (blink) {
      const per = this.calm ? 4.6 + (this.id.length % 3) * 0.9 : 3.1 + (this.id.length % 3) * 0.4, ph = (t + this.id.length * 0.7) % per;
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
  constructor(stage, { y = 1240, calm = false } = {}) {
    this.stage = stage; this.calm = calm;
    this.box = el('div', calm ? 'caption calm' : 'caption', stage.hud); this.box.style.top = `${y}px`; this.box.dataset.top = y;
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
    if (this.calm) {
      const a = seg(t, L.t, L.t + 0.15) * (1 - seg(t, L.t + L.dur - 0.15, L.t + L.dur));
      tf(box, 'translateX(-50%)'); op(box, a);
      for (const sp of spans) { op(sp, 1); }
      return;
    }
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
export function endCard(stage, { tagline = '20 problems a day. Yes or no.', cta = 'Play now · badtowngame.com', cast = ['randy', 'gerald', 'bev', 'clive'], next = null } = {}) {
  const c = el('div', 'endcard', stage.hud, `
    <div class="cast">${cast.map((id) => `<img src="${CAST}/${id}/${id}-pleased.png">`).join('')}</div>
    <div class="logo"><span class="of">Mayor of</span><span class="pill">Bad Town</span></div>
    <div class="tag">${tagline}</div>
    <div class="cta">${cta}</div>${next ? `<div class="next">${next}</div>` : ''}`);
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
      const nx = c.querySelector('.next'); if (nx) { op(nx, seg(t, t0 + 0.8, t0 + 1.0)); tf(nx, `translateY(${(1 - ease.out(seg(t, t0 + 0.8, t0 + 1.1))) * 24}px)`); }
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

// =====================================================================
// v2: pose-to-pose timing, cartoon cadence, face rig, emotes, shots
// =====================================================================

// animate characters "on twos" (12 drawings a second), the classic cartoon cadence
export const twos = (t) => Math.floor(t * 12 + 1e-6) / 12;

// pose-to-pose: hold a value, then SNAP to the next one in `d` seconds with overshoot.
// ks: [[time, value], ...] — at `time` the snap to `value` begins.
export function snap(t, ks, d = 0.14, e = ease.back) {
  let v = ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    const [t0, v1, dd, ee] = ks[i];
    if (t < t0) break;
    const k = seg(t, t0, t0 + (dd ?? d));
    v = lerp(v, v1, (ee ?? e)(k));
  }
  return v;
}
// a "take": anticipation squash → stretch → settle. Returns {sx, sy, lift}
export function take(t, t0, amt = 1) {
  if (t < t0 - 0.1) return { sx: 1, sy: 1, lift: 0 };
  const a = seg(t, t0 - 0.1, t0);                    // squash down
  const b = t >= t0 ? Math.exp(-(t - t0) * 7) * Math.cos((t - t0) * 30) : 0; // spring out
  const sq = t < t0 ? ease.out(a) * 0.12 : 0;
  return { sx: 1 + (sq - b * 0.14) * amt, sy: 1 - (sq - b * 0.2) * amt, lift: Math.max(0, b) * 30 * amt };
}

// ---------- face rig for the human portraits (Mayor, Barb, Marge, Doug, Pam, Bev, Nora, Carl) ----------
const BROWS = {
  flat: ['M-15 -9 L-6 -9', 'M6 -9 L15 -9'],
  angry: ['M-15 -13 L-5 -6', 'M5 -6 L15 -13'],
  worried: ['M-15 -8 L-6 -13', 'M6 -13 L15 -8'],
  up: ['M-15 -14 L-6 -15', 'M6 -15 L15 -14'],
  skeptic: ['M-15 -15 L-6 -13', 'M6 -8 L15 -9'],
};
const MOUTHS = {
  smile: 'M-6 12 q6 3 12 0', grin: 'M-8 11 q8 8 16 0z', frown: 'M-7 14 q7 -7 14 0', flat: 'M-6 13 h12',
  wobble: 'M-7 13 q2 -2 3.5 0 t3.5 0 t3.5 0 t3.5 0', smug: 'M-6 13 q8 2 12 -3',
};
export class Face {
  constructor(svg) {
    const g = [...svg.querySelectorAll('g[transform]')].find((n) => n.getAttribute('transform').replace(/\s+/g, ' ') === 'translate(50 46)');
    if (!g) { this.ok = false; return; }
    this.ok = true;
    const S = `stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`;
    g.innerHTML = `
      <path class="bl" d="" ${S} fill="none"/><path class="br" d="" ${S} fill="none"/>
      <g class="eyes">
        <g class="el"><circle class="ew" cx="-10" cy="-1" r="4.4" fill="#fff" ${S} stroke-width="1.8"/><circle class="ep" cx="-10" cy="-1" r="2.6" fill="${INK}"/><path class="ec" d="M-13.5 -1 q3.5 3 7 0" ${S} fill="none"/></g>
        <g class="er"><circle class="ew" cx="10" cy="-1" r="4.4" fill="#fff" ${S} stroke-width="1.8"/><circle class="ep" cx="10" cy="-1" r="2.6" fill="${INK}"/><path class="ec" d="M6.5 -1 q3.5 3 7 0" ${S} fill="none"/></g>
        <path class="lids" d="M-14.5 -3 h9 M5.5 -3 h9" ${S} fill="none"/>
      </g>
      <path class="m" d="" ${S} fill="none"/>
      <g class="mo"><ellipse class="moe" cx="0" cy="13" rx="5" ry="4" fill="#5A2A22" ${S} stroke-width="2.2"/><ellipse class="mot" cx="0" cy="15" rx="3" ry="1.4" fill="#D9776A"/></g>`;
    this.q = (s) => g.querySelector(s);
    this.qa = (s) => [...g.querySelectorAll(s)];
  }
  // f: {brow, eyes: 'dot'|'wide'|'closed'|'half', look:[dx,dy], mouth, open (0..1 extra mouth opening), blink}
  set(f) {
    if (!this.ok) return;
    const key = JSON.stringify(f);
    if (key === this._k) return; this._k = key;
    const [bl, br] = BROWS[f.brow ?? 'flat'];
    const by = f.browY ?? 0;
    this.q('.bl').setAttribute('d', bl); this.q('.br').setAttribute('d', br);
    this.q('.bl').setAttribute('transform', `translate(0 ${by})`); this.q('.br').setAttribute('transform', `translate(0 ${by})`);
    const eyes = f.blink ? 'closed' : f.eyes ?? 'dot';
    const [lx, ly] = f.look ?? [0, 0];
    for (const ew of this.qa('.ew')) ew.style.display = eyes === 'wide' ? '' : 'none';
    for (const ep of this.qa('.ep')) {
      ep.style.display = eyes === 'closed' ? 'none' : '';
      ep.setAttribute('r', eyes === 'wide' ? 1.8 : 2.6);
      ep.setAttribute('transform', `translate(${lx} ${ly})`);
    }
    for (const ec of this.qa('.ec')) ec.style.display = eyes === 'closed' ? '' : 'none';
    this.q('.lids').style.display = eyes === 'half' ? '' : 'none';
    const open = f.open ?? 0;
    const m = this.q('.m'), mo = this.q('.mo');
    const shape = f.mouth ?? 'smile';
    if (shape === 'O' || open > 0.08) {
      m.style.display = 'none'; mo.style.display = '';
      const rx = shape === 'O' ? 3.6 : 4 + open * 2.5, ry = shape === 'O' ? 4.6 : 1.4 + open * 4.4;
      this.q('.moe').setAttribute('rx', rx); this.q('.moe').setAttribute('ry', ry);
      this.q('.mot').setAttribute('ry', Math.max(0.4, ry * 0.32)); this.q('.mot').setAttribute('cy', 13 + ry * 0.45);
    } else {
      m.style.display = ''; mo.style.display = 'none';
      m.setAttribute('d', MOUTHS[shape]); m.setAttribute('fill', shape === 'grin' ? '#5A2A22' : 'none');
    }
  }
}

// a rigged close-up portrait (shot/reverse-shot talking head). Falls back to mood swaps for non-human faces.
export class Head {
  static async load(stage, id, opts = {}) { const h = new Head(stage, id, opts); await h.init(); return h; }
  constructor(stage, id, { parent, size = 760, name, color = INK } = {}) {
    this.stage = stage; this.id = id; this.size = size;
    this.wrap = el('div', 'portrait head', parent ?? stage.hud);
    this.wrap.style.width = this.wrap.style.height = `${size}px`;
    this.face = el('div', 'face', this.wrap);
    if (name) { this.tag = el('div', 'nametag', this.wrap, name); this.tag.style.background = color; }
    this.moods = {};
  }
  async init() {
    for (const m of ['neutral', 'pleased', 'annoyed']) {
      const s = svgEl(await fetchText(`${CAST}/${this.id}/${this.id}-${m}.svg`));
      s.setAttribute('width', '100%'); s.setAttribute('height', '100%');
      s.innerHTML = s.innerHTML.replaceAll(`clip-${this.id}`, `clip-${this.id}-h${m}`);
      const d = el('div', 'mood', this.face); d.appendChild(s); this.moods[m] = d;
      if (m === 'neutral') { this.rig = new Face(s); }
    }
    return this;
  }
  talkAt(t) { return Portrait.prototype.talkAt.call(this, t); }
  // o: {x,y,s,rot, mood (non-rig), face:{...}, shake, sx, sy, hidden}
  set(t, o = {}) {
    const { x = 540, y = 820, s = 1, rot = 0, hidden = false, sx = 1, sy = 1, shake = 0 } = o;
    show(this.wrap, !hidden); if (hidden) return;
    const talk = this.talkAt(t);
    const shx = shake ? noise(t * 40) * shake : 0, shy = shake ? noise(t * 47 + 3) * shake : 0;
    const bob = talk * 0.02;
    tf(this.wrap, `translate(${x - this.size / 2 + shx}px, ${y - this.size / 2 + shy}px) rotate(${rot + talk * Math.sin(t * 9) * 1.2}deg) scale(${s * sx * (1 + bob * 0.3)}, ${s * sy * (1 + bob)})`);
    if (this.rig?.ok && o.mood == null) {
      for (const [m, d] of Object.entries(this.moods)) show(d, m === 'neutral');
      const f = { ...(o.face ?? {}) };
      // blink every ~3.4s unless eyes are forced
      const ph = (t + this.id.length) % 3.4;
      if (f.eyes !== 'closed' && f.noBlink !== true && ph < 0.1) f.blink = true;
      if (talk > 0.05) f.open = talk;
      this.rig.set(f);
    } else {
      for (const [m, d] of Object.entries(this.moods)) show(d, m === (o.mood ?? 'neutral'));
    }
  }
}

// ---------- emotes: cartoon symbols that pop on and jiggle ----------
const EMOTES = {
  anger: `<g><path d="M-30 -8 q14 -2 18 -18 M8 -26 q2 14 18 18 M26 8 q-14 2 -18 18 M-8 26 q-2 -14 -18 -18" stroke="#C23B3B" stroke-width="11" stroke-linecap="round" fill="none"/></g>`,
  sweat: `<path d="M0 -34 q26 34 26 50 a26 26 0 0 1 -52 0 q0 -16 26 -50z" fill="#9CC9E8" stroke="${INK}" stroke-width="7"/><ellipse cx="-8" cy="14" rx="6" ry="10" fill="#fff" opacity=".8"/>`,
  bang: `<g><path d="M-10 -60 h20 l-4 70 h-12z" fill="#C23B3B" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><circle cy="34" r="11" fill="#C23B3B" stroke="${INK}" stroke-width="7"/></g>`,
  bang2: `<g transform="translate(-26 0) rotate(-10)"><path d="M-10 -60 h20 l-4 70 h-12z" fill="#C23B3B" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><circle cy="34" r="11" fill="#C23B3B" stroke="${INK}" stroke-width="7"/></g><g transform="translate(26 -6) rotate(10)"><path d="M-10 -60 h20 l-4 70 h-12z" fill="#C23B3B" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><circle cy="34" r="11" fill="#C23B3B" stroke="${INK}" stroke-width="7"/></g>`,
  question: `<text y="36" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="120" fill="#3B6FB6" stroke="${INK}" stroke-width="9" paint-order="stroke">?</text>`,
  dots: `<g fill="${INK}"><circle cx="-34" r="10"/><circle r="10"/><circle cx="34" r="10"/></g>`,
  sparkle: `<path d="M0 -50 q8 42 50 50 q-42 8 -50 50 q-8 -42 -50 -50 q42 -8 50 -50z" fill="#F7D774" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`,
  heart: `<path d="M0 34 q-52 -30 -52 -60 q0 -26 26 -26 q18 0 26 18 q8 -18 26 -18 q26 0 26 26 q0 30 -52 60z" fill="#E8657A" stroke="${INK}" stroke-width="7"/>`,
  steam: `<g fill="#F2EBDD" stroke="${INK}" stroke-width="6"><circle cx="-20" cy="0" r="22"/><circle cx="14" cy="-14" r="26"/><circle cx="30" cy="16" r="18"/></g>`,
  lines: `<g stroke="${INK}" stroke-width="9" stroke-linecap="round"><path d="M-50 -30 l-26 -16"/><path d="M-56 0 h-30"/><path d="M-50 30 l-26 16"/></g>`,
};
export class Emote {
  constructor(parent, kind, { size = 1 } = {}) {
    this.e = svgEl(`<svg class="prop emote" viewBox="-100 -100 200 200" width="200" height="200" style="overflow:visible">${EMOTES[kind]}</svg>`);
    parent.appendChild(this.e); this.size = size; show(this.e, false);
  }
  // visible from t0 to t1 at (x, y)
  render(t, t0, t1, x, y, { rot = 0, jiggle = true } = {}) {
    const on = t >= t0 && t < t1; show(this.e, on); if (!on) return;
    const p = spring(t, t0, { f: 3, d: 7 }) * (1 - ease.backIn(seg(t, t1 - 0.12, t1)));
    const j = jiggle ? 1 + Math.sin(t * 22) * 0.05 : 1;
    tf(this.e, `translate(${x - 100}px, ${y - 100}px) rotate(${rot}deg) scale(${p * this.size * j})`);
  }
}

// ---------- shots: hard cuts between set-ups ----------
export class Shots {
  constructor(stage) { this.stage = stage; this.layers = {}; }
  layer(name, parent) { const d = el('div', `shot shot-${name}`, parent ?? this.stage.world); d.style.position = 'absolute'; d.style.left = d.style.top = '0'; this.layers[name] = d; return d; }
  // list: [[t, name], ...]; returns {name, t0, local}
  pick(t, list) {
    let cur = list[0];
    for (const s of list) if (t >= s[0]) cur = s;
    for (const [n, d] of Object.entries(this.layers)) show(d, n === cur[1]);
    return { name: cur[1], t0: cur[0], local: t - cur[0] };
  }
}

// ---------- travel along a path with planted feet ----------
// pts: [[t, x, y], ...] — straight segments at constant speed between keys (holds when x,y repeat).
// Returns x, y, facing (+1 right, -1 left), moving, dist (cumulative px travelled).
export function travel(t, pts) {
  let dist = 0, face = Math.sign((pts[1]?.[1] ?? pts[0][1]) - pts[0][1]) || 1;
  if (t <= pts[0][0]) return { x: pts[0][1], y: pts[0][2], face, moving: false, dist: 0 };
  for (let i = 1; i < pts.length; i++) {
    const [t0, x0, y0] = pts[i - 1], [t1, x1, y1] = pts[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (x1 !== x0) face = Math.sign(x1 - x0);
    if (t < t1) {
      const k = (t - t0) / (t1 - t0);
      return { x: lerp(x0, x1, k), y: lerp(y0, y1, k), face, moving: len > 0.5, dist: dist + len * k };
    }
    dist += len;
  }
  const L = pts[pts.length - 1];
  return { x: L[1], y: L[2], face, moving: false, dist };
}
// gait phase from distance so feet never slide: one step = one stride
export const stridePhase = (actor, dist, s, amp = 1) => dist / Math.max(1, 2 * actor.legLen * Math.sin((26 * amp * Math.PI) / 180) * s);

// ---------- series furniture: title card, iris-out, "Part N" card ----------
export function seriesCard(stage, series, part) {
  const c = el('div', '', stage.hud, `<div style="font:700 44px Fredoka;letter-spacing:6px;color:#F7D774">${series}</div><div style="font:700 110px Fredoka;color:#FBF7EE;margin-top:6px">Part ${part}</div>`);
  Object.assign(c.style, { position: 'absolute', left: '50%', top: '260px', textAlign: 'center', background: INK, padding: '30px 70px 44px', borderRadius: '36px', transformOrigin: '50% 50%', whiteSpace: 'nowrap' });
  return { render(t, t0, t1) { const on = t >= t0 && t < t1; show(c, on); if (!on) return; const e = spring(t, t0, { f: 2.2, d: 8 }), o = ease.backIn(seg(t, t1 - 0.25, t1)); tf(c, `translateX(-50%) rotate(-2deg) scale(${e * (1 - o)})`); } };
}
// classic cartoon iris-out on a screen point; then the next-part card on black
export function irisOut(stage, nextLabel) {
  const ov = el('div', '', stage.hud); Object.assign(ov.style, { position: 'absolute', inset: 0, background: INK });
  const txt = el('div', '', stage.hud, nextLabel); Object.assign(txt.style, { position: 'absolute', left: 0, width: '1080px', top: '860px', textAlign: 'center', font: '700 110px Fredoka', color: '#FBF7EE' });
  const sub = el('div', '', stage.hud, 'Mayor of Bad Town · badtowngame.com'); Object.assign(sub.style, { position: 'absolute', left: 0, width: '1080px', top: '1010px', textAlign: 'center', font: '600 40px Fredoka', color: '#F7D774' });
  return {
    render(t, t0, x, y, { close = 0.8, r0 = 1400, hold = 0.25, rh = 170 } = {}) {
      const on = t >= t0; show(ov, on); show(txt, false); show(sub, false); if (!on) return;
      const k = seg(t, t0, t0 + close);
      // the circle shrinks to a small hold, pauses, then closes
      const r = k < 0.75 ? lerp(r0, rh, ease.inOut(k / 0.75)) : t < t0 + close + hold ? rh : lerp(rh, 0, ease.in(seg(t, t0 + close + hold, t0 + close + hold + 0.25)));
      const m = `radial-gradient(circle ${Math.max(0, r)}px at ${x}px ${y}px, transparent ${Math.max(0, r - 1)}px, black ${Math.max(0, r)}px)`;
      ov.style.webkitMaskImage = m; ov.style.maskImage = m;
      const done = t >= t0 + close + hold + 0.25;
      show(txt, done); show(sub, done);
      if (done) { const e = spring(t, t0 + close + hold + 0.25, { f: 2, d: 7 }); tf(txt, `scale(${e})`); op(sub, seg(t, t0 + close + hold + 0.5, t0 + close + hold + 0.8)); }
    },
  };
}

// ---------- social overlays: top text hook (TikTok-style) and a small series sticker ----------
export function hookText(stage, { y = 330, size = 54 } = {}) {
  if (new URLSearchParams(location.search).has('clean')) return { render() {} }; // footage without its words, for re-editing
  const e = el('div', '', stage.hud); Object.assign(e.style, { position: 'absolute', left: '50%', top: `${y}px`, width: 'max-content', maxWidth: '960px', textAlign: 'center', font: `600 ${size}px/1.2 Fredoka`, color: INK, background: '#FBF7EE', padding: '18px 34px 22px', borderRadius: '22px', boxShadow: `0 0 0 6px ${INK}`, transformOrigin: '50% 50%' });
  return { render(t, lines) { const L = lines.find(([a, b]) => t >= a && t < b); show(e, !!L); if (!L) return; if (e._txt !== L[2]) { e.innerHTML = L[2]; e._txt = L[2]; } const k = spring(t, L[0], { f: 3, d: 9 }), o = seg(t, L[1] - 0.12, L[1]); tf(e, `translateX(-50%) scale(${(0.9 + 0.1 * k) * (1 - o * 0.1)})`); op(e, Math.min(1, (t - L[0]) * 10) * (1 - o)); } };
}
export function seriesSticker(stage, text, { x = 50, y = 210 } = {}) {
  const e = el('div', '', stage.hud, text); Object.assign(e.style, { position: 'absolute', left: `${x}px`, top: `${y}px`, font: '700 34px Fredoka', letterSpacing: '2px', color: '#F7D774', background: INK, padding: '8px 20px 10px', borderRadius: '14px', transform: 'rotate(-3deg)' });
  return { render(t, t1) { show(e, t < t1); } };
}
// world point of an actor-local point (svg units), ignoring part rotation
export const attach = (a, o, lx, ly) => [o.x + (o.flip ? -1 : 1) * lx * o.s, o.y + ly * o.s];
