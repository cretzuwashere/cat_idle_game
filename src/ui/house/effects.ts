// Things that move because something happened. Driven by events only, transform and opacity only.
// The two big moments are here too: the reward after a Topple, and the house that falls. Both are pictures over a game that
// runs on: a tap or a key ends them, and every message waits until they are over.
import { signal } from '@preact/signals';
import type { Fx } from '../../art/index.tsx';
import type { GameEvent } from '../../engine/index.ts';
import { counter, house } from '../bridge.ts';
import { calm } from '../settings.ts';
import { quiet } from '../toasts.ts';
import { moonSleeps } from './art.tsx';
import { heavier } from './model.ts';
import { playPush } from './push.tsx';

let layer: Fx | null = null;
export const attachFx = (fx: Fx | null): void => { layer = fx; };
export const pushed = (): void => playPush(document.querySelector<HTMLElement>('.room > .wall'), layer);

const last = new Map<string, number>();
/** at most one of a kind per 180 ms, or automation would keep the whole wall shaking */
const often = (key: string): boolean => {
  const now = performance.now();
  if (now - (last.get(key) ?? -1e9) < 180) return true;
  last.set(key, now);
  return false;
};

export function playEvent(e: GameEvent, wall: HTMLElement): void {
  if (document.hidden) return;
  if (e.type === 'topple') { topple(e.loop, e.upstairs, wall); return; }
  if (e.type === 'houseEnd') { if (!e.left) fall(wall); return; } // one that is left stays up
  if (calm.peek()) return;
  const shelf = (goods: number) => wall.querySelector<HTMLElement>(`.shelves:not(.shelves-old) [data-goods="${goods}"] .shelf-art`);
  if (e.type === 'buy') {
    if (!often(`buy${e.goods}`)) shelf(e.goods)?.animate([{ transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.34,1.5,.6,1)' });
  } else if (e.type === 'sweep') {
    const [a, b] = [shelf(e.goods)?.getBoundingClientRect(), wall.getBoundingClientRect()];
    if (a) layer?.smash(a.left - b.left + a.width * 0.6, a.top - b.top + a.height * 0.6, e.goods + 1, e.items);
    shelf(e.goods)?.animate([{ transform: 'none' }, { transform: 'translateX(7px) rotate(.6deg)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 380 });
  }
}

/** The tower begins to lean (a jolt, dust at the floor), or it falls: a longer one, and things drop from the top shelves. */
export function jolt(wall: HTMLElement, falls: boolean): void {
  if (document.hidden || calm.peek() || end) return;
  const by = falls ? 1.4 : 0.6; // `rotate` adds to the tilt, which is a `transform`
  wall.querySelector('.shelves:not(.shelves-old)')?.animate(
    [{ rotate: '0deg' }, { rotate: `${by}deg` }, { rotate: `${-by / 2}deg` }, { rotate: `${by / 4}deg` }, { rotate: '0deg' }], { duration: falls ? 900 : 600, easing: 'ease-out' },
  );
  const b = wall.getBoundingClientRect();
  for (const x of [0.15, 0.5, 0.85]) layer?.puff(b.width * x, b.height - 8);
  if (!falls) return;
  for (const art of [...wall.querySelectorAll<HTMLElement>('.shelves:not(.shelves-old) [data-goods]')].slice(0, 3)) {
    const a = art.getBoundingClientRect();
    layer?.smash(a.left - b.left + a.width * 0.6, a.top - b.top + a.height * 0.5, Number(art.dataset.goods) + 1, 10);
  }
}

// ---------------------------------------------------------------- one big moment at a time
let end: (() => void) | null = null;
let after: (() => void)[] = [];

function moment(ms: number, over: () => void): void {
  end?.();
  const from = performance.now();
  const skip = () => { if (performance.now() - from > 250) end?.(); }; // not by the second half of a double tap
  const timer = setTimeout(() => end?.(), ms);
  addEventListener('pointerdown', skip, true);
  addEventListener('keydown', skip, true);
  quiet.value = true;
  end = () => {
    end = null;
    clearTimeout(timer);
    removeEventListener('pointerdown', skip, true);
    removeEventListener('keydown', skip, true);
    over();
    quiet.value = false;
    const todo = after;
    after = [];
    for (const fn of todo) fn();
  };
}
/** now, or as soon as the picture is over */
export function afterMoment(fn: () => void): void { if (end) after.push(fn); else fn(); }
export const endMoment = (): void => end?.();

// ---------------------------------------------------------------- Topple
export interface Stamp { from: number; to: number; upstairs: boolean; /** of the next loop, as in Reward */ heavier: number; /** new furniture */ goods: number | null; ms: number }
export const stamp = signal<Stamp | null>(null);
const LONG = 1800;
const SHORT = 600; // from the tenth Topple on: by then the answer is known

/** The wall as it is now, as a picture that lies over the real one. The event comes before the next frame, so it is still the old wall. */
function photo(wall: HTMLElement): HTMLElement {
  const real = wall.querySelector<HTMLElement>('.shelves')!;
  const old = real.cloneNode(true) as HTMLElement;
  const [a, b] = [real.getBoundingClientRect(), wall.getBoundingClientRect()];
  for (const x of old.querySelectorAll('[data-testid]')) x.removeAttribute('data-testid');
  for (const x of old.querySelectorAll('.hint')) x.remove();
  old.classList.add('shelves-old');
  old.removeAttribute('aria-label');
  old.setAttribute('aria-hidden', 'true');
  old.inert = true;
  old.style.cssText = `left:${a.left - b.left}px;bottom:${b.bottom - a.bottom}px;width:${a.width}px;height:${a.height}px`;
  return old;
}

function topple(loop: number, upstairs: boolean, wall: HTMLElement): void {
  const v = house.peek();
  const next = v?.spec.loops[loop + 1];
  const here = v?.spec.loops[loop];
  if (!v || !next || !here) return; // the last one of the house: the whole house falls instead
  const items = v.shelves.map((s) => s.items);
  const short = counter('T') >= 10;
  const ms = short ? SHORT : LONG;
  const show: Stamp = { from: here.boost, to: next.boost, upstairs, heavier: heavier(here, next), goods: next.shelves > here.shelves ? next.shelves - 1 : null, ms };
  if (calm.peek()) { // the still version: the words, without anything moving
    moment(short ? 900 : LONG, () => { stamp.value = null; });
    stamp.value = show;
    return;
  }
  const running: Animation[] = [];
  const old = photo(wall);
  const real = wall.querySelector<HTMLElement>('.shelves')!;
  const crash = short ? 280 : 480;
  const enter = short ? 380 : 1330;
  moment(ms, () => {
    clearTimeout(arrive);
    for (const a of running) a.cancel();
    old.remove();
    stamp.value = null;
  });
  wall.append(old);
  const rows = [...old.children] as HTMLElement[];
  rows.forEach((row, i) => { // the lowest goes first
    const side = i % 2 ? -1 : 1;
    running.push(row.animate(
      [{ transform: 'none', opacity: 1 }, { transform: `translate(${side * 9}px, 12px) rotate(${side * 3}deg)`, opacity: 1, offset: 0.35 }, { transform: `translate(${side * 20}px, 90px) rotate(${side * 9}deg)`, opacity: 0 }],
      { duration: crash * 0.75, delay: (rows.length - 1 - i) * (crash * 0.25 / rows.length), easing: 'ease-in', fill: 'both' },
    ));
  });
  layer?.topple(items);
  running.push(real.animate([{ opacity: 0 }, { opacity: 0, offset: enter / ms }, { opacity: 1, offset: Math.min(1, (enter + 160) / ms) }, { opacity: 1 }], ms));
  // the new shelf is in the page after the next frame; it comes in from the side when the others are back
  const arrive = setTimeout(() => {
    const top = show.goods !== null ? real.querySelector<HTMLElement>(`[data-goods="${show.goods}"]`) : null;
    if (top) running.push(top.animate([{ transform: 'translateX(105%)' }, { transform: 'translateX(105%)', offset: 0.15 }, { transform: 'none' }], { duration: ms - enter + 50, easing: 'cubic-bezier(.22,.9,.3,1.1)', fill: 'backwards' }));
  }, enter - 60);
  stamp.value = show;
}

// ---------------------------------------------------------------- the house falls
export interface Falling { wall: HTMLElement; width: number; height: number; items: number[] }
/** While it is set, the House tab shows the falling wall instead of the report. */
export const falling = signal<Falling | null>(null);
/** true = the report comes after the fall, so it slides up */
export const fresh = signal(false);
export const FALL = 2500;

function fall(wall: HTMLElement): void {
  endMoment();
  moonSleeps.value = true;
  fresh.value = !calm.peek();
  if (calm.peek()) return; // the still version is the report itself, with the Moon asleep
  const { width, height } = wall.getBoundingClientRect();
  const copy = wall.cloneNode(true) as HTMLElement;
  for (const x of copy.querySelectorAll('.hint, .fx, .push-fx, .stamp-place, .shelves-old')) x.remove();
  for (const x of copy.querySelectorAll('[data-testid]')) x.removeAttribute('data-testid');
  copy.inert = true;
  const items = house.peek()?.shelves.map((s) => s.items) ?? [];
  moment(FALL, () => { falling.value = null; });
  falling.value = { wall: copy, width, height, items };
}
/** the next house stands */
export function wakeMoon(): void { moonSleeps.value = false; fresh.value = false; if (falling.peek()) endMoment(); }
