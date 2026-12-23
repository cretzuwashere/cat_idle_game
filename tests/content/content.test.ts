import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as C from '../../src/content/index.ts';
import { CONTENT_TEXT, rule, t, WORDS } from '../../src/text/index.ts';

describe('content', () => {
  it('Habits, majors, cats and shelves have a name and a line', () => {
    const ids = [...Object.keys(C.HABITS), ...Object.keys(C.TRAITS), ...Object.keys(C.CATS), ...C.SHELVES.map((_, i) => `sh_${i + 1}`)];
    expect(ids.filter((id) => !CONTENT_TEXT[id]?.name || !CONTENT_TEXT[id]?.text)).toEqual([]);
  });

  it('no id is used by two tables', () => {
    const tables = [C.HABITS, C.TRAITS, C.MINORS, C.KEYS, C.SOUVENIRS, C.INSTINCTS, C.DARES, C.CALLS, C.BYLAWS, C.LANDMARKS, C.CUSTOMS,
      C.STAMPS, C.CAPITALS, C.LAWS, C.BOONS, C.STARS, C.PHASES];
    expect(Object.keys(C.SOURCES)).toHaveLength(tables.reduce((n, table) => n + Object.keys(table).length, 0));
  });

  it('every rule sentence finds its numbers', () => {
    for (const id in CONTENT_TEXT) expect(rule(id), id).not.toMatch(/\{/);
  });

  it('every reason has a sentence', () => {
    const types = readFileSync('src/engine/types.ts', 'utf8');
    const union = types.slice(types.indexOf('export type Reason ='), types.indexOf("export type SweepHow"));
    const reasons = [...union.matchAll(/\| '(\w+)'/g)].map((m) => m[1]!);
    expect(reasons.length).toBeGreaterThan(20);
    expect(reasons.filter((r) => !(`why.${r}` in WORDS))).toEqual([]);
    expect(t('notSaving', { why: 'x' })).toBe('Not saving: x');
  });
});
