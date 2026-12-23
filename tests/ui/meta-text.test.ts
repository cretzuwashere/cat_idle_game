// Every sentence the outer screens can ask for exists: `t` would show the bare key otherwise.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { KEYS } from '../../src/content/index.ts';
import type { MetaViews, PendingChoice, RunKind } from '../../src/engine/index.ts';
import { WORDS } from '../../src/text/index.ts';

const DIR = new URL('../../src/ui/meta/', import.meta.url);
const source = readdirSync(DIR).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(new URL(f, DIR), 'utf8')).join('\n');

it('keys written out', () => {
  const keys = [...source.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]!);
  expect(keys.length).toBeGreaterThan(200);
  expect(keys.filter((k) => !(k in WORDS))).toEqual([]);
});

it('keys put together', () => {
  const later: RunKind[] = ['litter', 'district', 'country', 'eclipse', 'moon', 'finale', 'endless'];
  const all: RunKind[] = ['first', ...later];
  const pending: PendingChoice['what'][] = ['draft', 'quirk', 'landmark', 'raise', 'relight', 'lighten', 'contract', 'house', 'repack'];
  const where: ReturnType<MetaViews['cats']>[number]['where'][] = ['front', 'side1', 'side2', 'sill', 'free'];
  const countries: ReturnType<MetaViews['tour']>[number]['state'][] = ['closed', 'open', 'here', 'left', 'done'];
  const branches = [...new Set(Object.values(KEYS).map((k) => k!.branch))];
  const each = (list: readonly string[], ...forms: string[]) => forms.flatMap((f) => list.map((x) => f.replace('*', x)));
  const keys = [
    ...each(all, 'run.*'), ...each(later, 'call.*', 'call.*.text', 'go.*', '*.resets', '*.stays', '*.gains', 'next.run.*'),
    ...each(pending, 'next.*'), ...each(where, 'where.*'), ...each(countries, 'country.*'), ...each(branches, 'branch.*', 'branch.*.note'),
    ...each(['open', 'now', 'done'], 'law.*'), ...each(['corner', 'exam'], 'designed.*'), ...each(['commission', 'corner', 'exam'], 'table.*', 'table.*.note'),
    ...each(['achievements', 'stars', 'album', 'night', 'towers', 'keys', 'dust', 'variety', 'landmarks'], 'rep.*', 'rep.*.note'),
    ...each(['fv', 'pc', 'lt', 'fr'], 'album.*', 'album.*.note'), ...each(['street', 'town', 'tour', 'eclipse'], 'era.*'),
    ...each(['houses', 'topples', 'items', 'sweeps', 'runs', 'towers', 'calls'], 'stats.*'), ...each(['trait', 'law', 'custom', 'loopFrom', 'secFrom'], 'orders.*'),
    ...each(['0', '1', '2', '3', '4', '5'], 'finale.line.*'), ...each(['gains', 'stays', 'resets'], 'trade.*'),
  ];
  expect(keys.filter((k) => !(k in WORDS))).toEqual([]);
});

it('calm: no exclamation marks', () => {
  expect(Object.entries(WORDS).filter(([, w]) => w.includes('!'))).toEqual([]);
});
