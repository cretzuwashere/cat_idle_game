// The save format: a versioned, checksummed envelope around the game state. No storage and no clock in here.
import type { AwayReport, GameState } from '../engine/index.ts';
import { SaveError } from './error.ts';
import { MIGRATIONS, VERSION, type Migration } from './migrations.ts';
import { sanitize, sanitizeOwed, sanitizeReport } from './sanitize.ts';

/**
 * An absence that is still being played. It is saved together with the state, so the save is right at every moment:
 * closing the page in the middle of a long catch-up goes on from there, bit for bit, and pays nothing twice.
 */
export interface Owed {
  until: number; // game time up to which the absence has to be played
  from: number; // game time at which it began
  real: number; // s away
  credited: number; // game seconds
  houses: number; // finished so far, for the report
  gains: Record<string, number>;
}
interface Envelope {
  v: number;
  /** wall clock up to which time has been paid or refused, ms */
  at: number;
  owed?: Owed;
  /** of an absence, until the player has closed it */
  report?: AwayReport;
  /** random name of the session that wrote it, so that two tabs never write the same text. Not part of the sum */
  by?: string;
  sum: string;
  data: string;
}
export interface Loaded {
  at: number;
  owed: Owed | null;
  report: AwayReport | null;
  state: GameState;
  /** version that wrote it */
  v: number;
  /** what sanitize() had to change; normally empty */
  repairs: string[];
  /** fields it has no rule for */
  unknown: string[];
}

/** FNV-1a. Finds damage, not cheating. */
function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
}
const sumOf = (e: Omit<Envelope, 'sum'>) =>
  checksum(`${e.v}|${e.at}|${JSON.stringify(e.owed) ?? ''}|${e.data}${e.report ? `|${JSON.stringify(e.report)}` : ''}`);

const refuse = (key: string, v: unknown): unknown => {
  // JSON would silently turn NaN and Infinity into null: refuse instead, the last good save stays
  if (typeof v === 'number' && !Number.isFinite(v)) throw new SaveError('invalid', `${key} is ${v}`);
  return v;
};

export function encode(state: GameState, latest: number, owed: Owed | null = null, by?: string, report?: AwayReport | null): string {
  const data = JSON.stringify(state, refuse);
  const e = { v: VERSION, at: latest, ...(owed && { owed }), ...(report && { report }), ...(by && { by }), data };
  return JSON.stringify({ ...e, sum: sumOf(e) } satisfies Envelope, refuse);
}

/** Version and checksum only. Cheap enough to run before every overwrite of something we did not write ourselves. */
export function open(raw: string, version = VERSION): Envelope {
  let e: Envelope;
  try {
    e = JSON.parse(raw) as Envelope;
  } catch {
    throw new SaveError('damaged', 'no JSON');
  }
  if (typeof e !== 'object' || e === null || !Number.isInteger(e.v) || e.v < 1) throw new SaveError('damaged', 'no envelope');
  if (e.v > version) throw new SaveError('newer', `v${e.v}`); // its format may differ, so ask this before the checksum
  if (typeof e.data !== 'string' || !Number.isFinite(e.at) || e.sum !== sumOf(e)) throw new SaveError('damaged', 'checksum');
  return e;
}

export function decode(raw: string, version = VERSION, steps: Record<number, Migration> = MIGRATIONS): Loaded {
  const e = open(raw, version);
  let state: unknown;
  try {
    state = JSON.parse(e.data);
    for (let v = e.v; v < version; v++) state = steps[v]!(state);
  } catch (err) {
    // the text is what was written, so this build is at fault: keep the save for a repaired one
    throw err instanceof SaveError ? err : new SaveError('unloadable', String(err));
  }
  return { at: e.at, owed: sanitizeOwed(e.owed), report: sanitizeReport(e.report), v: e.v, ...sanitize(state) };
}

/** For the export box. */
export function toText(raw: string): string {
  let s = '';
  for (const b of new TextEncoder().encode(raw)) s += String.fromCharCode(b);
  return btoa(s);
}
/** Accepts our text with any line breaks, and the bare envelope. */
export function fromText(text: string): string {
  const s = text.trim();
  if (s.startsWith('{')) return s;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  } catch {
    throw new SaveError('damaged', 'not an export');
  }
}
