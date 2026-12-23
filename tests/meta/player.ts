// A player who uses nothing but actions and views, and content rows that make every house short. No `force`, no writes to the state.
import { CAPITALS, DARES, JOBS, PHASES, RUNS, STARS, KEYS } from '../../src/content/index.ts';
import type {
  Action, CatId, Counter, GameEvent, HouseholdId, HouseOrder, KeyId, LandmarkId, MetaViews, RunKind, RunOrder, StarId, TraitId,
} from '../../src/engine/index.ts';
import { candidatePlans, defaultRun, Game, metaViews, rng } from '../../src/engine/index.ts';
import { LONG } from '../long.ts';

/**
 * Houses of a few loops with a very strong push: for this test process only (Vitest gives every test file its own copy of the content).
 * Nothing about unlocks, counts, rewards or rules is changed.
 */
export function shortHouses(): void {
  const strong = 1e5;
  for (const rows of Object.values(RUNS)) for (const row of rows!) {
    if (row === RUNS.first![0]) continue; // house 1 is short enough, and its Topples open shelves
    row.shelves = [Math.min(row.shelves[0], 5), Math.min(row.shelves[1], 5)];
    if (row.lastShelves) row.lastShelves = 5;
    row.hard = [strong, strong];
    if (row.lastHard) row.lastHard = strong;
    row.floors = 1;
  }
  for (const def of Object.values(JOBS)) {
    def.hard = strong;
    def.floors = 1;
    if (def.shelves) def.shelves = [4, 5];
  }
  for (const def of Object.values(PHASES)) { def!.shelves = 5; delete def!.loops; }
  for (const def of Object.values(CAPITALS)) { def!.shelves = 5; delete def!.loops; }
  for (const def of Object.values(DARES)) { def!.setup.end = Math.min(def!.setup.end, def!.setup.start + 1); def!.setup.floors = 1; }
}

/** Time limit for a test or hook that plays a whole game: 2 to 7 s here, but a busy or slow machine may take many times that. */
export const WHOLE_GAME = LONG ? 900_000 : 120_000;

export interface Choices {
  /** which run next; null = the default one */
  run?: (g: Game, v: MetaViews) => RunOrder | null;
  /** Dares, calls, Towers, replays now and then */
  extras?: boolean;
  /** called after every decision */
  watch?: (g: Game) => void;
  /** a number: between the decisions somebody else presses buttons at random, sensible or not */
  chaos?: number;
  /**
   * Count the times on the cards, as the game does. This player takes the first card whatever it says, so only a test that wants the whole
   * game as it is needs them: they are three quarters of its work. Without them the slowest card is taken to be the first one.
   */
  times?: boolean;
}

/** After these the player looks at the game again. */
const WAKES: GameEvent['type'][] = ['houseEnd', 'idle', 'choice', 'gain', 'level', 'runEnd', 'seen'];

export class Player {
  readonly g: Game;
  readonly v: MetaViews;
  readonly events: GameEvent[] = [];
  /** kind and index of every run that was started, in order */
  readonly road: string[] = [];
  readonly refused: string[] = [];
  /** what appeared, and the counters at that moment */
  readonly appeared: { id: string; at: Partial<Record<Counter, number>> }[] = [];
  /** everything that was pressed, and when */
  readonly log: { t: number; a: Action }[] = [];
  private readonly choices: Choices;
  private news = 0;

  constructor(g: Game, choices: Choices = {}) {
    this.g = g;
    this.v = metaViews(g);
    this.choices = choices;
    g.onEvent = (e) => {
      this.events.push(e);
      if (WAKES.includes(e.type)) this.news++;
      if (e.type === 'seen') this.appeared.push({ id: e.id, at: { ...g.s.counters } });
      if (e.type === 'runStart') this.road.push(`${e.kind} ${e.index}`);
    };
  }

  do(a: Action): boolean {
    this.log.push({ t: this.g.s.t, a: structuredClone(a) });
    const r = this.g.dispatch(a);
    if (!r.ok) this.refused.push(`${JSON.stringify(a).slice(0, 160)}: ${r.why}`);
    return r.ok;
  }

