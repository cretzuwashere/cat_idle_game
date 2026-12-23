// The machine always reaches the Topple. A loop may be slow, but the Lean ends it (ECONOMY E-14.6): no Sweep, purchase or
// Dash may be repeated for ever because each single one looks worth it.
//
// More random houses: FUZZ=5000 npx vitest run tests/engine/progress.test.ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BALANCE, BOONS, CAPITALS, CATS, CUSTOMS, DARES, HABITS, INSTINCTS, KEYS, LAWS, MINORS, QUIRKS, SOURCES, SOUVENIRS, STAMPS, STARS, TRAITS,
} from '../../src/content/index.ts';
import { goalEta } from '../../src/engine/house/automation.ts';
import { RULES } from '../../src/engine/house/rules.ts';
import type { DareDef, SetupDef } from '../../src/content/schema.ts';
import { hash, rng, type Rng } from '../../src/engine/rng.ts';
import { BASE_CAT, buildSheet, NEVER } from '../../src/engine/sheet.ts';
import type { CatId, HabitId, HouseSpec, HouseState, Policy, Rule, SourceId, SourceUse, Stats } from '../../src/engine/types.ts';
import { AUTO, candidatePlans, House, kit, loopList, played, rich, RULE_HOUSES, source, spec } from '../helpers.ts';

const ids = <T extends string>(table: Partial<Record<T, unknown>>) => Object.keys(table) as T[];
const saved = (file: string): HouseState => JSON.parse(readFileSync(`tests/engine/fixtures/${file}.json`, 'utf8')) as HouseState;

describe('livelocks that happened', () => {
  it('Library Below + Thick Carpet, day 3 of a played game: a cheap Sweep every 15 s, nothing saved, no Topple', () => {
    const h = new House(saved('library-livelock'), true);
    const from = h.s.at;
    let sweeps = 0;
    h.emit = (e) => { if (e.type === 'sweep') sweeps++; };
    while (!h.s.done && h.s.at < from + 600) h.step();
    expect(h.s.done).toBe(true);
    expect(h.s.at - from).toBeLessThan(60);
    expect(sweeps).toBeLessThan(5);
  });

  it('Library Below + item limit + Phantom Paw, an Old Address of a played game: Sweeps "make room", but nothing leaves', () => {
    const h = new House(saved('phantom-livelock'), true);
    const from = h.s.at;
    let useless = 0;
    h.emit = (e) => { if (e.type === 'sweep' && e.gain <= 1) useless++; };
    while (!h.s.done && h.s.at < from + 3600) h.step();
    expect(h.s.done).toBe(true);
    expect(h.s.at - from).toBeLessThan(600);
    expect(useless).toBe(0);
  });

  it('a full house: the automation sweeps cheap things to make room, but not with Phantom Paw', () => {
    const next = (sources: SourceUse[]) => {
      const h = rich({ sources: [source({ itemLimit: { perShelf: 10 } }), ...sources] });
      h.s.items = h.s.items.map((_, g) => (g === 0 ? 50 : 0));
      h.s.rubble = h.s.rubble.map(() => 1e9); // no Sweep raises any rubble
      h.s.cash = h.price(1) * 100;
      h.s.zoom = 2;
      h.setPolicy({ ...AUTO, stock: false, top: false, topple: false, dash: false, packGain: undefined });
      return h.move;
    };
    expect(next([])).toMatchObject({ kind: 'sweep', goods: 0 });
    expect(next([kit('in_phantom')])).toBeNull();
  });

  it.each(['library-livelock', 'phantom-livelock'])('%s, cut anywhere, saved and loaded', (file) => {
    const whole = new House(saved(file), true);
    const from = whole.s.at;
    whole.runTo(from + 100);
    let cut = new House(saved(file), true);
    for (let t = 0; t <= 100; t += 0.7) {
      cut.runTo(from + t);
      cut = new House(JSON.parse(JSON.stringify(cut.s)) as HouseState, true);
    }
    cut.runTo(from + 100);
    expect(cut.s).toEqual(whole.s);
  });

  it('Library Below: a Sweep must save more time than the silence costs; the second one at the same moment costs none', () => {
    const h = rich({ sources: [kit('tr_library')], base: { vanSec: 0 } });
    h.s.zoom = 4;
    h.s.cash = 0;
    h.s.items[0] = 30;
    h.s.items[1] = 30;
    const income = () => { h.refresh(); return h.gross; };
    const next = (secondsToGoal: number) => {
      h.s.cash = h.goalCost() - income() * secondsToGoal;
      h.setPolicy({ ...AUTO, stock: false, packGain: undefined });
      return h.move;
    };
    expect(next(10)).toMatchObject({ kind: 'stock', goods: h.top });
    expect(next(1000)).toMatchObject({ kind: 'sweep', at: 0 });
    h.s.stopAt = h.s.at + 15; // somebody has just swept
    expect(next(10)).toMatchObject({ kind: 'sweep', at: 0 });
  });

  it('savings that miss a price only in the last bits are enough: after packing, income is too small to earn them', () => {
    const h = rich();
    const price = h.price(2);
    h.s.cash = price * (1 - 4e-16);
    expect(h.s.cash).toBeLessThan(price);
    expect(h.stock(2, 1).ok).toBe(true);
    expect(h.s.cash).toBe(0);
    h.s.cash = h.price(2) * (1 - 1e-9);
    expect(h.stock(2, 1)).toEqual({ ok: false, why: 'cash' });
  });

  it('Exactly Six: Zoomies kept for later, or a bank that must be full, do not keep the Topple waiting', () => {
    for (const over of [{ keepZoom: 9 }, { onlyWhenFull: true }] satisfies Partial<Policy>[]) {
      const h = played(RULE_HOUSES.exactSweeps(), { ...AUTO, ...over });
      while (h.s.loop === 0 && h.next < NEVER && h.s.at < 5000) h.step();
      expect(h.s.loop).toBe(1);
    }
  });
});

