// "With your seats" on a card is a promise: the same house, played in the game with the player's own plan, takes that long.
import { afterAll, expect, it } from 'vitest';
import { Game, metaViews, specOf } from '../../src/engine/index.ts';
import { WHOLE_HOUSE } from '../../src/engine/meta/estimates.ts';
import { seat, startHouse } from '../../src/engine/meta/flow.ts';
import { LONG } from '../long.ts';
import { open } from './later.ts';

/** Every checkpoint with cards on the table and a saved plan, from the first Keys to the fourth Eclipse. The slow ones only in the long run. */
const IDS = ['first-keys', 'first-trait', 'first-dare', 'litter-1', 'litter-2', 'litter-3', 'town-1', 'first-tower', 'town-8', 'tour-1', 'tour-8', 'eclipse-1', 'first-exam',
  ...(LONG ? ['town-4', 'tour-3', 'eclipse-2', 'eclipse-3', 'eclipse-4'] : [])];
const ratios: number[] = [];
/** Seconds between a draft and its answer, for a card where one play is not enough: spread evenly, the same for every card. */
const DELAYS = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

/**
 * The house on this card from the first loop to the last, in the game: the player buys what the estimate buys, and takes the first card of every draft.
 * delay = every draft is answered so many seconds after it came. null = the player looks every two seconds, so it takes him 0 to 2.
 */
function played(g: Game, i: number, delay: number | null = null): number {
  const offer = g.s.run.slots.findLast((x) => x.offers.length)!.offers[i]!;
  const plan = structuredClone(g.s.households[0]!.plan);
  startHouse(g, 0, specOf(g, 0, { kind: 'lot', offer })!, { kind: 'lot', offer });
  g.dispatch({ type: 'policy', hh: 0, policy: WHOLE_HOUSE });
  seat(g, 0, plan);
  const house = g.houses[0]!;
  /** To the next event of the house and no further, or 2 s: so no draft comes unseen, and its answer is not late. */
  const toEvent = () => {
    const { t, h, rate } = g.s.households[0]!.clock;
    g.advanceTo(Math.max(g.s.t, Math.min(t + (house.next - h) / rate, g.s.t + 2)));
  };
  let left = 0; // drafts that stay on the table, because the hand is full
  for (let n = 0; !house.s.done && n < (delay === null ? 100_000 : 1_000_000); n++) {
    if (house.s.drafts.length > left) {
      if (delay) g.advance(delay);
      while (house.s.drafts.length && g.dispatch({ type: 'habit', hh: 0, card: 0 }).ok);
      left = house.s.drafts.length;
    }
    if (delay === null) g.advance(2);
    else if (!house.s.done) toEvent();
  }
  expect(house.s.done).toBe(true);
  return house.s.at * house.spec.pace;
}

it.each(IDS)('%s: the time with your seats is the time it takes with your seats', async (id) => {
  const start = await open(id);
  const count = start.s.run.slots.findLast((x) => x.offers.length)!.offers.length;
  expect(start.s.households[0]!.plan.length).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const g = Game.load(structuredClone(start.s));
    const offer = g.s.run.slots.findLast((x) => x.offers.length)!.offers[i]!;
    const shown = metaViews(g).misfit(offer)!.sec;
    let ratio = shown / played(Game.load(structuredClone(start.s)), i);
    ratios.push(ratio);
    if (ratio <= 0.85 || ratio >= 1.05) {
      // in some houses a Sweep hangs by a second, and with it the time of the whole house. Then the middle of nine plays counts
      const again = DELAYS.map((delay) => shown / played(Game.load(structuredClone(start.s)), i, delay)).sort((a, b) => a - b);
      ratio = again[again.length >> 1]!;
    }
    expect(ratio, `card ${i}`).toBeGreaterThan(0.85); // a few habits change what the player's clicks and purchases are worth
    expect(ratio, `card ${i}`).toBeLessThan(1.05);
  }
}, LONG ? 300_000 : 60_000);

afterAll(() => {
  if (ratios.length < IDS.length) return; // only some of them were asked for
  expect(ratios.length).toBeGreaterThanOrEqual(30); // the first play of every card: the extra ones make nothing easier
  const close = ratios.filter((x) => Math.abs(x - 1) < 0.02).length;
  expect(close / ratios.length).toBeGreaterThan(0.9);
});
