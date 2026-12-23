import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as C from '../../src/content/index.ts';
import { firstHouse, House } from '../../src/engine/index.ts';
import { ruleAt } from '../../src/text/content.ts';
import type { EffectDef, HouseSpec, LoopRecord, MetaStats, Stats } from '../../src/engine/index.ts';
import { BASE_CAT, BASE_STATS } from '../../src/engine/sheet.ts';
import { BASE_META } from '../../src/engine/meta/base.ts';

const size = (table: object) => Object.keys(table).length;
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const shelfIds = Object.fromEntries(C.SHELVES.map((d, i) => [`sh_${i + 1}`, d]));
const TABLES: Record<string, Record<string, unknown>> = {
  sh: shelfIds, hb: C.HABITS, tr: C.TRAITS, mi: C.MINORS, cat: C.CATS, qk: C.QUIRKS, key: C.KEYS, sv: C.SOUVENIRS, in: C.INSTINCTS,
  da: C.DARES, au: C.AUTOS, qc: C.CALLS, by: C.BYLAWS, lm: C.LANDMARKS, cu: C.CUSTOMS, st: C.STAMPS, cp: C.CAPITALS, law: C.LAWS,
  bn: C.BOONS, ml: C.STARS, ph: C.PHASES, tl: C.TOOLS, sy: C.SYSTEMS, ba: C.BASICS, sc: C.SCENES, ac: C.ACHIEVEMENTS,
};
/** Counts of the GDD tables. Changing one is a design decision, not a typo. */
const COUNTS = {
  sh: 12, hb: 44, tr: 12, mi: 8, cat: 14, qk: 12, key: 30, sv: 12, in: 12, da: 16, au: 14, qc: 10, by: 8, lm: 12, cu: 8, st: 8, cp: 8,
  law: 4, bn: 4, ml: 19, ph: 8, tl: 8, sy: 31, ba: 17, sc: 16, ac: 72,
};
const ALL = new Set(Object.values(TABLES).flatMap((t) => Object.keys(t)));

