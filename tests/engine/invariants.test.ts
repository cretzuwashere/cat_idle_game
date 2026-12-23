// ECONOMY E-14 for one house, on houses put together at random from the real content: any major with any kit, custom and law.
import { describe, expect, it } from 'vitest';
import {
  BOONS, CATS, CUSTOMS, HABITS, INSTINCTS, KEYS, LAWS, MINORS, QUIRKS, SOUVENIRS, STAMPS, STARS, TRAITS,
} from '../../src/content/index.ts';
import { candidatePlans } from '../../src/engine/house/plans.ts';
import { hash, rng } from '../../src/engine/rng.ts';
import { BASE_CAT, buildSheet } from '../../src/engine/sheet.ts';
import type { CatId, HabitId, HouseSpec, Placement, PostureId, SourceUse } from '../../src/engine/types.ts';
import { AUTO, House, houseView, kit, loopList, MANUAL, rich, source, spec } from '../helpers.ts';

const ids = <T extends string>(table: Record<T, unknown>) => Object.keys(table) as T[];
type Random = ReturnType<typeof rng>;
const pick = <T>(r: Random, list: readonly T[]): T => list[r.int(list.length)]!;

/** Everything at once is stronger and stranger than any real house: good for finding mistakes. */
function anyHouse(r: Random): HouseSpec {
  const some = <T>(list: T[], most: number) => r.sample(list, r.int(most + 1));
  const [law] = some(ids(LAWS), 1);
  const [custom] = some(ids(CUSTOMS), 1);
  const majors = r.sample(ids(TRAITS), 1 + r.int(2));
  const banned = new Set([...majors.map((m) => TRAITS[m]), law && LAWS[law], custom && CUSTOMS[custom]].flatMap((d) => d?.excludes ?? []));
  const sources: SourceUse[] = [...majors, ...(custom ? [custom] : []), ...(law ? [law] : []), ...some(ids(MINORS), 2)]
    .filter((id) => !banned.has(id)).map((id) => ({ id, power: 1, kit: false }));
  const things = [...some(ids(KEYS), 8), ...some(ids(SOUVENIRS), 3), ...some(ids(INSTINCTS), 3), ...some(ids(STAMPS), 3), ...some(ids(BOONS), 2), ...some(ids(STARS), 4)];
  sources.push(...things.map(kit));
  const team = r.sample(ids(CATS), 4 + r.int(8));
  const start = 2 + r.int(4);
  const posts = 1 + r.int(6);
  return spec({
    seed: r.int(1e9), sources, reversed: law === 'law_up', loops: loopList([start, start + 1 + r.int(4)], 1 + r.int(2), () => posts, () => 0.5),
    push: 1 + r.int(20), base: { vanSec: [0, 60, 100, 180][r.int(4)]! },
    cats: Object.fromEntries(team.map((id) => [id, buildSheet(BASE_CAT, [
      { id, mods: CATS[id].temper, power: 1 }, ...some(ids(QUIRKS), 2).map((q) => ({ id: q, mods: QUIRKS[q].temper, power: 1.25 })),
    ])])) as HouseSpec['cats'],
    drafts: { pool: ids(HABITS) as HabitId[], atStart: r.int(3), perTopple: 1, cards: 3, firstCards: 0, picks: 1, keepAtMost: 8, rerolls: 2 },
    startZoom: r.int(2) ? 'full' : 0,
  });
}

