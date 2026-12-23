// Makes a decoded state safe to run: fills missing top-level fields from a fresh game and rejects impossible numbers.
// The save package extends this: missing fields further down, unknown ids, duplicates, ranges.
import { Game, type GameState } from '../engine/index.ts';
import { SaveError } from './error.ts';

export function sanitize(raw: unknown): GameState {
  if (typeof raw !== 'object' || raw === null) throw new SaveError('invalid', 'no state');
  const { seed } = raw as { seed?: unknown };
  if (typeof seed !== 'number') throw new SaveError('invalid', 'no seed');
  checkNumbers(raw, 'state');
  return { ...Game.create(seed).s, ...(raw as GameState) };
}

function checkNumbers(v: unknown, path: string): void {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new SaveError('invalid', path);
  } else if (v && typeof v === 'object') {
    for (const key in v) checkNumbers((v as Record<string, unknown>)[key], `${path}.${key}`);
  }
}
