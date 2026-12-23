// Who builds what without being asked, who rests, and what happens to a call that is lost.
import { describe, expect, it } from 'vitest';
import { AUTOS, BYLAWS, JOBS, RUNS, STARS, TOOLS } from '../../src/content/index.ts';
import {
  type CallId, type CatId, defaultRun, finishHouseNow, finishRunNow, forceRun, Game, type GameEvent, type GameState, type HouseholdId, type HouseOrder, metaStats, metaViews, type Plan, type StarId, type ToolId,
} from '../../src/engine/index.ts';
import { sillSpeed } from '../../src/engine/meta/kit.ts';
import { at, build, offers, OK } from './common.ts';
import { Player, shortHouses, WHOLE_GAME } from './player.ts';

shortHouses();
JOBS.commission.shelves = [3, 7]; // enough loops to see cats take turns

const everything = (g: Game) => {
  g.s.autos = Object.keys(AUTOS) as GameState['autos'];
  g.dispatch({ type: 'presence', away: true });
  g.dispatch({ type: 'auto', patch: { on: {} } });
};
/** Lots nobody has decided about yet. */
const lotsLeft = (g: Game) => (g.s.run.total ?? Infinity) - g.s.run.slots.filter((x) => x.state !== 'open').length;
/** Work this household could begin at this moment, asked from outside. The last lot of a street is not for the side households. */
function openWork(g: Game, hh: HouseholdId): string[] {
  const v = metaViews(g);
  const lots = hh !== 0 && lotsLeft(g) === 1 ? [] : offers(g).slice(0, 1).map((offer): HouseOrder => ({ kind: 'lot', offer }));
  const jobs = g.s.run.jobs.map((_, job): HouseOrder => ({ kind: 'commission', job }));
  return [...lots, ...jobs].filter((o) => !v.whyBuild(hh, o)).map((o) => o.kind);
}

