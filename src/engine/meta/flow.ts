// What happens between houses: starting, waiting, leaving, finishing, and what an idle household does next.
import { BALANCE, KEYS, PHASES } from '../../content/index.ts';
import type { Game } from '../game.ts';
import { House, MANUAL } from '../house/house.ts';
import { candidatePlans } from '../house/plans.ts';
import type { Household, HouseholdId, HouseOrder, StandingOrder } from '../meta-types.ts';
import type { HabitId, HouseSpec, KeyId, Plan, Policy, TraitId } from '../types.ts';
import { isSide, rowNow } from './base.ts';
import { restCats, teamOf } from './cats.ts';
import { finishHouse, leaveHouse } from './finish.ts';
import { isAway, setTree, whyWear } from './kit.ts';
import {
  autoOn, complete, defaultOrder, giveBack, isInterlude, openSlot, placeOf, queueSize, reserve, resultOf, savesPlan, whyBuild,
} from './lots.ts';
import { blankHousehold } from './new-game.ts';
import { checkRun, startPlannedRun } from './runs.ts';
import { nextNo, sheetsFor, specOf } from './spec.ts';
import { bump } from './unlocks.ts';

// ---------------------------------------------------------------- clocks
/** No Treats for a phase or the finale (GDD 9.1), also not one that was given before. */
export const takesTreats = (h: Household): boolean => h.order?.kind !== 'phase' && h.order?.kind !== 'finale';

/** House seconds per game second. */
export function rateOf(g: Game, hh: HouseholdId): number {
  const h = g.s.households[hh]!;
  return (h.treatUntil > g.s.t && takesTreats(h) ? BALANCE.treatSpeed : 1) / (g.houses[hh]?.spec.pace ?? 1);
}

// ---------------------------------------------------------------- automation
/** The switches of the Keys nodes Helpful Human and Reflex. */
const helperOf = (g: Game, name: 'helper' | 'reflex'): number => {
  const node = (Object.keys(KEYS) as KeyId[]).find((id) => KEYS[id]!.helper === name && g.s.run.tree.includes(id));
  return node && g.s.auto.on[name] !== false ? KEYS[node]!.helperShelves ?? 1 : 0;
};

/** What may play by itself in this household right now (GDD 17). */
export function policyOf(g: Game, hh: HouseholdId): Policy {
  const { s } = g;
  const h = s.households[hh]!;
  if (h.order?.kind === 'finale') return h.policy ?? MANUAL; // by hand, also while you are away
  if (h.policy) return s.away ? { ...h.policy, stock: true, top: true, topple: true } : h.policy;
  const set = s.auto.policy;
  const house = g.houses[hh];
  const helper = helperOf(g, 'helper');
  const reflex = helperOf(g, 'reflex') > 0;
  const stock = autoOn(g, 'au_stock');
  const topple = autoOn(g, 'au_topple');
  const sweep = autoOn(g, 'au_sweep');
  const p: Policy = { ...MANUAL, stock: stock || helper > 0 || s.away, top: topple || s.away, topple: topple || s.away, sweep: sweep || reflex };
  if (!stock && !s.away && helper) p.stockGoods = Array.from({ length: 12 }, (_, i) => i < helper);
  if (stock && autoOn(g, 'au_stock2') && !isAway(s, 'au_stock2')) {
    p.stockEvery = set.stockEvery;
    p.saveForTop = set.saveForTop;
    if (set.stockGoods) p.stockGoods = set.stockGoods;
    if (set.stockBelowGain !== undefined) p.stockBelowGain = set.stockBelowGain;
  }
  if (sweep) {
    p.sweepGain = h.sweepGain ?? set.sweepGain;
    if (set.packGain !== undefined) p.packGain = set.packGain;
    if (autoOn(g, 'au_sweep2') && !isAway(s, 'au_sweep2')) {
      p.keepZoom = set.keepZoom;
      p.onlyFree = set.onlyFree;
      if (set.sweepGoods) p.sweepGoods = set.sweepGoods;
      if (set.withinTopple !== undefined) p.withinTopple = set.withinTopple;
    }
  } else if (reflex) {
    p.onlyWhenFull = true;
    p.sweepGain = 1;
    p.packGain = 1.5;
  }
  p.dash = sweep || reflex;
  const { stopAtShelves } = s.auto;
  if (topple && !s.away && stopAtShelves !== null && house) {
    const stop = house.spec.loops.findIndex((l) => l.shelves >= stopAtShelves);
    if (stop >= 0) p.stopAtLoop = stop - 1;
  }
  return p;
}

