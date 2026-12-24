// One handler per action. Handlers check everything themselves: the UI greys buttons out, but bots, imports and admin tools
// go through here too.
import { AUTOS, BALANCE, PHASES, STARS, TOOLS } from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { Action, ActionType, AutoSettings, HouseholdId, QueuedOrder } from '../meta-types.ts';
import type { CatId, Placement, Reason, Result } from '../types.ts';
import { isOpen, isSide, no, OK } from './base.ts';
import { allCats, legalCats, release, restCats, sanePlan, setCrew, settleSill } from './cats.ts';
import { applyPolicy, begin, drop, leave, rateOf, seat, syncTeams, takesTreats, wake } from './flow.ts';
import { drawOffers, landmarkCards } from './generate.ts';
import {
  buyKey, darkThings, instinctCards, isLandmark, metaStats, setTree, trimWorn, whyDust, whyInstincts, whyKey, whyKit, whyLighten, whyStar, whyWear,
} from './kit.ts';
import { complete, giveBack, nextSlot, openBoard, phaseCards, queueSize, reserve, ropesNeeded, savesPlan, whyBuild } from './lots.ts';
import { fits } from './mix.ts';
import { cleanName } from './names.ts';
import { beginRun, goHome, kitFrameNow, moonFalls, openRopes, pack, townTallies, useInstincts, whyPlan, whyRun, whyStart } from './runs.ts';
import { tally } from './tally.ts';
import { own } from './unlocks.ts';

type Handlers = { [K in ActionType]: (g: Game, a: Extract<Action, { type: K }>) => Result };

/** After a change of the outer game: idle households look for work, cats without work go to the window. */
function changed(g: Game): Result {
  syncTeams(g);
  wake(g);
  return OK;
}

/** May these cats stand in this household? Houses with cats of their own (house 1, House of the week) know themselves. */
function whyCats(g: Game, hh: HouseholdId, cats: readonly CatId[]): Reason | null {
  const house = g.houses[hh];
  const own = house && (house.spec.kind === 'first' || house.spec.kind === 'free') ? Object.keys(house.spec.cats) : null;
  const team: string[] = own ?? legalCats(g, hh);
  return cats.every((id) => team.includes(id)) ? null : 'badTarget';
}

/** What the player has just changed in this house becomes the saved plan, with no more cats than the house will ever have posts. */
function keepPlan(g: Game, hh: HouseholdId): void {
  const h = g.s.households[hh]!;
  const { s, spec } = g.houses[hh]!;
  if (!savesPlan(h.order)) return;
  const most = Math.max(...spec.loops.map((l) => l.posts));
  while (s.plan.length > most) {
    const waiting = s.plan.findIndex((p) => !s.posts.some((q) => q.cat === p.cat));
    s.plan.splice(Math.max(0, waiting), 1);
  }
  h.plan = s.plan.map((p) => ({ ...p }));
}

/** Why no Treat can be given to this household. */
export function whyTreat(g: Game, hh: HouseholdId): Reason | null {
  const h = g.s.households[hh];
  if (!h || !g.houses[hh]) return 'noHouse';
  if (!takesTreats(h)) return 'rule';
  return g.s.treats < 1 ? 'cost' : null;
}

