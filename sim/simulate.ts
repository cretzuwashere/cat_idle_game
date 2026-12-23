// Runs a bot against the engine without a clock. Used by run.ts, by tests, and by the seed workers of the simulator package.
import { Game, type GameEvent } from '../src/engine/index.ts';
import type { Bot } from './bots.ts';

export interface SimOptions {
  seed: number;
  maxHours: number;
  /** start from here instead of a new game */
  from?: Game;
  stop?: (g: Game) => boolean;
}

export interface SimReport {
  bot: string;
  seed: number;
  hours: number;
  loops: { shelves: number; sec: number; vanShare: number }[]; // front houses, game seconds; vanShare = part of the loop the Van cannot be hurried
  houses: { address: number; sec: number; stars: number }[];
  seen: { id: string; t: number }[];
  actions: number;
  events: GameEvent[];
}

export function simulate(bot: Bot, o: SimOptions): SimReport {
  const g = o.from ?? Game.create(o.seed);
  const r: SimReport = { bot: bot.id, seed: o.seed, hours: 0, loops: [], houses: [], seen: [], actions: 0, events: [] };
  let pace = g.houses[0]?.spec.pace ?? 1;
  let address = 0;
  g.onEvent = (e) => {
    r.events.push(e);
    if (e.type === 'seen') r.seen.push({ id: e.id, t: e.t });
    if (e.type === 'houseStart' && e.hh === 0) { pace = g.houses[0]!.spec.pace; address = g.houses[0]!.spec.address; }
    if (e.type === 'topple' && e.hh === 0) {
      const { shelves, sec } = e.record;
      r.loops.push({ shelves, sec: sec * pace, vanShare: g.houses[0]!.st.vanSec / sec });
    }
    if (e.type === 'houseEnd' && e.hh === 0) r.houses.push({ address, sec: e.sec, stars: e.stars });
  };
  const end = g.s.t + o.maxHours * 3600;
  while (g.s.t < end && !o.stop?.(g)) {
    r.actions++;
    g.advanceTo(Math.min(end, bot.decide(g)));
  }
  r.hours = g.s.t / 3600;
  return r;
}