/** Something a player could press, sensible or not. Returns a description for the error message. */
function press(h: House, r: Random): boolean {
  const g = r.int(h.shelves + 1);
  const posture = (['shove', 'knead', 'stare', 'nap'] as PostureId[])[r.int(4)]!;
  const cat = pick(r, Object.keys(h.spec.cats) as CatId[]);
  const act = [
    () => h.stock(g, r.int(2) ? 'max' : 1 + r.int(5)),
    () => h.sweep(g),
    () => h.sweep(g),
    () => h.dash(),
    () => h.topple(),
    () => h.push(),
    () => h.place({ cat, pos: g, posture }),
    () => h.unplace(cat),
    () => h.setPlan(pick(r, [...candidatePlans(h, 8), []]), r.int(2) > 0),
    () => h.pickHabit(r.int(3), r.int(2) ? h.s.habits[0] ?? null : null),
    () => h.rerollDraft(),
    () => h.skipDraft(),
  ][r.int(12)]!;
  return act().ok;
}

function check(h: House): void {
  const { s } = h;
  for (const n of [h.income, h.gross, h.charge, s.cash, s.zoom, ...s.rubble, ...s.items]) {
    if (!(n >= 0 && n < 1e250)) throw new Error(`bad number ${n} at ${s.at}: ${JSON.stringify(s.spec.sources.map((x) => x.id))}`);
  }
  if (s.rubble.some((x) => x < 1) || s.items.some((n) => !Number.isInteger(n))) throw new Error('rubble below 1 or half an item');
  if (new Set(s.posts.map((p) => p.pos)).size < s.posts.length || s.posts.some((p) => p.pos >= h.shelves)) throw new Error('two cats on a shelf');
  if (s.posts.length > h.loopSpec.posts) throw new Error('too many cats');
  if (h.next < s.at) throw new Error('the next event lies in the past');
}

const CASES = Array.from({ length: 60 }, (_, i) => i);

describe('random houses', () => {
  it.each(CASES)('house %i: finite, legal, no wait too long, the same however it is cut, saved and pressed', (n) => {
    const world = rng(hash('any', n));
    const it0 = anyHouse(world);
    const auto = { ...AUTO, sweepGain: 1.1 + world.int(100) / 100, keepZoom: world.int(2), stockEvery: world.int(3) * 5, onlyWhenFull: world.int(3) === 0 };
    const make = () => { const h = House.start(it0, auto); h.setPlan(candidatePlans(h, 12)[n % 5] ?? [], true); return h; };
    const a = make();
    let b = make();
    const pressA = rng('press', n);
    const pressB = rng('press', n);
    const cuts = rng('cuts', n);
    for (let t = 0; t < 4000 && !a.s.done; t += 50) {
      if (!a.runTo(t, 20_000)) throw new Error(`20,000 events in 50 s: ${JSON.stringify(a.move)}`);
      a.settle(t);
      a.refresh();
      for (let x = Math.max(0, t - 50); x < t; x += 1 + cuts.int(20)) b.runTo(Math.min(x, t));
      if (cuts.int(4) === 0) b = new House(JSON.parse(JSON.stringify(b.s)));
      b.runTo(t);
      b.settle(t);
      b.refresh();
      check(a);
      expect(b.s).toEqual(a.s);
      const before = pressA.int(3) === 0 ? structuredClone(a.s) : null;
      pressB.int(3);
      const ok = press(a, pressA);
      expect(press(b, pressB)).toBe(ok);
      if (before && !ok) expect(a.s).toEqual(before); // refused = nothing happened
      check(a);
      houseView(a, t + 1);
    }
    // left alone it comes to its end: 600 s + 60 s per doubling, and at most one minute without income
    a.setPolicy(AUTO);
    if (!a.s.posts.length) a.setPlan(candidatePlans(a, 1)[0]!);
    const exempt = a.rules.some((r) => ['exactSweeps', 'timeLimit'].includes(r.name));
    let quiet = 0;
    let since = a.s.at;
    for (let n = 0; !a.s.done; n++) {
      if (n > 300_000) throw new Error(`no end: ${JSON.stringify(a.move)}`);
      a.step();
      check(a);
      if (a.income > 0) since = a.next < 1e15 ? a.next : a.s.at;
      else quiet = Math.max(quiet, a.s.at - since);
      if (a.s.at - a.s.loopAt > 20_000) throw new Error(`stuck in loop ${a.s.loop}: ${JSON.stringify(it0.sources.map((x) => x.id))}`);
    }
    if (!exempt) expect(quiet).toBeLessThanOrEqual(60);
  });
});