  /** Plays until `stop`. Throws when nothing can happen any more: that is a soft-lock. */
  until(stop: (g: Game) => boolean, maxTurns = 20_000): this {
    const { g } = this;
    for (let turn = 0; turn < maxTurns; turn++) {
      if (stop(g)) return this;
      if (!g.s.away && g.s.run.kind !== 'finale') this.do({ type: 'presence', away: true });
      if (this.choices.chaos !== undefined) this.press(turn);
      const acted = this.decide();
      this.choices.watch?.(g);
      if (stop(g)) return this;
      if (g.s.households[0]!.order?.kind === 'finale') { this.byHand(); g.advance(10); continue; }
      if (g.houses.some((h) => h)) {
        const { news } = this;
        for (let i = 0; i < 400 && this.news === news; i++) g.advance(60);
        this.checkHouses();
        continue;
      }
      if (!acted) throw new Error(`soft-lock: ${this.where()}`);
    }
    throw new Error(`too slow: ${this.where()}`);
  }

  /** A loop of these short houses takes minutes. One that takes days never ends: say which house it is. */
  private checkHouses(): void {
    for (const h of this.g.houses) {
      if (!h || (this.g.houseNow(this.g.houses.indexOf(h) as HouseholdId) - h.s.loopAt) * h.spec.pace < 100 * 3600) continue;
      const { kind, seed, sources, laws } = h.spec;
      throw new Error(`stuck house: ${JSON.stringify({ kind, seed, laws, sources: sources.map((x) => x.id), loop: h.s.loop, items: h.s.items, posts: h.s.posts, policy: h.s.policy })}`);
    }
  }

  where(): string {
    const { run, households, moon, counters } = this.g.s;
    return JSON.stringify({
      run: { kind: run.kind, index: run.index, total: run.total, complete: run.complete, moonlight: run.moonlight, lamps: run.lamps, slots: run.slots.map((x) => x.state), jobs: run.jobs.map((x) => x.state) },
      orders: households.map((h) => h.order), moon: { light: moon.light, phases: moon.phases, contract: moon.contract }, pending: this.v.pending(), counters, refused: this.refused.slice(-6),
    });
  }

  /** One round of everything a player could decide now. True = something was done. */
  decide(): boolean {
    const { g, v } = this;
    const { s } = g;
    let acted = false;
    const did = (ok: boolean) => { acted ||= ok; return ok; };

    if (s.run.kind === 'finale' && s.lastPush >= 0) return this.do({ type: 'pushMoon' });
    for (const p of v.pending()) {
      if (p.what === 'quirk') did(this.do({ type: 'quirk', cat: p.id as never, quirk: s.cats[p.id as never]!.quirkChoices[0]![0]! }));
      if (p.what === 'landmark') did(this.do({ type: 'landmark', plot: Number(p.id), id: v.town()[Number(p.id)]!.choices[0] as LandmarkId }));
      if (p.what === 'raise') did(this.do({ type: 'raise', plot: v.town().find((x) => !x.raise)!.plot }));
      if (p.what === 'relight') did(this.do({ type: 'relight', id: v.sky().dark[0]! }));
      if (p.what === 'lighten') did(this.do({ type: 'lighten', souvenir: v.souvenirs().list.find((x) => x.canLighten)!.id }));
      if (p.what === 'contract') did(this.sign());
      if (p.what === 'run' && v.run().complete) did(this.nextRun());
    }
    if (s.run.kind !== 'finale') this.spend();
    for (const h of s.households) if (h.id !== 3 && !g.houses[h.id]) did(this.work(h.id));
    if (this.choices.extras) this.extras();
    return acted;
  }

  /** The last house is played with paws only: no automation works there. */
  private byHand(): void {
    const { g, v } = this;
    if (g.s.away) this.do({ type: 'presence', away: false });
    if (v.pendingDraft(0)) this.do({ type: 'habit', hh: 0, card: 0, ...(g.houses[0]!.dropNeeded ? { drop: g.houses[0]!.s.habits[0]! } : {}) });
    const top = g.houses[0]!.shelves - 1;
    this.do({ type: 'topple', hh: 0 });
    for (let goods = top; goods >= 0; goods--) this.do({ type: 'stock', hh: 0, goods, count: 'max' });
    this.do({ type: 'push', hh: 0 });
  }

