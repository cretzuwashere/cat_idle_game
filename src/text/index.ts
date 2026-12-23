// All words of the game, by id. t() for interface words, name() and rule() for content.
// A missing key shows as the key itself and fails tests/content/text.test.ts.
import { CATS, SOURCES } from '../content/index.ts';
import type { CatId } from '../engine/types.ts';
import { CONTENT_TEXT, type Entry } from './content.ts';
import { UI_META_TEXT } from './ui-meta.ts';
import { UI_TEXT } from './ui.ts';

export const WORDS: Record<string, string> = { ...UI_TEXT, ...UI_META_TEXT };
export { CONTENT_TEXT };

/** t('notSaving', { why: 'storage is full' }) */
export function t(key: string, values?: Record<string, string | number>): string {
  return fill(WORDS[key] ?? key, (path) => values?.[path]);
}

export const entry = (id: string): Entry => CONTENT_TEXT[id] ?? { name: id };
export const name = (id: string): string => entry(id).name;

/** The rule sentence with the numbers of the content row. */
export function rule(id: string): string {
  const row: unknown = SOURCES[id] ?? CATS[id as CatId];
  return fill(entry(id).rule ?? '', (path) => {
    let v: unknown = row;
    for (const step of path.split('.')) v = (v as Record<string, unknown> | undefined)?.[step];
    return v as string | number | undefined;
  });
}

const fill = (text: string, get: (path: string) => string | number | undefined) =>
  text.replace(/\{([\w.]+)\}/g, (all, path: string) => String(get(path) ?? all));
