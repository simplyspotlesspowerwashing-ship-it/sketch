/** What the game needs from whatever draws the board. The 3D town (scene/stage.ts) and the plain board (flat/board.ts) both provide it. */
import type { State } from './engine/rules.ts';
export type Mark = 'go' | 'pick' | 'deal' | 'last' | 'check' | 'set';
export type Quality = 'high' | 'medium' | 'low';
interface Eye { yaw: number; pitch: number; dist: number; x: number; y: number; z: number }
export interface View {
  readonly flat: boolean;
  /** The camera. The flat board has none, so its version ignores everything. */
  world: { canvas: HTMLElement; goal: Eye; view: Eye; home: { dist: number; x: number; z: number }; camera: { fov: number }; fit(pitch: number, yaw: number, r: { l: number; r: number; t: number; b: number }): Partial<Eye>; setSoft(on: boolean): void; settle(): void; zoom(f: number, x: number, y: number): void; setQuality(q: Quality): void };
  speed: number; orbit: boolean; onFrame: (dt: number) => void; onSlow: () => void;
  /** Turned off, a view finishes its animations at once and stops drawing. */
  show(on: boolean): void;
  tween(d: number, fn: (k: number) => void): Promise<void>; wait(d: number): Promise<void>;
  sync(s: State): void; syncLots(s: State): void; setTime(t: number, now?: boolean): void;
  move(from: number, to: number, promotedTo: number, onHit: () => void): Promise<void>; leave(at: number): Promise<void>; claimed(at: number, side: number): Promise<void>;
  chanceAt(at: number): void; built(at: number): void; pay(at: number, toSide: number, n: number): void; fireworks(side: number): void;
  mark(list: Iterable<[number, Mark]>): void; setLift(s: number): void; setHover(s: number): void;
  /** The picked-up piece follows the pointer. Only the flat board does this. */
  drag(x: number, y: number): void;
  pick(x: number, y: number, prefer?: (s: number) => boolean): number;
  screenOf(s: number): [number, number]; labelAt(s: number): [number, number]; floatAt(s: number, k: number): [number, number];
}
