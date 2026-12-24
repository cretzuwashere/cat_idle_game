// Read models of the outer game: everything the screens show, computed on call from the state. Nothing here changes anything.
import {
  ACHIEVEMENTS, BALANCE, BYLAWS, CATS, CUSTOMS, DARES, KEYS, LAWS, PHASES, SCENES, SOUVENIRS, STARS, SYSTEMS, TOOLS, TRAITS,
} from '../../content/index.ts';
import type { Game } from '../game.ts';
import { cloneHouseState, House } from '../house/house.ts';
import { candidatePlans } from '../house/plans.ts';
import { estimateLoop } from '../house/view.ts';
import type {
  Counter, Goal, HouseholdId, HouseholdView, HouseOrder, MetaViews, NodeView, Offer, OfferView, PendingChoice, RunOption, RunView, SkyView,
} from '../meta-types.ts';
import type {
  AchievementId, BylawId, CapitalId, CardId, CatId, CustomId, DareId, HouseSpec, KeyId, LawId, Plan, PhaseId, Reason, SceneId, SouvenirId, StarId,
  SystemId, ToolId, TraitId,
} from '../types.ts';
import { moonInstincts, whyRaise, whyTreat } from './actions.ts';
import { eraOf, isOpen, isSide, rowNow } from './base.ts';
import { allCats, legalCats, restOf } from './cats.ts';
import { parOf } from './finish.ts';
import { landmarkCards } from './generate.ts';
import {
  capacity, darkThings, extraParts, fullPages, keysLeft, kitNow, landmarkPower, metaStats, PLOTS, postcardId, reputation, spareKeys, touches, weightOf,
  weightWorn, whyDust, whyKey, whyKit, whyLighten, whyStar,
} from './kit.ts';
import { doneLots, lastLot, nextSlot, phaseCards, queueSize, resultOf, ropesNeeded, whyBuild } from './lots.ts';
import { clash, seenMajors } from './mix.ts';
import { kitFrame, kitFrameNow, lampsNeeded, nextKind, uniformPlot, whyCustom, whyPlot, whyRun, whyStart } from './runs.ts';
import { Estimate, isCounted, isTimed, misfitOf, slowestOf, withoutSweeps } from './estimates.ts';
import { nextNo, offerRecipe, specOf, withoutKit } from './spec.ts';
import { count, nextUnlock } from './unlocks.ts';

const keysOf = <T extends string>(table: Partial<Record<T, unknown>>): T[] => Object.keys(table) as T[];

// ---------------------------------------------------------------- the street
function offers(g: Game, peek = false): OfferView[] {
  const next = nextSlot(g);
  if (!next) return [];
  const { run, majors } = g.s;
  const ready = !peek || next.slot.offers.every(isCounted);
  const slowest = ready ? slowestOf(next.slot.offers) : null;
  return next.slot.offers.map((card) => {
    const offer = ready ? card : uncounted(card);
    const order: HouseOrder = { kind: 'lot', offer };
    return {
      offer, address: run.firstAddress + nextNo(run) - 1, recipe: offerRecipe(g, offer),
      bestStars: Math.min(...offer.majors.map((id) => majors[id]?.stars[eraOf(run.kind)] ?? 0)),
      par: parOf(specOf(g, 0, order)!) ?? 0, slowest: card === slowest, timed: ready || isTimed(card), ready, why: whyBuild(g, 0, order),
    };
  });
}

/** The card without the two numbers that are not known yet. Its order is as good as any: the engine looks the card up by its seed. */
const uncounted = (o: Offer): Offer => {
  const { lot, card, kind, seed, majors, turns, minors, pips, name } = o;
  return { lot, card, kind, seed, majors, turns, minors, pips, name, estimate: isTimed(o) ? o.estimate : 0, keys: 0 };
};