/** Why this contract cannot be signed. */
export function whyContract(g: Game, a: Extract<Action, { type: 'contract' }>): Reason | null {
  const { s } = g;
  const def = PHASES[a.id];
  if (s.run.kind !== 'moon') return 'locked';
  if (!def) return 'badTarget';
  if (s.households.some((h) => h.order?.kind === 'phase' || h.parked?.order?.kind === 'phase')) return 'notNow';
  if (s.moon.phases.includes(a.id)) return 'taken';
  if (!TOOLS[a.tool] || s.moon.toolsAway.includes(a.tool)) return 'badTarget';
  if (a.cards.length !== def.cards) return a.cards.length < def.cards ? 'needMore' : 'limit';
  const known = phaseCards(g);
  if (a.cards.some((id) => !known.includes(id))) return 'locked';
  const choice = !!def.laws?.includes('choice');
  if (choice !== !!a.law) return choice ? 'needMore' : 'rule';
  const laws = (def.laws ?? []).map((id) => (id === 'choice' ? a.law! : id));
  if (!fits([...(def.majors ?? []), ...a.cards, ...laws, ...(def.customs ?? [])])) return 'exclusive';
  if (!a.instincts) return null;
  const slots = metaStats(g).instinctSlots;
  return whyInstincts(a.instincts, moonInstincts(g), slots);
}
/** The Instincts of New Moon can be changed with every contract, among the cards of its start. */
export const moonInstincts = (g: Game) => {
  const { run, recentInstincts } = g.s;
  return [...new Set([...run.instincts, ...instinctCards(g, run.no, recentInstincts, metaStats(g).instinctSlots)])];
};

const PLAYS: (keyof AutoSettings)[] = ['on', 'policy', 'stopAtShelves', 'orders'];