// ---------------------------------------------------------------- pairs: what changes a Sweep x what rewards or limits one
type Def = { mods?: Partial<Record<'add' | 'mul' | 'max' | 'min', object>>; rules?: object };
const defs = <T extends string>(table: Partial<Record<T, unknown>>) => Object.entries(table) as [string, Def][];
/** One carrier for every number that changes what a Sweep does or leaves. */
const SWEEP_STATS: (keyof Stats)[] = ['phantom', 'stacks', 'domino', 'splashUp', 'splashDown', 'chainCost', 'kneadKeep', 'sStare', 'shoveMemory', 'perSweep', 'pack', 'zoomPerBuy'];
const CHANGERS = SWEEP_STATS.map((key) => [...defs(INSTINCTS), ...defs(HABITS), ...defs(TRAITS)]
  .find(([, d]) => Object.values(d.mods ?? {}).some((x) => key in x))![0]);
/** Every trait, law, custom, capital and Dare with a rule that answers a Sweep, limits or frees it, or makes room matter. */
const SWEEP_HOOKS: (keyof Rule)[] = ['room', 'sweepStops', 'sweepIsFree', 'sweepLate', 'onSweep', 'blockSweep', 'shelfCounts', 'buyCare', 'charge', 'zoomCap'];
const ANSWERS = [...defs(TRAITS), ...defs(LAWS), ...defs(CUSTOMS), ...defs(CAPITALS), ...defs(DARES)]
  .filter(([, d]) => Object.keys(d.rules ?? {}).some((name) => SWEEP_HOOKS.some((x) => x in RULES[name as keyof typeof RULES])))
  .map(([id]) => id);
interface Late { house: HouseSpec; policy: Policy; plan: number }
const PAIRS = ANSWERS.flatMap((rule) => CHANGERS.map((kit): [string, string] => [rule, kit]));