describe('nobody stands around', () => {
  it.each(['district', 'eclipse', 'endless'] as const)('%s: with the automations no household is idle while there is work for it, and the last lot waits for the front', (kind) => {
    const g = at(kind, 7);
    everything(g);
    const wrong: string[] = [];
    g.onEvent = (e: GameEvent) => {
      if (e.type !== 'houseStart' || !e.hh || g.s.households[e.hh]!.order?.kind !== 'lot') return;
      if (lotsLeft(g) === 0) wrong.push(`household ${e.hh} took the last lot`);
    };
    const { index } = g.s.run;
    for (let i = 0; i < 4000 && !g.s.run.complete; i++) {
      g.advance(60);
      if (g.s.run.complete || g.s.run.index !== index) break;
      for (const h of g.s.households) if (!h.house && openWork(g, h.id).length) wrong.push(`household ${h.id} is idle, could do ${openWork(g, h.id).join()}`);
      const [dark] = metaViews(g).sky().dark;
      if (dark && metaViews(g).sky().lamps) g.dispatch({ type: 'relight', id: dark });
    }
    expect(wrong).toEqual([]);
    expect(g.s.run.complete).toBe(true); // so nothing waited for ever either
  }, WHOLE_GAME);

  it('only the last lot is open: the side household leaves it, the busy front takes it as soon as it is free', () => {
    const g = at('district');
    const last = g.s.run.total! - 1;
    for (let i = 0; i < last; i++) { build(g, { kind: 'lot', offer: offers(g)[0]! }); finishHouseNow(g); }
    g.s.run.jobs.forEach((_, job) => { if (job) { build(g, { kind: 'commission', job }, 1); finishHouseNow(g, 1); } });
    expect(lotsLeft(g)).toBe(1);
    build(g, { kind: 'commission', job: 0 }); // the front is busy
    everything(g);
    expect(g.houses[1]).toBeNull();
    expect(metaViews(g).whyBuild(1, { kind: 'lot', offer: offers(g)[0]! })).toBeNull(); // by hand it would be allowed
    finishHouseNow(g);
    expect(g.s.households[0]!.order).toMatchObject({ kind: 'lot', offer: { lot: last } });
    finishHouseNow(g);
    expect(g.s.run.complete).toBe(true);
  });

  it('by hand a side household may have the last lot', () => {
    const g = at('district');
    const last = g.s.run.total! - 1;
    for (let i = 0; i < last; i++) { build(g, { kind: 'lot', offer: offers(g)[0]! }); finishHouseNow(g); }
    expect(build(g, { kind: 'lot', offer: offers(g)[0]! }, 1)).toEqual(OK);
  });

  it('Commissions come before a repeated Tower', () => {
    const g = at('district');
    everything(g);
    g.s.seen.sy_towers = g.s.t;
    expect(g.dispatch({ type: 'repeatTower', hh: 1, on: true })).toEqual(OK);
    for (let i = 0; i < 40 && g.s.run.jobs.some((x) => x.state === 'open'); i++) {
      expect(g.s.households[1]!.order?.kind).toBe('commission');
      finishHouseNow(g, 1);
    }
  });

  it('New Moon: the front hauls ropes too, and the phase can start when all are there', () => {
    const g = at('moon');
    const v = metaViews(g);
    const sign = () => { expect(new Player(g).sign()).toBe(true); };
    sign();
    build(g, { kind: 'phase' });
    finishHouseNow(g);
    sign();
    const ropes = RUNS.moon![0]!.commissions;
    expect(g.s.run.jobs).toHaveLength(ropes);
    for (const hh of [0, 1, 2] as const) expect(v.whyBuild(hh, { kind: 'commission', job: hh })).toBeNull();
    everything(g);
    g.advance(1);
    expect(g.s.households.map((h) => h.order?.kind)).toEqual(['commission', 'commission', 'commission']);
    for (const hh of [0, 1, 2] as const) finishHouseNow(g, hh);
    g.advance(1);
    for (const hh of [0, 1, 2] as const) if (g.s.households[hh]!.order?.kind === 'commission') finishHouseNow(g, hh); // whoever is free takes the rest
    expect(g.s.moon.ropes).toBe(ropes);
    expect(v.whyBuild(0, { kind: 'phase' })).toBeNull();
  });

  it('on tour the postcards still come from home', () => {
    const g = at('country');
    expect(metaViews(g).whyBuild(0, { kind: 'commission', job: 0 })).toBe('notNow');
    expect(metaViews(g).whyBuild(1, { kind: 'commission', job: 0 })).toBeNull();
  });

  it('the first night: in Street 1 a lot chosen in advance begins by itself while you are away', () => {
    const g = Game.create(5);
    finishHouseNow(g);
    build(g, { kind: 'lot', offer: offers(g)[0]! });
    finishHouseNow(g);
    expect(g.s.autos).toEqual([]);
    expect(metaViews(g).households()[0]!.queueSize).toBeGreaterThan(0);
    build(g, { kind: 'lot', offer: offers(g)[0]! });
    expect(g.dispatch({ type: 'queue', hh: 0, orders: [{ kind: 'lot', offer: offers(g)[0]! }] })).toEqual(OK);
    g.dispatch({ type: 'presence', away: true });
    g.advance(24 * 3600);
    expect(g.s.run.slots.filter((x) => x.state === 'done')).toHaveLength(3);
  });

  it('a house nobody ever sat down in gets a legal plan; a plan sent along is taken as it is, even an empty one', () => {
    const g = at('district');
    for (const [hh, order] of [[0, { kind: 'lot', offer: offers(g)[0]! }], [1, { kind: 'commission', job: 0 }]] as [0 | 1, HouseOrder][]) {
      g.s.households[hh]!.plan = [];
      expect(build(g, order, hh)).toEqual(OK);
      expect(g.houses[hh]!.s.posts.length).toBeGreaterThan(0);
    }
    const own = at('district');
    expect(own.dispatch({ type: 'build', hh: 0, order: { kind: 'lot', offer: offers(own)[0]! }, plan: [] })).toEqual(OK);
    expect(own.houses[0]!.s.posts).toEqual([]);
  });
});

