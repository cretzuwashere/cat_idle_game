// From a new game to the last push and into the post-game, with actions only. Houses are short, everything else is the real content.
import { beforeAll, describe, expect, it } from 'vitest';
import * as content from '../../src/content/index.ts';
import { type Counter, Game, type GameEvent, type GameState, metaViews } from '../../src/engine/index.ts';
import { play, type Player, shortHouses } from './player.ts';

shortHouses();
const done = (g: Game) => g.s.run.kind === 'endless' && g.s.run.complete;
const row = (kind: string, n: number) => Array.from({ length: n }, (_, i) => `${kind} ${i + 1}`);
const ROAD = [...row('litter', 6), ...row('district', 8), ...row('country', 8), ...row('eclipse', 4), 'moon 1', 'finale 1', 'endless 1'];

/** What a new run must never take away, as numbers and lists that may only grow (GDD 9, 13). */
const kept = (s: GameState) => structuredClone({
  permanentKeys: s.permanentKeys, dares: s.dares, autos: s.autos, album: s.album, boons: s.boons, stars: s.moon.stars, phases: s.moon.phases, seen: Object.keys(s.seen),
  owned: s.souvenirs.owned, lighter: s.souvenirs.lighter, history: s.history.map((x) => x.id), stamps: Object.keys(s.stamps), achievements: s.achievements,
  cats: Object.entries(s.cats).flatMap(([id, c]) => [id, ...Array.from({ length: c.level }, (_, i) => `${id} level ${i}`), ...c.quirks]),
  majors: Object.entries(s.majors).flatMap(([id, m]) => [
    ...(m.mastered ? [id] : []), ...m.underLaw.map((law) => `${id} ${law}`), ...Object.entries(m.stars).flatMap(([era, n]) => Array.from({ length: n! }, (_, i) => `${id} ${era} ${i}`)),
  ]),
  landmarks: s.town.plots.flatMap((p) => (p.landmark ? Array.from({ length: p.level }, (_, i) => `${p.landmark} ${i}`) : [])),
});
const keptNumbers = (s: GameState) => ({
  t: s.t, best: s.bestAddress, light: s.moon.light, dust: s.moon.dust, towers: s.town.towers, treats: s.treats, runs: s.runsDone, answered: s.calls.answered, finished: s.finished,
});