export function applyPolicy(g: Game, hh: HouseholdId, byPlayer = false): void {
  if (g.houses[hh]) g.withHouse(hh, (h) => { h.setPolicy(policyOf(g, hh)); return { ok: true }; }, byPlayer);
}

/** The first Standing Order that fits this house in this loop. */
function standing(g: Game, spec: HouseSpec, loop: number, sec: number): StandingOrder | null {
  if (!autoOn(g, 'au_orders')) return null;
  return g.s.auto.orders.find(({ on, if: x }) => on
    && (!x.trait || spec.majors.includes(x.trait)) && (!x.law || spec.laws.includes(x.law)) && (!x.custom || spec.customs.includes(x.custom))
    && loop + 1 >= (x.loopFrom ?? 0) && sec >= (x.secFrom ?? 0)) ?? null;
}
const secAt = (house: House, loop: number): number => house.s.log.slice(0, loop).reduce((a, l) => a + l.sec, 0) * house.spec.pace;

/** The plan a house starts with: its own, a Standing Order's, a House Rule's, or the last one. */
function openingPlan(g: Game, h: Household, spec: HouseSpec, own: Plan | undefined, rule: StandingOrder | null): Plan {
  const { auto } = g.s;
  if (own) return own;
  const byRule = rule?.then.plan !== undefined ? auto.plans[rule.then.plan]?.plan : undefined;
  if (byRule) return byRule;
  if (autoOn(g, 'au_traitplans')) {
    const index = spec.majors.map((id: TraitId) => auto.planByTrait[id]).find((i) => i !== undefined);
    if (index !== undefined && auto.plans[index]) return auto.plans[index].plan;
  }
  return h.plan;
}

/** The arrangement that comes back in every loop. */
export const savedPlan = (h: Household, house: House): Plan => (savesPlan(h.order) && h.plan.length ? h.plan : house.s.plan).map((p) => ({ ...p }));

/** Seats the saved plan as far as this loop allows; the rest waits (GDD 17). */
export function seat(g: Game, hh: HouseholdId, plan: Plan, byPlayer = false): void {
  const h = g.s.households[hh]!;
  if (!g.houses[hh]) return;
  g.withHouse(hh, (house) => {
    if (house.spec.fixedPlan) return { ok: true };
    const done = house.setPlan(plan, true);
    house.s.plan = plan.map((p) => ({ ...p })); // the wish as it was made, not as this loop bends it
    return done;
  }, byPlayer);
  if (savesPlan(h.order)) h.plan = plan.map((p) => ({ ...p }));
}

// ---------------------------------------------------------------- starting
/** Low level: makes a house of this spec the running one. */
export function startHouse(g: Game, hh: HouseholdId, spec: HouseSpec, order: HouseOrder | null): void {
  const h = g.s.households[hh]!;
  const house = House.start(spec, MANUAL);
  h.house = house.s;
  h.order = order;
  h.sweepGain = null;
  g.attach(hh, house);
  h.clock = { t: g.s.t, h: 0, rate: 1 };
  h.clock.rate = rateOf(g, hh);
  house.setPolicy(policyOf(g, hh));
  g.emit({ type: 'houseStart', hh, t: g.s.t, kind: spec.kind });
}

