// What a sentence says in words must be what the tables and the engine do. Numbers in braces cannot be wrong; typed ones can, so every typed
// number of the game stands here with the thing it counts. A new sentence with a number in it fails until it gets its line.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as C from '../../src/content/index.ts';
import { BASE_META } from '../../src/engine/meta/base.ts';
import { instinctCards, landmarkPower, PLOTS } from '../../src/engine/meta/kit.ts';
import { cardCount } from '../../src/engine/meta/lots.ts';
import { majorsFor } from '../../src/engine/meta/mix.ts';
import { Game } from '../../src/engine/index.ts';
import { BASE_STATS } from '../../src/engine/sheet.ts';
import type { HouseSpec, PostureId } from '../../src/engine/types.ts';
import { LEAN, RAW_TEXT, ruleAt } from '../../src/text/content.ts';
import { WORDS } from '../../src/text/index.ts';
import { firstHouse, House } from '../../src/engine/index.ts';
import { kit, rich } from '../helpers.ts';

const NUMBER = /\d+|\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|hundred|half|halved|doubles?|twice|both|second|third|fourth|fifth)\b/gi;
const VALUE: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, hundred: 100, half: 0.5, double: 2, doubles: 2, both: 2,
  second: 2, third: 3, fourth: 4, fifth: 5,
};
/** The typed numbers of a sentence, in order; digits as they stand. */
const typed = (s: string) => [...s.replace(/\{[^}]*\}/g, '').matchAll(NUMBER)].map((m) => VALUE[m[0].toLowerCase()] ?? (Number(m[0]) || m[0].toLowerCase()));

const phases = Object.keys(C.PHASES).length;
const run = (kind: string) => ({ kind, bylaw: null, customs: [] }) as never;
const B = C.BALANCE;
const postures = new Set<PostureId>(['shove', 'knead', 'stare', 'nap']).size;
/** Shelf (counted from 1) from which a stat acts, found by asking the engine. */
const actsFrom = (value: (h: House, g: number) => number, plain: House, changed: House) =>
  C.SHELVES.slice(0, 7).findIndex((_, g) => value(changed, g) !== value(plain, g)) + 1;
const highSweep = () => actsFrom((h, g) => h.rubbleExp(g), rich(), rich({ sources: [kit('sv_carpet')] }));
const highPrice = () => actsFrom((h, g) => h.price(g), rich(), rich({ sources: [kit('mi_ceiling')] }));
const favourite = () => {
  const plot = { bylaw: null, done: true, level: 1, lit: true, shines: false };
  const plots = [{ ...plot, landmark: 'lm_bakery' }, { ...plot, landmark: 'lm_fish' }];
  return landmarkPower({ town: { plots } } as never, 0);
};
/** the number of posts that must Nap at 4, 5 and 6 posts */
const napsNeeded = () => [...new Set([4, 5, 6].map((posts) => Math.ceil(posts * C.TRAITS.tr_heatwave!.rules!.heat!.napShare)))];

