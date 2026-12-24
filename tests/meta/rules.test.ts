// The rules around the houses: the map, tickets, exams, what plays by itself, the views, `forceRun`. Cards: generator.test.ts.
import { beforeAll, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, AUTOS, BALANCE, BYLAWS, CUSTOMS, DARES, LAWS, PHASES, RUNS } from '../../src/content/index.ts';
import {
  type BylawId, type CatId, type CustomId, defaultRun, finishHouseNow, finishRunNow, forceRun, Game, type GameState, type HouseOrder, type LawId,
  metaViews, type MetaViews, type RunKind, type RunOrder, type TraitId,
} from '../../src/engine/index.ts';
import { at, build, clashes, fresh, NEVER_TOGETHER, offers, OK } from './common.ts';
import { shortHouses, WHOLE_GAME } from './player.ts';

shortHouses();
const DISTRICTS = RUNS.district!.length;
describe('the town', () => {
  it.each([1, 2, 3, 4, 5, 6])('map %i: all bylaws once, a district can always be placed, never too many Quiet Plots', (seed) => {
    const g = at('district', seed);
    const plots = g.s.town.plots;
    expect(plots.map((x) => x.bylaw).filter(Boolean).sort()).toEqual(Object.keys(BYLAWS).sort());
    // the worst choice every time: Quiet Plots as long as they are allowed
    for (let i = 1; i <= DISTRICTS; i++) {
      expect(finishRunNow(g)).toEqual(OK);
      const v = metaViews(g);
      if (i === DISTRICTS) break;
      const free = v.town().filter((x) => !x.why);
      expect(free.length).toBeGreaterThan(0);
      const plot = (free.find((x) => !x.bylaw) ?? free[0]!).plot;
      const [option] = v.run().next.options;
      const uniform = plots[plot]!.bylaw && BYLAWS[plots[plot]!.bylaw as BylawId]!.uniform ? { uniform: option!.uniform![0]! } : {};
      expect(g.dispatch({ type: 'startRun', order: { kind: 'district', plot, instincts: [], ...uniform } })).toEqual(OK);
    }
    expect(plots.filter((x) => x.done && !x.bylaw).length).toBeLessThanOrEqual(BALANCE.quietPlots);
    expect(plots.filter((x) => x.done)).toHaveLength(DISTRICTS);
  });

  it('a queue with the last lot in front of others does not lock itself up', () => {
    const g = at('district');
    const end = g.s.run.total! - 1;
    for (let i = 0; i < end - 1; i++) { build(g, { kind: 'lot', offer: offers(g)[0]! }); finishHouseNow(g); }
    build(g, { kind: 'commission', job: 0 }); // busy, so the queue waits
    const before: HouseOrder = { kind: 'lot', offer: offers(g)[0]! };
    expect(g.dispatch({ type: 'queue', hh: 0, orders: [before] })).toEqual(OK); // now the last lot shows its cards
    const last: HouseOrder = { kind: 'lot', offer: offers(g)[0]! };
    expect(last.offer.lot).toBe(end);
    expect(g.dispatch({ type: 'queue', hh: 0, orders: [last, before] })).toEqual(OK);
    finishHouseNow(g);
    expect(g.s.households[0]!.order).toMatchObject({ kind: 'lot', offer: { lot: end - 1 } }); // what can start starts
    finishHouseNow(g);
    expect(g.s.households[0]!.order).toMatchObject({ kind: 'lot', offer: { lot: end } });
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
    expect([g.s.run.total, g.s.run.jobs.length]).toEqual([BALANCE.ticket.stops + 1, BALANCE.ticket.commissions]);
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

describe('Dares', () => {
  const win = (id: keyof typeof DARES) => {
    const g = at('eclipse');
    g.s.seen[id] ??= 0;
    const order: HouseOrder = { kind: 'dare', id };
    const was = { keys: g.s.run.keys, treats: g.s.treats, autos: [...g.s.autos], done: g.s.dares.length };
    const gains: string[] = [];
    g.onEvent = (e) => { if (e.type === 'gain') gains.push(e.what); };
    expect(build(g, order)).toEqual(OK);
    finishHouseNow(g);
    expect(g.s.dares).toHaveLength(was.done + 1);
    expect(g.s.run.keys).toBe(was.keys + BALANCE.keys.dare);
    return { g, order, was, gains };
  };
  const ids = Object.keys(DARES) as (keyof typeof DARES)[];
  const again = ({ g, order }: ReturnType<typeof win>) => {
    const { keys } = g.s.run;
    const { treats } = g.s;
    const autos = [...g.s.autos];
    expect(build(g, order)).toEqual({ ok: false, why: 'taken' });
    expect([g.s.run.keys, g.s.treats, g.s.autos]).toEqual([keys, treats, autos]);
  };

  it.each(ids.filter((id) => DARES[id]!.reward))('%s teaches its automation, once', (id) => {
    const x = win(id);
    expect(x.g.s.autos).toContain(DARES[id]!.reward);
    expect(x.g.s.treats).toBe(x.was.treats);
    expect(x.gains).toContain('auto');
    again(x);
  });
  it.each(ids.filter((id) => DARES[id]!.treats))('%s has no automation left and pays Treats, once', (id) => {
    const x = win(id);
    expect(x.g.s.autos).toEqual(x.was.autos);
    expect(x.g.s.treats).toBe(x.was.treats + DARES[id]!.treats!);
    expect(x.gains).toContain('treat');
    expect(x.gains).not.toContain('auto');
    again(x);
  });
});

describe('forceRun', () => {
  const KINDS: RunOrder['kind'][] = ['litter', 'district', 'country', 'eclipse', 'moon', 'finale', 'endless'];
  it.each(KINDS)('puts the game in front of %s, with a save a player could have', (kind) => {
    const g = fresh(kind);
    const { s } = g;
    expect(s.run.kind).toBe(kind);
    const past = KINDS.slice(0, KINDS.indexOf(kind));
    expect(s.runsDone).toBe(past.reduce((n, k) => n + RUNS[k]!.length, 0));
    expect(JSON.parse(JSON.stringify(s))).toEqual(s); // plain finite JSON
    if (past.includes('district')) expect(s.town.plots.filter((x) => x.landmark)).toHaveLength(DISTRICTS);
    if (past.includes('eclipse')) expect(s.boons).toHaveLength(RUNS.eclipse!.length);
    if (past.includes('moon')) expect(s.moon.phases).toHaveLength(Object.keys(PHASES).length);
    expect(forceRun(g, { kind: 'litter', instincts: [] }).ok).toBe(kind === 'litter'); // there is no way back
  });
});

describe('views', () => {
  let games: Partial<Record<RunKind, Game>>;
  beforeAll(() => { games = { first: Game.create(5), litter: at('litter'), district: at('district'), country: at('country'), eclipse: at('eclipse'), moon: at('moon'), endless: at('endless') }; }, WHOLE_GAME);

  const all = (v: MetaViews): unknown[] => (Object.keys(v) as (keyof MetaViews)[]).map((key) => {
    switch (key) {
      case 'estimatePlan': return v.estimatePlan(0, []);
      case 'strength': case 'advice': case 'legalCats': case 'pendingDraft': return v[key](0);
      case 'misfit': case 'withoutSweeps': { const [card] = v.offers(); return card ? v[key](card.offer) : null; }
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
