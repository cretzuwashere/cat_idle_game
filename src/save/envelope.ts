// The save format: a versioned, checksummed envelope around the game state. No storage and no clock in here.
import type { GameState } from '../engine/index.ts';
import { SaveError } from './error.ts';
import { MIGRATIONS, VERSION } from './migrations.ts';
import { sanitize } from './sanitize.ts';

interface Envelope {
  v: number;
  /** the latest wall clock value ever seen, ms. Never goes back, so turning the clock back and forth earns nothing. */
  at: number;
  sum: string;
  data: string;
}
export interface Loaded {
  at: number;
  state: GameState;
}

/** FNV-1a. Finds damage, not cheating. */
function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
}

export function encode(state: GameState, latest: number): string {
  const data = JSON.stringify(state, (key, v: unknown) => {
    // JSON would silently turn NaN and Infinity into null: refuse instead, the last good save stays
    if (typeof v === 'number' && !Number.isFinite(v)) throw new SaveError('invalid', `${key} is ${v}`);
    return v;
  });
  return JSON.stringify({ v: VERSION, at: latest, sum: checksum(data), data } satisfies Envelope);
}

export function decode(raw: string): Loaded {
  let e: Envelope;
  try {
    e = JSON.parse(raw) as Envelope;
  } catch {
    throw new SaveError('damaged', 'no JSON');
  }
  if (typeof e?.data !== 'string' || e.sum !== checksum(e.data)) throw new SaveError('damaged', 'checksum');
  if (e.v > VERSION) throw new SaveError('newer', `v${e.v}`); // a newer build wrote it: never overwrite
  let state: unknown = JSON.parse(e.data);
  for (let v = e.v; v < VERSION; v++) state = MIGRATIONS[v]!(state);
  return { at: Number.isFinite(e.at) ? e.at : 0, state: sanitize(state) };
}

/** For the export box. */
export function toText(raw: string): string {
  let s = '';
  for (const b of new TextEncoder().encode(raw)) s += String.fromCharCode(b);
  return btoa(s);
}
export function fromText(text: string): string {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0)));
  } catch {
    throw new SaveError('damaged', 'not an export');
  }
}
