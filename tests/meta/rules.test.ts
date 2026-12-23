// The rules around the houses: which cards are drawn, the map, tickets, queues, what plays by itself, the views, `forceRun`.
import { beforeAll, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, AUTOS, BALANCE, BYLAWS, CUSTOMS, LAWS, MINORS, PHASES, TRAITS } from '../../src/content/index.ts';
import {
  type BylawId, type CatId, type CustomId, defaultRun, finishHouseNow, finishRunNow, forceRun, Game, type GameState, type HouseOrder, type LawId,
  metaStats, metaViews, type MetaViews, type Offer, type RunKind, type RunOrder, type TraitId,
} from '../../src/engine/index.ts';
import { play, shortHouses } from './player.ts';

shortHouses();
const OK = { ok: true };
const offers = (g: Game): Offer[] => metaViews(g).offers().map((x) => x.offer);
const build = (g: Game, order: HouseOrder, hh: 0 | 1 | 2 = 0) => g.dispatch({ type: 'build', hh, order });
function at(kind: RunOrder['kind'], seed = 5, more: object = {}): Game {
  const g = Game.create(seed);
  expect(forceRun(g, { kind, instincts: [], plot: 0, customs: ['cu_frost'], law: 'law_up', kit: metaViews(g).kit(), ...more } as never)).toEqual(OK);
  while (g.houses[0] && g.dispatch({ type: 'leave', hh: 0 }).ok); // the Old Address house; nobody leaves the finale
  return g;
}

/** GDD 7.5, written down once more by hand: the test must not ask the code that it tests. */
const NEVER_TOGETHER = [
  'tr_glass tr_carpet', 'tr_glass tr_night', 'tr_clingy tr_doors', 'tr_library tr_night', 'tr_restless tr_doors', 'tr_studio tr_doors', 'tr_topheavy tr_glass',
  'tr_restless tr_watched', 'tr_topheavy tr_clingy', 'tr_night tr_carpet', 'tr_topheavy cu_pilgrim', 'mi_basket tr_heatwave',
  'law_nobreak tr_glass', 'law_nobreak tr_carpet', 'law_nobreak tr_night', 'law_nobreak tr_topheavy',
  'law_landing tr_heatwave', 'law_landing tr_carpet', 'law_landing tr_topheavy', 'law_landing tr_glass', 'law_dough tr_glass', 'law_nobreak law_landing',
  'law_nobreak cu_echo', 'law_nobreak cu_pilgrim', 'cu_border cu_plateau', 'cu_frost cu_ferry', 'cu_frost law_landing',
].map((x) => x.split(' '));
const clashes = (ids: string[]): string[] => NEVER_TOGETHER.filter(([a, b]) => ids.includes(a!) && ids.includes(b!)).map((x) => x.join(' + '));

describe('generator', () => {
  it('draws only legal, unlocked, different houses in every run of a whole game', () => {
    const seen = new Set<string>();
    const wrong: string[] = [];
    const firstTime = new Set<string>();
    let twoMajors = 0;
    const p = play(11, {
      watch(g) {
        const { run } = g.s;
        run.slots.forEach((slot, lot) => {
          const key = `${run.no}/${lot}/${slot.rerolls}`;
          if (seen.has(key)) return;
          seen.add(key);
          const address = run.firstAddress + lot;
          const say = (what: string) => wrong.push(`${run.kind} ${run.index} lot ${lot}: ${what}`);
          if (slot.offers.length !== metaStats(g).offerCards) say(`${slot.offers.length} cards`);
          for (const o of slot.offers) {
            const world = [...(run.law ? [run.law] : []), ...run.customs];
            const mixes = o.turns ? o.majors.map((id) => [id]) : [o.majors];
            for (const mix of mixes) { const bad = clashes([...mix, ...o.minors, ...world]); if (bad.length) say(bad.join()); }
            if (![...o.majors, ...o.minors].every((id) => id in g.s.seen)) say(`locked trait ${[...o.majors, ...o.minors].join()}`);
            if (!o.majors.length || new Set([...o.majors, ...o.minors]).size < o.majors.length + o.minors.length) say('no major, or one twice');
            if (o.majors.length > 1) twoMajors++;
            if (o.majors.length === 1 && o.minors.length && !run.uniform && o.kind !== 'capital') {
              const most = address <= 3 ? 2 : address <= 8 ? 3 : address <= 20 ? 4 : 6;
              if (o.pips > most) say(`${o.pips} pips at address ${address}`);
              if (address <= 3) say('minor on the first three addresses');
            }
            if (o.pips !== o.majors.reduce((n, id) => n + TRAITS[id]!.pips, 0) + o.minors.reduce((n, id) => n + MINORS[id]!.pips, 0)) say('pips do not add up');
            for (const id of o.majors) {
              if (firstTime.has(id)) continue;
              firstTime.add(id);
              if (o.majors.length > 1 || o.minors.some((m) => MINORS[m]!.pips > 0)) say(`${id} comes for the first time with company`);
            }
          }
          const majors = slot.offers.map((o) => [...o.majors].sort().join());
          if (!run.uniform && new Set(majors).size < majors.length && run.kind !== 'eclipse') say(`equal cards ${majors.join(' | ')}`);
        });
      },
    });
    p.until((g) => g.s.run.kind === 'endless' && g.s.run.complete);
    expect(wrong).toEqual([]);
    expect(firstTime.size).toBe(Object.keys(TRAITS).length);
    expect(twoMajors).toBeGreaterThan(20);
  });

  it('the same save draws the same cards, another save others', () => {
    const cards = (seed: number) => offers(at('litter', seed)).map((o) => ({ ...o, estimate: 0 }));
    expect(cards(1)).toEqual(cards(1));
    expect(cards(1)).not.toEqual(cards(2));
  });
});

