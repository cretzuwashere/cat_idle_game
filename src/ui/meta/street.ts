// What a street says and when: the state of every house in it, and what waits until the first street gives it a meaning.
import type { HouseOrder, RunKind } from '../../engine/index.ts';
import { game } from '../bridge.ts';
import { views } from './read.ts';

/** side = another household pushes there, only in a district */
export type LotWord = 'done' | 'here' | 'side' | 'queued' | 'choose' | 'later';
export interface Lot { /** index in the run, -1 = the house before it */ lot: number; address: number; state: LotWord; stars: number; corner: boolean; name: [number, number, number] | null; /** place in the queue */ n?: number }

/** Which lot of the run an order is about; -1 = none. */
export const lotOf = (o: HouseOrder | null): number => (o?.kind === 'lot' ? o.offer.lot : o?.kind === 'designed' && o.use !== 'commission' ? o.job ?? -1 : -1);

/**
 * Every house of the run in the order of its numbers. A house gets its number when it starts, so what waits is counted on from there: first
 * the queue, then the one to choose, then the rest. `choose` = one can be chosen now.
 */
export function lotStates(choose: boolean): Lot[] {
  const { s } = game();
  const { run } = s;
  const { lots } = views().run();
  const queues = s.households.flatMap((h) => h.queue.map((o, i) => ({ lot: lotOf(o), n: i + 1, hh: h.id }))).filter((x) => x.lot >= 0).sort((a, b) => a.n - b.n || a.hh - b.hh);
  const next = choose ? views().offers(true)[0]?.offer.lot ?? -1 : -1;
  const waits = lots.map((_, i) => i).filter((i) => !run.slots[i]?.no);
  const rank = (i: number): number => { const q = queues.findIndex((x) => x.lot === i); return q >= 0 ? q : i === next ? queues.length : queues.length + 1 + i; };
  waits.sort((a, b) => rank(a) - rank(b));
  const taken = new Set(run.slots.map((x) => x.no));
  const free = lots.map((_, i) => i + 1).filter((no) => !taken.has(no));
  const out = lots.map(({ stars, corner, name, done }, i): Lot => {
    const slot = run.slots[i];
    const base = { lot: i, address: run.firstAddress + (slot?.no || free[waits.indexOf(i)] || i + 1) - 1, stars, corner: !!corner, name: name ?? null };
    const q = queues.find((x) => x.lot === i);
    if (done) return { ...base, state: 'done' };
    if (slot?.state === 'building') return { ...base, state: s.households.some((h) => h.id > 0 && lotOf(h.order) === i) ? 'side' : 'here' };
    if (q) return { ...base, state: 'queued', n: q.n };
    return { ...base, state: i === next ? 'choose' : 'later' };
  });
  // the first street begins with the house where the game began
  const first = run.kind === 'litter' && run.index === 1 ? s.history.find((x) => x.kind === 'first') : undefined;
  if (first) out.unshift({ lot: -1, address: first.address, stars: first.stars, corner: false, name: null, state: 'done' });
  return out.sort((a, b) => a.address - b.address);
}

// ---------------------------------------------------------------- what waits in the first street, and until when
const inFirstStreet = (): boolean => { const { kind, index } = game().s.run; return kind === 'litter' && index === 1; };
/** Topples in house 2 before the game speaks of a queue. */
export const QUEUE_FROM = 2;
/** The queue: from the second Topple of house 2 on, and always while something is in it. */
export function queueOpen(): boolean {
  const { s, houses } = game();
  const front = s.households[0]!;
  return !inFirstStreet() || (s.counters.H ?? 0) > 1 || front.queue.length > 0 || (houses[0]?.s.log.length ?? 0) >= QUEUE_FROM;
}
/** Instincts and planned runs belong to the next street: from the moment the last house of the first one is chosen, or something is planned. */
export function nextStreetNear(): boolean {
  const { run, nextRuns } = game().s;
  return !inFirstStreet() || run.complete || nextRuns.length > 0 || (run.slots.length >= (run.total ?? Infinity) && run.slots.every((x) => x.state !== 'open'));
}
/** The page of the helpers: with the first one that is won. The two that a Key buys have their switches on the page of the house. */
export const helpersOpen = (): boolean => game().s.autos.length > 0 || (game().s.permanentKeys.length > 0 && !inFirstStreet());
/** Runs whose name needs a sentence. */
export const explained = (kind: RunKind): boolean => kind === 'litter';
