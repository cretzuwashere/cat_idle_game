import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SOURCES } from '../../src/content/index.ts';
import { RULES } from '../../src/engine/house/rules.ts';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));

describe('the engine is headless and deterministic', () => {
  const code = ['src/engine', 'src/content'].flatMap(files).map((f) => [f, readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')] as const);
  it.each(['Date.now', 'new Date', 'performance.', 'Math.random', 'document.', 'window.', 'localStorage', 'setTimeout'])('no %s', (word) => {
    expect(code.filter(([, text]) => text.includes(word)).map(([f]) => f)).toEqual([]);
  });
});

it('every rule that content uses exists', () => {
  const used = new Set(Object.values(SOURCES).flatMap((def) => Object.keys(def.rules ?? {})));
  expect([...used].filter((r) => !(r in RULES))).toEqual([]);
});