function lotSetup(r: Rng): SetupDef {
  const start = 3 + r.int(7);
  return { start, end: Math.min(12, start + 1 + r.int(4)), posts: 3 + r.int(6), floors: 1 + r.int(2) };
}

/** A late kit: up to every Key, many Habits, rubble without end, in a house that is much too easy or much too hard. */
function lateHouse(n: number, [rule, change]: [string, string] | [] = []): Late {
  const r = rng(hash('late', n));
  const wanted = <T extends string>(table: Partial<Record<T, unknown>>, id: string | undefined): T | undefined => (id && id in table ? id as T : undefined);
  const some = <T>(list: T[], least: number, most: number) => r.sample(list, least + r.int(most - least + 1));
  // A Dare is built as the game does it (dareSpec in meta/spec.ts): its own shelves and posts, majors and a law only where
  // it asks for them, and nothing of the current run. Exactly 3 Sweeps under a law without Sweeps cannot be won.
  const dare = wanted(DARES, rule) ?? (r.int(6) ? undefined : r.sample(ids(DARES), 1)[0]);
  const own: DareDef | undefined = dare && DARES[dare];
  const first = wanted(TRAITS, rule) ?? wanted(TRAITS, change) ?? ids(TRAITS)[n % ids(TRAITS).length]!; // every major in turn
  const second = wanted(TRAITS, change);
  const majors = own ? r.sample(ids(TRAITS), own.majors ?? 0) : [first, ...(second && second !== first ? [second] : some(ids(TRAITS).filter((x) => x !== first), 0, 1))];
  const law = own ? r.sample(ids(LAWS), own.randomLaw ? 1 : 0)[0] : wanted(LAWS, rule) ?? some(ids(LAWS), 0, 1)[0];
  const custom = own ? undefined : wanted(CUSTOMS, rule) ?? wanted(CAPITALS, rule) ?? some([...ids(CUSTOMS), ...ids(CAPITALS)], 0, 1)[0];
  const banned = new Set([...majors.map((x) => TRAITS[x]), law && LAWS[law], custom && SOURCES[custom]]
    .flatMap((d) => (d as { excludes?: string[] } | undefined)?.excludes ?? []));
  const names: SourceId[] = [...majors, ...(custom ? [custom] : []), ...(law ? [law] : []), ...(own ? [] : some(ids(MINORS), 0, 3))].filter((x) => !banned.has(x));
  const sources: SourceUse[] = names.map((id) => ({ id, power: 1, kit: false }));
  if (dare) sources.push({ id: dare, power: 1, kit: false });
  const instinct = wanted(INSTINCTS, change);
  if (instinct) sources.push(kit(instinct));
  for (const [table, least, most] of [[KEYS, 6, 22], [SOUVENIRS, 0, 8], [INSTINCTS, 0, 4], [STAMPS, 0, 8], [BOONS, 0, 4], [STARS, 0, 12]] as const) {
    sources.push(...some(ids<string>(table).filter((x) => x !== instinct), least, most).map(kit));
  }
  const { start, end, posts = 4, floors = 1 } = own?.setup ?? lotSetup(r);
  const house = spec({
    seed: r.int(1e9), sources, reversed: law === 'law_up', loops: loopList([start, end], floors, () => posts, () => 0.5),
    push: 10 ** (r.int(25) / 2 - 2), base: { vanSec: [0, 60, 100, 180][r.int(4)]! },
    cats: Object.fromEntries(r.sample(ids(CATS), 5 + r.int(9)).map((id) => [id, buildSheet(BASE_CAT, [
      { id, mods: CATS[id].temper, power: 1 + r.int(5) / 4 }, ...some(ids(QUIRKS), 0, 2).map((q) => ({ id: q, mods: QUIRKS[q].temper, power: 1.25 })),
    ])])) as Record<CatId, typeof BASE_CAT>,
    drafts: { ...spec().drafts, perTopple: 0 }, habits: [...new Set([...some(ids(HABITS) as HabitId[], 3, 7), ...(wanted(HABITS, change) ? [change as HabitId] : [])])],
  });
  const policy: Policy = {
    ...AUTO, sweepGain: 1.1 + r.int(100) / 100, keepZoom: r.int(3) ? 0 : 1, onlyWhenFull: r.int(4) === 0, stockEvery: r.int(4) ? 0 : 5,
    saveForTop: r.int(3) ? 0 : 20, dash: r.int(3) > 0,
    ...(r.int(3) ? {} : { packGain: undefined }), ...(r.int(5) ? {} : { withinTopple: 60 }),
  };
  return { house, policy, plan: r.int(5) };
}

