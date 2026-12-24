// Advice of the outer screens: which Keys first, what the third star asks, and the words for both.
import { describe, expect, it, vi } from 'vitest';
import { BRANCH_PAIRS, KEYS, TRAITS } from '../../src/content/index.ts';
import { finishHouseNow, Game, metaViews, type KeyId } from '../../src/engine/index.ts';
import { starRule } from '../../src/text/content.ts';
import { t } from '../../src/text/index.ts';
import { thirdStar } from '../../src/ui/meta/build.tsx';
import { type Ring, suggest } from '../../src/ui/meta/suggest.ts';

// the page modules look at the browser while they load; nothing is drawn here
vi.hoisted(() => {
  const nothing = () => undefined;
  Object.assign(globalThis, {
    addEventListener: nothing, matchMedia: () => ({ matches: false, addEventListener: nothing }),
    document: { hidden: false, addEventListener: nothing, documentElement: { dataset: {}, style: { setProperty: nothing }, getAnimations: () => [] } },
  });
});

const ring = (r: Partial<Ring>): Ring => ({ left: 0, owned: [], why: () => null, autos: [], bagFull: false, ...r });

describe('suggested Keys', () => {
  it('the first three Keys take the tapping away', () => {
    expect(suggest(ring({ left: 3 }))).toEqual(['key_t2', 'key_t3']);
    expect(suggest(ring({ left: 1 }))).toEqual(['key_t2']);
    expect(suggest(ring({ left: 6 }))).toEqual(['key_t2', 'key_t3', 'key_t1']);
  });
  it('not what an automation does already, not what is owned', () => {
    expect(suggest(ring({ left: 20, autos: ['au_stock', 'au_sweep'], owned: ['key_t1'] }))).toEqual(['key_t4', 'key_t9', 'key_b1']);
  });
  it('all of them fit together, with any number of Keys', () => {
    for (let left = 0; left < 40; left++) {
      const list = suggest(ring({ left }));
      expect(list.length).toBeLessThanOrEqual(3);
      expect(list.reduce((n, id) => n + KEYS[id]!.cost, 0)).toBeLessThanOrEqual(left);
    }
  });
  it('never the branch that would be closed, never more shelf for a bag that is not full', () => {
    const owned: KeyId[] = ['key_t1', 'key_t2', 'key_t3', 'key_t4', 'key_t9', 'key_a1', 'key_a2'];
    const list = suggest(ring({ left: 40, owned }));
    const [mine, closed] = BRANCH_PAIRS[0]!;
    expect(list.some((id) => KEYS[id]!.branch === closed)).toBe(false);
    expect(list.some((id) => KEYS[id]!.branch === mine)).toBe(true);
    expect(list).not.toContain('key_t10');
    expect(suggest(ring({ left: 40, owned, bagFull: true }))[0]).toBe('key_t10');
  });
  it('after the real first house, every one of them can be bought', () => {
    const g = Game.create(5);
    finishHouseNow(g, 0);
    const k = metaViews(g).keys();
    const list = suggest({ left: k.left, owned: g.s.run.tree, why: (id) => k.nodes.find((n) => n.id === id)?.why ?? null, autos: g.s.autos, bagFull: false });
    expect(list.slice(0, 2)).toEqual(['key_t2', 'key_t3']);
    for (const id of list) expect(g.dispatch({ type: 'buyKey', id })).toEqual({ ok: true });
  });
});

it('the third star: every trait by its own condition, and no riddle in a house without one', () => {
  for (const id of Object.keys(TRAITS)) expect(thirdStar([id])).toBe(starRule(id));
  expect(thirdStar(['tr_glass', 'tr_carpet'])).toBe(`${starRule('tr_glass')} ${starRule('tr_carpet')}`);
  expect(thirdStar([])).toBe(t('star.free'));
  expect(thirdStar([])).not.toContain('condition');
});