describe('Union Rules', () => {
  const union = Object.keys(BYLAWS).find((id) => BYLAWS[id as keyof typeof BYLAWS]!.rules?.rest)!;
  const town = (): Game => at('district', 5, { plot: at('district').s.town.plots.findIndex((p) => p.bylaw === union) });
  const crewOf = (g: Game, n: number): CatId[] => {
    const cats = (Object.keys(g.s.cats) as CatId[]).slice(-n);
    expect(g.dispatch({ type: 'crew', hh: 1, cats })).toEqual(OK);
    return cats;
  };
  const planFor = (cats: CatId[]): Plan => cats.map((cat, pos) => ({ cat, pos, posture: pos ? 'nap' : 'shove' }));

  it.each([3, 4])('a saved plan for the whole crew of %i: half of them work, the next loop always finds somebody rested', (n) => {
    const g = town();
    const cats = crewOf(g, n);
    g.s.households[1]!.plan = planFor(cats.slice(0, 3));
    g.dispatch({ type: 'presence', away: true });
    expect(build(g, { kind: 'commission', job: 0 }, 1)).toEqual(OK);
    const loops: CatId[][] = [];
    while (g.houses[1]) {
      const { loop, posts } = g.houses[1].s;
      const { rest } = metaViews(g).households()[1]!;
      expect(rest!.most).toBe(2);
      expect(rest!.tired).toEqual(cats.filter((id) => loops[loop - 1]?.includes(id)));
      expect([...rest!.tired, ...rest!.rested].sort()).toEqual([...cats].sort());
      loops[loop] = posts.map((p) => p.cat);
      g.advance(1);
    }
    expect(loops.length).toBeGreaterThan(3);
    loops.forEach((now, i) => {
      expect(now.length).toBeGreaterThan(0);
      expect(now.length).toBeLessThanOrEqual(2);
      expect(now.filter((id) => loops[i - 1]?.includes(id))).toEqual([]);
    });
    expect(g.s.households[1]!.plan).toHaveLength(3); // the wish is kept as it was made
  });

  it('the front too; by hand every post can be filled; the Professor names at most half', () => {
    const g = town();
    const crew = crewOf(g, 3);
    build(g, { kind: 'lot', offer: offers(g)[0]! });
    const v = metaViews(g);
    const team = v.legalCats(0);
    const { rest, posts } = v.households()[0]!;
    expect(rest).toEqual({ tired: [], rested: team, most: Math.ceil(team.length / 2) });
    expect(posts).toBeGreaterThan(rest!.most);
    expect(v.advice(0).length).toBeGreaterThan(0);
    for (const { plan } of v.advice(0)) expect(plan.length).toBeLessThanOrEqual(rest!.most);
    build(g, { kind: 'commission', job: 0 }, 1);
    expect(v.households()[1]!.rest!.most).toBe(2);
    expect(g.dispatch({ type: 'plan', hh: 1, plan: planFor(crew) })).toEqual(OK);
    expect(g.houses[1]!.s.posts).toHaveLength(3);
  });

  it('nobody rests anywhere else', () => {
    const g = at('district', 5, { plot: at('district').s.town.plots.findIndex((p) => p.bylaw && p.bylaw !== union) });
    build(g, { kind: 'lot', offer: offers(g)[0]! });
    expect(metaViews(g).households().every((h) => !('rest' in h))).toBe(true);
  });
});