/** Weight and address of a lot that begins (ECONOMY E-6). The first lot of a run weighs what the last one did. */
function reachAddress(g: Game, address: number, decades: number): void {
  const { s } = g;
  while (s.weights.length <= address) s.weights.push((s.weights.at(-1) ?? 0) + decades);
  s.bestAddress = Math.max(s.bestAddress, address);
}

/** Starts an order that whyBuild has allowed. */
export function begin(g: Game, hh: HouseholdId, given: HouseOrder, own?: Plan): void {
  const { s } = g;
  const h = s.households[hh]!;
  const order = complete(g, given);
  if (h.house) {
    if (isInterlude(order) && !isInterlude(h.order)) park(g, hh);
    else drop(g, hh); // an old house gives way
  }
  const place = placeOf(g, order);
  if (place) {
    if (place.state === 'open') reserve(g, order);
    if ('no' in place) place.no = nextNo(s.run);
    place.state = 'building';
  }
  const { lotDecades } = rowNow(g);
  if (place && 'no' in place) reachAddress(g, s.run.firstAddress + place.no - 1, lotDecades);
  if (order.kind === 'phase') reachAddress(g, s.run.firstAddress + s.moon.phases.length, lotDecades);

  if (order.kind === 'phase' && !order.half && PHASES[s.moon.contract!.id]!.houses === 2) openHalf(g);
  let spec = specOf(g, hh, order)!;
  const rule = standing(g, spec, 0, 0);
  const kit = rule?.then.kit !== undefined ? s.auto.kits[rule.then.kit]?.kit : undefined;
  if (kit && !s.run.packed) { // Keys may be moved between any two houses
    setTree(g, kit.tree);
    if (!whyWear(g, kit.souvenirs)) s.souvenirs.worn = [...kit.souvenirs];
    spec = specOf(g, hh, order)!;
  }
  const plan = openingPlan(g, h, spec, own, rule);
  startHouse(g, hh, spec, order);
  if (rule?.then.sweepGain !== undefined) { h.sweepGain = rule.then.sweepGain; applyPolicy(g, hh); }
  // nobody has ever sat here: the first legal plan, so that no house is left to itself for days
  seat(g, hh, plan.length || own ? plan : candidatePlans(g.houses[hh]!, 1)[0] ?? []);
  if (hh === 0 && s.households[3] && !s.households[3].house) begin(g, 3, { kind: 'phase', half: 1 });
}

/** The running house waits. */
function park(g: Game, hh: HouseholdId): void {
  const h = g.s.households[hh]!;
  const house = g.houses[hh]!;
  house.settle(g.houseNow(hh));
  h.parked = { house: house.s, order: h.order, plan: h.plan };
  g.detach(hh);
}
function unpark(g: Game, hh: HouseholdId): void {
  const h = g.s.households[hh]!;
  if (!h.parked) return;
  const { house, order } = h.parked;
  h.parked = null;
  h.house = house;
  h.order = order;
  g.attach(hh, new House(house));
  h.clock = { t: g.s.t, h: house.at, rate: 1 };
  h.clock.rate = rateOf(g, hh);
  syncTeam(g, hh);
  applyPolicy(g, hh);
  seat(g, hh, h.plan);
}

/** Ends the running house without any reward. */
export function drop(g: Game, hh: HouseholdId): void {
  const { order } = g.s.households[hh]!;
  giveBack(g, order);
  if (order?.kind === 'again' && order.mode === 'oldAddress') g.s.run.oldAddress = 'done'; // skipped, no Treat
  g.detach(hh);
  g.s.households[hh]!.order = null;
}

// ---------------------------------------------------------------- ending
export function leave(g: Game, hh: HouseholdId): void {
  const h = g.s.households[hh]!;
  const house = g.houses[hh]!;
  house.settle(g.houseNow(hh));
  leaveHouse(g, hh, house);
  const phase = h.order?.kind === 'phase';
  after(g, hh);
  if (phase && g.s.households[3]) endHalf(g); // both houses must finish, so both are given up
  wake(g);
}

