// The numbers that the house screen works out for itself, next to the engine that knows them.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Game, House, type CatId, type HouseSpec, type PostureId } from '../../src/engine/index.ts';
import { houseOf, MAJORS } from '../../sim/cases.ts';
import { TRAITS, DARES } from '../../src/content/index.ts';
import { parOf } from '../../src/engine/meta/finish.ts';
import { NAMES_UP_TO } from '../../src/format.ts';

let model: typeof import('../../src/ui/house/model.ts');
let bridge: typeof import('../../src/ui/bridge.ts');
let numbers: typeof import('../../src/ui/house/numbers.ts');
beforeAll(async () => { // the modules ask the browser for the motion setting when they are loaded
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  model = await import('../../src/ui/house/model.ts');
  bridge = await import('../../src/ui/bridge.ts');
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
  it('says how much heavier the next loop is, but only from 5% on', () => {
    const loop = spec().loops[0]!;
    const text = (here?: number, next?: number) => model.heavierText(model.heavier({ ...loop, ...(here && { weight: here }) }, { ...loop, ...(next && { weight: next }) })).replaceAll('\u00a0', ' ');
    expect(text()).toBe('');
    expect(text(1, 0.5)).toBe('taller house: 2× heavier');
    expect(text(undefined, 0.5)).toBe('taller house: 2× heavier');
    expect(text(0.5, undefined)).toBe('house 2× lighter');
    expect(text(0.3, 0.2)).toBe('taller house: 1.5× heavier');
    expect([text(1, 0.96), text(0.96, 1)]).toEqual(['', '']);
    expect([text(1, 0.9), text(0.9, 1)]).toEqual(['taller house: 1.11× heavier', 'house 1.11× lighter']);
    expect(model.heavier(loop, undefined)).toBe(1); // the last loop
  });
  it('a posture does to the income what its button says, under every trait and Dare', () => {
    const ordinary = (world: string, majors: typeof MAJORS) => House.start(houseOf({ world, majors, posts: 4, shelves: [6, 7] }, () => 0));
    const cases = [...MAJORS.map((id) => ({ id: id as string, h: ordinary('none', [id]) })), ...Object.keys(DARES).map((id) => ({ id, h: ordinary(id, []) }))];
    expect(cases.length).toBeGreaterThan(Object.keys(TRAITS).length);
    let checked = 0;
    for (const { id, h } of cases) {
      const cats = (Object.keys(h.spec.cats) as CatId[]).slice(0, 3);
      h.s.items.fill(4, 0, h.shelves - 1);
      cats.forEach((cat, pos) => h.place({ cat, pos, posture: (['shove', 'knead', 'nap'] as const)[pos]! }));
      h.refresh();
      bridge.connect({ game: { houses: [h], houseNow: () => h.s.at } } as never);
      for (const { cat, pos } of [...h.s.posts]) for (const posture of ['shove', 'stare', 'knead', 'nap'] as PostureId[]) {
        const said = model.previewSeat({ cat, pos, posture });
        const real = h.fork();
        if (said.why || !real.place({ cat, pos, posture }).ok) continue;
        expect(real.gross / h.gross, `${id} ${cat} ${posture}`).toBeCloseTo(said.income, 9);
        for (const p of real.s.posts) if (p.posture === 'knead') p.step = real.st.kneadCap;
        real.refresh();
        expect(real.gross / h.gross / said.grown, `${id} ${cat} ${posture}, grown`).toBeCloseTo(1, 9);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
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