describe('a lost Quick Call', () => {
  const LOST: CallId = 'qc_short';
  /** A full board with the one call that can be lost, and nobody who plays by himself. */
  function board(): Game {
    const g = at('litter');
    g.s.autos = [];
    g.s.seen.sy_calls = 0;
    g.s.calls = { ...g.s.calls, stored: ['qc_vase', LOST, 'qc_three', 'qc_vase'], nextAt: 0 };
    g.dispatch({ type: 'presence', away: false });
    return g;
  }
  const lose = (g: Game) => {
    expect(build(g, { kind: 'call', id: LOST })).toEqual(OK);
    for (let i = 0; i < 1000 && g.houses[0]; i++) g.advance(1);
    expect(g.houses[0]).toBeNull();
  };

  it('pays nothing, lies beside the board, and its place is free for the next one', () => {
    const g = board();
    const ends: GameEvent[] = [];
    g.onEvent = (e) => { if (e.type === 'houseEnd') ends.push(e); };
    const { treats, calls: { answered } } = g.s;
    lose(g);
    expect(ends).toMatchObject([{ stars: 0, lost: true, order: { kind: 'call', id: LOST } }]);
    expect(g.s.calls).toMatchObject({ stored: ['qc_vase', 'qc_three', 'qc_vase'], lost: [LOST], answered });
    expect(g.s.treats).toBe(treats);
    const v = metaViews(g).calls();
    expect(v).toMatchObject({ lost: [LOST], why: null });
    expect(v.nextIn).toBeGreaterThan(0); // the board waits for a new call again
    g.advance(200 * 3600);
    expect(metaViews(g).calls().stored).toHaveLength(v.max);
  });

  it('can be tried again and then pays its one Treat', () => {
    const g = board();
    lose(g);
    lose(g);
    expect(g.s.calls.lost).toEqual([LOST]); // there once, however often it is lost
    const { treats } = g.s;
    expect(build(g, { kind: 'call', id: LOST })).toEqual(OK);
    finishHouseNow(g);
    expect(g.s.treats).toBe(treats + 1);
    expect(g.s.calls.lost).toEqual([]);
    expect(build(g, { kind: 'call', id: LOST })).toEqual({ ok: false, why: 'cardGone' });
  });

  it('can be sent away, but only when it is lost and nobody is trying it', () => {
    const g = board();
    const away = () => g.dispatch({ type: 'dismissCall', id: LOST });
    expect(away()).toEqual({ ok: false, why: 'cardGone' }); // still on the board
    lose(g);
    build(g, { kind: 'call', id: LOST });
    expect(away()).toEqual({ ok: false, why: 'notNow' });
    g.dispatch({ type: 'leave', hh: 0 });
    const { treats } = g.s;
    expect(away()).toEqual(OK);
    expect(g.s.calls.lost).toEqual([]);
    expect(g.s.treats).toBe(treats);
    expect(away()).toEqual({ ok: false, why: 'cardGone' });
  });
});

it('a full board gets a new call when the store grows', () => {
  const g = at('moon'); // the stars are for sale here
  g.advance(200 * 3600);
  const v = metaViews(g);
  const { max } = v.calls();
  expect(v.calls()).toMatchObject({ nextIn: null, stored: { length: max } });
  g.s.moon.light = 1000;
  const store = (Object.keys(STARS) as StarId[]).find((id) => STARS[id]!.meta?.max?.callStore)!;
  expect(g.dispatch({ type: 'buyStar', id: store })).toEqual(OK);
  expect(v.calls().max).toBeGreaterThan(max);
  expect(v.calls().nextIn).toBeGreaterThan(0);
  g.advance(200 * 3600);
  expect(v.calls().stored).toHaveLength(v.calls().max);
});

it('a full board gets a new call when the stars, put away for New Moon, come back', () => {
  const g = at('finale');
  const store = (Object.keys(STARS) as StarId[]).find((id) => STARS[id]!.meta?.max?.callStore)!;
  if (!g.s.moon.stars.includes(store)) g.s.moon.stars.push(store);
  g.s.moon.toolsAway = (Object.keys(TOOLS) as ToolId[]).filter((id) => TOOLS[id]!.some((part) => store.startsWith(part)));
  const { max } = metaViews(g).calls();
  g.s.calls = { ...g.s.calls, stored: Array<CallId>(max).fill('qc_vase'), nextAt: 0, arrived: max };
  expect(finishRunNow(g)).toEqual(OK);
  expect(g.dispatch({ type: 'startRun', order: defaultRun(g)! })).toEqual(OK);
  expect(g.s.run.kind).toBe('endless');
  const v = metaViews(g).calls();
  expect(v.max).toBeGreaterThan(max);
  expect(v.nextIn).toBeGreaterThan(0);
});

it('the short way to the speed of the window gives the same number as the whole sheet', () => {
  for (const kind of ['litter', 'country', 'eclipse', 'moon', 'endless'] as const) {
    const g = at(kind);
    g.s.town.plots.forEach((p) => { if (p.landmark) Object.assign(p, { level: 3, lit: true }); });
    expect(sillSpeed(g), kind).toBe(metaStats(g).sillSpeed);
  }
  const g = Game.create(1);
  forceRun(g, { kind: 'country', customs: ['cu_frost'], kit: metaViews(g).kit() });
  g.s.town.plots.forEach((p, i) => { if (p.done) Object.assign(p, { landmark: i % 2 ? 'lm_school' : 'lm_theatre', level: 3, lit: true, shines: true }); });
  expect(sillSpeed(g)).toBe(metaStats(g).sillSpeed);
});
