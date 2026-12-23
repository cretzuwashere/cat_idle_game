// npm run bench: does the engine keep the performance budget of ARCHITECTURE 14?
import { EASE } from '../src/content/index.ts';
import { candidatePlans, catSheets, estimateLoop, Game, LOOKAHEAD, loopList, startHouse, type HouseholdId, type HouseSpec } from '../src/engine/index.ts';

const cats = catSheets(['cat_pudding', 'cat_professor', 'cat_dumpling', 'cat_biscuit']);
/** A Town house: two floors, 3 to 8 shelves, calibrated Topple bonus, Pace 2, two sources with rules. Strong push: more events than in the real game. */
const spec = (seed: number, side: boolean): HouseSpec => ({
  kind: 'free', seed, address: seed, decades: 0, pace: side ? 3 : 2, push: 30, extra: 1,
  loops: loopList([3, 8], 2, () => 4, (k) => EASE.none!.none![4]![k]!),
  majors: [], minors: [], laws: [], customs: [], bylaw: null, reversed: false,
  sources: [{ id: seed % 2 ? 'tr_restless' : 'cu_ferry', power: 1, kit: false }, { id: 'in_busy', power: 1, kit: true }],
  base: { vanSec: 150 }, cats, gates: {},
  drafts: { pool: ['hb_sh3', 'hb_sh5', 'hb_sw3'], atStart: 1, perTopple: 1, cards: 3, firstCards: 0, picks: 1, keepAtMost: 8, rerolls: 0 },
  habits: [], startZoom: 'full',
});

function game(): { g: Game; count: { events: number; houses: number; loops: number } } {
  const state = Game.create(1).s;
  const first = state.households[0]!;
  state.households = [0, 1, 2].map((id) => ({ ...structuredClone(first), id: id as HouseholdId, house: null, policy: LOOKAHEAD }));
  const g = Game.load(state);
  const count = { events: 0, houses: 0, loops: 0 };
  let seed = 0;
  const next = (hh: HouseholdId) => {
    startHouse(g, hh, spec(++seed, hh > 0), null);
    g.withHouse(hh, (h) => h.setPlan(candidatePlans(h)[3]!));
  };
  g.onEvent = (e) => {
    count.events++;
    if (e.type === 'topple') count.loops++;
    if (e.type === 'idle') { count.houses++; idle.push(e.hh); }
  };
  const idle: HouseholdId[] = [0, 1, 2];
  const advanceTo = g.advanceTo.bind(g);
  g.advanceTo = (t, max = Infinity) => {
    while (idle.length) next(idle.pop()!);
    let steps = 0;
    while (!advanceTo(t, 1)) {
      while (idle.length) next(idle.pop()!);
      if (++steps >= max) return false;
    }
    return true;
  };
  return { g, count };
}

function time(label: string, hours: number): void {
  const { g, count } = game();
  const start = performance.now();
  let steps = 0;
  while (!g.advanceTo(hours * 3600, 1000)) steps += 1000;
  const ms = performance.now() - start;
  console.log(`${label}: ${(ms / 1000).toFixed(2)} s, about ${steps} engine steps, ${count.loops} loops, ${count.houses} houses`);
}

time('warm-up 10 h', 10);
time('3 households, 300 h', 300);
time('3 households, 36 h (longest absence)', 36);

const { g } = game();
g.advanceTo(500);
const h = g.houses[0]!;
const plans = candidatePlans(h);
const start = performance.now();
for (const plan of plans) estimateLoop(h, plan, g.houseNow(0));
console.log(`plan estimates: ${plans.length} plans, ${((performance.now() - start) / plans.length).toFixed(2)} ms each`);
