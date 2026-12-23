// Bots play through the same public API as the UI: read the game, dispatch actions. The simulator owns the clock.
import { candidatePlans, estimateLoop, LOOKAHEAD, rng, type Game, type Plan, type Policy } from '../src/engine/index.ts';

export interface Bot {
  id: string;
  /** Do everything you want right now and return the game time of your next look. */
  decide(g: Game): number;
}

interface Style {
  id: string;
  react: number; // seconds between looks
  policy: Partial<Policy>;
  tries: number; // plans compared per loop
  among: number; // picks one of the best n
  lookahead: boolean; // compares Habits by playing them
}

/** ECONOMY E-10. Outer layers: the simulator package adds decisions for houses, Keys, Dares... */
const STYLES: Style[] = [
  { id: 'optimizer', react: 2, policy: { packGain: 2 }, tries: 36, among: 1, lookahead: true },
  { id: 'active', react: 4, policy: { packGain: 2 }, tries: 36, among: 3, lookahead: true },
  { id: 'casual', react: 15, policy: { sweepGain: 2, packGain: undefined }, tries: 16, among: 8, lookahead: false },
  { id: 'nosweep', react: 4, policy: { sweep: false }, tries: 36, among: 3, lookahead: false },
];
export const BOTS: Record<string, (seed: number) => Bot> = Object.fromEntries(STYLES.map((s) => [s.id, (seed: number) => styled(s, seed)]));

function styled(style: Style, seed: number): Bot {
  const policy: Policy = { ...LOOKAHEAD, stockEvery: style.react, ...style.policy };
  let planned = '';
  return {
    id: style.id,
    decide(g) {
      const h = g.houses[0];
      if (!h) return g.s.t + 60;
      if (h.s.policy.stockEvery !== policy.stockEvery) g.dispatch({ type: 'policy', hh: 0, policy });
      const now = g.houseNow(0);
      const key = `${h.s.loop}:${h.s.habits.length}`;
      if (h.s.drafts.length) {
        const { cards } = h.s.drafts[0]!;
        let card = rng(seed, style.id, 'habit', key).int(cards.length);
        if (style.lookahead) {
          const time = cards.map((_, i) => {
            const copy = h.fork();
            copy.pickHabit(i, h.s.habits[0]);
            return estimateLoop(copy, null, now).sec;
          });
          card = time.indexOf(Math.min(...time));
        }
        g.dispatch({ type: 'habit', hh: 0, card, drop: h.s.habits[0] });
      }
      if (planned !== key) {
        planned = key;
        const ranked = candidatePlans(h).slice(0, style.tries)
          .map((plan) => ({ plan, sec: estimateLoop(h, plan, now, policy).sec })).sort((a, b) => a.sec - b.sec);
        const pick: Plan | undefined = ranked[rng(seed, style.id, 'plan', key).int(Math.min(style.among, ranked.length))]?.plan;
        if (pick) g.dispatch({ type: 'plan', hh: 0, plan: pick });
      }
      return g.s.t + style.react;
    },
  };
}