/** What the typed numbers of a name, rule, hint or star count. `says` is for words that are no count: they stand for themselves. */
const says = (...words: (string | number)[]) => () => words;
const CONTENT_NUMBERS: Record<string, () => (string | number)[]> = {
  'cat_noodle rule': says(2), 'qk_side rule': says(2), 'hb_st1 rule': says(2), 'key_c3 rule': says(2), // reach2, stareFar: tested below
  'cat_moonpie rule': says(2), 'qk_proud rule': says(0.5),
  'hb_sw4 rule': says(2),
  'hb_sw6 rule': () => [highSweep()], 'key_b4 rule': () => [highSweep()], 'sv_carpet rule': () => [highSweep()], 'in_drop rule': () => [highSweep()],
  'mi_ceiling rule': () => [highPrice()], 'bn_up rule': says(5), // an example with the numbers of shelf five
  'hb_kn5 rule': says(10), // tested below
  'hb_mx3 rule': () => [postures], 'in_quartet rule': () => [postures],
  'tr_heatwave hint': napsNeeded, 'tr_night star': says(3),
  'key_t4 name': says(2), 'key_t5 name': says(2), 'key_t9 name': () => [['key_t1', 'key_t4', 'key_t9'].length],
  'key_t12 rule': () => [C.BRANCH_PAIRS.length], 'in_copy rule': says(2),
  'da_twice name': () => [C.DARES.da_twice!.majors!], 'da_twice rule': () => [C.DARES.da_twice!.majors!], 'da_count name': says('twice'),
  'qc_three name': () => [C.CALLS.qc_three!.habits as number], 'qc_exact name': () => [C.CALLS.qc_exact!.rules!.exactSweeps!.count],
  'by_duplex rule': says(2), 'cu_ferry rule': says(0.5), 'cu_quarter rule': () => [C.CUSTOMS.cu_quarter!.majors!],
  'cp_3 name': says(9), 'ml_card4 name': () => [C.STARS.ml_card4!.meta!.max!.examCards!], 'ml_nap rule': says('halved'),
  'ml_inst name': () => [Math.max(...Object.values(B.instinctSlots)) + C.STARS.ml_inst!.meta!.add!.instinctSlots!],
  'ml_ladder rule': () => [C.RUNS.eclipse!.length], 'ph_4 rule': () => [C.PHASES.ph_4!.houses!],
  'ba_lean rule': () => [BASE_STATS.leanMul], 'ba_advice rule': says(3),
  'sy_corner rule': () => [majorsFor(run('litter'), 'corner').majors], 'sy_calls rule': () => [B.treatSpeed],
  'sy_town rule': () => [B.households['V:1']!], 'sy_house3 name': () => [B.households['V:4']!],
  'sy_ticket rule': says(2, 2), 'sy_lawcards rule': () => [cardCount(['law_up'])], 'sy_moon rule': () => [phases],
  'ac_11 name': () => [C.ACHIEVEMENTS.ac_11!.need[1]], 'ac_16 rule': says(2), 'ac_25 name': says(3), 'ac_25 rule': says(3), 'ac_28 rule': says(3),
  'ac_36 name': () => [C.ACHIEVEMENTS.ac_36!.need[1]], 'ac_56 name': says(2), 'ac_63 rule': says(3),
  'ac_67 name': () => [C.ACHIEVEMENTS.ac_67!.need[1] / phases],
};
const stop = says(B.repackAtStop);
const WORD_NUMBERS: Record<string, () => (string | number)[]> = {
  perSecond: says(2), 'end.rise': says(2), // "per second"
  'lean.rule': () => [BASE_STATS.leanMul, BASE_STATS.leanMul], 'lean.ruleLate': () => [BASE_STATS.leanMul],
  orderLabel: says(1), backLong: says(10), 'posture.knead': () => [BASE_STATS.kneadEvery],
  'goal.star': says(2), 'goal.starGone': says(2), 'done.starsOf': says(3), 'offers.stars': says(3), 'habit.with': says(10),
  'habit.plain.hb_sw6': () => [highSweep()], 'helper.helper': () => [C.KEYS.key_t2!.helperShelves!], 'hint.stock': () => [House.start(firstHouse(1)).price(0)],
  'hint.full': says(2), 'hint.second': says(2), 'hint.paws': () => [1 + B.paws.step * B.paws.most === 2 ? 'twice' : 'not twice'], quartet: () => [postures],
  'save.drops': () => [Number(/play: (\d)/.exec(readFileSync('src/save/storage.ts', 'utf8'))![1])],
  'household.half': says(0.5), 'crew.union': says(0.5, 0.5), 'where.side1': says(1), 'where.side2': says(2), 'country.left': says(0.5), 'finale.keep': says(2),
  'offers.slowest': () => [B.keys.slowest], 'caught.one': says(1), 'table.lamp': says(2), 'table.clash': says(2),
  'table.two': () => [cardCount(['law_up'])], 'exams.laws': () => [cardCount(['law_up'])], 'table.used': () => [-B.moonlight.usedCard],
  'next.quirk': () => [B.quirkCards], 'call.ladder': () => [C.RUNS.eclipse!.length],
  'litter.gains': () => [B.instinctSlots['L:1']!, instinctCards(Game.create(1), 2, [], B.instinctSlots['L:1']!).length],
  'country.gains': says(B.localHabitAtStop), 'country.resets': stop, 'pack.note': stop, 'keys.packed': stop, repack: stop, 'tour.packed': stop, 'tour.repackLater': stop,
  'moon.gains': () => [phases], 'moon.note': () => [phases], 'pick.ticket': says(2), 'pick.ticketNote': says(2, 2), 'branch.pair': says(2),
  'town.map': () => [PLOTS], 'town.note': () => [C.RUNS.district!.length], 'town.legend': () => [favourite()],
  'plot.quiet': () => [B.landmarkChoices.quiet], 'plot.limit': () => [B.quietPlots],
  'landmark.next': () => [favourite()], 'landmark.single': () => [favourite()], 'exams.order': () => [C.RUNS.eclipse![0]!.lots],
};

