import './ui/style.css';
import { Game } from './game.ts';

const fail = (msg: string) => { document.body.classList.add('ready'); document.querySelector('#ui')!.innerHTML = `<div class="veil"><div class="sheet"><h2>The island can't be drawn</h2><p style="margin-top:12px">${msg}</p></div></div>`; };
try {
  const g = new Game();
  if (import.meta.env.DEV || location.hash === '#test') Object.assign(window, { game: g });
} catch (e) { console.error(e); fail('Rook & Rent needs WebGL 2. Turn on hardware acceleration in your browser, or try another one.'); }
