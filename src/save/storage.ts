// localStorage slots. All games of this GitHub account share one origin: only touch our own keys, never clear().
import { decode, type Loaded } from './envelope.ts';
import { SaveError } from './error.ts';

export type Slot = 'play' | 'admin';
const PREFIX = 'cat_idle_game:';
const key = (slot: Slot) => (slot === 'admin' ? `${PREFIX}admin:save` : `${PREFIX}save`);

/** The part of Storage we use, so tests can pass a Map. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The last good save becomes the backup. Throws when the browser refuses: the caller shows "not saving". */
export function write(store: Store, slot: Slot, raw: string): void {
  const k = key(slot);
  const old = store.getItem(k);
  if (old) store.setItem(`${k}.bak`, old);
  store.setItem(k, raw);
}

/**
 * Main slot, then backup. A damaged save is kept aside as `.corrupt` and never rotated into the backup.
 * Throws SaveError 'newer' when a newer build wrote it: show "reload the page" and do not autosave.
 */
export function read(store: Store, slot: Slot): Loaded | null {
  const k = key(slot);
  for (const from of [k, `${k}.bak`]) {
    const raw = store.getItem(from);
    if (!raw) continue;
    try {
      return decode(raw);
    } catch (err) {
      if (err instanceof SaveError && err.problem === 'newer') throw err;
      store.setItem(`${k}.corrupt`, raw);
      store.removeItem(from);
    }
  }
  return null;
}

export function erase(store: Store, slot: Slot): void {
  for (const end of ['', '.bak', '.corrupt']) store.removeItem(key(slot) + end);
}