  private nextRun(): boolean {
    const { g, v } = this;
    const order = this.choices.run?.(g, v) ?? defaultRun(g);
    // what Stars are for: without the Ladder there is no New Moon
    if (order.kind === 'moon') this.spend();
    return this.do({ type: 'startRun', order });
  }

  private spend(): void {
    const { g, v } = this;
    const { s } = g;
    const free = v.keys();
    if (!free.why) for (const n of free.nodes) if (!n.why && KEYS[n.id as KeyId]!.cost <= v.keys().left) this.do({ type: 'buyKey', id: n.id as KeyId });
    const ladder = (Object.keys(STARS) as StarId[]).find((id) => STARS[id]!.opens === 'moon')!;
    const saving = s.moon.stars.includes(ladder) ? 0 : STARS[ladder]!.cost;
    for (const n of v.stars().nodes) if (!n.why && (n.id === ladder || s.moon.light - n.cost >= saving)) this.do({ type: 'buyStar', id: n.id as StarId });
  }

  private work(hh: HouseholdId): boolean {
    const { g, v } = this;
    const { run } = g.s;
    const list: HouseOrder[] = [];
    const exam = v.sky().exam;
    if (hh === 0 && !exam.why) {
      const cards = exam.cards.filter((c) => c.counts === 1 && !c.used).map((c) => c.id as TraitId);
      for (let i = 0; i + 1 < cards.length && i < 6; i++) list.push({ kind: 'designed', use: 'exam', cards: [cards[i]!, cards[i + 1]!] });
    }
    const jobs: HouseOrder[] = run.jobs.map((_, job) => ({ kind: 'commission', job }));
    const lots: HouseOrder[] = v.offers().map(({ offer }) => ({ kind: 'lot', offer }));
    // a finished Eclipse is not played on
    const enough = run.complete && run.kind === 'eclipse';
    if (!enough) list.push(...(run.kind === 'eclipse' && run.lamps.won < run.jobs.length && hh === 0 && run.slots.length > 6 ? [...jobs, ...lots] : [...lots, ...jobs]));
    list.push({ kind: 'phase' });
    const order = list.find((o) => !v.whyBuild(hh, o));
    return !!order && this.do({ type: 'build', hh, order });
  }

  /** Signs the next phase of New Moon with the first cards that are allowed. */
  sign(): boolean {
    const { v } = this;
    const m = v.moon();
    const phase = m.phases.find((p) => !p.done)!;
    const tool = m.tools.find((x) => !x.away)!;
    const laws = phase.lawChoice ? v.sky().laws.map((x) => ({ law: x.id })) : [{}];
    // the first cards that are allowed: what a screen would grey out is refused by the engine, so just try
    const cards = m.cards;
    for (const law of laws) {
      for (let i = 0; i < cards.length; i++) for (let k = i + 1; k <= cards.length; k++) for (let l = k + 1; l <= cards.length + 1; l++) {
        const pick = [cards[i]!, cards[k]!, cards[l]!].slice(0, phase.cards);
        if (pick.length < phase.cards || pick.some((x) => !x)) continue;
        if (this.do({ type: 'contract', id: phase.id, tool: tool.id, cards: pick, ...law })) return true;
      }
    }
    return false;
  }