describe('typed numbers', () => {
  const check = (sentences: [string, string][], known: Record<string, () => (string | number)[]>) => {
    const found = sentences.filter(([, s]) => typed(s).length);
    expect(found.filter(([key]) => !known[key]).map(([key, s]) => `${key}: ${s}`), 'typed, but not in the list').toEqual([]);
    expect(Object.keys(known).filter((key) => !found.some(([k]) => k === key)), 'in the list, but not typed any more').toEqual([]);
    for (const [key, s] of found) expect(typed(s), `${key}: ${s}`).toEqual(known[key]!());
  };
  it('in names, rules, hints and star conditions', () => {
    check(Object.entries(RAW_TEXT).filter(([id]) => !/^(fv|pc|lt|fr)_/.test(id)).flatMap(([id, e]) =>
      (['name', 'rule', 'hint', 'star'] as const).flatMap((k): [string, string][] => (e[k] ? [[`${id} ${k}`, e[k]!]] : []))), CONTENT_NUMBERS);
  });
  it('in the words of the interface', () => {
    check(Object.entries(WORDS).filter(([key]) => !key.startsWith('notation.')), WORD_NUMBERS);
  });
  it('words that count without a number', () => {
    expect(C.BYLAWS.by_uniform!.uniform).toBe(true);
    expect(BASE_META.offlineCredit).toBe(B.offline.credit);
    for (const last of [...C.RUNS.litter!.slice(2), ...C.RUNS.district!]) expect(last.lastShelves!).toBeGreaterThan(last.shelves[1]); // "taller"
    for (const c of Object.values(C.CAPITALS)) expect(c.loops ?? c.shelves).toBeGreaterThan(C.RUNS.country![0]!.shelves[1]); // "longer than the others"
  });
});

