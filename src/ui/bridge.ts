// Engine -> Preact. One signal ticks about ten times a second; everything on screen is a selector on top of it.
// A selector that returns the same value as before stops there: no render, no DOM write.
// Rules: return text or plain values from selectors, put `{signal}` (not `{signal.value}`) into JSX for fast numbers,
// change the game only through act().
import { computed, signal, type ReadonlySignal } from '@preact/signals';
import type { Action, Game, GameEvent, HouseholdId, HouseView, Result } from '../engine/index.ts';
import type { Session } from '../app/session.ts';
import { t } from '../text/index.ts';
import { toast } from './toasts.ts';

export const frame = signal(0);
/** household on screen */
export const shown = signal<HouseholdId>(0);
/** The last refused purchase or Sweep: that button shakes and says what is missing. `n` tells two taps apart. */
export const refusal = signal<{ type: 'stock' | 'sweep'; goods: number; why: string; n: number } | null>(null);

let current: Session;
export const session = (): Session => current;
/** never keep it: an import or a reset puts another game in its place */
export const game = (): Game => current.game;

// ---------------------------------------------------------------- events
/** Toasts, sounds, animations. Silent about an absence: that arrives as `session.report`. */
export function onGame(fn: (e: GameEvent) => void): () => void {
  return current.listen((e, away) => { if (!away) fn(e); });
}

export function connect(s: Session): void { current = s; }

/** Called after every tick. */
export function nextFrame(): void {
  if (!current.game.s.households[shown.value]) shown.value = 0;
  frame.value++;
}

// ---------------------------------------------------------------- reading
/** `const cash = live(() => ...)` outside a component, `useComputed` inside: same rule, read `frame` through a view. */
export const live = <T>(read: () => T): ReadonlySignal<T> => computed(() => { frame.value; return read(); });

/** The house on screen, read once per frame however many components use it. */
export const house: ReadonlySignal<HouseView | null> = live(() => current.game.view(shown.value));
/** 0..1 while an absence is being played */
export const progress = live(() => current.progress);
export const saveProblem = live(() => current.problem);
export const playState = live(() => current.state);
/** Has this content id appeared? */
export const seen = (id: string): boolean => id in current.game.s.seen;
export const counter = (id: keyof Game['s']['counters']): number => current.game.s.counters[id] ?? 0;

// ---------------------------------------------------------------- changing
export function act(a: Action): Result {
  const result = current.act(a);
  if (!result.ok) {
    if (a.type === 'stock' || a.type === 'sweep') refusal.value = { type: a.type, goods: a.goods, why: result.why, n: (refusal.peek()?.n ?? 0) + 1 };
    else toast({ kind: 'refused', text: t(`why.${result.why}`), key: 'refused' });
  }
  if (a.type !== 'push') frame.value++; // eight taps a second: their picture is there at once, the numbers follow with the next tick
  return result;
}
