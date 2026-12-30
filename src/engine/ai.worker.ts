import { chooseTurn, PERSONAS } from './ai.ts';
import { fromJSON } from './rules.ts';
(self as unknown as Worker).postMessage({ ready: true });
self.onmessage = (e: MessageEvent) => {
  const { id, state, persona } = e.data;
  let turn = null; try { turn = chooseTurn(fromJSON(state), PERSONAS.find((p) => p.id === persona)!); } catch (e) { console.warn(e); }
  (self as unknown as Worker).postMessage({ id, turn });
};