describe('the whole road', () => {
  let p: Player;
  const problems: string[] = [];
  const starts: { kind: string; index: number; before: GameState; after: GameState }[] = [];

  beforeAll(() => {
    p = play(4, { extras: true });
    const press = p.do.bind(p);
    p.do = (a) => {
      if (a.type !== 'startRun') return press(a);
      const before = structuredClone(p.g.s);
      const ok = press(a);
      if (ok) starts.push({ kind: p.g.s.run.kind, index: p.g.s.run.index, before, after: structuredClone(p.g.s) });
      return ok;
    };
    p.until(done);
  });

  it('goes through every layer in the order of the GDD, by actions only', () => {
    expect(p.road).toEqual(ROAD);
    const { s } = p.g;
    expect(s.finished).toBe(1);
    expect(s.runsDone).toBe(ROAD.length);
    expect([s.town.plots.filter((x) => x.done && x.landmark).length, Object.keys(s.stamps).length, s.boons.length, s.moon.phases.length]).toEqual([8, 8, 4, 8]);
    expect(s.moon.ropes).toBe(24);
    expect(s.moon.toolsAway).toHaveLength(8);
    expect(s.album.filter((x) => x.startsWith('pc_'))).toHaveLength(32);
    expect(s.album.filter((x) => x.startsWith('lt_'))).toHaveLength(24);
    expect([...s.town.plots.filter((x) => x.landmark), ...Object.values(s.stamps)].every((x) => x!.lit)).toBe(true); // all 16 lamps
  });

  it('every cat pushes the Moon once, in the order they joined, then you', () => {
    const cats = p.events.filter((e): e is Extract<GameEvent, { type: 'moonPush' }> => e.type === 'moonPush').map((e) => e.cat);
    expect(cats).toHaveLength(Object.keys(content.CATS).length);
    expect(cats[0]).toBe('cat_pudding');
    expect(new Set(cats).size).toBe(cats.length);
    expect(p.events.filter((e) => e.type === 'moonFalls')).toHaveLength(1);
  });

  it('a new run takes away nothing that is permanent', () => {
    for (const { kind, index, before, after } of starts) {
      const [was, is] = [kept(before), kept(after)];
      for (const key of Object.keys(was) as (keyof typeof was)[]) {
        const lost = (was[key] as unknown[]).filter((x) => !(is[key] as unknown[]).includes(x));
        if (lost.length) problems.push(`${kind} ${index}: ${key} lost ${lost.join()}`);
      }
      const [n, m] = [keptNumbers(before), keptNumbers(after)];
      for (const key of Object.keys(n) as (keyof typeof n)[]) if (m[key] < n[key]) problems.push(`${kind} ${index}: ${key} ${n[key]} -> ${m[key]}`);
    }
    expect(problems).toEqual([]);
  });

  it('a new run resets what the GDD says: street, Keys, Instincts, Habits, the house', () => {
    const { keys } = content.BALANCE;
    for (const { kind, before, after } of starts) {
      const { run } = after;
      if (kind === 'finale') continue; // one house, no street
      expect(run.slots.every((x) => x.state !== 'done')).toBe(true);
      expect(run.no).toBe(before.run.no + 1);
      expect(run.complete).toBe(false);
      expect(run.moonlight).toBe(0);
      expect(run.cardsUsed).toEqual([]);
      expect(after.households.every((h) => !h.cupboard.houses && !h.parked)).toBe(true);
      expect(run.keys).toBe(Math.min(keys.ringMax, keys.ringBase + keys.ringPerRun * after.runsDone));
      expect(run.instincts.filter((id) => before.run.instincts.includes(id)).length).toBeLessThan(Math.max(1, run.instincts.length)); // no immediate repeats
    }
  });

  it('the first Eclipse puts out the town and the stamps, later ones leave lit what was lit', () => {
    const lit = (s: GameState) => [...s.town.plots.filter((x) => x.landmark), ...Object.values(s.stamps)].filter((x) => x!.lit).length;
    const eclipses = starts.filter((x) => x.kind === 'eclipse');
    expect(eclipses.map((x) => lit(x.after))).toEqual([0, 4, 8, 12]);
    expect(lit(eclipses[0]!.before)).toBe(16);
  });

  it('everything appears exactly when its condition is met', () => {
    const { s } = p.g;
    const wrong: string[] = [];
    let checked = 0;
    for (const [name, table] of Object.entries(content)) {
      if (!/^[A-Z]+$/.test(name) || typeof table !== 'object') continue;
      for (const [key, def] of Object.entries(table as Record<string, { from?: string }>)) {
        const from = def?.from;
        if (typeof from !== 'string' || !/^[A-Z]+:\d+$/.test(from)) continue; // ST:a.3 follows the choice of countries
        const id = name === 'SHELVES' ? `sh_${Number(key) + 1}` : key;
        const [counter, need] = from.split(':') as [Counter, string];
        const now = p.appeared.find((x) => x.id === id)?.at[counter];
        const reached = (s.counters[counter] ?? -1) >= Number(need);
        if (id in s.seen !== reached) wrong.push(`${id} ${from}: ${id in s.seen ? 'too early' : 'missing'}`);
        // what a new game shows at once has no event
        if (now !== undefined && now !== Number(need)) wrong.push(`${id} ${from}: appeared at ${counter}:${now}`);
        checked++;
      }
    }
    expect(wrong).toEqual([]);
    expect(checked).toBeGreaterThan(150);
  });

  it('nothing is paid twice', () => {
    const { s } = p.g;
    const unique = (list: unknown[]) => expect(new Set(list).size).toBe(list.length);
    unique(s.album);
    unique(s.dares);
    unique(s.autos);
    unique(s.boons);
    unique(s.souvenirs.owned);
    unique(s.history.map((x) => x.id));
    // every finished front house has one result, and H counts exactly those
    expect(s.counters.H).toBe(s.history.length + 1); // + the finale, which leaves no lot
    // Moonlight: what was paid is what is there and what was spent
    const spent = s.moon.stars.reduce((n, id) => n + content.STARS[id]!.cost, 0) + s.moon.dust * content.BALANCE.dust.cost;
    const paid = p.events.reduce((n, e) => n + (e.type === 'gain' && e.what === 'moonlight' ? e.n : 0), 0);
    expect(s.moon.light + spent).toBe(paid);
    expect(s.counters.M).toBe(paid);
  });

  it('goes on after the end: Endless again, with bylaw, custom and law; House of the week; no new power', () => {
    const { g } = p;
    const before = { boons: g.s.boons.length, stamps: Object.keys(g.s.stamps).length, stars: metaViews(g).extra().find((x) => x.id === 'star')?.value };
    const order = { kind: 'endless', instincts: [], bylaw: 'by_quiet', custom: 'cu_border', law: 'law_up' } as const;
    const legal = Object.keys(content.BYLAWS).map((bylaw) => ({ ...order, bylaw })).find((o) => !p.v.whyRun(o as never));
    expect(legal).toBeDefined();
    expect(p.do({ type: 'startRun', order: legal as never })).toBe(true);
    p.until((x) => x.s.run.index === 2 && x.s.run.complete);
    expect(g.s.run).toMatchObject({ kind: 'endless', law: 'law_up', customs: ['cu_border'], bylaw: legal!.bylaw });
    expect({ boons: g.s.boons.length, stamps: Object.keys(g.s.stamps).length }).toEqual({ boons: before.boons, stamps: before.stamps });
    g.dispatch({ type: 'presence', away: false });
    if (g.houses[0]) p.do({ type: 'leave', hh: 0 });
    expect(p.do({ type: 'build', hh: 0, order: { kind: 'free', seed: 1, address: 9, week: '2026-52' } })).toBe(true);
    g.dispatch({ type: 'presence', away: true });
    g.advance(100 * 3600);
    expect(g.s.records.weekly['2026-52']).toBeGreaterThan(0);
  });
});