  /** A few random buttons. What is not allowed is refused; what is allowed must never end the game. */
  private press(turn: number): void {
    const { g, v } = this;
    const { s } = g;
    const r = rng('chaos', this.choices.chaos!, turn);
    const one = <T>(list: readonly T[]): T => list[r.int(list.length)]!;
    const cats = Object.keys(s.cats) as CatId[];
    const hh = r.int(s.households.length + 1) as HouseholdId;
    const lots = s.history.map((x) => x.id);
    const orders = (): HouseOrder[] => [
      ...v.offers().map(({ offer }) => ({ kind: 'lot' as const, offer })), ...s.run.jobs.map((_, job) => ({ kind: 'commission' as const, job })),
      { kind: 'tower' }, { kind: 'phase' }, { kind: 'finale' }, ...v.dares().map(({ id }) => ({ kind: 'dare' as const, id })),
      ...(lots.length ? (['rematch', 'stroll', 'oldAddress'] as const).map((mode) => ({ kind: 'again' as const, mode, lot: one(lots) })) : []),
      { kind: 'designed', use: one(['commission', 'corner', 'exam'] as const), cards: r.sample(Object.keys(s.majors) as TraitId[], 1 + r.int(3)) },
      { kind: 'free', seed: r.int(100), address: 1 + r.int(50) },
    ];
    const buttons: (() => Action)[] = [
      () => ({ type: 'leave', hh }),
      () => ({ type: 'leave', hh }),
      () => ({ type: 'respec' }),
      () => ({ type: 'rerollOffers' }),
      () => ({ type: 'goHome' }),
      () => ({ type: 'crew', hh, cats: r.sample(cats, r.int(5)) }),
      () => ({ type: 'sill', cats: r.sample(cats, r.int(cats.length + 1)) }),
      () => ({ type: 'wear', souvenirs: r.sample(s.souvenirs.owned, r.int(4)) }),
      () => ({ type: 'queue', hh, orders: r.sample(orders(), r.int(4)) }),
      () => ({ type: 'build', hh, order: one(orders()) }),
      () => ({ type: 'build', hh, order: one(orders()) }),
      () => ({ type: 'planRuns', orders: r.int(2) ? [defaultRun(g)] : [] }),
      () => ({ type: 'startRun', order: defaultRun(g) }),
      () => ({ type: 'kit', kit: v.kit() }),
      () => ({ type: 'treat', hh }),
      () => ({ type: 'buyDust' }),
      () => ({ type: 'pushMoon' }),
      () => ({ type: 'repeatTower', hh, on: r.int(2) > 0 }),
      () => ({ type: 'plan', hh, plan: g.houses[hh] ? one([...candidatePlans(g.houses[hh]!, 6), []]) : [] }),
      () => ({ type: 'unplace', hh, cat: one(cats) }),
      () => ({ type: 'auto', patch: { on: Object.fromEntries(s.autos.map((id) => [id, r.int(3) > 0])) } }),
      () => ({ type: 'auto', patch: { autopilot: { on: r.int(2) > 0, hh: hh === 3 ? 0 : hh, lots: lots.length ? r.sample(lots, 2) : [] } } }),
      () => ({ type: 'habit', hh, card: r.int(4) }),
      () => ({ type: 'dash', hh }),
      () => ({ type: 'topple', hh }),
    ];
    if (r.int(3) === 0) { this.quietly(one(buttons)()); this.quietly(one(buttons)()); }
  }
  /** Refusals are expected here. */
  private quietly(a: Action): void {
    const n = this.refused.length;
    this.do(a);
    this.refused.length = n;
  }

  private extras(): void {
    const { g, v } = this;
    const { s } = g;
    if (g.houses[0]) {
      const dare = v.dares().find((d) => !d.done && !d.why);
      if (dare && s.run.slots.length > 1) this.do({ type: 'build', hh: 0, order: { kind: 'dare', id: dare.id } });
      const calls = v.calls();
      if (!calls.why && calls.stored[0]) this.do({ type: 'build', hh: 0, order: { kind: 'call', id: calls.stored[0] } });
    }
    for (const hh of [1, 2] as const) if (s.households[hh] && !g.houses[hh] && !v.whyBuild(hh, { kind: 'tower' })) this.do({ type: 'build', hh, order: { kind: 'tower' } });
    if (s.treats && g.houses[0] && !v.households()[0]!.treat) this.do({ type: 'treat', hh: 0 });
  }
}

export function play(seed: number, choices: Choices = {}): Player {
  const g = Game.create(seed);
  g.hurry = !choices.times && !LONG;
  return new Player(g, choices);
}
export const kindIs = (...kinds: RunKind[]) => (g: Game): boolean => kinds.includes(g.s.run.kind);