/** What the next run may be. Runs chosen in advance are taken as done. */
function options(g: Game): RunOption[] {
  const planned = g.s.nextRuns;
  const kind = nextKind(g, planned);
  const f = kitFrame(g, kind, planned);
  const option: RunOption = { kind, why: planned.length ? null : whyStart(g), instincts: { cards: [...f.cards], slots: f.slots } };
  if (kind === 'district') {
    option.plots = Array.from({ length: PLOTS }, (_, plot) => ({ plot, why: whyPlot(g, plot, planned) }));
    if (option.plots.some((p) => !p.why && uniformPlot(g, p.plot))) option.uniform = seenMajors(g);
  }
  if (kind === 'country') {
    option.customs = keysOf<CustomId>(CUSTOMS).map((id) => ({ id, why: whyCustom(g, id, planned), resume: g.s.trips.some((t) => t.customs.includes(id)) }));
    option.ticket = isOpen(g, 'sy_ticket');
  }
  if (kind === 'eclipse') option.laws = keysOf<LawId>(LAWS).filter((law) => whyRun(g, { kind, law, instincts: [] }, planned) !== 'taken');
  if (kind === 'moon' && !option.why) option.why = whyRun(g, { kind, instincts: [] }, planned);
  if (kind === 'endless') {
    option.bylaws = keysOf<BylawId>(BYLAWS);
    option.customs = keysOf<CustomId>(CUSTOMS).map((id) => ({ id, why: null, resume: false }));
    option.laws = keysOf<LawId>(LAWS);
  }
  return [option];
}

function runView(g: Game): RunView {
  const { s } = g;
  const { run } = s;
  const current = nextSlot(g)?.lot;
  const lots: RunView['lots'] = run.slots.map((slot, i) => {
    const result = slot.result === null ? undefined : resultOf(g, slot.result);
    return {
      stars: result?.stars ?? 0, address: run.firstAddress + (slot.no || i + 1) - 1, done: slot.state === 'done',
      current: i === current || slot.state === 'building', queued: slot.state === 'queued', name: result?.name ?? null, corner: slot.offers[0]?.kind !== 'lot',
    };
  });
  const total = run.kind === 'moon' || run.kind === 'first' ? 0 : run.total ?? 0;
  const special = !!rowNow(g).lastShelves || run.kind === 'country';
  for (let i = lots.length; i < total; i++) {
    lots.push({ stars: 0, address: run.firstAddress + i, done: false, current: false, name: null, corner: special && i === total - 1 });
  }
  const eclipse = run.kind === 'eclipse';
  const oldLot = run.oldAddress === 'open' ? lastLot(g) : undefined;
  const builds = (order: HouseOrder | null, job: number) =>
    (order?.kind === 'commission' || (order?.kind === 'designed' && order.use === 'commission')) && order.job === job;
  return {
    kind: run.kind, index: run.index, complete: run.complete, lots, total: run.total,
    jobs: run.jobs.map((job, i) => ({ job: i, major: job.major, state: job.state, hh: s.households.find((h) => builds(h.order, i))?.id ?? null })),
    commissions: { done: run.jobs.filter((x) => x.state === 'done').length, need: run.jobs.length },
    moonlight: eclipse ? { have: run.moonlight, need: run.moonlightGoal } : null,
    lamps: eclipse ? { lit: run.lamps.lit, need: lampsNeeded(g) } : null,
    oldAddress: oldLot ? { lot: oldLot, why: whyBuild(g, 0, { kind: 'again', mode: 'oldAddress', lot: oldLot.id }) } : null,
    next: { options: options(g), why: whyStart(g), planned: s.nextRuns, ahead: metaStats(g).runsAhead },
  };
}

// ---------------------------------------------------------------- people
function households(g: Game): HouseholdView[] {
  const guests = g.s.run.bylaw ? BYLAWS[g.s.run.bylaw]!.posts ?? 0 : 0;
  return g.s.households.map((h) => {
    const house = g.houses[h.id];
    const rest = house && restOf(house);
    return {
      id: h.id, building: house?.spec.kind ?? null, order: h.order, parked: h.parked?.order ?? null, queue: h.queue, queueSize: queueSize(g),
      treatLeft: Math.max(0, h.treatUntil - g.s.t), treat: whyTreat(g, h.id),
      posts: isSide(h.id) ? BALANCE.sidePosts + guests : house?.loopSpec.posts ?? metaStats(g).posts + guests,
      ...(rest ? { rest } : {}),
    };
  });
}

