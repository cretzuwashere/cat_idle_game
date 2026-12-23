import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EngineError, Game, rng, type GameState } from '../../src/engine/index.ts';
import { decode, encode } from '../../src/save/envelope.ts';
import { SaveError } from '../../src/save/error.ts';
import { VERSION, type Migration } from '../../src/save/migrations.ts';
import { sanitize } from '../../src/save/sanitize.ts';
import { keyOf } from '../../src/save/storage.ts';
import { copyOf, MAIN, running, world } from './harness.ts';
import { rich } from './rich.ts';

const states: [string, () => GameState][] = [['a new game', () => Game.create(4).s], ['a game under way', () => running(20_000).s], ['something in every corner', rich]];

describe('a healthy state', () => {
  it.each(states)('%s: comes back equal, nothing repaired', (_name, make) => {
    const s = make();
    const r = sanitize(copyOf(s));
    expect(r.repairs).toEqual([]);
    expect(r.state).toEqual(s);
  });
  it.each(states)('%s: every field has a rule. NEW FIELD? Add it to src/save/sanitize.ts and to tests/save/rich.ts', (_name, make) => {
    expect(sanitize(make()).unknown).toEqual([]);
  });
  it('a Knead cap can be a fraction (9.75): the step a cat has reached is kept exactly', () => {
    const s = rich();
    const { house } = s.households[0]!;
    house!.posts[0]!.step = 9.75;
    house!.rec.maxKnead = 9.75;
    const r = sanitize(copyOf(s));
    expect(r.repairs).toEqual([]);
    expect(r.state).toEqual(s);
  });
  it('a state is not shared with the input', () => {
    const s = rich();
    const { state } = sanitize(s);
    state.households[0]!.house!.items[0] = 99;
    state.run.tree.length = 0;
    expect(s.run.tree.length).toBeGreaterThan(0);
    expect(s.households[0]!.house!.items[0]).not.toBe(99);
  });
});

/** sanitize() after somebody has spoiled a rich state */
function spoil(change: (s: any) => void) {
  const s = copyOf(rich());
  change(s);
  return sanitize(s);
}

describe('repairs', () => {
  it('older save: missing fields are filled in without a word', () => {
    const r = spoil((s) => {
      for (const k of ['treats', 'moon', 'trips', 'records', 'autos', 'weights']) delete s[k];
      delete s.run.lamps;
      delete s.households[0].cupboard;
      delete s.households[0].house.lost;
      delete s.households[0].house.rec.maxKnead;
      delete s.town.plots[0].shines;
    });
    const fresh = Game.create(1).s;
    expect(r.state.moon).toEqual(fresh.moon);
    expect(r.state.town.plots[0]!.shines).toBe(false);
    expect(r.state.households[0]!.house!.rec.maxKnead).toBe(0);
    expect(r.repairs).toEqual([]);
  });

  it('unknown and double ids go, the rest of the list stays', () => {
    const r = spoil((s) => {
      s.run.tree.push('key_gone', s.run.tree[0]);
      s.achievements.push('ac_gone', 'constructor', s.achievements[0], 7);
      s.cats.cat_gone = { hours: 0, level: 0, quirks: [], quirkChoices: [] };
      s.sill.push('cat_gone');
      s.souvenirs.worn.push('sv_gone');
      s.households[1].queue[4].id = 'da_gone';
      s.households[0].house.spec.sources.push({ id: 'tr_gone', power: 1, kit: false });
      s.households[0].house.habits.push('hb_gone');
    });
    const good = rich();
    expect(r.state.run.tree).toEqual(good.run.tree);
    expect(r.state.achievements).toEqual(good.achievements);
    expect(r.state.cats).toEqual(good.cats);
    expect(r.state.sill).toEqual(good.sill);
    expect(r.state.households[1]!.queue).toHaveLength(good.households[1]!.queue.length - 1);
    expect(r.state.households[0]!.house).toEqual(good.households[0]!.house);
    expect(r.repairs.length).toBeGreaterThanOrEqual(9);
  });

  it('impossible numbers and wrong kinds take a possible value', () => {
    const r = spoil((s) => {
      s.treats = -5;
      s.moon.light = 'lots';
      s.t = 1e400; // JSON can say that
      s.households[0].treatUntil = 1e12;
      s.households[0].house.cash = -3;
      s.households[0].house.rubble[1] = 0;
      s.households[0].clock.rate = 0;
      s.auto = null;
      s.run.keys = 2.5;
    });
    const { state } = r;
    expect(state.treats).toBe(0);
    expect(state.t).toBe(0);
    expect(state.households[0]!.house!.cash).toBe(0);
    expect(state.households[0]!.house!.rubble[1]).toBe(1);
    expect(state.households[0]!.clock.rate).toBeCloseTo(1 / state.households[0]!.house!.spec.pace);
    expect(state.households[0]!.treatUntil).toBeLessThan(1e6);
    expect(state.auto.houseList.maxPips).toBe(6);
    expect(state.run.keys).toBe(2);
  });

  it('two cats on one shelf, a cat above the last shelf', () => {
    const r = spoil((s) => { s.households[0].house.posts = [0, 0, 99].map((pos) => ({ cat: 'cat_pudding', pos, posture: 'nap', step: 0, stepAt: Number.MAX_SAFE_INTEGER })); });
    expect(r.state.households[0]!.house!.posts).toHaveLength(1);
  });

  it('house 1 beyond repair starts again; the game is not without a house', () => {
    const s = running().s as any;
    s.households[0].house = { spec: 'x' };
    const g = Game.load(sanitize(s).state);
    expect(g.view(0)).not.toBeNull();
    g.advance(100);
    expect(g.s.t).toBeGreaterThan(1300);
  });

  it('no game in it: refused, not turned into a new game', () => {
    for (const x of [null, 5, 'x', [], {}, { seed: 'a' }, { t: 5 }]) expect(() => sanitize(x)).toThrow(SaveError);
  });

  it('names that would reach into the language itself are harmless', () => {
    const raw = JSON.stringify(rich()).replace('"tally":{', '"tally":{"__proto__":{"polluted":1},"constructor":1,').replace('{"seed"', '{"__proto__":{"polluted":1},"seed"');
    const { state } = sanitize(JSON.parse(raw));
    expect(({} as { polluted?: number }).polluted).toBeUndefined();
    expect((state as { polluted?: number }).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(state.tally)).toBe(Object.prototype);
  });

  it('a repaired save keeps its original, and is only repaired once', () => {
    const w = world();
    const g = running();
    g.s.achievements.push('ac_gone');
    const raw = encode(g.s, w.clock.ms);
    w.disk.map.set(MAIN, raw);
    const s = w.open();
    expect(s.notice).toEqual({ kind: 'repaired', count: 1 });
    expect(w.disk.map.get(keyOf('play', 'corrupt'))).toBe(raw);
    s.save();
    expect(w.open().notice).toBeNull();
  });
});