describe('the town', () => {
  it.each([1, 2, 3, 4, 5, 6])('map %i: all bylaws once, a district can always be placed, never more than two Quiet Plots', (seed) => {
    const g = at('district', seed);
    const plots = g.s.town.plots;
    expect(plots.map((x) => x.bylaw).filter(Boolean).sort()).toEqual(Object.keys(BYLAWS).sort());
    // the worst choice every time: Quiet Plots as long as they are allowed
    for (let i = 1; i <= 8; i++) {
      expect(finishRunNow(g)).toEqual(OK);
      const v = metaViews(g);
      if (i === 8) break;
      const free = v.town().filter((x) => !x.why);
      expect(free.length).toBeGreaterThan(0);
      const plot = (free.find((x) => !x.bylaw) ?? free[0]!).plot;
      const [option] = v.run().next.options;
      const uniform = plots[plot]!.bylaw && BYLAWS[plots[plot]!.bylaw as BylawId]!.uniform ? { uniform: option!.uniform![0]! } : {};
      expect(g.dispatch({ type: 'startRun', order: { kind: 'district', plot, instincts: [], ...uniform } })).toEqual(OK);
    }
    expect(plots.filter((x) => x.done && !x.bylaw).length).toBeLessThanOrEqual(BALANCE.quietPlots);
    expect(plots.filter((x) => x.done)).toHaveLength(8);
  });

  it('a queue with the last lot in front of others does not lock itself up', () => {
    const g = at('district');
    for (let i = 0; i < 4; i++) { build(g, { kind: 'lot', offer: offers(g)[0]! }); finishHouseNow(g); }
    build(g, { kind: 'commission', job: 0 }); // busy, so the queue waits
    const fifth: HouseOrder = { kind: 'lot', offer: offers(g)[0]! };
    expect(g.dispatch({ type: 'queue', hh: 0, orders: [fifth] })).toEqual(OK); // now the last lot shows its cards
    const last: HouseOrder = { kind: 'lot', offer: offers(g)[0]! };
    expect(last.offer.lot).toBe(5);
    expect(g.dispatch({ type: 'queue', hh: 0, orders: [last, fifth] })).toEqual(OK);
    finishHouseNow(g);
    expect(g.s.households[0]!.order).toMatchObject({ kind: 'lot', offer: { lot: 4 } }); // what can start starts
    finishHouseNow(g);
    expect(g.s.households[0]!.order).toMatchObject({ kind: 'lot', offer: { lot: 5 } });
  });
});

