// Engine -> Preact. One signal ticks about ten times a second; everything on screen is a selector on top of it.
// A selector that returns the same value as before stops there: no render, no DOM write.
// Rules: return text or plain values from selectors, put `{signal}` (not `{signal.value}`) into JSX for fast numbers,
// change the game only through act().
import { computed, signal, type ReadonlySignal } from '@preact/signals';
import type { Action, Game, HouseholdId, HouseView, Result } from '../engine/index.ts';
import type { Session } from '../app/session.ts';

export const frame = signal(0);
/** household on screen */
export const shown = signal<HouseholdId>(0);
/** last refused action, for the toast */
export const refused = signal<string | null>(null);

let session: Session;
export const connect = (s: Session): void => { session = s; };
export const game = (): Game => session.game;

/** `const cash = live(() => ...)` outside a component, `useComputed` inside: same rule, read `frame` through a view. */
export const live = <T>(read: () => T): ReadonlySignal<T> => computed(() => { frame.value; return read(); });

/** The house on screen, read once per frame however many components use it. */
export const house: ReadonlySignal<HouseView | null> = live(() => session.game.view(shown.value));
/** 0..1 while an absence is being played */
export const progress = live(() => session.progress);
export const saveProblem = live(() => session.problem);

export function act(a: Action): Result {
  const result = session.game.dispatch(a);
  refused.value = result.ok ? null : result.why;
  frame.value++;
  return result;
}
