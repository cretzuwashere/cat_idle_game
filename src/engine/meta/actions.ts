// One handler per action. A type without a handler answers 'notImplemented'.
// Handlers check everything themselves: the UI greys buttons out, but bots, imports and admin tools go through here too.
import type { Game } from '../game.ts';
import type { Action, ActionType } from '../meta-types.ts';
import type { Result } from '../types.ts';
import { BASE_META } from './base.ts';
import { policyOf, rateOf } from './flow.ts';

type Handlers = { [K in ActionType]?: (g: Game, a: Extract<Action, { type: K }>) => Result };
const OK: Result = { ok: true };

export const HANDLERS: Handlers = {
  push: (g, a) => g.withHouse(a.hh, (h) => h.push()),
  stock: (g, a) => g.withHouse(a.hh, (h) => h.stock(a.goods, a.count)),
  sweep: (g, a) => g.withHouse(a.hh, (h) => h.sweep(a.goods)),
  place: (g, a) => g.withHouse(a.hh, (h) => h.place({ cat: a.cat, pos: a.pos, posture: a.posture })),
  unplace: (g, a) => g.withHouse(a.hh, (h) => h.setPlan(h.s.posts.filter((p) => p.cat !== a.cat))),
  plan: (g, a) => g.withHouse(a.hh, (h) => h.setPlan(a.plan)),
  topple: (g, a) => g.withHouse(a.hh, (h) => h.topple()),
  habit: (g, a) => g.withHouse(a.hh, (h) => h.pickHabit(a.card, a.drop)),
  skipDraft: (g, a) => g.withHouse(a.hh, (h) => h.skipDraft()),
  rerollDraft: (g, a) => g.withHouse(a.hh, (h) => h.rerollDraft()),

  policy(g, a) {
    const h = g.s.households[a.hh];
    if (!h) return { ok: false, why: 'noHouse' };
    h.policy = a.policy;
    return g.withHouse(a.hh, (house) => { house.setPolicy(policyOf(g, a.hh)); return OK; });
  },

  presence(g, a) {
    g.s.away = a.away;
    for (const { id } of g.s.households) g.withHouse(id, (house) => { house.setPolicy(policyOf(g, id)); return OK; }, false);
    return OK;
  },

  treat(g, a) {
    const h = g.s.households[a.hh];
    if (!h) return { ok: false, why: 'noHouse' };
    if (g.s.treats < 1) return { ok: false, why: 'cost' };
    g.s.treats--;
    h.treatUntil = Math.max(g.s.t, h.treatUntil) + BASE_META.treatMinutes * 60; // later: the MetaStats of this save
    g.setRate(a.hh, rateOf(g, a.hh));
    return OK;
  },
};
