// localStorage slots. All games of this GitHub account share one origin: only touch our own keys, never clear().
//
// Copies of a slot and how each is written, so that a crash between any two lines loses nothing:
//   save     the current game                       written every 10 s, after `bak`
//   bak      the save before it                     always an undamaged text we wrote ourselves
//   day      one from about a day ago               against damage that is noticed late
//   before   the game that an import, a reset or a restore replaced       (the way back)
//   v1, v2.. the last save of an older version, kept once by the first migration
//   corrupt  the last text that could not be used or had to be repaired   (evidence, for a repaired build)
import { decode, open, type Loaded } from './envelope.ts';
import { SaveError } from './error.ts';
import { VERSION } from './migrations.ts';

export type Slot = 'play' | 'admin';
export type CopyId = 'save' | 'bak' | 'day' | 'before' | 'corrupt' | `v${number}`;
export const PREFIX = 'cat_idle_game:';
export const keyOf = (slot: Slot, copy: CopyId = 'save'): string =>
  `${PREFIX}${slot === 'admin' ? 'admin:' : ''}save${copy === 'save' ? '' : `.${copy}`}`;
const ALL: CopyId[] = ['save', 'bak', 'day', 'before', 'corrupt', ...Array.from({ length: VERSION - 1 }, (_, i): CopyId => `v${i + 1}`)];

/** The part of Storage we use, so tests can pass a Map. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** What the browser threw, in our words. */
export function storageError(err: unknown): SaveError {
  if (err instanceof SaveError) return err;
  const name = (err as { name?: string } | null)?.name ?? '';
  return new SaveError(/quota/i.test(name) ? 'full' : 'blocked', String(err));
}

/** Writes and looks whether it is really there: some private modes accept everything and keep nothing. */
export function put(store: Store, slot: Slot, copy: CopyId, raw: string): void {
  try {
    store.setItem(keyOf(slot, copy), raw);
    if (store.getItem(keyOf(slot, copy)) === raw) return;
  } catch (err) {
    throw storageError(err);
  }
  throw new SaveError('blocked', 'nothing was kept');
}
export function tryPut(store: Store, slot: Slot, copy: CopyId, raw: string): boolean {
  try { put(store, slot, copy, raw); return true; } catch { return false; }
}

/**
 * The last good save becomes the backup, then the new one is written. setItem replaces a value completely or not at all.
 * `mine` = the text we read or wrote last. Something else in the slot means another tab: SaveError 'otherTab', nothing written.
 * Throws when the browser refuses; the old save is still there then.
 */
export function write(store: Store, slot: Slot, raw: string, mine?: string | null): void {
  let old: string | null;
  try { old = store.getItem(keyOf(slot)); } catch (err) { throw storageError(err); }
  if (old && old !== mine) {
    try {
      open(old);
      if (mine !== undefined) throw new SaveError('otherTab');
    } catch (err) {
      if (!(err instanceof SaveError) || err.problem !== 'damaged') throw err;
      tryPut(store, slot, 'corrupt', old); // damaged since we wrote it: never into the backup
      old = null;
    }
  }
  if (old && old !== raw) tryPut(store, slot, 'bak', old); // no room for both: the older backup stays
  try {
    put(store, slot, 'save', raw);
  } catch (err) {
    if (storageError(err).problem !== 'full') throw err;
    store.removeItem(keyOf(slot, 'day')); // the current game is worth more than yesterday's copy
    put(store, slot, 'save', raw);
  }
}

export interface Read extends Loaded {
  raw: string;
  /** which copy it came from */
  copy: CopyId;
}

/**
 * Main slot, then backup, then yesterday's. Looks at everything before it changes anything:
 * - a newer build wrote one of them: SaveError 'newer', nothing is touched
 * - undamaged but `accept` (starting the engine) fails for it and its backup: SaveError 'unloadable', nothing is touched
 * - damaged: kept aside as `.corrupt`, never rotated into the backup, and the next copy is used
 * - all damaged: null, as for a new player; `lost` tells them apart
 * Any other error means that storage cannot be read: the caller must not write then.
 */
export function read(store: Store, slot: Slot, accept: (l: Loaded) => void = () => {}, lost: () => void = () => {}): Read | null {
  const bad: [CopyId, string][] = [];
  let found: Read | null = null;
  let cannotRun: SaveError | null = null;
  for (const copy of ['save', 'bak', 'day'] as const) {
    let raw: string | null;
    try { raw = store.getItem(keyOf(slot, copy)); } catch (err) { throw storageError(err); }
    if (!raw) continue;
    if (found) { newerThrows(raw); continue; }
    if (copy === 'day' && cannotRun) break; // do not silently lose a day to a bug that the next build repairs
    try {
      const loaded = decode(raw);
      try { accept(loaded); } catch (err) { throw new SaveError('unloadable', String(err)); }
      found = { ...loaded, raw, copy };
    } catch (err) {
      if (!(err instanceof SaveError) || err.problem === 'newer') throw err;
      if (err.problem !== 'damaged') cannotRun ??= err;
      bad.push([copy, raw]);
    }
  }
  if (!found && cannotRun) throw cannotRun;
  if (found?.v && found.v < VERSION) tryPut(store, slot, `v${found.v}`, found.raw);
  if (found?.repairs.length) tryPut(store, slot, 'corrupt', found.raw);
  const first = bad[0];
  if (first) {
    // no room for the evidence: leave everything where it is, unless it is only a damaged text and a good copy exists
    if (!tryPut(store, slot, 'corrupt', first[1]) && (!found || cannotRun)) throw cannotRun ?? new SaveError('full', 'damaged save cannot be set aside');
    for (const [copy] of bad) store.removeItem(keyOf(slot, copy));
    if (!found) lost();
  }
  return found;
}

function newerThrows(raw: string): void {
  try { open(raw); } catch (err) { if (err instanceof SaveError && err.problem === 'newer') throw err; }
}

export function erase(store: Store, slot: Slot, copies: CopyId[] = ALL): void {
  for (const copy of copies) store.removeItem(keyOf(slot, copy));
}

/** Everything that is stored for this slot, unopened. */
export function stored(store: Store, slot: Slot): { copy: CopyId; raw: string }[] {
  return ALL.flatMap((copy) => {
    try {
      const raw = store.getItem(keyOf(slot, copy));
      return raw ? [{ copy, raw }] : [];
    } catch {
      return [];
    }
  });
}