function where(g: Game, id: CatId): 'front' | 'side1' | 'side2' | 'sill' | 'free' {
  const { households: list, sill } = g.s;
  if (list[1]?.crew.includes(id)) return 'side1';
  if (list[2]?.crew.includes(id)) return 'side2';
  if (sill.includes(id)) return 'sill';
  return [0, 3].some((hh) => [...(list[hh]?.plan ?? []), ...(list[hh]?.house?.plan ?? [])].some((p) => p.cat === id)) ? 'front' : 'free';
}

/** A copy of the running house at the present moment, with only the cats that may stand there. */
export function askable(g: Game, hh: HouseholdId): House | null {
  const house = g.houses[hh];
  if (!house || house.s.done) return null;
  const state = cloneHouseState(house.s);
  if (house.spec.kind !== 'first' && house.spec.kind !== 'free') {
    const legal: string[] = legalCats(g, hh);
    state.spec = { ...state.spec, cats: Object.fromEntries(Object.entries(state.spec.cats).filter(([id]) => legal.includes(id))) };
  }
  const copy = new House(state, true);
  copy.settle(g.houseNow(hh));
  return copy;
}

/** The two houses of a strength line that are being counted, by the finished house they belong to. */
const counting = new WeakMap<object, { about: string; pair: Estimate[] }>();
function strength(g: Game, hh: HouseholdId, more = () => true): { without: number; you: number } | null | undefined {
  const running = g.houses[hh];
  const last = running ? { spec: running.spec, habits: running.s.habits, plan: running.s.plan, sec: 0 } : g.ended[hh];
  if (!last || last.spec.kind === 'first') return null;
  const count = (spec: HouseSpec) => new Estimate(spec, last.plan, last.habits, 4_000_000);
  const about = JSON.stringify([last.habits, last.plan]);
  let known = counting.get(running ?? last);
  if (known?.about !== about) counting.set(running ?? last, known = { about, pair: [count(last.spec), count(withoutKit(last.spec))] });
  const { pair } = known;
  for (const x of pair) for (; !x.done; x.next()) if (!more()) return undefined;
  const [you, without] = pair.map((x) => x.finish()) as [number, number];
  return last.sec ? { without: (last.sec * without) / you, you: last.sec } : { without, you };
}

// ---------------------------------------------------------------- what waits, what comes
export function pending(g: Game): PendingChoice[] {
  const { s } = g;
  const out: PendingChoice[] = [];
  for (const h of s.households) if (h.house?.drafts.length) out.push({ what: 'draft', hh: h.id });
  for (const id of allCats(g)) if (s.cats[id]!.quirkChoices.length) out.push({ what: 'quirk', id });
  s.town.plots.forEach((p, i) => { if (p.done && !p.landmark) out.push({ what: 'landmark', id: String(i) }); });
  if (s.town.plots.some((_, i) => !whyRaise(g, i))) out.push({ what: 'raise' });
  if (s.run.lamps.won > s.run.lamps.lit && darkThings(s).length) out.push({ what: 'relight' });
  if (s.souvenirs.owned.some((id) => !whyLighten(g, id))) out.push({ what: 'lighten' });
  if (s.run.kind === 'moon' && !s.run.complete && !s.moon.contract && s.moon.phases.length < keysOf(PHASES).length) out.push({ what: 'contract' });
  if (s.run.repacks > 0 && s.run.packed) out.push({ what: 'repack' });
  if (!whyStart(g) && !s.nextRuns.length) out.push({ what: 'run' });
  for (const h of s.households) if (h.id !== 3 && !h.house && hasWork(g, h.id)) out.push({ what: 'house', hh: h.id });
  return out;
}
function hasWork(g: Game, hh: HouseholdId): boolean {
  const card = nextSlot(g)?.slot.offers[0];
  const orders: HouseOrder[] = [
    ...(card ? [{ kind: 'lot', offer: card } as const] : []), ...g.s.run.jobs.map((_, job) => ({ kind: 'commission', job }) as const), { kind: 'phase' },
  ];
  return orders.some((o) => !whyBuild(g, hh, o));
}

