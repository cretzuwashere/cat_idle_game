// From the second house on the cats choose their seats by themselves, after every Topple and every new Habit: the plan that ends this loop
// soonest, found by the same search as the times on the doors. It is a press like any other (`plan`), made by the page and not by the engine:
// bots, tests and an absence never have it. Whoever moves a cat by hand decides for the rest of that house. Which loop is the soonest depends
// on how the player plays it (play.ts): a Nap is worth nothing to somebody who never Sweeps.
import { computed, effect } from '@preact/signals';
import { askable, LOOKAHEAD, seatsInPieces, WITHOUT_SWEEPS, type HouseholdId, type Plan } from '../../engine/index.ts';
import { RANK, spare } from '../../app/spare.ts';
import { act, counter, frame, game, house, progress, shown } from '../bridge.ts';
import { playAs } from '../times.ts';
import { running } from './model.ts';
import { chooseHere, onlyHere, playOf } from './play.ts';

const thisHouse = (): string => { const h = running(); return h ? `${shown.peek()} ${h.spec.seed}` : ''; };
/** The player moved somebody: from now on he decides here. */
export function byHand(): void { const h = running(); if (h && canChoose() && playOf(h.spec.seed) !== 'own') onlyHere('own'); }
/** In the first house seating is something to learn. */
export const canChoose = (): boolean => counter('H') > 0;
/** Somebody else seats them here already: a rule of the house, or saved plans for each trait. */
export function taken(): boolean {
  const h = running();
  const { autos, auto } = game().s;
  return !h || h.spec.bylaw === 'by_union' || h.rules.some((r) => r.name === 'fixedPlan') || (autos.includes('au_traitplans') && auto.on.au_traitplans !== false);
}
export const choosing = computed(() => { frame.value; const h = running(); return !!h && canChoose() && playOf(h.spec.seed) !== 'own' && !taken(); });
export const setChoosing = (on: boolean): void => { chooseHere(on ? 'sweep' : 'own'); };
/** The clock of a house counts with the player it has. */
playAs((g, hh) => {
  const h = g.houses[hh]!;
  const calm = g === game() && canChoose() && playOf(h.spec.seed) === 'alone';
  return { policy: calm ? WITHOUT_SWEEPS : LOOKAHEAD, reseats: g === game() && hh === shown.peek() && choosing.peek() };
});

let asked = '';
let stop: (() => void) | null = null;
const moment = (): string => { const h = running(); return h ? `${thisHouse()} ${h.s.loop} ${h.s.habits.length} ${playOf(h.spec.seed)}` : ''; };

function choose(hh: HouseholdId, now: string): void {
  let next: (() => Plan | undefined) | null = null;
  stop?.();
  stop = spare((more) => {
    if (moment() !== now || !choosing.peek()) return true;
    if (!next) {
      const copy = askable(game(), hh);
      if (!copy) return true;
      next = seatsInPieces(copy, playOf(copy.spec.seed) === 'alone' ? WITHOUT_SWEEPS : LOOKAHEAD);
    }
    for (;;) {
      const plan = next();
      if (plan) {
        if (plan.length && JSON.stringify(plan) !== JSON.stringify(running()!.s.plan)) act({ type: 'plan', hh, plan });
        return true;
      }
      if (!more()) return false;
    }
  }, RANK.line, () => true);
}

effect(() => {
  if (!frame.value || !house.value || progress.value !== null || !choosing.value) return;
  const now = moment();
  if (now === asked) return;
  asked = now;
  choose(shown.value, now);
});