/** Fat Crescent: the front household splits its cats, three and three. */
function openHalf(g: Game): void {
  const front = g.s.households[0]!;
  const posts = PHASES[g.s.moon.contract!.id]!.posts!;
  const team = [...new Set([...front.plan.map((p) => p.cat), ...teamOf(g, 0)])];
  const second = team.slice(posts, posts * 2);
  g.addHousehold(blankHousehold(3));
  const top = PHASES[g.s.moon.contract!.id]!.shelves - 1;
  g.s.households[3]!.plan = second.map((cat, i) => front.plan.find((p) => p.cat === cat) ?? { cat, pos: top - i, posture: i === 1 ? 'stare' : 'shove' });
  front.plan = front.plan.filter((p) => !second.includes(p.cat));
}

/** Fat Crescent: the second front household goes home, its cats sit down where they still find a free shelf. */
function endHalf(g: Game): void {
  const [front, , , other] = g.s.households;
  if (!front || !other) return;
  for (const p of other.plan) if (!front.plan.some((q) => q.pos === p.pos || q.cat === p.cat)) front.plan.push({ ...p });
  g.detach(3);
  g.s.households.length = 3;
  g.houses.length = 3;
  if (front.order?.kind === 'phase') drop(g, 0);
}

function after(g: Game, hh: HouseholdId): void {
  g.detach(hh);
  const h = g.s.households[hh];
  if (!h) return;
  h.order = null;
  unpark(g, hh);
  if (!h.house) g.emit({ type: 'idle', hh, t: g.s.t });
}

/** Unanswered drafts while you are away: the Taste List, else the first card. Runs after every event, so it must be cheap. */
function answerDrafts(g: Game, hh: HouseholdId): void {
  const house = g.houses[hh]!;
  if (!house.s.drafts.length || house.s.done) return;
  const taste = autoOn(g, 'au_habits') ? g.s.auto.taste : null;
  if (!taste && !g.s.away) return;
  if (g.s.households[hh]!.order?.kind === 'finale' && g.s.away) return;
  house.settle(g.houseNow(hh));
  while (house.s.drafts.length && !house.s.done) {
    const { cards } = house.s.drafts[0]!;
    const rank = (id: HabitId) => { const i = taste?.indexOf(id) ?? -1; return i < 0 ? Infinity : i; };
    const best = cards.reduce((a, b, i) => (rank(b) < rank(cards[a]!) ? i : a), 0);
    if (!g.s.away && rank(cards[best]!) === Infinity) return; // you are here and no card is on the list: your choice
    let lowest: HabitId | null = null;
    if (house.dropNeeded) {
      lowest = house.s.habits.reduce((a, b) => (rank(b) >= rank(a) ? b : a));
      if (rank(cards[best]!) >= rank(lowest)) { house.skipDraft(); continue; } // swaps only for something ranked higher
    }
    if (!house.pickHabit(best, lowest).ok) house.skipDraft();
  }
}

/** Runs after every event and every action of a house. Must be cheap when nothing happened. */
export function afterHouseStep(g: Game, hh: HouseholdId): void {
  const house = g.houses[hh];
  if (!house) return;
  if (house.s.log.length !== g.loopsSeen[hh]) {
    g.loopsSeen[hh] = house.s.log.length;
    onTopple(g, hh, house);
  }
  if (house.s.drafts.length) answerDrafts(g, hh);
  if (!house.s.done) return;
  finishHouse(g, hh, house);
  after(g, hh);
  if (g.s.households[3] && ![0, 3].some((i) => g.s.households[i]!.order?.kind === 'phase')) endHalf(g);
  wake(g);
}

