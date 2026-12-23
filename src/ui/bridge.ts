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

/** Called before and after every tick. The second call counts only if something was still going on at the first one (an absence),
 *  and nobody counts for a hidden page: the tick that comes with its return does. */
let drawnAt = -1;
let drawnGame: Game | null = null;
let drawnState = '';
let drawnTime = 0;
/** What the numbers cost on this device, ms per frame of 0.1 s. A slow phone shows them five times a second instead of ten: each time
 *  the browser also paints everything that moved. Buttons answer at once all the same, see act(). */
let cost = 0;
let slow = false;
export function nextFrame(): void {
  if (document.hidden) return;
  const { s } = current.game;
  const now = performance.now();
  if (drawnGame === current.game && current.progress === null && current.state === drawnState
    && now - drawnTime < (slow ? 150 : drawnAt === s.t ? 20 : 0)) return;
  [drawnGame, drawnAt, drawnState, drawnTime] = [current.game, current.progress === null ? s.t : -1, current.state, now];
  if (!current.game.s.households[shown.value]) shown.value = 0;
  frame.value++;
  cost += (performance.now() - now - cost) / 10;
  slow = cost > (slow ? 1.5 : 3);
}

// ---------------------------------------------------------------- reading
/** `const cash = live(() => ...)` outside a component, `useComputed` inside: same rule, read `frame` through a view. */
export const live = <T>(read: () => T): ReadonlySignal<T> => computed(() => { frame.value; return read(); });

/** Moves about twice a second. For what is shown in whole seconds and costs something to know, like the time to the next Topple. */
export const beat: ReadonlySignal<number> = computed(() => Math.floor(frame.value / 5));

/** For an answer that takes milliseconds to find: asked again at once when `key` is another one, and else so rarely that it takes no
 *  more than a hundredth of the time, but at least once a second. */
export function thrifty<T>(ask: () => T): (key: string) => T {
  let last: { key: string; at: number; took: number; answer: T } | null = null;
  return (key) => {
    const at = performance.now();
    if (last?.key === key && at - last.at < Math.min(900, last.took * 100)) return last.answer;
    const answer = ask();
    last = { key, at, took: performance.now() - at, answer };
    return answer;
  };
}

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
  // Eight taps a second: their picture is there at once, the numbers follow with the next tick. A Topple is a big step already, and a
  // picture covers the wall (house/effects.ts): the new wall is made in a task of its own, or a slow phone stands still for both.
  if (a.type === 'topple') setTimeout(() => { frame.value++; });
  else if (a.type !== 'push') frame.value++;
  return result;
}
