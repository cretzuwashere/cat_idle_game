// All words of the game, by id. t() for interface words, name() and rule() for content.
// A missing key shows as the key itself and fails tests/content/text.test.ts.
import { CATS, SOURCES } from '../content/index.ts';
import type { CatId } from '../engine/types.ts';
import { CONTENT_TEXT, type Entry } from './content.ts';
import { UI_CATS_TEXT } from './ui-cats.ts';
import { UI_META_TEXT } from './ui-meta.ts';
import { UI_TEXT } from './ui.ts';

export const WORDS: Record<string, string> = { ...UI_TEXT, ...UI_META_TEXT, ...UI_CATS_TEXT };
export { CONTENT_TEXT };

/** t('notSaving', { why: 'storage is full' }). {cat_pudding} in a sentence is the name she has in this game. */
export function t(key: string, values?: Record<string, string | number>): string {
  return fill(WORDS[key] ?? key, (path) => values?.[path] ?? (path in CATS ? name(path) : undefined));
}

export const entry = (id: string): Entry => CONTENT_TEXT[id] ?? { name: id };
/** Names from the player come before those of the texts. The page tells where they are (ui/house/newcomer.ts); without a page there are none. */
let given: (cat: CatId) => string | undefined = () => undefined;
export const readNames = (from: typeof given): void => { given = from; };
export const name = (id: string): string => (id in CATS ? given(id as CatId) : undefined) ?? entry(id).name;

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
