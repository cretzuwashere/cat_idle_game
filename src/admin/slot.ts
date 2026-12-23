// Moving saves in and out of the admin slot. Every write here goes to the slot 'admin'; the real slot is only read.
import { Game, type GameState } from '../engine/index.ts';
import { decode, encode, fromText, toText } from '../save/envelope.ts';
import { erase, put, stored, type Store } from '../save/storage.ts';

const HOUR = 3_600_000;

/** Puts one game into the admin slot, alone: a test game must not eat the storage of the real one. */
function fill(store: Store, raw: string): void {
  erase(store, 'admin');
  put(store, 'admin', 'save', raw);
}

export const startFresh = (store: Store, now: number, seed: number): void => fill(store, encode(Game.create(seed).s, now));

/** `text` = Session.exportFile() of the running real game. Read, checked, written to the other slot. */
export function startCopy(store: Store, text: string): void {
  const raw = fromText(text);
  decode(raw);
  fill(store, raw);
}

export const hasTestGame = (store: Store): boolean => stored(store, 'admin').some((c) => c.copy === 'save');
/** The last test game goes on where it was: the days in between are no absence. */
export function resume(store: Store, now: number): void {
  const old = stored(store, 'admin').find((c) => c.copy === 'save');
  if (old) fill(store, encode(decode(old.raw).state, now));
}

/** As if the page had been closed `hours` ago. The next start plays the absence through the ordinary code. */
export function backdate(store: Store, state: GameState, now: number, hours: number): void {
  fill(store, encode(state, now - hours * HOUR));
}

/** Leaving: keep the test game, drop its older copies. */
export const trim = (store: Store): void => erase(store, 'admin', ['bak', 'day', 'before', 'corrupt']);

/** Any text a state may come in: bare GameState JSON, an envelope, or an export. Throws when it is none of them. */
export function readState(text: string, now: number): string {
  const s = text.trim();
  if (s.startsWith('{')) {
    const o = JSON.parse(s) as Partial<GameState> & { data?: unknown };
    if (typeof o.data !== 'string') return toText(encode(o as GameState, now));
  }
  return s;
}
