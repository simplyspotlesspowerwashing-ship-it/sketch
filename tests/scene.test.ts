import { describe, expect, it } from 'vitest';
import { landHeight, WATER_Y } from '../src/scene/island.ts';
import { COURSES } from '../src/scene/life.ts';

describe('boats', () => {
  it('stay in water deep enough to float all the way round', () => {
    for (const [cx, cz, rx, rz] of COURSES) for (let a = 0; a < 6.283; a += 0.02) for (const o of [-0.4, 0, 0.4]) {
      const x = cx + Math.cos(a) * (rx + o), z = cz + Math.sin(a) * (rz + o);
      if (Math.max(Math.abs(x), Math.abs(z)) < 14) expect(landHeight(x, z) - WATER_Y).toBeLessThan(-0.4);
    }
  });
  it('never meet', () => {
    for (let t = 0; t < 1200; t += 0.5) {
      const at = COURSES.map(([cx, cz, rx, rz, w, p]) => [cx + Math.cos(p + t * w) * rx, cz + Math.sin(p + t * w) * rz]);
      for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) expect(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1])).toBeGreaterThan(1.2);
    }
  });
});