const COUNTED: Counter[] = ['T', 'H', 'L', 'D', 'V', 'C', 'W', 'G', 'K', 'E', 'M', 'P'];
/** So close must an unlock be before it is a goal. */
const NEAR = 3;
function goals(g: Game): Goal[] {
  const { s } = g;
  const { run, calls } = s;
  const out: Goal[] = [];
  if (run.kind === 'first') {
    const x = nextUnlock(g, 'X');
    if (x) out.push({ id: x[1], have: s.t / 60, need: x[0], eta: Math.max(0, x[0] * 60 - s.t) });
  }
  if (run.total && run.slots.length && !run.complete) {
    out.push({ id: 'run', have: doneLots(run) + run.jobs.filter((x) => x.state === 'done').length, need: run.total + run.jobs.length, eta: null });
  }
  if (run.kind === 'eclipse' && !run.complete) {
    out.push({ id: 'moonlight', have: run.moonlight, need: run.moonlightGoal, eta: null }, { id: 'lamps', have: run.lamps.lit, need: lampsNeeded(g), eta: null });
  }
  for (const counter of COUNTED) {
    const next = nextUnlock(g, counter);
    // only counters that already move: nobody hears of an Eclipse in the first street
    if (next && counter in s.counters && next[0] - count(g, counter) <= NEAR) out.push({ id: next[1], have: count(g, counter), need: next[0], eta: null });
  }
  if (calls.nextAt && isOpen(g, 'sy_calls')) out.push({ id: 'call', have: calls.stored.length, need: metaStats(g).callStore, eta: Math.max(0, calls.nextAt - s.t) });
  return out.sort((a, b) => b.have / b.need - a.have / a.need);
}

// ---------------------------------------------------------------- the sky
function sky(g: Game): SkyView {
  const { s } = g;
  const { run } = s;
  const lots = rowNow(g).lots;
  const allowed = (id: string) => !run.law || (id !== run.law && !clash(id, run.law));
  const owned = (law: LawId) => s.boons.includes(LAWS[law]!.boon);
  const cards: CardId[] = [
    ...seenMajors(g).filter((id) => s.majors[id]?.mastered && allowed(id)),
    ...(isOpen(g, 'sy_lawcards') ? keysOf<LawId>(LAWS).filter((id) => owned(id) && allowed(id)) : []),
  ];
  const ready: Reason | null = !isOpen(g, 'sy_exams') ? 'locked' : run.kind !== 'eclipse' || s.households[0]!.parked ? 'notNow'
    : doneLots(run) < lots || (nextSlot(g)?.lot ?? 0) < lots ? 'order' : null;
  return {
    laws: keysOf<LawId>(LAWS).map((id) => ({ id, boon: LAWS[id]!.boon, state: owned(id) ? 'done' : run.law === id && run.kind === 'eclipse' ? 'now' : 'open' })),
    dark: darkThings(s), lamps: Math.max(0, run.lamps.won - run.lamps.lit),
    exam: { why: ready, maxCards: metaStats(g).examCards, cards: cards.map((id) => ({ id, used: run.cardsUsed.includes(id), counts: id in LAWS ? 2 : 1 })) },
    log: keysOf<TraitId>(TRAITS).flatMap((major) => keysOf<LawId>(LAWS).map((law) => ({
      major, law, filled: clash(major, law) ? null : !!s.majors[major]?.underLaw.includes(law), stars: s.majors[major]?.lawStars[law] ?? 0,
    }))),
    dust: { bought: s.moon.dust, max: BALANCE.dust.max, cost: BALANCE.dust.cost, why: whyDust(g) },
  };
}

const nodes = <T extends KeyId | StarId>(table: Partial<Record<T, { cost: number }>>, owned: readonly string[], why: (id: T) => Reason | null): NodeView[] =>
  keysOf<T>(table).map((id) => ({ id, cost: table[id]!.cost, owned: owned.includes(id), why: why(id) }));