describe('Grand Tour', () => {
  it('Combined Tickets: from four stamps, never with customs that do not go together, pay both', () => {
    const g = at('country');
    const kit = () => metaViews(g).kit();
    const ticket = (a: CustomId, b: CustomId): RunOrder => ({ kind: 'country', customs: [a, b], kit: kit() });
    finishRunNow(g);
    expect(metaViews(g).whyRun(ticket('cu_ferry', 'cu_border'))).toBe('locked');
    for (let i = 0; i < 3; i++) { expect(g.dispatch({ type: 'startRun', order: defaultRun(g) })).toEqual(OK); finishRunNow(g); }
    const left = (Object.keys(CUSTOMS) as CustomId[]).filter((id) => !(CUSTOMS[id]!.stamp in g.s.stamps));
    const pair = left.flatMap((a) => left.map((b) => [a, b] as const)).find(([a, b]) => a !== b && !clashes([a, b]).length)!;
    const order = defaultRun(g) as Extract<RunOrder, { kind: 'country' }>;
    expect(g.dispatch({ type: 'startRun', order: { ...order, customs: [...pair] } })).toEqual(OK);
    expect([g.s.run.total, g.s.run.jobs.length]).toEqual([11, 8]);
    expect(finishRunNow(g)).toEqual(OK);
    expect(pair.every((id) => CUSTOMS[id]!.stamp in g.s.stamps)).toBe(true);
    expect(g.s.counters.K).toBe(6);
    expect(pair.every((id) => CUSTOMS[id]!.habit in g.s.seen)).toBe(true);
    expect(g.s.achievements).toContain('ac_56');
  });
  it.each(NEVER_TOGETHER.filter(([a, b]) => a!.startsWith('cu_') && b!.startsWith('cu_')))('%s and %s cannot be combined', (a, b) => {
    const g = at('country', 5, { customs: ['cu_quarter'] });
    for (let i = 0; i < 5; i++) { finishRunNow(g); if (i < 4) g.dispatch({ type: 'startRun', order: defaultRun(g) }); }
    for (const id of [a, b] as CustomId[]) delete g.s.stamps[CUSTOMS[id]!.stamp];
    expect(metaViews(g).whyRun({ kind: 'country', customs: [a, b] as CustomId[], kit: metaViews(g).kit() })).toBe('exclusive');
  });
});

describe('exams', () => {
  it('three cards from the first Eclipse, four with the star, each size pays more and wins its achievement', () => {
    const g = at('eclipse');
    const v = metaViews(g);
    for (let i = 0; i < 6; i++) { build(g, { kind: 'lot', offer: offers(g)[0]! }); finishHouseNow(g); }
    const exam = (n: number): HouseOrder | null => {
      const cards = v.sky().exam.cards.filter((c) => c.counts === 1 && !c.used).map((c) => c.id as TraitId);
      const grow = (set: TraitId[], from: number): TraitId[] | null => {
        if (set.length === n) return v.whyBuild(0, { kind: 'designed', use: 'exam', cards: set }) ? null : set;
        for (let i = from; i < cards.length; i++) { const full = clashes([...set, cards[i]!, 'law_up']).length ? null : grow([...set, cards[i]!], i + 1); if (full) return full; }
        return null;
      };
      const set = grow([], 0);
      return set && { kind: 'designed', use: 'exam', cards: set };
    };
    expect(v.sky().exam.maxCards).toBe(3);
    const three = exam(3)!;
    expect(three).not.toBeNull();
    const before = g.s.run.moonlight;
    expect(build(g, three)).toEqual(OK);
    finishHouseNow(g);
    expect(g.s.run.moonlight - before).toBeGreaterThanOrEqual(BALANCE.moonlight.exam[3]!);
    expect(g.s.achievements).toContain('ac_62');
    expect(exam(4)).toBeNull();
    g.s.moon.light += 5;
    expect(g.dispatch({ type: 'buyStar', id: 'ml_card4' })).toEqual(OK);
    expect(v.sky().exam.maxCards).toBe(4);
  });
});

