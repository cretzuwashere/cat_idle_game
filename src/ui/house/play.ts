// How the player means to play a house, chosen at the door: with Sweeps, without them, or with every cat seated by hand. The seats
// (seating.ts), the times on the doors and the clock of the house follow it. It belongs to the page, not to the engine: no rule changes.
// Why not a choice between kinds of seats: seats made for somebody who never Sweeps save him 0-2% (18 houses, 9% once). Sweeping saves up to 60%.
import { game, shown } from '../bridge.ts';
import { change, settings, type Play } from '../settings.ts';
import { running } from './model.ts';

export const PLAYS: Play[] = ['sweep', 'alone', 'own'];
const KEPT = 12; // houses whose answer is remembered: the queue, and a few more

/** An automation Sweeps already: then "without" would be a lie. */
export function sweepsItself(): boolean {
  const { s } = game();
  const on = (id: 'au_sweep' | 'reflex') => s.auto.on[id] !== false;
  const reflex = (s.permanentKeys ?? []).includes('key_t3') || s.run.tree.includes('key_t3');
  return (s.autos.includes('au_sweep') && on('au_sweep')) || (reflex && on('reflex'));
}
const real = (play: Play): Play => (play === 'alone' && sweepsItself() ? 'sweep' : play);
/** The answer for the next door: the last one given. */
export const atDoor = (): Play => real(settings.value.play);
export const playOf = (seed: number): Play => real(settings.value.plays[seed] ?? settings.value.play);

const keep = (seed: number, play: Play): Record<string, Play> => {
  const { [seed]: _, ...rest } = settings.peek().plays;
  return Object.fromEntries([...Object.entries(rest).slice(1 - KEPT), [`${seed}`, play]]); // the oldest go first
};
/** A house is chosen: what was said at its door holds for it, whatever is said at the next one. */
export const promise = (seed: number): void => { change({ plays: keep(seed, settings.peek().play) }); };
export function chooseAtDoor(play: Play): void {
  const h = shown.peek() === 0 ? running() : null;
  if (h && !settings.peek().plays[h.spec.seed]) promise(h.spec.seed); // the house that stands goes on as it began
  change({ play });
}
/** For the running house, and from now on. */
export const chooseHere = (play: Play): void => { const h = running(); change({ play, ...(h ? { plays: keep(h.spec.seed, play) } : {}) }); };
/** For the running house only. */
export const onlyHere = (play: Play): void => { const h = running(); if (h) change({ plays: keep(h.spec.seed, play) }); };
