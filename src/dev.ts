/** Inspection page: a town built from a query, no rules. Not shipped. */
import * as THREE from 'three';
import { World } from './scene/world.ts';
import { makeGround, makeLots, ChanceMarks, worldX, worldZ, offset, PAD_Y, BOARD_SCALE } from './scene/lots.ts';
import { makePiece } from './scene/pieces.ts';
import { makeWilds } from './scene/nature.ts';
import { Life } from './scene/life.ts';
import { newGame } from './engine/rules.ts';
const q = new URLSearchParams(location.search);
const w = new World(document.querySelector('canvas')!, (q.get('q') as 'high') ?? 'high');
const lots = makeLots(), life = new Life();
const board = new THREE.Group(); board.scale.setScalar(BOARD_SCALE); w.scene.add(board, makeWilds(), life.group); const chance = new ChanceMarks(); chance.update(0.5); board.add(makeGround(), life.local, chance.group); lots.forEach((l) => l && board.add(l.group));
const s = newGame(), pieces = new THREE.Group(); board.add(pieces);
s.board.forEach((p, i) => { if (p) { const m = makePiece(p); m.position.set(worldX(i) + offset(i), PAD_Y, worldZ(i)); pieces.add(m); } });
const fill = (mode: string) => { lots.forEach((l, i) => l?.set(mode === 'none' ? -1 : i % 8 > 3 === i > 31 ? 0 : 1, mode === 'none' ? 0 : mode === 'mix' ? [0, 1, 2, 3, 4][(i * 7) % 5] : +mode, false)); life.refreshLights(lots); };
fill(q.get('fill') ?? 'none'); pieces.visible = q.get('pieces') !== '0';
Object.assign(window, { w, lots, fill, pieces, shot(o: Record<string, number>, t: number, time = 3) { Object.assign(w.goal, { x: 0, y: 0, z: 0 }, o); Object.assign(w.view, w.goal); w.setTime(t, true); w.update(time); lots.forEach((l) => l?.update(0.01)); for (let i = 0; i < 20; i++) life.update(0.1, lots, innerHeight * devicePixelRatio, 27); w.render(0.016); } });
w.update(0.1); w.render(0.016); document.title = 'ready';