describe('no free growth (E-14.16 to 19)', () => {
  const KITS: [string, Partial<HouseSpec>][] = [
    ['charges per item', { sources: ['in_busy', 'sv_vacuum', 'key_d2', 'key_b5'].map(kit), habits: ['hb_mx10', 'hb_na3'] }],
    ['Night Shift with Domino and Chain Reaction', { sources: [kit('tr_night'), kit('in_busy')], habits: ['hb_sw2', 'hb_sw4', 'hb_sw1'] }],
    ['Echo with Domino', { sources: [kit('cp_4'), kit('in_copy')], habits: ['hb_sw2', 'hb_sw4'] }],
    ['Mittens and Tidy Paws with Chain Reaction', {
      habits: ['hb_sw4', 'hb_na3'], cats: { cat_a: { ...BASE_CAT, sweepCost: 0.6, sweepRefund: 0.3125 }, cat_b: { ...BASE_CAT, sweepRefund: 0.3125 } } as HouseSpec['cats'],
    }],
    ['Phantom Paw at night', { sources: [kit('tr_night'), kit('in_phantom')], habits: ['hb_sw2'] }],
  ];
  it.each(KITS)('%s: at one moment', (_name, over) => {
    const h = rich(over);
    h.setPlan((Object.keys(h.spec.cats) as CatId[]).slice(0, 4).map((cat, pos): Placement => ({ cat, pos, posture: 'shove' })), true);
    let paid = 0;
    let raises = 0;
    let free = 0;
    h.emit = (e) => { if (e.type === 'sweep' && e.gain > 1) { raises++; if (e.how === 'chain') free++; } };
    const bank = h.s.zoom;
    for (let round = 0; round < 40; round++) {
      for (let g = 0; g < h.top; g++) {
        const zoom = h.s.zoom;
        h.stock(g, Math.max(0, 20 - h.s.items[g]!)); // always back to the same twenty
        if (round && h.s.items[g] === 20) expect(h.s.zoom).toBe(zoom); // E-14.17
        const cost = h.whySweep(g) ? 0 : h.sweepCost(g);
        if (h.sweep(g).ok) { paid += cost; expect(h.s.zoom).toBeLessThanOrEqual(zoom + 20 * h.st.zoomPerBuy); }
      }
    }
    expect(h.s.at).toBe(0);
    expect(raises).toBeLessThanOrEqual(h.top); // the same twenty raise the rubble once per shelf
    expect(free).toBeLessThanOrEqual(h.top);
    expect(paid).toBeLessThanOrEqual(3 * (bank + 20 * h.top * h.st.zoomPerBuy) + 1);
  });

  it('a Sweep is possible in principle under every kit: the bank holds its price', () => {
    for (let n = 0; n < 300; n++) {
      const h = House.start(anyHouse(rng('bank', n)), MANUAL);
      for (let g = 0; g < h.top; g++) expect(h.st.zoomBank).toBeGreaterThanOrEqual(h.sweepCost(g));
    }
  });

  it('rubble after a Topple is never more than before it', () => {
    const h = rich({ sources: [source({}, { add: { keepRubble: 0.6 } }), kit('in_keepsake')], habits: ['hb_mx6'] });
    expect(h.st.keepRubble).toBe(0.7);
    h.stock(h.top, 1);
    for (let g = 0; g < 4; g++) { h.s.zoom = 5; h.stock(g, 15); h.sweep(g); }
    const before = [...h.s.rubble];
    h.s.items[h.top] = h.need;
    h.topple();
    h.s.rubble.forEach((x, g) => expect(x).toBeCloseTo(before[g]! ** (g < 5 ? 0.7 : 1), 9));
  });
});