describe('hundreds of random accidents', () => {
  const JUNK = [null, -1, 0, 1e300, -1e300, 0.5, 'x', '', true, [], {}, [null], { a: 1 }, [[]], 'cat_pudding', 1e9];
  /** all paths into a state, houses included */
  const paths = (v: unknown, path: (string | number)[] = []): (string | number)[][] =>
    typeof v !== 'object' || v === null ? [path] : [path, ...Object.keys(v).flatMap((k) => paths((v as Record<string, unknown>)[k], [...path, k]))];

  it('either the save is refused as a whole, or it runs, can be saved, and needs no second repair', () => {
    const good = JSON.stringify(rich());
    const all = paths(JSON.parse(good)).filter((p) => p.length && p[0] !== 'seed');
    const r = rng('accidents');
    let refused = 0;
    for (let i = 0; i < 400; i++) {
      const s = JSON.parse(good);
      const what: string[] = [];
      for (let n = r.int(3); n >= 0; n--) {
        const path = all[r.int(all.length)]!;
        let at = s;
        for (const k of path.slice(0, -1)) at = at?.[k];
        if (typeof at !== 'object' || at === null) continue;
        const k = path.at(-1)!;
        if (r.int(4) === 0) delete at[k];
        else at[k] = structuredClone(JUNK[r.int(JUNK.length)]);
        what.push(path.join('.'));
      }
      let state: GameState;
      let g: Game;
      try {
        state = sanitize(JSON.parse(JSON.stringify(s))).state; // as it comes out of a text
        g = Game.load(copyOf(state));
        g.view(0);
      } catch (err) {
        // the session treats both alike: this save is left as it is
        expect(err instanceof SaveError || err instanceof EngineError, `${what.join(' ')}: ${err}`).toBe(true);
        refused++;
        continue;
      }
      expect(sanitize(copyOf(state)).repairs, what.join(' ')).toEqual([]);
      g.advance(600, 5000);
      expect(() => encode(g.s, 0), what.join(' ')).not.toThrow();
    }
    expect(refused).toBeLessThan(20);
  });
});

describe('versions', () => {
  it('migrations run one after the other, from any version', () => {
    const old = JSON.parse(encode(running().s, 7));
    const steps: Record<number, Migration> = {
      1: (s: any) => { s.treats = (s.treatz ?? 0) + 10; return s; },
      2: (s: any) => { s.treats *= 2; return s; },
    };
    expect(decode(JSON.stringify(old), 3, steps).state.treats).toBe(20);
    expect(decode(JSON.stringify(old), 3, steps).v).toBe(1);
  });

  it('a migration that fails is a bug of ours: the save counts as undamaged', () => {
    const raw = encode(running().s, 7);
    expect(() => decode(raw, 2, { 1: () => { throw new Error('oops'); } })).toThrow(/unloadable/);
    expect(() => decode(raw, 2, {})).toThrow(/unloadable/);
  });

  const dir = 'tests/fixtures/saves';
  const fixtures = readdirSync(dir).filter((f) => f.endsWith('.txt'));
  it('every version has a fixture', () => {
    for (let v = 1; v <= VERSION; v++) expect(fixtures.filter((f) => f.startsWith(`v${v}-`)), `v${v}`).not.toHaveLength(0);
  });
  it.each(fixtures)('%s opens without a repair and plays on', (file) => {
    const { state, repairs } = decode(readFileSync(`${dir}/${file}`, 'utf8').trim());
    expect(repairs).toEqual([]);
    const { t } = state;
    const g = Game.load(state);
    g.advance(3600);
    expect(g.s.t).toBe(t + 3600);
    expect(() => encode(g.s, 0)).not.toThrow();
  });
});
