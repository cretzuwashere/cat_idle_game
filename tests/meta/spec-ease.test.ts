// The Topple bonus of a loop comes from the calibrated table (ECONOMY E-5, E-5.1): exact rows first, then the rule for everything else.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EASE, LAWS, STAIRS, TRAITS } from '../../src/content/index.ts';
import { easeOf, stairsOf } from '../../src/engine/meta/ease.ts';
import type { LawId, TraitId } from '../../src/engine/types.ts';

const majors = Object.keys(TRAITS) as TraitId[];

describe('easeOf', () => {
  it('reads every row of the table exactly as it is written', () => {
    let cells = 0;
    for (const [world, rows] of Object.entries(EASE)) {
      for (const [major, table] of Object.entries(rows)) {
        for (const [posts, row] of Object.entries(table)) {
          for (const [k, e] of Object.entries(row)) {
            const worlds = world === 'none' ? [] : world.split('+');
            expect(easeOf(worlds, major === 'none' ? [] : major.split('+'), Number(posts), Number(k)), `${world} ${major} ${posts} ${k}`).toBe(e);
            cells++;
          }
        }
      }
    }
    expect(cells).toBeGreaterThan(1000);
  });
  it('does not care in which order the cards were played', () => {
    const [a, b, c] = majors as [TraitId, TraitId, TraitId];
    for (const law of [[], ['law_up'], ['law_up', 'law_dough']]) {
      const all = [[a, b, c], [b, a, c], [c, b, a], [b, c, a]].map((x) => easeOf(law, x, 5, 8));
      expect(new Set(all).size, law.join()).toBe(1);
    }
    expect(easeOf(['law_dough', 'law_up'], [a], 6, 8)).toBe(easeOf(['law_up', 'law_dough'], [a], 6, 8));
  });
  it('gives a finite number for every mix, also with posts and shelves the table does not have', () => {
    for (const a of majors) for (const b of majors) for (const law of [undefined, ...Object.keys(LAWS)]) {
      if (a !== b) for (const k of [2, 7, 12]) expect(Number.isFinite(easeOf(law ? [law] : [], [a, b], 3, k))).toBe(true);
    }
  });
  it('counts a world without a row as none', () => {
    expect(easeOf(['no such world'], [majors[0]!], 5, 6)).toBe(easeOf([], [majors[0]!], 5, 6));
  });
});

describe('stairsOf', () => {
  it('goes by law, the lower one of two, and by "none" without a law', () => {
    expect(stairsOf([], false)).toBe(STAIRS.none);
    for (const id of Object.keys(LAWS) as LawId[]) expect(stairsOf([id], false)).toBe(STAIRS[id]);
    expect(stairsOf(['law_up', 'law_landing'], false)).toBe(Math.min(STAIRS.law_up!, STAIRS.law_landing!));
    expect(stairsOf(['law_landing', 'law_up'], false)).toBe(Math.min(STAIRS.law_up!, STAIRS.law_landing!));
  });
  it('has one value for houses without Packing, whatever their laws', () => {
    expect(stairsOf([], true)).toBe(STAIRS.noPack);
    expect(stairsOf(['law_landing'], true)).toBe(STAIRS.noPack);
  });
});

it('the engine imports nothing from the simulator', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.gen.ts'));
  expect(files.filter((f) => /from '[^']*\/sim\//.test(readFileSync(`src/${f}`, 'utf8')))).toEqual([]);
});
