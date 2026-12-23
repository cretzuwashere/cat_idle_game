import { describe, expect, test } from 'vitest';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import * as stats from '../../src/admin/stats.ts';
import {
  buildWish, clashes, dealDraft, finishHouseNow, finishLoop, finishRunNow, goTo, GROUPS, LENGTH, RESOURCES, ROAD, takeHabit, wishSpec, type HouseWish,
} from '../../src/admin/tools.ts';
import * as C from '../../src/content/index.ts';
import { Game, type CustomId, type HabitId, type LawId, type MinorId, type RunOrder, type TraitId } from '../../src/engine/index.ts';
import { decode, encode } from '../../src/save/envelope.ts';

const at = (kind: RunOrder['kind'], index = 1, seed = 1) => { const g = Game.create(seed); expect(goTo(g, kind, index)).toEqual({ ok: true }); return g; };
/** what the panel does after an edit: through the save format and its checks */
const reload = (g: Game) => { const d = decode(encode(g.s, 0)); expect(d.repairs).toEqual([]); return Game.load(d.state); };
const keys = <T extends string>(x: Partial<Record<T, unknown>>) => Object.keys(x) as T[];

describe('jumps', () => {
  // how long a jump may take is checked in e2e/admin.spec.ts
  test('every run can be reached and plays on', () => {
    for (const kind of ROAD) for (const index of new Set([1, LENGTH[kind]])) {
      const g = reload(at(kind, index));
      expect([g.s.run.kind, g.s.run.index]).toEqual([kind, index]);
      g.advance(600);
      expect(g.s.t).toBeGreaterThan(599);
      for (const [, view] of [['info', stats.info], ['soon', stats.soon], ['extra', stats.extra]] as const) for (const row of view(g)) expect(row.join(' ')).not.toMatch(/undefined|NaN/);
    }
  }, 120_000);

  test('wishes: bylaw, custom and law are the ones chosen', () => {
    const g = Game.create(2);
    const law = keys<LawId>(C.LAWS)[2]!;
    const custom = keys<CustomId>(C.CUSTOMS)[1]!;
    const bylaw = keys(C.BYLAWS)[1]!;
    expect(goTo(g, 'district', 3, { bylaw }).ok).toBe(true);
    expect(g.s.run.bylaw).toBe(bylaw);
    expect(goTo(g, 'country', 2, { custom }).ok).toBe(true);
    expect(g.s.run.customs).toContain(custom);
    expect(goTo(g, 'eclipse', 1, { law }).ok).toBe(true);
    expect(g.s.run.law).toBe(law);
    expect(goTo(g, 'district', 2)).toEqual({ ok: false, why: 'order' });
  });

  test('loop, house and run can be finished', () => {
    const g = Game.create(1);
    expect(finishLoop(g).ok).toBe(true);
    expect(g.view(0)!.loop).toBe(1);
    expect(finishHouseNow(g).ok).toBe(true);
    const h = at('litter', 2);
    expect(finishRunNow(h).ok).toBe(true);
    expect(h.s.run.complete).toBe(true);
  });

  test('recorded checkpoints open and play', async () => {
    const list = await listCheckpoints();
    expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
    for (const c of list) {
      const g = Game.load(decode(encode(await openCheckpoint(c), 0)).state);
      g.advance(60);
      expect(c.group && c.name, c.id).toBeTruthy();
    }
  }, 60_000);
});

describe('edits', () => {
  test('resources arrive as typed', () => {
    const g = at('eclipse', 2);
    g.dispatch({ type: 'build', hh: 0, order: { kind: 'lot', offer: g.s.run.slots.find((x) => x.offers.length)!.offers[0]! } });
    for (const r of RESOURCES) {
      if (r.why?.(g)) continue;
      const n = r.big ? Math.max(r.get(g), r.least!(g)) + 1.5 : 3;
      r.set(g, n);
      expect(r.get(reload(g)), r.id).toBeCloseTo(n, 6);
    }
    expect(RESOURCES.filter((r) => r.why?.(g)).map((r) => r.id)).toEqual([]);
  });

  test('everything can be unlocked at once in any layer, and the game plays on', () => {
    for (const g of [Game.create(4), at('district', 2), at('moon')]) {
      for (const group of GROUPS) for (const id of group.ids) group.give(g.s, id);
      const h = reload(g);
      for (const group of GROUPS) for (const id of group.ids) expect(group.has(h.s, id), `${group.id} ${id}`).toBe(true);
      h.advance(3600);
      expect(finishHouseNow(h).ok || !h.houses[0]).toBe(true);
    }
  }, 60_000);

  test('the chosen Habits are the next draft, or taken at once', () => {
    const cards = keys<HabitId>(C.HABITS).slice(3, 6);
    const g = Game.create(1);
    expect(dealDraft(g.s, 0, cards).ok).toBe(true);
    const h = reload(g);
    expect(h.view(0)!.draft!.cards).toEqual(cards);
    expect(h.dispatch({ type: 'habit', hh: 0, card: 1 }).ok).toBe(true);
    expect(h.houses[0]!.s.habits).toEqual([cards[1]]);
    expect(takeHabit(h, 0, cards[0]!).ok).toBe(true);
    expect(takeHabit(h, 0, cards[0]!).ok).toBe(false);
    expect(h.houses[0]!.s.habits).toContain(cards[0]);
  });
});