describe('no way to get stuck', () => {
  // Between the decisions of the player random buttons are pressed: leave, go home, respec, crews, queues, contracts...
  it.each([6, 17])('random buttons, seed %i: the end is still reached', (seed) => {
    const p = play(seed, { chaos: seed, extras: seed % 2 === 0 });
    p.until(done);
    expect(p.g.s.finished).toBe(1);
  });
});

describe('determinism', () => {
  it('the same presses at the same times give the same game, however the wait is cut and saved', () => {
    const a = play(28, { chaos: 28, extras: true });
    a.until((g) => g.s.run.kind === 'country' && g.s.run.index === 2);
    let b = Game.create(28);
    let n = 0;
    for (const { t, a: press } of a.log) {
      while (b.s.t < t) b.advanceTo(Math.min(t, b.s.t + 7 + ((n++ * 613) % 2000)));
      if (n % 5 === 0) b = Game.load(JSON.parse(JSON.stringify(b.s)) as GameState);
      b.dispatch(press);
    }
    // both the same last step: something may be due at this very moment
    a.g.advance(5000);
    b.advance(1234);
    b.advanceTo(a.g.s.t);
    // the clock pieces (online, away) are sums of the cuts: equal up to rounding
    const plain = (s: GameState) => ({ ...s, tOnline: 0, tAway: 0 });
    expect(b.s.tAway).toBeCloseTo(a.g.s.tAway, 3);
    expect(plain(b.s)).toEqual(plain(a.g.s));
  });
});