describe('effects whose numbers were changed do what their sentence says', () => {
  const NAP = { cat: 'cat_dumpling', pos: 4, posture: 'nap' } as const;
  const house = (id: string | null, over: Partial<HouseSpec> = {}) => { const h = rich({ sources: id ? [kit(id)] : [], startZoom: 0, ...over }); h.setPlan([]); return h; };
  const shown = (id: string) => Number(/([\d.]+)/.exec(ruleAt(id))![1]);
  const income = (h: House) => { h.refresh(); return h.product(null); };

  it.each(['hb_mx1', 'key_a1', 'key_a6', 'sv_doors'])('%s: push for every standing item', (id) => {
    const [a, b] = [house(id), house(null)];
    for (const h of [a, b]) { h.stock(0, 7); h.stock(1, 3); }
    expect(income(a) / income(b)).toBeCloseTo(1 + (shown(id) / 100) * 10, 9);
  });

  it.each(['hb_mx2', 'key_b1', 'key_b6'])('%s: push for every Sweep that raised its rubble, and for no other', (id) => {
    const [a, b] = [house(id), house(null)];
    for (const h of [a, b]) {
      h.s.zoom = 100;
      for (const [g, n] of [[0, 9], [1, 9], [0, 3]] as const) { h.stock(g, n); expect(h.sweep(g).ok).toBe(true); }
    }
    expect(income(a) / income(b)).toBeCloseTo(1 + (shown(id) / 100) * 2, 9);
  });

  it.each(['hb_mx10', 'key_d2', 'sv_vacuum', 'in_busy'])('%s: only items above the highest count of the loop charge', (id) => {
    const h = house(id);
    h.stock(0, 10);
    expect(h.s.zoom).toBeCloseTo(10 * shown(id), 9);
    h.s.zoom = 1;
    h.sweep(0);
    h.stock(0, 10);
    expect(h.s.zoom).toBe(0);
    h.stock(0, 2);
    expect(h.s.zoom).toBeCloseTo(2 * shown(id), 9);
  });

  it.each(['hb_mx8', 'key_a2', 'sv_clingy', 'in_heavy'])('%s: Shove and Knead count more items; the shelf itself does not', (id) => {
    const n = shown(id);
    for (const posture of ['shove', 'knead'] as const) {
      const effect = (h: House, items: number) => { h.stock(0, items); h.place({ cat: 'cat_pudding', pos: 0, posture }); h.s.posts[0]!.step = 20; h.refresh(); return h.product(null); };
      const v = C.SHELVES[0]!.v;
      expect(effect(house(id), 5) / v ** 5, posture).toBeCloseTo(effect(house(null), 5 + n) / v ** (5 + n), 9);
    }
    const napping = house(id);
    const before = income(napping);
    napping.stock(0, 5);
    napping.place(NAP);
    expect(income(napping) / before).toBeCloseTo(C.SHELVES[0]!.v ** 5, 9);
  });

  it('key_a4: next to one Stare a cat counts what the sentence says', () => {
    const [, now, before] = /counts ×([\d.]+) instead of ×([\d.]+)/.exec(ruleAt('key_a4'))!;
    const h = house('key_a4');
    expect(10 ** (1 + h.st.stare)).toBeCloseTo(Number(now), 0);
    expect(10 ** (1 + house(null).st.stare)).toBeCloseTo(Number(before), 0);
  });

  it('key_d1: the bonus of a Shove', () => {
    const bonus = (h: House) => { h.stock(0, 10); const bare = income(h); h.place({ cat: 'cat_biscuit', pos: 0, posture: 'shove' }); return income(h) / bare - 1; };
    expect(bonus(house('key_d1')) / bonus(house(null))).toBeCloseTo(shown('key_d1'), 9);
  });

  it('Thick Carpet: items push less, rubble almost as strong, and the next Sweep multiplies', () => {
    const [a, b] = [house('tr_carpet'), house(null)];
    const log = (h: House) => { const before = income(h); h.stock(0, 20); return Math.log10(income(h) / before); };
    const ratio = log(a) / log(b);
    expect(10 ** ratio).toBeCloseTo(Number(/×10 becomes ×([\d.]+)/.exec(ruleAt('tr_carpet'))![1]), 0);
    const rubble = Math.log(a.rubbleAfter(0)) / Math.log(b.rubbleAfter(0));
    expect(rubble).toBeGreaterThan(0.9);
    expect(rubble).toBeLessThan(1);
    a.s.zoom = 2;
    a.sweep(0);
    const once = a.s.rubble[0]!;
    a.stock(0, 20);
    a.sweep(0);
    expect(a.s.rubble[0]! / once ** 2).toBeCloseTo(1, 9);
  });

  it('Lean On Me: the Lean starts when it says, at every Pace', () => {
    expect(LEAN).toBe(BASE_STATS.leanAfter);
    expect(ruleAt('hb_mx11')).toBe('The Lean starts after 5.5 min of a loop instead of 7 min.');
    expect(ruleAt('hb_mx11', 2)).toBe('The Lean starts after 11 min of a loop instead of 14 min.');
    expect(house('hb_mx11').s.leanAt / 60).toBe(5.5);
    expect(house(null).s.leanAt / 60).toBe(7);
  });

  it('Purr Engine at step ten; the longer Stares at two shelves, never three', () => {
    const purr = (step: number) => {
      const h = house('hb_kn5');
      h.place({ cat: 'cat_biscuit', pos: 0, posture: 'knead' });
      h.s.posts[0]!.step = step;
      h.refresh();
      h.runTo(1);
      h.settle(1);
      return h.s.zoom;
    };
    expect(purr(9)).toBeCloseTo(1 / BASE_STATS.zoomSec, 9);
    expect(purr(10)).toBeGreaterThan(purr(9) * 1.5);
    const far = (id: string | null, pos: number) => {
      const h = house(id);
      h.stock(0, 10);
      h.place({ cat: 'cat_pudding', pos: 0, posture: 'shove' });
      h.place({ cat: 'cat_professor', pos, posture: 'stare' });
      return income(h);
    };
    for (const id of ['hb_st1', 'key_c3']) {
      expect(far(id, 2)).toBeGreaterThan(far(null, 2));
      expect(far(id, 3)).toBe(far(null, 3));
    }
  });
});