// ---------------------------------------------------------------- all of it
export function metaViews(g: Game): MetaViews {
  const { s } = g;
  return {
    goals: () => goals(g),
    offers: (peek) => offers(g, peek),
    run: () => runView(g),
    keys: () => ({
      left: keysLeft(s), ring: s.run.keys, spare: spareKeys(s), nodes: nodes<KeyId>(KEYS, s.run.tree, (id) => whyKey(g, id)), why: s.run.packed ? 'locked' : null,
    }),
    stars: () => ({ light: s.moon.light, nodes: nodes<StarId>(STARS, s.moon.stars, (id) => whyStar(g, id)) }),
    souvenirs: () => ({
      capacity: capacity(g), used: weightWorn(s), pages: Math.max(0, fullPages(s) - s.souvenirs.lighter.length), why: s.run.packed ? 'locked' : null,
      list: s.souvenirs.owned.map((id: SouvenirId) => ({
        id, weight: weightOf(s, id), worn: s.souvenirs.worn.includes(id), lighter: s.souvenirs.lighter.includes(id),
        canLighten: SOUVENIRS[id]!.weight > 1 && !whyLighten(g, id),
      })),
    }),
    cats: () => allCats(g).map((id) => {
      const { level, hours, quirks, quirkChoices } = s.cats[id]!;
      const learned = s.sill.includes(id) ? ((s.t - s.sillAt) / 3600) * metaStats(g).sillSpeed : 0;
      return { id, level, hours: hours + learned, nextLevelHours: BALANCE.catLevelHours[level] ?? null, where: where(g, id), quirks, choices: quirkChoices[0] ?? null };
    }),
    households: () => households(g),
    town: () => s.town.plots.map((p, plot) => ({
      ...p, plot, current: s.run.plot === plot && !p.done, why: nextKind(g) === 'district' ? whyPlot(g, plot) : p.done ? 'taken' : 'finished',
      choices: landmarkCards(g, plot), touching: touches(s, plot) || p.shines, power: landmarkPower(s, plot), raise: whyRaise(g, plot),
    })),
    tour: () => keysOf<CustomId>(CUSTOMS).map((id, row) => {
      const { stamp, habit, capital } = CUSTOMS[id]!;
      const state = stamp in s.stamps ? 'done' : s.run.kind === 'country' && s.run.customs.includes(id) ? 'here'
        : s.trips.some((t) => t.customs.includes(id)) ? 'left' : isOpen(g, 'sy_town') && nextKind(g) === 'country' && !whyCustom(g, id) ? 'open' : 'closed';
      const postcards = Array.from({ length: BALANCE.postcardsPerPage }, (_, i) => postcardId(row, i)).filter((x) => s.album.includes(x)).length;
      return { id, capital: capital as CapitalId, stamp, habit, state, postcards };
    }),
    sky: () => sky(g),
    moon: () => ({
      phases: keysOf<PhaseId>(PHASES).map((id) => ({ id, done: s.moon.phases.includes(id), cards: PHASES[id]!.cards, lawChoice: !!PHASES[id]!.laws?.includes('choice') })),
      tools: keysOf<ToolId>(TOOLS).map((id) => ({ id, away: s.moon.toolsAway.includes(id) })),
      contract: s.moon.contract, cards: phaseCards(g),
      ...(s.run.kind === 'moon' ? { instincts: { cards: moonInstincts(g), slots: metaStats(g).instinctSlots } } : {}),
      ropes: s.run.kind === 'moon' ? { done: s.run.jobs.filter((x) => x.state === 'done').length, need: s.run.jobs.length || ropesNeeded(g) } : { done: 0, need: 0 },
      why: whyBuild(g, 0, { kind: 'phase' }),
      finale: nextKind(g) === 'finale' ? whyStart(g) : s.run.kind === 'finale' ? 'notNow' : 'locked',
    }),
    dares: () => keysOf<DareId>(DARES).filter((id) => id in s.seen).map((id) => ({ id, done: s.dares.includes(id), why: whyBuild(g, 0, { kind: 'dare', id }) })),
    calls() {
      const { stored, lost, nextAt } = s.calls;
      const id = stored[0] ?? lost[0];
      return {
        stored, lost, max: metaStats(g).callStore, nextIn: nextAt ? Math.max(0, nextAt - s.t) : null, treats: s.treats,
        why: id ? whyBuild(g, 0, { kind: 'call', id }) : 'needMore',
      };
    },
    replays: () => s.history.filter((lot) => lot.kind !== 'phase').map((lot) => ({
      lot, rematch: whyBuild(g, 0, { kind: 'again', mode: 'rematch', lot: lot.id }), stroll: whyBuild(g, 0, { kind: 'again', mode: 'stroll', lot: lot.id }),
    })),
    achievements: () => keysOf<AchievementId>(ACHIEVEMENTS).map((id) => {
      const { need: [key, need], hidden } = ACHIEVEMENTS[id]!;
      const have = Math.min(need, s.tally[key] ?? 0);
      const done = s.achievements.includes(id);
      return { id, have, need, done, hidden: !!hidden && !done && have * 2 < need };
    }),
    pending: () => pending(g),
    extra: () => extraParts(g).map(({ id, value }) => ({ id, value })),
    reputation: () => reputation(g),
    offlineCredit: () => metaStats(g).offlineCredit,
    estimatePlan(hh, plan) {
      const house = askable(g, hh);
      if (!house) return null;
      const { sec, finished } = estimateLoop(house, plan, house.s.at, undefined, 100_000 * house.spec.pace);
      return finished ? sec : null;
    },
    withoutSweeps(offer, more = () => true) {
      const card = g.s.run.slots[offer.lot]?.offers.find((o) => o.seed === offer.seed);
      return card ? withoutSweeps(card, specOf(g, 0, { kind: 'lot', offer: card })!, more) : undefined;
    },
    misfit(offer, more = () => true) {
      const card = g.s.run.slots[offer.lot]?.offers.find((o) => o.seed === offer.seed);
      return card ? misfitOf(card, specOf(g, 0, { kind: 'lot', offer: card })!, s.households[0]!.plan, more) : null;
    },
    strength: (hh, more) => strength(g, hh, more),
    advice(hh) {
      const house = askable(g, hh);
      if (!house || !('ba_advice' in s.seen)) return [];
      const rest = restOf(house); // the Professor thinks of the next loop, too
      if (rest && rest.most < house.seats) {
        const { spec, loop } = house.s;
        house.s.spec = { ...spec, loops: spec.loops.map((l, i) => (i === loop ? { ...l, posts: Math.min(l.posts, rest.most) } : l)) };
        house.arrange();
      }
      return candidatePlans(house).slice(0, 24)
        .map((plan): { plan: Plan; sec: number; finished: boolean } => ({ plan, ...estimateLoop(house, plan, house.s.at, undefined, 20_000 * house.spec.pace) }))
        .filter((x) => x.finished).sort((a, b) => a.sec - b.sec).slice(0, 3).map(({ plan, sec }) => ({ plan, sec }));
    },
    kit: () => kitNow(g),
    whyKit: (kit, order) => whyKit(g, kit, order ? kitFrame(g, order.kind) : kitFrameNow(g)),
    whyBuild: (hh, order) => whyBuild(g, hh, order),
    whyRun: (order) => whyStart(g) ?? whyRun(g, order),
    legalCats(hh) {
      const spec = g.houses[hh]?.spec;
      return spec?.kind === 'first' || spec?.kind === 'free' ? keysOf<CatId>(CATS).filter((id) => spec.cats[id] && (spec.kind === 'free' || s.cats[id])) : legalCats(g, hh);
    },
    pendingDraft: (hh) => s.households[hh]?.house?.drafts[0] ?? null,
    systems: () => keysOf<SystemId>(SYSTEMS).filter((id) => id in s.seen),
    scene: () => keysOf<SceneId>(SCENES).filter((id) => id in s.seen).at(-1) ?? keysOf<SceneId>(SCENES)[0]!,
  };
}