describe('ids', () => {
  it('every table has the size the GDD says', () => {
    expect(Object.fromEntries(Object.entries(TABLES).map(([k, t]) => [k, Object.keys(t).length]))).toEqual(COUNTS);
    expect(C.ALBUM).toEqual({
      fv: C.RUNS.district!.length * C.BALANCE.postcardsPerPage, pc: C.RUNS.country!.length * C.BALANCE.postcardsPerPage,
      lt: Object.keys(C.PHASES).length * C.RUNS.moon![0]!.commissions,
    });
  });

  it('ids are unique, carry the prefix of their table, and are never a name of the text formatter', () => {
    expect(ALL.size).toBe(Object.values(COUNTS).reduce((a, b) => a + b));
    for (const [prefix, t] of Object.entries(TABLES)) for (const id in t) expect(id.startsWith(`${prefix}_`), id).toBe(true);
    for (const id of ALL) expect(id in C, id).toBe(false);
  });

  it('SOURCES holds every row that has an effect', () => {
    const effect = (row: unknown) => ['mods', 'rules', 'meta'].some((k) => k in (row as object));
    const missing = Object.values(TABLES).flatMap((t) => Object.entries(t)).filter(([id, row]) => effect(row) && !(id in C.SOURCES));
    expect(missing.map(([id]) => id)).toEqual([]);
  });

  it('every id written anywhere in the tables exists', () => {
    const found: string[] = [];
    const walk = (v: unknown): void => {
      if (typeof v === 'string' && /^(sh|hb|tr|mi|cat|qk|key|sv|in|da|au|qc|by|lm|cu|st|cp|law|bn|ml|ph|tl|sy|sc|ac)_\w+$/.test(v)) found.push(v);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk({ TABLES, runs: C.RUNS });
    expect(found.length).toBeGreaterThan(80);
    expect(found.filter((id) => !ALL.has(id))).toEqual([]);
  });

  it('no local id is written in the engine: content is data', () => {
    const files = readdirSync('src/engine', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !/types|spec/.test(f));
    const hits = files.flatMap((f) => {
      const code = readFileSync(`src/engine/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      return [...code.matchAll(/'((?:tr|mi|hb|cu|law|st|bn|in|sv|lm|cp)_\w+)'/g)].map((m) => `${f}: ${m[1]}`);
    });
    expect(hits).toEqual([]);
  });
});

describe('unlock conditions', () => {
  const conds = Object.entries(TABLES).flatMap(([, t]) =>
    Object.entries(t).flatMap(([id, row]) => (['from', 'needs'] as const).map((k) => [id, (row as Record<string, unknown>)[k]] as const)))
    .filter((x): x is readonly [string, string] => typeof x[1] === 'string');

  it('parse, and stay within what the counter can reach', () => {
    // every house in front of the whole road, up to the last Eclipse
    const houses = [C.RUNS.first, C.RUNS.litter, C.RUNS.district, C.RUNS.country, C.RUNS.eclipse].flat().reduce((n, r) => n + r!.lots, 0);
    const max: Record<string, number> = {
      X: 30, T: 5, H: houses, D: size(C.DARES), L: C.RUNS.litter!.length, V: C.RUNS.district!.length, B: C.RUNS.district!.length, C: 80, W: 60,
      G: C.RUNS.country!.length, K: size(C.STAMPS), ST: 8.3, E: C.RUNS.eclipse!.length, EX: 1, M: C.BALANCE.moonlight.goal * C.RUNS.eclipse!.length,
      P: size(C.PHASES), Q: 60, S: 70,
    };
    expect(conds.length).toBeGreaterThan(150);
    for (const [id, cond] of conds) {
      const m = /^([A-Z]{1,2}):(\d+(?:\.\d)?)$/.exec(cond);
      expect(m, `${id} ${cond}`).not.toBeNull();
      expect(Number(m![2]), `${id} ${cond}`).toBeLessThanOrEqual(max[m![1]!] ?? -1);
    }
  });

  it('local Habits open at stop 3 of the country in that row', () => {
    Object.values(C.CUSTOMS).forEach((c, i) => expect(C.HABITS[c.habit as `hb_${string}`]!.from).toBe(`ST:${i + 1}.3`));
  });

  it('at most two systems open together, except at a new layer', () => {
    const by = new Map<string, number>();
    for (const s of Object.values(C.SYSTEMS)) by.set(s.from, (by.get(s.from) ?? 0) + 1);
    expect([...by].filter(([from, n]) => n > 2 && from !== 'E:1')).toEqual([]);
  });

  it('something waits at every front house up to the tenth, and three countries for the first trip', () => {
    for (const h of range(10)) expect(conds.some(([, c]) => c === `H:${h}`), `H:${h}`).toBe(true);
    expect(Object.values(C.CUSTOMS).filter((c) => c.from === 'G:1')).toHaveLength(3);
  });
});

describe('exclusions', () => {
  const of = (id: string) => ((C.TRAITS as Record<string, { excludes?: string[] }>)[id] ?? C.MINORS[id as `mi_${string}`]
    ?? C.CUSTOMS[id as `cu_${string}`] ?? C.LAWS[id as `law_${string}`])?.excludes ?? [];
  const rows = [C.TRAITS, C.MINORS, C.CUSTOMS, C.LAWS].flatMap((t) => Object.keys(t));

  it('are written on both sides, never on itself', () => {
    for (const id of rows) for (const other of of(id)) {
      expect(other).not.toBe(id);
      expect(of(other), `${id} / ${other}`).toContain(id);
    }
  });

  it('are exactly the pairs of GDD 7.5 and 11.1', () => {
    const pairs = new Set(rows.flatMap((id) => of(id).map((o) => [id, o].sort().join('+'))));
    const want = [
      'tr_glass+tr_carpet', 'tr_glass+tr_night', 'tr_clingy+tr_doors', 'tr_library+tr_night', 'tr_library+tr_carpet', 'tr_restless+tr_doors', 'tr_studio+tr_doors',
      'tr_topheavy+tr_glass', 'tr_restless+tr_watched', 'tr_topheavy+tr_clingy', 'tr_night+tr_carpet', 'tr_topheavy+cu_pilgrim',
      'mi_basket+tr_heatwave', 'mi_tom+tr_glass',
      'law_nobreak+tr_glass', 'law_nobreak+tr_carpet', 'law_nobreak+tr_night', 'law_nobreak+tr_topheavy',
      'law_landing+tr_heatwave', 'law_landing+tr_carpet', 'law_landing+tr_topheavy', 'law_landing+tr_glass', 'law_dough+tr_glass',
      'law_nobreak+law_landing', 'law_nobreak+cu_echo', 'law_nobreak+cu_pilgrim', 'cu_border+cu_plateau', 'cu_frost+cu_ferry', 'cu_frost+law_landing',
    ];
    expect([...pairs].sort()).toEqual(want.map((p) => p.split('+').sort().join('+')).sort());
  });

  it('leave 39 cells in the Night Log and enough majors for every law', () => {
    const open = Object.keys(C.LAWS).map((law) => Object.keys(C.TRAITS).filter((t) => !of(law).includes(t)).length);
    expect(open.reduce((a, b) => a + b)).toBe(39);
    expect(Math.min(...open)).toBeGreaterThanOrEqual(5);
  });

  it('phases ask for nothing forbidden', () => {
    for (const p of Object.values(C.PHASES)) {
      const together = [...(p.laws ?? []), ...(p.customs ?? []), ...(p.majors ?? [])];
      for (const a of together) for (const b of together) expect(of(a), `${a} ${b}`).not.toContain(b);
    }
  });
});

describe('numbers of the tables', () => {
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const cost = (branch: string) => sum(Object.values(C.KEYS).filter((k) => k.branch === branch).map((k) => k.cost));

  /** Moonlight each Eclipse pays for certain: it does not end before its goal is met, and nothing pays any afterwards */
  const goals = C.RUNS.eclipse!.map((r) => r.moonlight ?? C.BALANCE.moonlight.goal);

  it('exactly the Moonlight of the goals opens and pays for every star, so Moon dust too (D-031)', () => {
    const left = new Set(Object.keys(C.STARS));
    let earned = 0;
    let light = 0;
    const buy = (ended: number) => {
      for (const [id, s] of Object.entries(C.STARS)) {
        const [counter, n] = (s.needs ?? 'E:0').split(':');
        expect(['E', 'M'], id).toContain(counter);
        if (!left.has(id) || (counter === 'E' ? ended : earned) < Number(n) || s.cost > light) continue;
        light -= s.cost;
        left.delete(id);
      }
    };
    goals.forEach((goal, i) => {
      for (let k = 0; k < goal; k++) {
        earned++;
        light++;
        buy(i);
      }
      buy(i + 1);
    });
    expect([...left]).toEqual([]);
  });

  it('all stars together cost no more than the Eclipses pay', () => {
    const cost = sum(Object.values(C.STARS).map((s) => s.cost));
    const paid = sum(goals);
    expect(cost).toBe(95);
    expect(paid).toBeGreaterThanOrEqual(cost);
    expect(paid - cost).toBeLessThanOrEqual(C.BALANCE.dust.cost * C.BALANCE.dust.max); // the rest has a use too: Moon dust
    expect(C.STARS.ml_ladder!.needs).toBe(`E:${C.RUNS.eclipse!.length}`);
    // something new in the last Eclipse: three stars that wait for more Moonlight than the Eclipses before it ask for
    const late = Object.entries(C.STARS).filter(([id, s]) => s.needs && id !== 'ml_ladder').map(([, s]) => s.needs!.split(':'));
    expect(late).toHaveLength(3);
    for (const [counter, n] of late) {
      expect(counter).toBe('M');
      expect(Number(n)).toBeGreaterThan(sum(goals.slice(0, -1)));
    }
  });

  it('the Keys tree costs 56 with one branch of each pair, the ring ends there', () => {
    expect(cost('trunk')).toBe(29);
    for (const [a, b] of C.BRANCH_PAIRS) expect(cost(a)).toBe(cost(b));
    expect(cost('trunk') + sum(C.BRANCH_PAIRS.map(([a]) => cost(a)))).toBe(56);
    expect(C.BALANCE.keys.ringMax).toBe(56);
    expect(Object.entries(C.KEYS).filter(([, k]) => k.permanent).map(([id]) => id)).toEqual(['key_t2', 'key_t3', 'key_t11']);
  });

  it('shelves: alpha stays below the limits of E-14.1, rows get dearer', () => {
    const alpha = C.SHELVES.map((d) => Math.log(d.v) / Math.log(d.r));
    expect(sum(alpha)).toBeLessThanOrEqual(0.93);
    expect(sum(alpha.slice(0, 8))).toBeLessThanOrEqual(0.82);
    for (const key of ['v', 'p', 'r', 's'] as const) {
      for (let i = 1; i < 12; i++) expect(C.SHELVES[i]![key], `${key} ${i}`).toBeGreaterThan(C.SHELVES[i - 1]![key]);
    }
  });

  it('majors and souvenirs, laws and boons, customs, stamps and capitals, Dares and automations pair up', () => {
    const once = (used: string[], table: object) => expect([...used].sort()).toEqual(Object.keys(table).sort());
    once(Object.values(C.TRAITS).map((t) => t.souvenir), C.SOUVENIRS);
    once(Object.values(C.LAWS).map((l) => l.boon), C.BOONS);
    once(Object.values(C.CUSTOMS).map((c) => c.stamp), C.STAMPS);
    once(Object.values(C.CUSTOMS).map((c) => c.capital), C.CAPITALS);
    once(Object.values(C.DARES).flatMap((d) => d.reward ?? []), C.AUTOS);
    expect(Object.entries(C.DARES).filter(([, d]) => !d.reward === !d.treats).map(([id]) => id)).toEqual([]); // either a helper or Treats
  });

  it('a capital repeats every rule of its custom, because it replaces it', () => {
    for (const c of Object.values(C.CUSTOMS)) {
      const cap = C.CAPITALS[c.capital as `cp_${string}`]!;
      expect(Object.keys(cap.rules ?? {})).toEqual(Object.keys(c.rules ?? {}));
    }
  });

  it('pips are those of GDD 7.1 and helpful minors have negative ones', () => {
    expect(Object.values(C.TRAITS).map((t) => t.pips)).toEqual([1, 2, 2, 2, 1, 3, 3, 2, 2, 2, 2, 2]);
    expect(sum(Object.values(C.MINORS).map((m) => m.pips))).toBe(1 - 1 + 2 - 1 + 2 - 1 + 1 + 2);
  });

  it('runs: one row per litter, district, country, Eclipse; Pace of E-4; two floors from Town on', () => {
    const { litter, district, country, eclipse, moon, finale, endless } = C.RUNS;
    expect([litter, district, country, eclipse, moon, finale, endless].map((r) => r!.length)).toEqual([6, 10, 8, 4, 1, 1, 1]);
    expect(litter!.map((r) => r.pace)).toEqual([1, 1.1, 1.2, 1.3, 1.4, 1.5]);
    expect(C.RUNS.first![0]!.lots + litter![0]!.lots).toBe(9);
    expect(eclipse!.map((r) => r.shelves[1])).toEqual([9, 10, 11, 12]);
    for (const r of [...district!, ...country!, ...eclipse!, ...moon!]) expect(r.floors).toBe(2);
    for (const r of Object.values(C.RUNS).flat()) {
      expect(r.shelves[0]).toBeLessThan(r.shelves[1]);
      expect(Math.max(r.shelves[1], r.lastShelves ?? 0)).toBeLessThanOrEqual(12);
      expect([60, 100, 150, 180]).toContain(r.van);
    }
    expect(C.BALANCE.need).toHaveLength(12);
  });

  it('achievements read a known tally, and none asks for more than there is', () => {
    const most: Record<string, number> = {
      majorsFinished: size(C.TRAITS), sheetStars: 144, dares: size(C.DARES), cats: size(C.CATS), instinctsUsed: size(C.INSTINCTS), catLevels: 70, quirks: 28,
      districts: C.RUNS.district!.length, landmarkLevel: C.BALANCE.landmarkMax, favours: C.ALBUM.fv, postcards: C.ALBUM.pc, letters: C.ALBUM.lt,
      stamps: size(C.STAMPS), boons: size(C.BOONS), lawsFinished: size(C.LAWS), landmarksLit: C.RUNS.district!.length, moonStars: size(C.STARS),
      phases: size(C.PHASES), fullBranches: 2,
      keysSpent: 56,
    };
    for (const [id, a] of Object.entries(C.ACHIEVEMENTS)) {
      expect(a.need[0] in C.TALLIES, id).toBe(true);
      expect(a.need[1], id).toBeLessThanOrEqual(most[a.need[0]] ?? Infinity);
    }
    const used = new Set(Object.values(C.ACHIEVEMENTS).map((a) => a.need[0]));
    expect(Object.keys(C.TALLIES).filter((k) => !used.has(k as never))).toEqual([]);
  });
});

describe('third stars', () => {
  const loop = (over: Partial<LoopRecord> = {}) => ({
    shelves: 8, sec: 300, floor: 0, firstTop: 200, peak: 1, sweeps: 0, buys: 1, items: 1, maxItems: 1, maxItemsHigh: 1, maxRubble: 1, closed: 0,
    maxSameSweeps: 0, dawns3: 0, rounds: 0, vacuums: 0, postures: {}, manyNaps: false, emptyPost: false, ...over,
  }) as LoopRecord;
  const cases: [string, Partial<LoopRecord>, Partial<LoopRecord>][] = [
    ['tr_heatwave', {}, { manyNaps: true }], ['tr_topheavy', { rounds: 2 }, { rounds: 1 }], ['tr_library', { sweeps: 3 }, { sweeps: 4 }],
    ['tr_glass', { closed: 4 }, { closed: 3 }], ['tr_restless', { postures: { shove: 1 } }, { postures: { knead: 1 } }],
    ['tr_doors', { maxItems: 40 }, { maxItems: 39 }], ['tr_clingy', {}, { emptyPost: true }], ['tr_studio', { maxRubble: 3 }, { maxRubble: 2.9 }],
    ['tr_vacuum', {}, { vacuums: 1 }], ['tr_watched', { postures: { nap: 1 } }, {}], ['tr_night', { dawns3: 2 }, { dawns3: 1 }],
    ['tr_carpet', { maxSameSweeps: 4 }, { maxSameSweeps: 3 }],
  ];
  it.each(cases)('%s', (id, good, bad) => {
    const { star3 } = C.TRAITS[id as `tr_${string}`]!;
    expect(star3([loop(good), loop(good)])).toBe(true);
    expect(star3([loop(bad)])).toBe(false);
    expect(star3([])).toBe(false);
  });
  it('covers all majors', () => expect(cases.map(([id]) => id).sort()).toEqual(Object.keys(C.TRAITS).sort()));
});

describe('the engine knows every name', () => {
  const types = readFileSync('src/engine/types.ts', 'utf8');
  const body = types.slice(types.indexOf('export interface RuleParams {'), types.indexOf('export type RuleName'));
  /** rule name -> its parameter names, read from the contract */
  const RULES = new Map([...body.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').matchAll(/^ {2}(\w+): (\{[^}]*\}|Record<string, never>);/gm)]
    .map((m) => [m[1]!, [...m[2]!.matchAll(/(\w+)(\??):/g)].map((p) => ({ name: p[1]!, optional: p[2] === '?' }))]));
  const defs = Object.entries(C.SOURCES) as [string, EffectDef][];

  it('rules and their parameters', () => {
    expect(RULES.size).toBeGreaterThan(25);
    for (const [id, def] of defs) for (const [name, params] of Object.entries(def.rules ?? {})) {
      const known = RULES.get(name);
      expect(known, `${id}: ${name}`).toBeDefined();
      for (const p in params) expect(known!.map((k) => k.name), `${id}: ${name}.${p}`).toContain(p);
      for (const k of known!) if (!k.optional) expect(k.name in params, `${id}: ${name} lacks ${k.name}`).toBe(true);
    }
  });

  it('mods', () => {
    const check = (id: string, mods: object | undefined, base: object) => {
      for (const op in mods) {
        expect(['add', 'mul', 'max', 'min']).toContain(op);
        for (const [key, v] of Object.entries((mods as Record<string, object>)[op]!)) {
          expect(key in base, `${id}: ${key}`).toBe(true);
          expect(Number.isFinite(v), `${id}: ${key}`).toBe(true);
          // a mul on a base of 0 would do nothing
          if (op === 'mul') expect((base as Record<string, number>)[key], `${id}: mul on ${key}`).not.toBe(0);
        }
      }
    };
    for (const [id, def] of defs) {
      check(id, def.mods, BASE_STATS satisfies Stats);
      check(id, def.meta, BASE_META satisfies MetaStats);
    }
    for (const [id, d] of [...Object.entries(C.CATS), ...Object.entries(C.QUIRKS)]) check(id, d.temper, BASE_CAT);
  });

  it('numbers that also live in the engine agree', () => {
    expect(C.QUIRKS.qk_morning!.earlySec).toBe(BASE_STATS.earlySec);
    expect(C.HABITS.hb_mx7!.mods!.max!.dawnSec).toBe(BASE_STATS.dawnSec);
    expect(C.HABITS.hb_sw4!.mods!.max!.chainSec).toBe(BASE_STATS.chainSec);
    expect(BASE_META.albumEach).toBe(C.BALANCE.extra.album);
    expect(C.BALANCE.boxExponent).toBe(BASE_STATS.pack);
    expect(BASE_META.towerPace).toBe(C.BALANCE.towerPace);
    expect(BASE_META.offlineCredit).toBe(C.BALANCE.offline.credit);
    // in_copy is written as -1 because the bank is 2
    expect(BASE_STATS.zoomBank + C.INSTINCTS.in_copy!.mods!.add!.zoomBank!).toBe(1);
  });

  it('every row does something', () => {
    const shape = ['maxShelves', 'shelves', 'uniform', 'duplex', 'drafts', 'lots', 'majors', 'reversed', 'helper', 'opens', 'noHabits',
      'setup', 'major', 'habits', 'posts'];
    expect(defs.filter(([, d]) => !d.mods && !d.rules && !d.meta && !shape.some((k) => k in d)).map(([id]) => id)).toEqual([]);
  });

  it('Habits need their own posture only', () => {
    const kinds: (keyof HouseSpec['gates'])[] = ['shove', 'knead', 'stare', 'nap'];
    for (const [id, h] of Object.entries(C.HABITS)) if (h.posture) expect(kinds, id).toContain(h.posture);
  });

  it('the first draft of a new game speaks only of what the player has met by then, and is not always the same (D-024)', () => {
    const sets = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const h = House.start(firstHouse(seed));
      for (let i = 1; i <= 3; i++) { // the cards come with the third Topple
        expect(h.s.drafts).toHaveLength(0);
        h.s.items[h.top] = h.need;
        expect(h.topple().ok).toBe(true);
      }
      const { cards } = h.s.drafts[0]!;
      expect(new Set(cards).size, `seed ${seed}`).toBe(3);
      for (const id of cards) expect(`${id}: ${ruleAt(id)}`).not.toMatch(/\bnaps?\b|knead/i);
      sets.add([...cards].sort().join());
    }
    expect(sets.size).toBeGreaterThanOrEqual(10);
  });

  it('Bulk Order leaves the price of the top shelf alone', () => {
    const { allCut, topCut } = C.HABITS.hb_mx12!.mods!.mul!;
    expect(allCut! * topCut!).toBe(1);
  });
});