/** After each Topple: the saved plan again, or the one a Standing Order asks for. */
function onTopple(g: Game, hh: HouseholdId, house: House): void {
  const { s } = g;
  const h = s.households[hh]!;
  const loops = house.s.log.length;
  if (s.run.kind === 'first' && hh === 0) bump(g, 'T', loops);
  if (house.s.done) return;
  const now = standing(g, house.spec, house.s.loop, secAt(house, loops));
  const before = standing(g, house.spec, house.s.loop - 1, secAt(house, loops - 1));
  let plan = savesPlan(h.order) ? h.plan : house.s.plan;
  if (now !== before) {
    const next = now?.then.plan !== undefined ? s.auto.plans[now.then.plan]?.plan : undefined;
    if (next) plan = next;
    h.sweepGain = now?.then.sweepGain ?? null;
    house.setPolicy(policyOf(g, hh));
  }
  if (plan.length) seat(g, hh, plan);
}

// ---------------------------------------------------------------- what comes next
/** Gives idle households work, ends and starts runs. After every change of the outer game. */
export function wake(g: Game): void {
  for (let i = 0; i < 100; i++) {
    checkRun(g);
    openSlot(g);
    if (startPlannedRun(g)) continue;
    if (!g.s.households.some((h) => !h.house && h.id !== 3 && nextHouse(g, h.id))) break;
  }
  refillQueues(g);
  restCats(g);
}

/** Starts the next house of an idle household, if it knows one. */
function nextHouse(g: Game, hh: HouseholdId): boolean {
  const { s } = g;
  const h = s.households[hh]!;
  const go = (order: HouseOrder, plan?: Plan): true => { begin(g, hh, order, plan); return true; };

  const { autopilot } = s.auto;
  if (autopilot.on && autopilot.hh === hh && autoOn(g, 'au_runs')) {
    while (autopilot.lots.length) {
      const lot = resultOf(g, autopilot.lots.shift()!);
      const order: HouseOrder | null = lot ? { kind: 'again', mode: 'rematch', lot: lot.id, auto: true } : null;
      if (order && !whyBuild(g, hh, order)) return go(order);
    }
  }
  // The last lot waits for all others. What waits is passed over: the others may stand behind it in this very queue.
  let waits = 0;
  while (h.queue.length > waits) {
    const { plan, ...order } = h.queue[waits]!;
    const why = whyBuild(g, hh, order as HouseOrder, false, true);
    if (why === 'order' || why === 'exclusive') { waits++; continue; }
    h.queue.splice(waits, 1);
    if (!why) return go(order as HouseOrder, plan);
    giveBack(g, order as HouseOrder);
  }
  // no long Tower while something better is about to become free
  if (!waits && h.repeatTower && autoOn(g, 'au_tower') && !whyBuild(g, hh, { kind: 'tower' })) return go({ kind: 'tower' });
  if (!autoOn(g, 'au_move') && !autoOn(g, 'au_house')) return false;
  if (s.run.complete) return false; // a finished Eclipse is not played on without being asked
  const order = defaultOrder(g, hh, false);
  return order ? go(order) : false;
}

/** With House Hunter's List every queue fills itself inside the current run. */
function refillQueues(g: Game): void {
  if (!autoOn(g, 'au_house') || g.s.run.complete) return;
  for (const h of g.s.households) {
    while (h.id !== 3 && h.queue.length < queueSize(g)) {
      const order = defaultOrder(g, h.id, true);
      if (!order) break;
      reserve(g, order);
      h.queue.push(order);
    }
  }
}

export function syncTeams(g: Game): void {
  for (const h of g.s.households) syncTeam(g, h.id);
}
/** Brings the cats of the running houses in line with who belongs to them now. Cats inside keep their numbers. */
function syncTeam(g: Game, hh: HouseholdId): void {
  const house = g.houses[hh];
  if (!house || house.spec.kind === 'first' || house.spec.kind === 'free') return;
  const team = teamOf(g, hh);
  const now = Object.keys(house.spec.cats);
  if (team.length === now.length && team.every((id) => house.spec.cats[id])) return;
  house.settle(g.houseNow(hh));
  house.s.spec = { ...house.spec, ...sheetsFor(g, team, house.spec.kind, isSide(hh), house.spec) };
  house.arrange();
  seat(g, hh, house.s.plan.filter((p) => team.includes(p.cat)));
}