describe('any house', () => {
  const base: HouseWish = {
    kind: 'district', index: 2, last: false, seed: 77, address: 42, majors: [], turns: false, minors: [], laws: [], customs: [], bylaw: null, kit: true,
  };
  const [m1, m2] = keys<TraitId>(C.TRAITS) as [TraitId, TraitId];
  const [n1] = keys<MinorId>(C.MINORS) as [MinorId];
  const [l1, l2] = keys<LawId>(C.LAWS) as [LawId, LawId];

  test('has exactly the seed, address and rules asked for', () => {
    const g = at('district', 2);
    const run = JSON.stringify(g.s.run);
    for (const w of [
      { ...base, majors: [m1] }, { ...base, majors: [m1, m2], turns: true, minors: [n1] }, { ...base, kind: 'eclipse', laws: [l1], last: true },
      { ...base, kind: 'endless', index: 1, majors: [m2], minors: [n1], laws: [l1, l2] }, { ...base, kind: 'country', customs: keys<CustomId>(C.CUSTOMS).slice(0, 1), last: true },
    ] satisfies HouseWish[]) {
      const spec = wishSpec(g, w)!;
      expect([spec.seed, spec.address, [...spec.majors].sort(), spec.minors, [...spec.laws].sort(), spec.customs]).toEqual([77, 42, [...w.majors].sort(), w.minors, [...w.laws].sort(), w.customs]);
      expect(JSON.stringify(g.s.run)).toBe(run);
    }
  });

  test('stands in front, the house of the run waits and comes back, nothing is paid', () => {
    const g = at('litter', 2);
    g.dispatch({ type: 'build', hh: 0, order: { kind: 'lot', offer: g.s.run.slots.find((x) => x.offers.length)!.offers[0]! } });
    const mine = g.s.households[0]!.house!.spec.seed;
    expect(buildWish(g, { ...base, majors: [m1] })).toEqual({ ok: true });
    let h = reload(g);
    expect(h.view(0)!.spec.seed).toBe(77);
    h.advance(300);
    expect(buildWish(h, { ...base, seed: 78 }).ok).toBe(true); // a second one replaces the first
    h = reload(h);
    const { keys: had, slots } = structuredClone(h.s.run);
    expect(finishHouseNow(h).ok).toBe(true);
    expect(h.s.households[0]!.house!.spec.seed).toBe(mine);
    expect(h.s.run.keys).toBe(had);
    expect(h.s.run.slots.map((x) => x.state)).toEqual(slots.map((x) => x.state));
  });

  test('every rule can be built on its own and played', () => {
    const g = at('eclipse', 2);
    const wishes: Partial<HouseWish>[] = [
      ...keys<TraitId>(C.TRAITS).map((x) => ({ majors: [x] })), ...keys<MinorId>(C.MINORS).map((x) => ({ minors: [x] })),
      ...keys<LawId>(C.LAWS).map((x) => ({ laws: [x] })), ...keys<CustomId>(C.CUSTOMS).map((x) => ({ customs: [x] })),
    ];
    for (const w of wishes) {
      const h = Game.load(structuredClone(g.s));
      expect(buildWish(h, { ...base, ...w }), JSON.stringify(w)).toEqual({ ok: true });
      const k = reload(h);
      k.advance(120);
      for (const view of [stats.income, stats.sources, stats.sheet]) for (const row of view(k, 0)) expect(row.join(' '), JSON.stringify(w)).not.toMatch(/undefined|NaN/);
    }
  }, 60_000);

  test('names the pairs that no street would offer', () => {
    const [a] = keys<TraitId>(C.TRAITS).filter((x) => C.TRAITS[x]!.excludes?.length);
    if (a) expect(clashes([a, C.TRAITS[a]!.excludes![0]!])).toHaveLength(1);
    expect(clashes([m1])).toEqual([]);
  });
});