export const HANDLERS: Handlers = {
  // ---------------------------------------------------------------- one house
  push: (g, a) => g.withHouse(a.hh, (h) => h.push()),
  stock: (g, a) => g.withHouse(a.hh, (h) => h.stock(a.goods, a.count)),
  stockAll: (g, a) => g.withHouse(a.hh, (h) => h.stockAll()),
  sweep: (g, a) => g.withHouse(a.hh, (h) => h.sweep(a.goods)),
  dash: (g, a) => g.withHouse(a.hh, (h) => h.dash()),
  topple: (g, a) => g.withHouse(a.hh, (h) => h.topple()),
  habit: (g, a) => g.withHouse(a.hh, (h) => h.pickHabit(a.card, a.drop)),
  skipDraft: (g, a) => g.withHouse(a.hh, (h) => h.skipDraft()),
  rerollDraft: (g, a) => g.withHouse(a.hh, (h) => h.rerollDraft()),

  place(g, a) {
    const why = g.houses[a.hh] ? whyCats(g, a.hh, [a.cat]) : 'noHouse';
    if (why) return no(why);
    const seatNow: Placement = { cat: a.cat, pos: a.pos, posture: a.posture };
    const done = g.withHouse(a.hh, (h) => {
      const result = h.place(seatNow);
      if (result.ok) keepPlan(g, a.hh);
      return result;
    });
    if (done.ok) restCats(g);
    return done;
  },
  unplace(g, a) {
    const done = g.withHouse(a.hh, (h) => {
      const result = h.unplace(a.cat);
      if (result.ok) keepPlan(g, a.hh);
      return result;
    });
    if (done.ok) restCats(g);
    return done;
  },
  plan(g, a) {
    const h = g.s.households[a.hh];
    if (!h) return no('noHouse');
    if (!sanePlan(g, a.plan)) return no('badTarget');
    const why = whyCats(g, a.hh, a.plan.map((p) => p.cat));
    if (why) return no(why);
    const plan = a.plan.map(({ cat, pos, posture }) => ({ cat, pos, posture }));
    const house = g.houses[a.hh];
    if (house?.s.done) return no('finished');
    if (house?.spec.fixedPlan) return no('rule');
    if (house) seat(g, a.hh, plan, true);
    else h.plan = plan;
    restCats(g);
    return OK;
  },

  leave(g, a) {
    const h = g.s.households[a.hh];
    const house = g.houses[a.hh];
    if (!h || !house) return no('noHouse');
    if (!h.order) return no('notNow'); // nobody leaves house 1
    const anyTime = ['dare', 'call', 'again', 'free', 'phase', 'finale'].includes(h.order.kind);
    if (!anyTime && !house.s.log.length) return no('notNow');
    if (h.order.kind === 'finale') return no('notNow'); // there is nowhere else to go
    leave(g, a.hh);
    return changed(g);
  },

  policy(g, a) {
    const h = g.s.households[a.hh];
    if (!h) return no('noHouse');
    h.policy = a.policy;
    applyPolicy(g, a.hh, true);
    return OK;
  },

  // ---------------------------------------------------------------- next house, next run
  build(g, a) {
    const why = whyBuild(g, a.hh, a.order);
    if (why) return no(why);
    if (a.plan && (!sanePlan(g, a.plan) || whyCats(g, a.hh, a.plan.map((p) => p.cat)))) return no('badTarget');
    begin(g, a.hh, a.order, a.plan);
    return changed(g);
  },

  queue(g, a) {
    const h = g.s.households[a.hh];
    if (!h || a.hh === 3) return no('noHouse');
    if (a.orders.length > queueSize(g)) return no('limit');
    const before = { queue: h.queue, states: snapshot(g), recent: g.s.recentMajors };
    for (const o of h.queue) giveBack(g, o);
    h.queue = [];
    for (const { plan, ...given } of a.orders) {
      const order = given as QueuedOrder;
      const why = whyBuild(g, a.hh, order, true) ?? (plan && !sanePlan(g, plan) ? 'badTarget' : null);
      if (why) { // all or nothing
        h.queue = before.queue;
        restore(g, before.states);
        g.s.recentMajors = before.recent;
        return no(why);
      }
      const full = complete(g, order);
      reserve(g, full);
      h.queue.push(plan ? { ...full, plan } : full);
    }
    return changed(g);
  },

  crew(g, a) {
    const { s } = g;
    const h = s.households[a.hh];
    if (!h || !isSide(a.hh)) return no('noHouse');
    if (a.cats.length > BALANCE.sidePosts + 1) return no('limit');
    if (new Set(a.cats).size < a.cats.length || a.cats.some((id) => !s.cats[id])) return no('badTarget');
    if (a.cats.some((id) => s.run.packed?.cats.includes(id))) return no('locked');
    const before = { saved: h.plan, running: h.house?.plan };
    release(g, a.cats.filter((id) => !h.crew.includes(id)), () => true);
    release(g, h.crew.filter((id) => !a.cats.includes(id)), (hh) => hh === a.hh);
    setCrew(h, a.cats, before);
    if (g.houses[a.hh]) g.withHouse(a.hh, () => OK);
    return changed(g);
  },

  rerollOffers(g) {
    const next = nextSlot(g);
    if (!next) return no('cardGone');
    if (next.slot.rerolls >= metaStats(g).offerRerolls) return no('limit');
    next.slot.rerolls++;
    next.slot.offers = drawOffers(g, next.lot, next.slot.rerolls);
    return OK;
  },

  startRun(g, a) {
    const why = whyStart(g) ?? whyRun(g, a.order);
    if (why) return no(why);
    g.s.nextRuns = [];
    beginRun(g, a.order);
    return changed(g);
  },
  planRuns(g, a) {
    const why = whyPlan(g, a.orders);
    if (why) return no(why);
    g.s.nextRuns = [...a.orders];
    return changed(g);
  },
  goHome(g) {
    settleSill(g);
    const why = goHome(g);
    return why ? no(why) : changed(g);
  },

  contract(g, a) {
    const why = whyContract(g, a);
    if (why) return no(why);
    settleSill(g);
    const { moon } = g.s;
    const same = moon.contract && moon.contract.id === a.id && (moon.contract.law ?? undefined) === a.law && moon.contract.cards.join() === a.cards.join();
    if (a.instincts) useInstincts(g, [...a.instincts]);
    moon.contract = { id: a.id, cards: [...a.cards], law: a.law ?? null, tool: a.tool, instincts: [...g.s.run.instincts] };
    if (!same) { // ropes are hauled for one contract
      for (const h of g.s.households) if (h.order?.kind === 'commission') drop(g, h.id);
      openRopes(g, ropesNeeded(g));
    }
    trimWorn(g);
    return changed(g);
  },

  // ---------------------------------------------------------------- builds
  buyKey(g, a) {
    const why = whyKey(g, a.id);
    if (why) return no(why);
    buyKey(g, a.id);
    for (const h of g.s.households) applyPolicy(g, h.id); // Helpful Human and Reflex start at once
    return OK;
  },
  respec(g) {
    if (!isOpen(g, 'sy_houses') || g.s.run.packed) return no('locked');
    setTree(g, []);
    tally(g, 'respecs');
    for (const h of g.s.households) applyPolicy(g, h.id);
    return OK;
  },
  wear(g, a) {
    if (g.s.run.packed) return no('locked');
    const why = whyWear(g, a.souvenirs);
    if (why) return no(why);
    g.s.souvenirs.worn = [...a.souvenirs];
    return OK;
  },
  kit(g, a) {
    const { run, souvenirs } = g.s;
    if (!isOpen(g, 'sy_houses')) return no('locked');
    if (run.packed && run.repacks < 1) return no('limit');
    const why = whyKit(g, a.kit, kitFrameNow(g));
    if (why) return no(why);
    settleSill(g);
    if (run.packed) {
      run.repacks--;
      pack(g, a.kit);
    } else {
      setTree(g, a.kit.tree);
      souvenirs.worn = [...a.kit.souvenirs];
    }
    for (const h of g.s.households) applyPolicy(g, h.id);
    return changed(g);
  },
  lighten(g, a) {
    const why = whyLighten(g, a.souvenir);
    if (why) return no(why);
    g.s.souvenirs.lighter.push(a.souvenir);
    return OK;
  },
  sill(g, a) {
    const { s } = g;
    if (!isOpen(g, 'sy_sill')) return no('locked');
    if (a.cats.some((id) => !s.cats[id])) return no('badTarget');
    if (a.cats.some((id) => s.run.packed?.cats.includes(id))) return no('notNow');
    release(g, a.cats, () => true);
    return changed(g);
  },
  quirk(g, a) {
    const cat = g.s.cats[a.cat];
    if (!cat?.quirkChoices[0]) return no('badTarget');
    if (!cat.quirkChoices[0].includes(a.quirk)) return no('cardGone');
    cat.quirkChoices.shift();
    cat.quirks.push(a.quirk);
    own(g, a.quirk);
    tally(g, 'quirks', allCats(g).reduce((n, id) => n + g.s.cats[id]!.quirks.length, 0));
    return OK;
  },
  landmark(g, a) {
    const plot = g.s.town.plots[a.plot];
    if (!plot?.done || plot.landmark) return no('notNow');
    if (!landmarkCards(g, a.plot).includes(a.id)) return no('cardGone');
    settleSill(g);
    Object.assign(plot, { landmark: a.id, level: 1, lit: true });
    own(g, a.id);
    g.emit({ type: 'gain', t: g.s.t, what: 'landmark', id: a.id, n: 1 });
    townTallies(g);
    return OK;
  },
  raise(g, a) {
    const why = whyRaise(g, a.plot);
    if (why) return no(why);
    settleSill(g);
    g.s.town.raises--;
    g.s.town.plots[a.plot]!.level++;
    townTallies(g);
    return OK;
  },
  relight(g, a) {
    const { run, stamps, town } = g.s;
    if (run.lamps.won <= run.lamps.lit) return no('needMore');
    if (!darkThings(g.s).includes(a.id)) return no('badTarget');
    settleSill(g);
    run.lamps.lit++;
    if (isLandmark(a.id)) Object.assign(town.plots.find((p) => p.landmark === a.id)!, { lit: true, shines: true });
    else stamps[a.id]!.lit = true;
    townTallies(g);
    return changed(g);
  },
  buyStar(g, a) {
    const why = whyStar(g, a.id);
    if (why) return no(why);
    settleSill(g);
    g.s.moon.light -= STARS[a.id]!.cost;
    g.s.moon.stars.push(a.id);
    own(g, a.id);
    openBoard(g); // it may have more places now
    tally(g, 'moonStars', g.s.moon.stars.length);
    return OK;
  },
  buyDust(g) {
    const why = whyDust(g);
    if (why) return no(why);
    g.s.moon.light -= BALANCE.dust.cost;
    g.s.moon.dust++;
    return OK;
  },

  // ---------------------------------------------------------------- small things
  treat(g, a) {
    const why = whyTreat(g, a.hh);
    if (why) return no(why);
    const h = g.s.households[a.hh]!;
    g.s.treats--;
    h.treatUntil = Math.max(g.s.t, h.treatUntil) + metaStats(g).treatMinutes * 60;
    g.withHouse(a.hh, () => OK); // a Treat is a hand in the game
    g.setRate(a.hh, rateOf(g, a.hh));
    return OK;
  },
  dismissCall(g, a) {
    const { lost } = g.s.calls;
    if (!lost.includes(a.id)) return no('cardGone');
    if ([g.s.households[0]!.order, g.s.households[0]!.parked?.order].some((o) => o?.kind === 'call' && o.id === a.id)) return no('notNow'); // it is being tried
    lost.splice(lost.indexOf(a.id), 1);
    return OK;
  },
  repeatTower(g, a) {
    const h = g.s.households[a.hh];
    if (!h || !isSide(a.hh)) return no('noHouse');
    if (a.on && !g.s.autos.includes('au_tower')) return no('locked');
    h.repeatTower = a.on;
    return changed(g);
  },
  auto(g, a) {
    const { auto } = g.s;
    const { patch } = a;
    if (patch.plans && patch.plans.length > AUTOS.au_plans!.slots!) return no('limit');
    if (patch.orders && patch.orders.length > AUTOS.au_orders!.slots!) return no('limit');
    if (patch.plans?.some((p) => !sanePlan(g, p.plan))) return no('badTarget');
    Object.assign(auto, structuredCopy(patch));
    if (PLAYS.some((key) => key in patch)) for (const h of g.s.households) applyPolicy(g, h.id, true);
    return changed(g);
  },
  presence(g, a) {
    g.s.away = a.away;
    for (const { id } of g.s.households) applyPolicy(g, id);
    return OK;
  },
  nameCat(g, a) {
    const { s } = g;
    if (!s.cats[a.cat] || typeof a.name !== 'string') return no('badTarget');
    const { [a.cat]: _old, ...names } = s.catNames ?? {};
    const name = cleanName(a.name);
    if (name) names[a.cat] = name;
    if (Object.keys(names).length) s.catNames = names; // a new object each time: the page sees the change by that
    else delete s.catNames;
    return OK;
  },
  meetCats(g, a) {
    const { s } = g;
    if (a.cats.some((id) => !s.cats[id])) return no('badTarget');
    s.catsMet = [...new Set([...(s.catsMet ?? []), ...a.cats])];
    return OK;
  },
  pushMoon(g) {
    const { s } = g;
    if (s.lastPush < 0) return no('notNow');
    const cat = allCats(g).sort((x, y) => (s.seen[x] ?? 0) - (s.seen[y] ?? 0))[s.lastPush];
    if (cat) {
      s.lastPush++;
      g.emit({ type: 'moonPush', t: s.t, cat });
      return OK;
    }
    moonFalls(g);
    return changed(g);
  },
};

export function whyRaise(g: Game, plot: number): Reason | null {
  const { town } = g.s;
  const p = town.plots[plot];
  if (!isOpen(g, 'sy_levels') || town.raises < 1) return 'needMore';
  if (!p?.landmark) return 'badTarget';
  return p.level >= BALANCE.landmarkMax ? 'full' : null;
}

const snapshot = (g: Game) => [...g.s.run.slots, ...g.s.run.jobs].map((x) => [x, x.state, 'no' in x ? x.no : 0] as const);
const restore = (g: Game, list: ReturnType<typeof snapshot>): void => {
  for (const [x, state, start] of list) {
    x.state = state;
    if ('no' in x) x.no = start;
  }
  // cards drawn while trying stay drawn; places opened by the attempt are open
  for (const x of g.s.run.slots) if (!list.some(([y]) => y === x)) x.state = 'open';
};
/** The caller keeps no hold on what is saved. Settings are plain data. */
const structuredCopy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
