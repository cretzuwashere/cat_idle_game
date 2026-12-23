// Names (M, B ... Non) or e-notation? Decided at the start of every loop from what its goal will cost, so that the way of
// writing changes only at a Topple. The same everywhere on the screen, on every tab.
import { effect } from '@preact/signals';
import { SHELVES } from '../../content/index.ts';
import type { HouseView } from '../../engine/index.ts';
import { NAMES_UP_TO, setNames } from '../../format.ts';
import { frame, house } from '../bridge.ts';

/** Decades of the largest amount this loop needs: the last order. Fixed numbers only, so a reload gives the same answer. */
export function reach({ spec, loop }: Pick<HouseView, 'spec' | 'loop'>): number {
  const { shelves, need } = spec.loops[loop]!;
  const top = SHELVES[shelves - 1]!;
  return spec.decades + Math.log10(top.p) + (need - 1) * Math.log10(top.r);
}

let key = '';
effect(() => {
  const v = frame.value ? house.value : null; // before the first tick there is no game
  if (!v) return; // between two houses: as the last one
  const now = `${v.spec.seed} ${v.spec.address} ${v.loop}`;
  if (now === key) return;
  key = now;
  setNames(reach(v) < NAMES_UP_TO);
});