/** ECONOMY E-14.6: how long the goal takes with empty shelves, idle cats and the Lean alone. */
function leanBound(h: House): number {
  let push = h.spec.push * (h.loopSpec.weight ?? 1) * h.loopSpec.boost;
  for (const r of h.rules) if (r.name === 'heat') push *= (r.p as { push: number }).push;
  const doublings = Math.max(0, Math.ceil(Math.log2(h.goalCost() / (push * 60))));
  return Math.max(h.st.leanAfter, h.st.leanFalls) + BALANCE.leanFast * doublings + 60 + h.st.vanSec; // the doublings before the fall come on top
}

/** Plays a house to its end and says what goes on for longer than it may. */
function play(n: number, { house, policy, plan }: Late): void {
  const h = House.start(house, policy);
  h.setPlan(candidatePlans(h, 12)[plan] ?? [], true);
  const say = (what: string) => `house ${n}, loop ${h.s.loop}: ${what}. ${house.sources.map((x) => x.id).join(' ')} | ${house.habits.join(' ')} | ${JSON.stringify(policy)}`;
  let limit = leanBound(h);
  let loop = 0;
  let near = 0; // seconds spent with the goal less than a second of income away
  for (let steps = 0; ; steps++) {
    const t = h.s.at;
    // a Topple that waits for its number of Sweeps may wait for Zoomies, but not with the Zoomies in the bank
    const charging = h.s.zoom < h.st.sweepCost && h.rules.some((x) => (x.impl.sweepsOwed?.(h, x.p, h.ruleState(x)) ?? 0) > 0);
    const close = goalEta(h) < 1 && !charging;
    h.step();
    const toppled = h.s.loop !== loop;
    if ((toppled ? h.s.log.at(-1)!.sec : h.s.at - h.s.loopAt) > limit) throw new Error(say(`longer than the Lean allows (${limit} s)`));
    if (h.s.done) break;
    if (toppled) { loop = h.s.loop; limit = leanBound(h); near = 0; } else if (close) near += h.s.at - t;
    if (h.next === NEVER) throw new Error(say('nothing will ever happen again'));
    if (near > 200) throw new Error(say('the goal is paid for, but the Topple does not come'));
    if (steps > 300_000) throw new Error(say('too many events'));
  }
}

describe('strong late kits', () => {
  const COUNT = Number(process.env.FUZZ ?? 60);
  it.each(Array.from({ length: Math.ceil(COUNT / 12) }, (_, i) => i * 12))('houses %i and the next eleven, under every trait, custom, law and Dare', (from) => {
    for (let n = from; n < from + 12; n++) play(n, lateHouse(n));
  });

  it('houses that never toppled before 2026-12-23', () => {
    // saved as they were: the numbers draw other houses as soon as there is new content
    for (const x of JSON.parse(readFileSync('tests/engine/fixtures/never-toppled.json', 'utf8')) as (Late & { was: number })[]) play(x.was, x);
  });

  // PAIRS=20 plays every pair in 20 different houses
  const ROUNDS = Number(process.env.PAIRS ?? 1);
  it.each(ANSWERS)('%s with everything that changes what a Sweep does', (rule) => {
    PAIRS.forEach((pair, i) => { if (pair[0] === rule) for (let k = 0; k < ROUNDS; k++) { const n = 10_000 + k * PAIRS.length + i; play(n, lateHouse(n, pair)); } });
  });
});
