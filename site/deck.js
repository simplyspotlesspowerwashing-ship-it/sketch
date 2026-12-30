// The shuffling deck on the home page. The front card flies off and tucks in at the back; only its clip plays.
(() => {
  const cards = [...document.querySelectorAll('.game')], dots = [...document.querySelectorAll('.dot')], pause = document.querySelector('.pause'), deck = document.querySelector('.deck');
  const n = cards.length;
  let front = 0, paused = matchMedia('(prefers-reduced-motion: reduce)').matches, over = false, turned = false, timer = 0;
  const clip = (i) => cards[i].querySelector('video');
  const play = (i) => { const v = clip(i); if (v && !paused) { v.preload = 'auto'; v.play().catch(() => {}); } };
  // a card stays up for one run of its clip
  const hold = () => { const v = clip(front); return v ? Math.min(14, Math.max(8, v.duration || 8)) * 1000 : 3500; };
  const turn = (on, focus) => {
    const c = cards[front], f = c.querySelector('.front'), b = c.querySelector('.rear'); if (!b) return;
    turned = on; c.querySelector('.flip').classList.toggle('over', on); f.inert = on; b.inert = !on;
    if (focus) (on ? b : f).querySelector('.turn').focus({ preventScroll: true });
    if (on) clip(front)?.pause(); else { play(front); arm(); }
  };
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (!paused && !over && !turned && !document.hidden) show((front + 1) % n); else arm(); }, hold());
  };
  const paint = (leaving) => {
    cards.forEach((c, i) => {
      const pos = (i - front + n) % n;
      c.className = `game p${Math.min(pos, 4)}${i === leaving ? ' tuck' : ''}`;
      c.inert = pos > 0;
      if (dots[i]) { if (pos) dots[i].removeAttribute('aria-current'); else dots[i].setAttribute('aria-current', 'true'); }
    });
    pause.textContent = paused ? 'Start shuffling' : 'Pause';
    const next = clip((front + 1) % n); if (next && !paused) next.preload = 'auto';
  };
  function show(i) {
    if (i === front) return;
    if (turned) turn(false);
    const old = front; front = i; paint(old);
    const v = clip(old); if (v) setTimeout(() => { if (front !== old) { v.pause(); v.currentTime = 0; } }, 420);
    play(i); arm();
  }
  dots.forEach((d, i) => d.addEventListener('click', () => show(i)));
  deck.addEventListener('click', (e) => { if (e.target.closest('.turn')) turn(!turned, true); });
  pause.addEventListener('click', () => { paused = !paused; paint(-1); if (paused) clip(front)?.pause(); else if (!turned) { play(front); arm(); } });
  deck.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') over = true; });
  deck.addEventListener('pointerleave', () => { over = false; });
  let x0 = null, swiped = false; // swipe the deck on a phone
  deck.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; swiped = false; }, { passive: true });
  deck.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) { swiped = true; show((front + (dx < 0 ? 1 : n - 1)) % n); } });
  deck.addEventListener('click', (e) => { if (swiped) { e.preventDefault(); swiped = false; } }, true);
  paint(-1); play(0); if (!paused) arm();
})();
