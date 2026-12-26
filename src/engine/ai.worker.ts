import { chooseTurn, PERSONAS } from './ai.ts';
import { fromJSON } from './rules.ts';
self.onmessage = (e: MessageEvent) => {
  const { id, state, persona } = e.data;
  (self as unknown as Worker).postMessage({ id, turn: chooseTurn(fromJSON(state), PERSONAS.find((p) => p.id === persona)!) });
};
