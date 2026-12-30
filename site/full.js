// A game with "full": true gets the whole screen: no bar. On a phone it starts with a tap (browsers only
// allow full screen from a tap), goes full screen and sideways where the phone allows it, and asks to be
// turned where it doesn't. The way back shows on the start screen and while the game is not being played.
(() => {
  const $ = (s) => document.querySelector(s), root = document.documentElement;
  const frame = $('#play'), gate = $('#gate'), go = $('#go'), back = $('#back');
  const touch = matchMedia('(hover: none) and (pointer: coarse)'), upright = matchMedia('(orientation: portrait)');
  const canFull = !!(document.fullscreenEnabled && root.requestFullscreen);
  const installed = navigator.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  let started = installed;

  const draw = () => {
    const turn = upright.matches && (started || !canFull);
    gate.hidden = !touch.matches || (started && !turn);
    gate.classList.toggle('turn', turn);
    gate.classList.toggle('tip', !canFull && !installed);
  };
  go.addEventListener('click', async () => {
    if (canFull) {
      try { await root.requestFullscreen({ navigationUI: 'hide' }); } catch { /* still playable without it */ }
      try { await screen.orientation.lock('landscape'); } catch { /* the turn message covers it */ }
    }
    started = true; draw(); frame.contentWindow.focus();
  });
  // leaving full screen (the phone's back gesture) brings the start screen back
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && touch.matches && !installed) { started = false; draw(); } });
  upright.addEventListener('change', draw); touch.addEventListener('change', draw); draw();

  // the arrow hides while the game's own in-play display is up
  const look = () => { let playing = false; try { const h = frame.contentDocument.getElementById('hud'); playing = !!h && !h.hidden; } catch { /* keep the arrow */ } back.hidden = playing; };
  setInterval(look, 400); look();
})();
