// Read models and lookahead for one house. Nothing here changes the house it is given.
import type { CatView, Estimate, Factor, HouseTime, HouseView, Placement, Plan, Policy, Reason, ShelfView, SweepPreview } from '../types.ts';
import { goalEta } from './automation.ts';
import { NEVER } from '../sheet.ts';
import { MANUAL, type House } from './house.ts';
import { POSTURES } from './postures.ts';

/** "Why this number": the product of all values is the income per house second, 0 while pushing is stopped. */
export function explainIncome(h: House): Factor[] {
  const out: Factor[] = [];
  h.product(out);
  for (const r of h.rules) {
    const value = r.impl.push?.(h, r.p, h.ruleState(r)) ?? 1;
    if (value !== 1) out.push({ kind: 'rule', id: r.source, value });
  }
  if (h.s.at < h.s.stopAt) out.push({ kind: 'rule', id: 'stopped', value: 0 });
  return out;
}

/** What a Sweep would do right now, answered by the engine itself on a copy. */
export function previewSweep(h: House, goods: number, now: HouseTime): SweepPreview {
  const copy = h.fork();
  copy.settle(now);
  const cost = copy.whySweep(goods) ? 0 : copy.sweepCost(goods);
  const { pace } = h.spec;
  const view: SweepPreview = {
    why: null, items: copy.s.items[goods] ?? 0, cost, rubbleBefore: copy.s.rubble[goods] ?? 1, rubbleAfter: copy.s.rubble[goods] ?? 1,
    incomeBefore: copy.gross / pace, incomeAfter: copy.gross / pace,
  };
  const done = copy.sweep(goods);
  if (!done.ok) {
    if (done.why !== 'zoom') return { ...view, why: done.why };
    view.why = 'zoom'; // still show what it would bring
    copy.s.zoom = cost;
    copy.sweep(goods);
  }
  return { ...view, rubbleAfter: copy.s.rubble[goods]!, incomeAfter: copy.gross / pace };
}

/** Everything the house screen shows. Amounts are engine values; the UI adds spec.decades when formatting. */
export function houseView(h: House, now: HouseTime): HouseView {
  const { s, spec, st } = h;
  const { pace } = spec;
  const cash = h.cashAt(now);
  const income = h.income / pace;
  const seconds = (cost: number) => (cost <= cash ? 0 : income > 0 && cost <= h.cashCap ? (cost - cash) / income : Infinity);
  const zoom = h.zoomAt(now);
  const factors = explainIncome(h);
  const shelves: ShelfView[] = h.goodsAt.map((g, pos) => {
    const price = h.price(g);
    let why: Reason | null = h.whyStock(g);
    if (!why && cash < price) why = 'cash';
    return {
      goods: g, pos, items: s.items[g]!, need: g === h.top ? h.need : null, price, why, eta: seconds(price),
      factor: factors.find((x) => x.kind === 'shelf' && x.goods === g)?.value ?? 1, rubble: s.rubble[g]!, closed: s.closed[g]!,
      counts: h.shelfCounts(g), packed: s.packed[g]!,
      marks: h.rules.map((r) => r.impl.mark?.(h, r.p, h.ruleState(r), g)).filter((x) => typeof x === 'string'),
    };
  });
  const cats: CatView[] = s.posts.map((p) => ({
    cat: p.cat, pos: p.pos, posture: p.posture, effect: h.effect(p), works: h.works(p), step: p.step, stepCap: st.kneadCap,
    charge: POSTURES[p.posture].charge?.(h, p, h.cat(p)) ?? 0,
  }));
  return {
    spec, loop: s.loop, loops: spec.loops.length, floor: h.loopSpec.floor, floors: spec.loops.at(-1)!.floor + 1, cash, income, zoom, zoomBank: st.zoomBank,
    zoomEta: zoom >= st.zoomBank || h.charge <= 0 ? Infinity : ((Math.floor(zoom) + 1 - zoom) / h.charge) * pace,
    shelves, cats, posts: h.loopSpec.posts, habits: s.habits, draft: s.drafts[0] ?? null, dropNeeded: h.dropNeeded, toppleWhy: h.whyTopple(),
    packing: h.packing,
    clocks: h.rules.flatMap((r) => {
      const at = h.ruleState(r).at ?? NEVER;
      return at < NEVER ? [{ source: r.source, left: Math.max(0, at - now) * pace }] : [];
    }),
    goalEta: Math.max(0, goalEta(h) - (now - s.at)) * pace, vanLeft: Math.max(0, s.vanAt - now) * pace,
    leanIn: Math.max(0, s.leanAt - now) * pace, lean: s.lean, loopTime: (now - s.loopAt) * pace,
  };
}

/** The reference way to play a plan by machine: used for estimates, the Professor and the calibration. */
export const LOOKAHEAD: Policy = { ...MANUAL, stock: true, top: true, topple: true, sweep: true, packGain: 2 };

/**
 * Plays the current loop to its Topple on a copy with this plan. `limit` in game seconds.
 * About 0.5 ms per call, so 24 plans fit into a few frames; spread them anyway.
 */
export function estimateLoop(h: House, plan: Plan | null, now: HouseTime, policy: Policy = LOOKAHEAD, limit = 6000): Estimate {
  const copy = h.fork();
  copy.settle(now);
  copy.s.policy = policy;
  if (plan && !copy.setPlan(plan.slice(0, copy.loopSpec.posts)).ok) return { sec: Infinity, finished: false };
  copy.refresh();
  const { loop } = copy.s;
  const end = now + limit / h.spec.pace;
  while (copy.s.loop === loop && !copy.s.done && copy.next <= end) copy.step();
  const finished = copy.s.loop !== loop || copy.s.done;
  return { sec: ((finished ? copy.s.at : end) - now) * h.spec.pace, finished };
}

/** Plays a whole house from its start: the estimate on an offer card. Places that do not exist yet are skipped. */
export function estimateHouse(start: House, plan: Plan, policy: Policy = LOOKAHEAD, limit = 40_000): Estimate {
  const copy = start.fork();
  copy.s.policy = policy;
  const end = limit / start.spec.pace;
  while (!copy.s.done && copy.s.at <= end) {
    const { loop } = copy.s;
    while (copy.s.drafts.length) if (!copy.pickHabit(0).ok) copy.skipDraft();
    copy.setPlan(fit(copy, plan));
    while (copy.s.loop === loop && !copy.s.done && copy.next <= end) copy.step();
    if (copy.s.loop === loop && !copy.s.done) return { sec: limit, finished: false };
  }
  return { sec: copy.s.at * start.spec.pace, finished: copy.s.done };
}

/** The part of a plan that is legal in this loop. */
export function fit(h: House, plan: Plan): Plan {
  return plan.filter((q: Placement) => h.whyPlace(q) === null).slice(0, h.loopSpec.posts);
}
