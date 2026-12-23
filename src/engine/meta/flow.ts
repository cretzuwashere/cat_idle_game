// What happens between houses. Slice: start a house, notice Topples and the end, take cards while the player is away.
// The meta package grows this into lots, runs, queues, Dares, rewards and the seven layers.
import { BALANCE } from '../../content/index.ts';
import type { Game } from '../game.ts';
import { House, MANUAL } from '../house/house.ts';
import type { HouseholdId, HouseOrder } from '../meta-types.ts';
import type { HouseSpec, Policy } from '../types.ts';
import { bump } from './unlocks.ts';

/** House seconds per game second. */
export function rateOf(g: Game, hh: HouseholdId): number {
  const h = g.s.households[hh]!;
  return (h.treatUntil > g.s.t ? BALANCE.treatSpeed : 1) / (g.houses[hh]?.spec.pace ?? 1);
}

/** What may play by itself in this household right now: owned automations, or the human while you are away (GDD 17). */
export function policyOf(g: Game, hh: HouseholdId): Policy {
  const h = g.s.households[hh]!;
  return g.s.away ? { ...h.policy, stock: true, top: true, topple: true } : h.policy;
}

export function startHouse(g: Game, hh: HouseholdId, spec: HouseSpec, order: HouseOrder | null): void {
  const h = g.s.households[hh]!;
  const house = House.start(spec, MANUAL);
  h.house = house.s;
  h.order = order;
  g.attach(hh, house);
  h.clock = { t: g.s.t, h: 0, rate: rateOf(g, hh) };
  house.setPolicy(policyOf(g, hh));
  g.emit({ type: 'houseStart', hh, t: g.s.t });
}

/** Runs after every event and every action of a house. Must be cheap when nothing happened. */
export function afterHouseStep(g: Game, hh: HouseholdId): void {
  const house = g.houses[hh];
  if (!house) return;
  if (g.s.away) while (house.s.drafts.length) if (!house.pickHabit(0).ok) house.skipDraft(); // later: Taste List first
  if (g.s.run.kind === 'first' && hh === 0 && house.s.log.length > (g.s.counters.T ?? 0)) bump(g, 'T', house.s.log.length);
  if (!house.s.done) return;
  const sec = house.s.log.reduce((sum, l) => sum + l.sec, 0) * house.spec.pace;
  g.emit({ type: 'houseEnd', hh, t: g.s.t, stars: 1, keys: 0, sec, log: house.s.log, left: false, handsOff: !house.s.touched });
  bump(g, 'H', (g.s.counters.H ?? 0) + 1);
  g.detach(hh);
  g.emit({ type: 'idle', hh, t: g.s.t });
}