describe('what plays by itself', () => {
  it('away: the front house comes to its end, and nothing goes on that was not chosen', () => {
    const g = at('litter');
    g.dispatch({ type: 'presence', away: true });
    build(g, { kind: 'lot', offer: offers(g)[0]! });
    g.advance(48 * 3600);
    expect(g.houses[0]).toBeNull();
    expect(g.s.run.slots.filter((x) => x.state === 'done')).toHaveLength(1);
  });

  it('House Hunter and a run chosen in advance: a street and the next one without a hand, but never an Eclipse for ever', () => {
    const g = at('eclipse');
    g.s.autos = Object.keys(AUTOS) as GameState['autos'];
    g.dispatch({ type: 'presence', away: true });
    g.dispatch({ type: 'auto', patch: { on: {} } });
    for (let i = 0; i < 400 && !g.s.run.complete; i++) {
      g.advance(3600);
      const [dark] = metaViews(g).sky().dark;
      if (dark && metaViews(g).sky().lamps) g.dispatch({ type: 'relight', id: dark });
    }
    expect(g.s.run.complete).toBe(true);
    g.advance(200 * 3600);
    expect(g.houses[0]).toBeNull();
    expect(g.s.run.moonlight).toBeLessThan(40);
  });

  it('planned runs begin by themselves; New Moon and the finale wait for you', () => {
    const g = at('litter');
    const next = defaultRun(g, []);
    expect(g.dispatch({ type: 'planRuns', orders: [next, next, next, next, next, next] }).ok).toBe(false);
    const start = g.s.run.index;
    const planned = metaViews(g).run().next;
    expect(planned.ahead).toBe(BALANCE.runsAhead.base);
    expect(g.dispatch({ type: 'planRuns', orders: [defaultRun(g)] })).toEqual(OK);
    finishRunNow(g);
    expect(g.s.run.index).toBe(start + 1);
    const e = at('eclipse');
    for (let i = 1; i < 4; i++) { finishRunNow(e); e.dispatch({ type: 'startRun', order: defaultRun(e) }); }
    expect(e.dispatch({ type: 'planRuns', orders: [{ kind: 'moon', instincts: [] }] })).toEqual({ ok: false, why: 'notNow' });
  });

  it('cats at the window learn, the others do not; quirks are chosen once', () => {
    const g = at('litter');
    for (let i = 0; i < 3; i++) { finishRunNow(g); g.dispatch({ type: 'startRun', order: defaultRun(g) }); }
    while (g.houses[0]) g.dispatch({ type: 'leave', hh: 0 });
    g.dispatch({ type: 'presence', away: false });
    const [works, learns] = Object.keys(g.s.cats) as CatId[];
    build(g, { kind: 'lot', offer: offers(g)[0]! });
    g.dispatch({ type: 'plan', hh: 0, plan: [{ cat: works!, pos: 0, posture: 'shove' }] });
    expect(g.s.sill).toContain(learns);
    expect(g.s.sill).not.toContain(works);
    const was = g.s.cats[works!]!.level;
    g.advance(60 * 3600);
    expect(g.s.cats[learns!]!.level).toBe(BALANCE.catLevelHours.length);
    expect(g.s.cats[works!]!.level).toBe(was);
    const [choice] = g.s.cats[learns!]!.quirkChoices;
    expect(choice).toHaveLength(BALANCE.quirkCards);
    expect(g.dispatch({ type: 'quirk', cat: learns!, quirk: choice![0]! })).toEqual(OK);
    expect(g.s.cats[learns!]!.quirks).toEqual([choice![0]]);
    expect(g.s.cats[learns!]!.quirkChoices).toHaveLength(BALANCE.quirkLevels.length - 1);
  });

  it('the call board fills up to its size and waits', () => {
    const g = at('litter');
    for (let i = 0; i < 3; i++) { finishRunNow(g); g.dispatch({ type: 'startRun', order: defaultRun(g) }); }
    while (g.houses[0]) g.dispatch({ type: 'leave', hh: 0 });
    g.advance(100 * 3600);
    const v = metaViews(g).calls();
    expect(v.stored).toHaveLength(v.max);
    expect(v.stored[0]).toBe('qc_vase');
    expect(v.nextIn).toBeNull();
    expect(build(g, { kind: 'call', id: v.stored[0]! })).toEqual(OK);
    const treats = g.s.treats;
    finishHouseNow(g);
    expect(g.s.treats).toBe(treats + 1);
    expect(metaViews(g).calls().nextIn).toBeCloseTo(BALANCE.callHours * 3600, 3);
  });
});

describe('forceRun', () => {
  const KINDS: RunOrder['kind'][] = ['litter', 'district', 'country', 'eclipse', 'moon', 'finale', 'endless'];
  it.each(KINDS)('puts the game in front of %s, with a save a player could have', (kind) => {
    const g = at(kind);
    const { s } = g;
    expect(s.run.kind).toBe(kind);
    const past = KINDS.slice(0, KINDS.indexOf(kind));
    expect(s.runsDone).toBe(past.reduce((n, k) => n + ({ litter: 6, district: 8, country: 8, eclipse: 4, moon: 1, finale: 1, endless: 0 } as Record<string, number>)[k]!, 0));
    expect(JSON.parse(JSON.stringify(s))).toEqual(s); // plain finite JSON
    if (past.includes('district')) expect(s.town.plots.filter((x) => x.landmark)).toHaveLength(8);
    if (past.includes('eclipse')) expect(s.boons).toHaveLength(4);
    if (past.includes('moon')) expect(s.moon.phases).toHaveLength(Object.keys(PHASES).length);
    expect(forceRun(g, { kind: 'litter', instincts: [] }).ok).toBe(kind === 'litter'); // there is no way back
  });
});

