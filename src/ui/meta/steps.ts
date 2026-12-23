// After a house: the result, then the Keys, then the next house. One thing on the page at a time; a reload stays where it was.
import { signal } from '@preact/signals';
import { game } from '../bridge.ts';
import { spendable } from './suggest.ts';

export type StepId = 'result' | 'keys' | 'next';
interface Place { seed: number; h: number; at: StepId; /** there were Keys to buy: the step stays when they are spent */ keys?: boolean }
const KEY = 'cat_idle_game:steps';

function load(): Place | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Place | null;
    return x && typeof x.seed === 'number' && typeof x.h === 'number' && ['result', 'keys', 'next'].includes(x.at) ? x : null;
  } catch { return null; }
}
const place = signal<Place | null>(load());

export function toStep(at: StepId): void {
  const { s } = game();
  place.value = { seed: s.seed, h: s.counters.H ?? 0, at, keys: at === 'keys' || !!here()?.keys || spendable().length > 0 };
  try { localStorage.setItem(KEY, JSON.stringify(place.value)); } catch { /* then a reload begins with the houses */ }
}
/** What was stored, if it is about the house that ended last. */
function here(): Place | null {
  const { s } = game();
  const p = place.value;
  return p && p.seed === s.seed && p.h === (s.counters.H ?? 0) ? p : null;
}
/** Where the page stands. A house that fell while nobody was there has been reported already: straight on, but never past the first Keys. */
export function stepNow(): StepId {
  const { s } = game();
  const p = here();
  if (p) return p.at;
  return s.run.kind === 'litter' && s.counters.H === 1 && !s.run.tree.length && !s.permanentKeys.length && spendable().length > 0 ? 'keys' : 'next';
}
/** The steps there are now. Keys only when there is something to buy, or there was. */
export const steps = (): StepId[] => ['result', ...(stepNow() === 'keys' || here()?.keys || spendable().length > 0 ? ['keys' as const] : []), 'next'];
