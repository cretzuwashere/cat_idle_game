import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as C from '../../src/content/index.ts';
import { CONTENT_TEXT, HOUSE_WORDS, houseName, RAW_TEXT, ruleAt, STARE, starRule } from '../../src/text/content.ts';
import { BASE_STATS, firstHouse, House } from '../../src/engine/index.ts';
import { rule, t, WORDS } from '../../src/text/index.ts';

const effects = [C.CATS, C.QUIRKS, C.HABITS, C.TRAITS, C.MINORS, C.KEYS, C.SOUVENIRS, C.INSTINCTS, C.DARES, C.AUTOS, C.CALLS, C.BYLAWS, C.LANDMARKS,
  C.CUSTOMS, C.STAMPS, C.CAPITALS, C.LAWS, C.BOONS, C.STARS, C.PHASES, C.TOOLS, C.SYSTEMS, C.BASICS].flatMap((x) => Object.keys(x));
const album = Object.entries({ ...C.ALBUM, fr: C.FRAMES }).flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => `${kind}_${i + 1}`));
const plain = [...C.SHELVES.map((_, i) => `sh_${i + 1}`), ...Object.keys(C.SCENES), ...album];
const achievements = Object.keys(C.ACHIEVEMENTS);
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe('texts', () => {
  it('every effect has a name, a sentence and a line; shelves, scenes and album a name and a line; achievements a condition', () => {
    const lacks = (ids: string[], keys: ('name' | 'rule' | 'text')[]) => ids.filter((id) => keys.some((k) => !CONTENT_TEXT[id]?.[k]));
    expect(lacks(effects, ['name', 'rule', 'text'])).toEqual([]);
    expect(lacks(plain, ['name', 'text'])).toEqual([]);
    expect(lacks(achievements, ['name', 'rule'])).toEqual([]);
    expect(Object.keys(C.TRAITS).filter((id) => !CONTENT_TEXT[id]!.hint || !CONTENT_TEXT[id]!.star)).toEqual([]);
  });

  it('no text without content', () => {
    const known = new Set([...effects, ...plain, ...achievements, 'sh_9_home', 'sh_10_home', 'sh_11_home', 'sh_12_home']);
    expect(Object.keys(CONTENT_TEXT).filter((id) => !known.has(id))).toEqual([]);
  });

  it('every sentence finds its numbers', () => {
    for (const [id, e] of Object.entries(CONTENT_TEXT)) expect(`${rule(id)} ${e.star ?? ''}`, id).not.toMatch(/[{}]|NaN|undefined|Infinity/);
  });

  it('numbers come from the data: no digit is typed into a sentence', () => {
    for (const [id, e] of Object.entries(RAW_TEXT)) expect(`${e.rule ?? ''} ${e.star ?? ''} ${e.hint ?? ''}`.replace(/\{[^}]*\}/g, ''), id).not.toMatch(/\d/);
  });

  it('changing a number changes the sentence', () => {
    const row = C.HABITS.hb_sw3!.mods!.add!;
    const before = row.sAdd!;
    row.sAdd = 0.05;
    expect(ruleAt('hb_sw3')).toBe('Sweeps leave more rubble on every shelf: on the first, ×10 becomes ×17.');
    row.sAdd = before;
    expect(ruleAt('hb_sw3')).toBe('Sweeps leave more rubble on every shelf: on the first, ×10 becomes ×15.');
  });

  it('a before and after is what the engine does', () => {
    expect(STARE).toBe(BASE_STATS.stare);
    const leaves = (sAdd: number) => { // rubble of a Sweep of the first shelf, as many items as leave about ×10
      const spec = firstHouse(1);
      const h = House.start({ ...spec, base: { ...spec.base, sAdd: (spec.base.sAdd ?? 0) + sAdd } });
      h.s.items[0] = 75;
      return Math.log10(h.rubbleAfter(0));
    };
    const [, shown] = /×10 becomes ×([\d.]+)/.exec(ruleAt('hb_sw3'))!;
    expect(10 ** (leaves(C.HABITS.hb_sw3!.mods!.add!.sAdd!) / leaves(0))).toBeCloseTo(Number(shown), 0);
    expect(Object.values(CONTENT_TEXT).filter((e) => /exponent/i.test(e.rule ?? ''))).toEqual([]);
  });

  it('times follow the Pace of the house', () => {
    expect(ruleAt('tr_restless')).toContain('Every 45 s ');
    expect(ruleAt('tr_restless', 1.4)).toContain('Every 63 s ');
    expect(ruleAt('tr_restless', 3)).toContain('Every 2.3 min ');
    expect(starRule('tr_carpet')).toBe('Sweep the same shelf 4 times in one loop.');
  });

  it('sentences fit a phone and are one sentence', () => {
    for (const [id, e] of Object.entries(CONTENT_TEXT)) {
      expect(e.name.length, `${id} name`).toBeLessThanOrEqual(26);
      expect((e.rule ?? '').length, `${id} rule: ${e.rule}`).toBeLessThanOrEqual(140);
      expect((e.hint ?? '').length, `${id} hint`).toBeLessThanOrEqual(60);
      expect((e.star ?? '').length, `${id} star`).toBeLessThanOrEqual(60);
      if (e.rule) expect(e.rule, id).toMatch(/^[A-Z0-9].*\.$/);
    }
  });

  it('lines are dry: at most 12 words, no exclamation marks', () => {
    for (const [id, e] of Object.entries(CONTENT_TEXT)) {
      if (!e.text) continue;
      expect(words(e.text), `${id}: ${e.text}`).toBeLessThanOrEqual(12);
      expect([e.name, e.rule, e.text].join('|'), id).not.toMatch(/!|\s{2}|—/);
    }
  });

  it('no line is used twice, no name twice inside a kind', () => {
    const lines = Object.values(CONTENT_TEXT).flatMap((e) => (e.text ? [e.text] : []));
    expect(lines.filter((l, i) => lines.indexOf(l) !== i)).toEqual([]);
    const names = Object.entries(CONTENT_TEXT).map(([id, e]) => `${id.split('_')[0]}: ${e.name}`);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('house names use lists of the promised length', () => {
    expect(HOUSE_WORDS.map((l) => new Set(l).size)).toEqual(C.NAME_WORDS);
    expect(houseName([0, 0, 0])).toBe('The Crooked Kettle House');
  });

  it('every reason has a sentence', () => {
    const types = readFileSync('src/engine/types.ts', 'utf8');
    const union = types.slice(types.indexOf('export type Reason ='), types.indexOf('export type SweepHow'));
    const reasons = [...union.matchAll(/\| '(\w+)'/g)].map((m) => m[1]!);
    expect(reasons.length).toBeGreaterThan(20);
    expect(reasons.filter((r) => !(`why.${r}` in WORDS))).toEqual([]);
    expect(t('notSaving', { why: 'x' })).toBe('Not saving: x');
  });
});
