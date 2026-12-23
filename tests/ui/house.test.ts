// The numbers that the house screen works out for itself, next to the engine that knows them.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Game, type HouseSpec } from '../../src/engine/index.ts';
import { parOf } from '../../src/engine/meta/finish.ts';
import { NAMES_UP_TO } from '../../src/format.ts';

let model: typeof import('../../src/ui/house/model.ts');
let numbers: typeof import('../../src/ui/house/numbers.ts');
beforeAll(async () => { // the modules ask the browser for the motion setting when they are loaded
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  model = await import('../../src/ui/house/model.ts');
  numbers = await import('../../src/ui/house/numbers.ts');
});
const spec = (): HouseSpec => Game.create(1).houses[0]!.spec;

describe('house screen', () => {
  it('promises the second star for the time the engine gives it for', () => {
    const first = spec();
    expect(model.starTime({ spec: first })).toBe(parOf(first));
    for (const vanSec of [0, 5, 10, 20, 30, 45, 60]) {
      const other = { ...first, pace: 1.5, base: { ...first.base, vanSec } };
      expect(model.starTime({ spec: other })).toBe(parOf(other));
    }
  });
  it('writes the whole first house with names, and a loop far beyond them with e from its start', () => {
    const first = spec();
    first.loops.forEach((_, loop) => expect(numbers.reach({ spec: first, loop })).toBeLessThan(NAMES_UP_TO));
    expect(numbers.reach({ spec: { ...first, decades: 30 }, loop: 5 })).toBeGreaterThan(NAMES_UP_TO);
  });
  it('a later loop never goes back to names inside one house', () => {
    const first = { ...spec(), decades: 12 };
    const all = first.loops.map((_, loop) => numbers.reach({ spec: first, loop }));
    expect([...all].sort((a, b) => a - b)).toEqual(all);
  });
});
