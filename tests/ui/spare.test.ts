// The one budget for everything that is counted beside the running page (src/app/spare.ts), on a clock of its own.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Work } from '../../src/app/spare.ts';

let now = 0;
let timers: { at: number; run: () => void }[] = [];
let hear: Record<string, (e: { type: string }) => void> = {};
const page = { hidden: false, moving: [] as { playState: string; effect: { getTiming: () => { iterations: number } } }[],
  getAnimations: () => page.moving, addEventListener: (type: string, fn: (e: { type: string }) => void) => { hear[type] = fn; } };

beforeEach(() => {
  [now, timers, hear, page.hidden, page.moving] = [0, [], {}, false, []];
  vi.resetModules();
  vi.stubGlobal('document', page);
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('setTimeout', (run: () => void, ms = 0) => { timers.push({ at: now + ms, run }); return timers.length; });
});
afterEach(() => vi.unstubAllGlobals());

const load = () => import('../../src/app/spare.ts');
/** Lets the clock run on, timer by timer. */
function until(end: number): void {
  for (;;) {
    timers.sort((a, b) => a.at - b.at);
    if (!timers.length || timers[0]!.at > end) break;
    const next = timers.shift()!;
    now = Math.max(now, next.at);
    next.run();
  }
  now = Math.max(now, end);
}
/** Work without end in pieces of so many ms; says how much of the time it got, and the longest go. */
function endless(piece: number) {
  const seen = { ms: 0, longest: 0 };
  const work: Work = (more) => {
    const from = now;
    do { now += piece; } while (more());
    seen.ms += now - from;
    seen.longest = Math.max(seen.longest, now - from);
    return false;
  };
  const share = (sec: number) => { const [before, from] = [seen.ms, now]; until(now + sec * 1000); return (seen.ms - before) / (now - from); };
  return { work, seen, share };
}

it.each([0.2, 1, 24])('takes 15%% of the time at most while the player is busy, with pieces of %d ms', async (piece) => {
  const { spare } = await load();
  const { work, seen, share } = endless(piece);
  spare(work, 0);
  expect(share(9)).toBeLessThan(0.155); // the page has just come up
  until(11_000);
  expect(share(5)).toBeGreaterThan(0.25); // nobody there
  hear.pointerdown!({ type: 'pointerdown' }); // a finger that stays down
  until(now + 100);
  expect(share(5)).toBeLessThan(0.155);
  hear.pointerup!({ type: 'pointerup' });
  until(now + 2000);
  expect(share(5)).toBeGreaterThan(0.25);
  expect(seen.longest).toBeLessThanOrEqual(Math.max(8, piece));
});

it('an animation that ends counts as busy, one that goes on for ever does not', async () => {
  const { spare } = await load();
  const { work, share } = endless(0.5);
  spare(work, 0);
  until(11_000);
  const one = (iterations: number) => ({ playState: 'running', effect: { getTiming: () => ({ iterations }) } });
  page.moving = [one(Infinity)];
  expect(share(5)).toBeGreaterThan(0.25);
  page.moving = [one(Infinity), one(1)];
  until(now + 500);
  expect(share(5)).toBeLessThan(0.155);
});

it('several works share the same budget; the lowest rank goes first', async () => {
  const { spare } = await load();
  const [a, b] = [endless(0.5), endless(0.5)];
  spare(a.work, 1);
  const stop = spare(b.work, 0);
  until(9000);
  expect(a.seen.ms).toBe(0);
  expect(b.seen.ms / now).toBeLessThan(0.155);
  stop();
  until(9900);
  expect(a.seen.ms).toBeGreaterThan(0);
  expect((a.seen.ms + b.seen.ms) / now).toBeLessThan(0.155);
});

it('a rank may change while the work waits: a card that comes into view goes first', async () => {
  const { spare } = await load();
  const [a, b] = [endless(0.5), endless(0.5)];
  let seen = false;
  spare(a.work, 1);
  spare(b.work, () => (seen ? 0 : 2));
  until(9000);
  expect(b.seen.ms).toBe(0);
  const before = a.seen.ms;
  seen = true;
  until(9900);
  expect(b.seen.ms).toBeGreaterThan(0);
  expect(a.seen.ms).toBe(before);
});

it('asking again after the end opens no new budget', async () => {
  const { spare } = await load();
  let ms = 0;
  const short: Work = () => { now += 5; ms += 5; return true; };
  for (; now < 9000; until(now + 1)) spare(short, 0);
  expect(ms / now).toBeLessThan(0.155);
});

it('a work in a hurry gets the time of an idle page; one that breaks is dropped and stops nobody', async () => {
  const { spare } = await load();
  const { work, share } = endless(0.5);
  spare(() => { throw new Error('broken'); }, 0);
  spare(work, 1, () => true);
  expect(() => until(1)).toThrow('broken');
  expect(share(5)).toBeGreaterThan(0.25);
});
