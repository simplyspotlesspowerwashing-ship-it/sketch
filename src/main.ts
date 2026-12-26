import './ui/style.css';
import { Game } from './game.ts';

const g = await Game.open();
if (import.meta.env.DEV || location.hash === '#test') Object.assign(window, { game: g });
export {};