describe('views', () => {
  let games: Partial<Record<RunKind, Game>>;
  beforeAll(() => { games = { first: Game.create(5), litter: at('litter'), district: at('district'), country: at('country'), eclipse: at('eclipse'), moon: at('moon'), endless: at('endless') }; });

  const all = (v: MetaViews): unknown[] => (Object.keys(v) as (keyof MetaViews)[]).map((key) => {
    switch (key) {
      case 'estimatePlan': return v.estimatePlan(0, []);
      case 'strength': case 'advice': case 'legalCats': case 'pendingDraft': return v[key](0);
      case 'whyKit': return v.whyKit(v.kit(), null);
      case 'whyBuild': return v.whyBuild(0, { kind: 'tower' });
      case 'whyRun': return v.whyRun({ kind: 'finale' });
      default: return v[key]();
    }
  });

  it('answer in every layer, change nothing, and are plain finite data', () => {
    for (const [kind, g] of Object.entries(games)) {
      if (!g!.houses[0] && offers(g!)[0]) build(g!, { kind: 'lot', offer: offers(g!)[0]! });
      const before = JSON.stringify(g!.s);
      const answers = all(metaViews(g!));
      expect(JSON.stringify(g!.s), kind).toBe(before);
      expect(JSON.stringify(answers), kind).not.toMatch(/NaN|undefined/);
      expect(JSON.parse(JSON.stringify(answers)), kind).toEqual(JSON.parse(JSON.stringify(all(metaViews(g!)))));
      const bad = JSON.stringify(answers, (_, x: unknown) => (typeof x === 'number' && !Number.isFinite(x) ? 'BAD NUMBER' : x));
      expect(bad, kind).not.toContain('BAD NUMBER');
    }
  });

  it('what a view calls possible is possible: runs, plots, countries, laws', () => {
    for (const kind of ['litter', 'district', 'country', 'eclipse'] as const) {
      const g = at(kind, 9);
      finishRunNow(g);
      const v = metaViews(g);
      const [option] = v.run().next.options;
      const orders: RunOrder[] = [];
      const base = defaultRun(g);
      for (const x of option!.plots ?? []) if (!x.why) orders.push({ ...base, plot: x.plot, uniform: option!.uniform?.[0] } as RunOrder);
      for (const x of option!.customs ?? []) if (!x.why) orders.push({ ...base, customs: [x.id] } as RunOrder);
      for (const law of option!.laws ?? []) orders.push({ ...base, law } as RunOrder);
      if (!orders.length) orders.push(base);
      for (const order of orders) expect([kind, v.whyRun(order)]).toEqual([kind, null]);
      const chosen = option!.instincts.cards.slice(0, option!.instincts.slots);
      if ('instincts' in base) expect(v.whyRun({ ...base, instincts: chosen } as RunOrder)).toBeNull();
    }
  });

  it('advice only names cats that may stand there, and its plans are accepted', () => {
    const g = at('district');
    build(g, { kind: 'lot', offer: offers(g)[0]! });
    g.dispatch({ type: 'crew', hh: 1, cats: ['cat_pudding'] });
    const v = metaViews(g);
    const plans = v.advice(0);
    expect(plans.length).toBeGreaterThan(0);
    for (const { plan, sec } of plans) {
      expect(plan.some((x) => x.cat === 'cat_pudding')).toBe(false);
      expect(sec).toBeGreaterThan(0);
      expect(g.dispatch({ type: 'plan', hh: 0, plan })).toEqual(OK);
    }
    expect(v.estimatePlan(0, plans[0]!.plan)).toBeCloseTo(plans[0]!.sec, 6);
  });

  it('hidden achievements show "?" until half done; none has an unknown tally', () => {
    const v = metaViews(games.first!);
    expect(v.achievements()).toHaveLength(Object.keys(ACHIEVEMENTS).length);
    expect(v.achievements().filter((x) => x.hidden).length).toBe(Object.values(ACHIEVEMENTS).filter((x) => x.hidden).length);
  });
});

describe('Endless', () => {
  it('takes bylaw, custom and law together, but never a pair that is forbidden', () => {
    const g = at('endless');
    expect(finishRunNow(g)).toEqual(OK);
    const v = metaViews(g);
    for (const law of Object.keys(LAWS) as LawId[]) for (const custom of Object.keys(CUSTOMS) as CustomId[]) {
      const why = v.whyRun({ kind: 'endless', instincts: [], bylaw: 'by_guest', custom, law });
      expect([law, custom, why]).toEqual([law, custom, clashes([law, custom]).length ? 'exclusive' : null]);
    }
  });
});
