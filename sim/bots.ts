// Bots play the whole game through the same public API as the UI: they read views and dispatch actions, nothing else.
// Profiles: ECONOMY E-10. The clock belongs to simulate.ts, which wakes a bot whenever something has happened.
import { BALANCE, BRANCH_PAIRS, KEYS, LANDMARKS, STARS } from '../src/content/index.ts';
import type { Branch } from '../src/content/schema.ts';
import {
  metaViews, NEVER, rng, type Action, type CallId, type CatId, type Game, type House, type HouseholdId, type HouseOrder, type InstinctId, type KeyId,
  type LandmarkId, type MetaViews, type OfferView, type Plan, type Policy, type QueuedOrder, type RunOrder, type SouvenirId, type StarId,
} from '../src/engine/index.ts';
import { choose, chooseHabit, lazy, STYLES, WAYS, type Style, type Way } from './house-player.ts';
import { withCats, type Choice } from './reference.ts';

export interface Bot {
  id: string;
  /** seconds between something happening and this player's answer */
  react: number;
  /**
   * Do everything you want right now and return the game time of your next look.
   * news = something has happened since the last look; false = only time has passed.
   */
  decide(g: Game, news?: boolean): number;
  /** Before an absence: fill the queues, choose the next run, hand over to the automations you own. */
  leave?(g: Game): void;
  /** visits a day; missing = always there */
  day?: { visits: number; minutes: number };
  /** gets no achievement that is not on the way (simulate.ts): what are the others worth? */
  plain?: boolean;
  /** told about every action just before it happens */
  onAct?: ((a: Action) => void) | null;
}

export interface Profile {
  id: 'optimizer' | 'active' | 'human' | 'casual' | 'offline';
  style: Style['id'];
  day?: Bot['day'];
  /** share of the Quick Calls it answers */
  calls: number;
  /** how it takes a card from the street */
  cards: 'fast' | 'curious' | 'any';
  /** plans compared for a side household; 0 = leaves the last plan standing */
  sidePlans: number;
  /** who gets the best cats. Default: the front */
  bestCats?: 'sides';
  /** New Moon: the order in which tools are put away. Default: TASTE.tools, what is missed least goes first */
  farewells?: readonly string[];
  /** plays worse on purpose */
  way?: Way;
  /** Keys bought before all others */
  keys?: readonly KeyId[];
  /** the Keys branches it always takes; a pair that is not named stays as usual */
  branches?: readonly Branch[];
  /** what it wants before everything else, whatever the list: Instincts, landmarks, stars, souvenirs, cats */
  first?: readonly string[];
}
export const PROFILES: Record<Profile['id'], Profile> = {
  optimizer: { id: 'optimizer', style: 'optimizer', calls: 1, cards: 'fast', sidePlans: 16 },
  active: { id: 'active', style: 'active', calls: 0.7, cards: 'curious', sidePlans: 12 },
  human: { id: 'human', style: 'active', day: { visits: 5, minutes: 45 }, calls: 0.7, cards: 'curious', sidePlans: 12 },
  casual: { id: 'casual', style: 'casual', day: { visits: 3, minutes: 25 }, calls: 0.4, cards: 'any', sidePlans: 0 },
  offline: { id: 'offline', style: 'casual', day: { visits: 1, minutes: 30 }, calls: 0.4, cards: 'any', sidePlans: 0 },
};

// ---------------------------------------------------------------- tastes, best first. From the bonus audit (sim/audit.ts gain)
const TASTE = {
  souvenirs: ['sv_glass', 'sv_restless', 'sv_watched', 'sv_night', 'sv_heatwave', 'sv_library', 'sv_studio', 'sv_doors', 'sv_vacuum', 'sv_carpet', 'sv_topheavy', 'sv_clingy'],
  instincts: ['in_busy', 'in_solo', 'in_phantom', 'in_copy', 'in_onemind', 'in_quartet', 'in_heavy', 'in_avalanche', 'in_dream', 'in_dawn', 'in_keepsake', 'in_drop'],
  landmarks: ['lm_observatory', 'lm_garden', 'lm_reading', 'lm_clock', 'lm_fountain', 'lm_bakery', 'lm_fish', 'lm_station', 'lm_theatre', 'lm_post', 'lm_school', 'lm_lighthouse'],
  stars: ['ml_van', 'ml_inst', 'ml_card4', 'ml_start', 'ml_shove', 'ml_stare', 'ml_knead', 'ml_treat', 'ml_post', 'ml_offer', 'ml_nap', 'ml_quirk', 'ml_queue', 'ml_album', 'ml_tower', 'ml_fickle', 'ml_sill', 'ml_party'],
  quirks: ['qk_long', 'qk_proud', 'qk_friends', 'qk_heavy', 'qk_side', 'qk_lap', 'qk_morning', 'qk_tidy', 'qk_loud', 'qk_treat', 'qk_home', 'qk_owl'],
  relight: ['lm_observatory', 'st_pilgrim', 'st_plateau', 'lm_garden', 'lm_reading', 'st_rotation', 'st_echo', 'lm_clock', 'st_frost', 'st_ferry', 'lm_fountain', 'lm_bakery', 'lm_station', 'st_border', 'lm_fish', 'lm_theatre', 'st_quarter', 'lm_post', 'lm_school', 'lm_lighthouse'],
  /** New Moon: what is missed least goes first */
  tools: ['tl_autos', 'tl_quirks', 'tl_stamps', 'tl_landmarks', 'tl_souvenirs', 'tl_stars', 'tl_instincts', 'tl_keys'],
  /** who works in front */
  cats: ['cat_pudding', 'cat_professor', 'cat_biscuit', 'cat_olive', 'cat_noodle', 'cat_dumpling', 'cat_tank', 'cat_captain', 'cat_moonpie', 'cat_mittens', 'cat_boo', 'cat_duchess', 'cat_socks', 'cat_ditto'],
  trunk: ['key_t1', 'key_t4', 'key_t9', 'key_t2', 'key_t3', 'key_t5', 'key_t6', 'key_t10', 'key_t7', 'key_t8', 'key_t11', 'key_t12'],
};
const byTaste = <T extends string>(list: readonly T[], taste: readonly string[]): T[] => {
  const rank = (id: T) => { const i = taste.indexOf(id); return i < 0 ? taste.length : i; };
  return [...list].sort((a, b) => rank(a) - rank(b));
};
const LADDER = (Object.keys(STARS) as StarId[]).find((id) => STARS[id]!.opens === 'moon')!;

/** Plans that worked, by kind of house: a good player does not start from nothing in every loop. */
class Book {
  private readonly pages = new Map<string, Choice[]>();
  private key(h: House, shelves: number): string {
    const rules = h.spec.sources.filter((x) => !x.kit && !x.id.startsWith('mi_') && (!x.turn || h.s.loop % x.turn.of === x.turn.is)).map((x) => x.id);
    return `${rules.sort().join()} ${h.spec.reversed} ${shelves} ${h.loopSpec.posts}`;
  }
  read(h: House): Choice[] {
    return [...(this.pages.get(this.key(h, h.shelves)) ?? []), ...(this.pages.get(this.key(h, h.shelves - 1)) ?? []).slice(0, 1)];
  }
  write(h: House, c: Choice): void {
    const key = this.key(h, h.shelves);
    const same = (a: Plan, b: Plan) => a.length === b.length && a.every((p) => b.some((q) => q.cat === p.cat && q.pos === p.pos && q.posture === p.posture));
    this.pages.set(key, [c, ...(this.pages.get(key) ?? []).filter((x) => !same(x.plan, c.plan))].slice(0, 2));
  }
}

export class Player implements Bot {
  readonly id: string;
  readonly react: number;
  readonly day: Bot['day'];
  /** refused actions: a sign of a mistake here or in the engine */
  readonly refused: string[] = [];
  onAct: Bot['onAct'] = null;
  private g!: Game;
  private v!: MetaViews;
  private readonly profile: Profile;
  private readonly style: Style;
  private readonly side: Style;
  private readonly seed: number;
  private readonly book = new Book();
  private planned: string[] = [];
  private rules: Policy[] = [];
  /** since when the Topple button is lit, by household */
  private lit: number[] = [];
  private crewed = '';
  private worn = '';
  /** lost calls that were tried once more */
  private readonly retried = new Set<CallId>();
  /** its branch of every pair, on earth and in the sky */
  private readonly branches: [earth: KeyId[], sky: KeyId[]];
  private readonly taste: typeof TASTE;

  constructor(profile: Profile, seed: number) {
    this.profile = profile;
    this.seed = seed;
    const own = [profile.way, profile.branches?.join('-'), profile.first?.join('-')].filter(Boolean).join('-');
    this.id = profile.id + (own ? `:${own}` : '');
    this.style = lazy(STYLES[profile.style], profile.way);
    this.react = this.style.react;
    this.day = profile.day;
    this.side = { ...this.style, effort: { ...this.style.effort, plans: profile.sidePlans, climb: 0, rules: this.style.effort.rules.slice(0, 2) } };
    // everybody has a favourite branch of each pair; the optimizer takes the one that measured best (sim/branches.ts)
    const mine = (best: readonly [Branch, Branch]): KeyId[] => {
      const list = BRANCH_PAIRS.map((pair, i) => pair.find((b) => profile.branches?.includes(b)) ?? (profile.style === 'optimizer' ? best[i]! : pair[rng(seed, 'branch', i).int(2)]!));
      return (Object.keys(KEYS) as KeyId[]).filter((id) => list.includes(KEYS[id]!.branch as Branch));
    };
    this.branches = [mine(['hoarder', 'homebody']), mine(['hooligan', 'homebody'])];
    const { first = [] } = profile;
    this.taste = Object.fromEntries(Object.entries(TASTE).map(([k, list]) => [k, [...first.filter((id) => list.includes(id)), ...list.filter((id) => !first.includes(id))]])) as typeof TASTE;
  }
  private branch(kind: RunOrder['kind']): KeyId[] { return this.branches[Number(['eclipse', 'moon', 'finale', 'endless'].includes(kind))]!; }

  // ---------------------------------------------------------------- one look at everything
  decide(g: Game, news = true): number {
    this.bind(g);
    const { s } = g;
    if (s.away) { this.do({ type: 'presence', away: false }); news = true; }
    if (s.run.kind === 'finale') return this.finale();
    if (news) {
      this.byHand(true);
      this.choices();
      this.spend();
      this.teams();
      for (const { id } of s.households) if (id !== 3 && !g.houses[id]) this.work(id);
      this.extras();
    }
    let next = s.t + 900;
    // a decision above may have started or ended houses
    for (const { id } of s.households) if (g.houses[id]) next = Math.min(next, this.play(id));
    return next;
  }

  private bind(g: Game): void {
    if (this.g === g) return;
    this.g = g;
    this.v = metaViews(g);
    this.planned = [];
    this.rules = [];
    this.lit = [];
    this.crewed = this.worn = '';
  }

  private do(a: Action): boolean {
    this.onAct?.(a);
    const r = this.g.dispatch(a);
    if (!r.ok) this.refused.push(`${(this.g.s.t / 3600).toFixed(2)} h ${JSON.stringify(a).slice(0, 200)}: ${r.why}`);
    return r.ok;
  }
  /** Whoever is here chooses the houses; the automations that choose them work while nobody is. */
  private byHand(here: boolean): void {
    const { on } = this.g.s.auto;
    for (const id of ['au_house', 'au_move'] as const) if (this.owns(id) && (on[id] !== false) === here) this.do({ type: 'auto', patch: { on: { ...on, [id]: !here } } });
  }
  private dice(...key: (string | number)[]) { return rng(this.seed, this.profile.id, ...key); }
  private owns(id: string): boolean { return (this.g.s.autos as string[]).includes(id); }

  // ---------------------------------------------------------------- inside a house
  /** Plan, Habits, Topple. Returns when it wants to look at this house again. */
  private play(hh: HouseholdId): number {
    const { g } = this;
    const h = g.houses[hh]!;
    const front = hh === 0 || hh === 3;
    // a Dare or a call cannot always be won by waiting: there even the laziest does his best
    const style = h.spec.kind === 'dare' || h.spec.kind === 'call' ? STYLES[this.profile.style] : front ? this.style : this.side;
    h.settle(g.houseNow(hh));
    let took = false;
    while (h.s.drafts.length && !h.s.done) {
      const pick = chooseHabit(h, style, null);
      if (!pick || !this.do({ type: 'habit', hh, card: pick.card, ...(pick.drop ? { drop: pick.drop } : {}) })) this.do({ type: 'skipDraft', hh });
      took = true;
    }
    const key = `${h.spec.seed} ${h.spec.kind} ${h.s.loop} ${Object.keys(h.spec.cats).length}`;
    if ((this.planned[hh] !== key || took) && !h.s.done && !h.spec.fixedPlan) {
      this.planned[hh] = key;
      const cats = g.s.households[3] ? this.v.legalCats(hh) : null;
      const mine = cats ? withCats(h, cats) : h;
      if (style.effort.plans) {
        const c = choose(mine, style, `${h.s.loop}`, cats ? [] : this.book.read(h));
        if (c.plan.length && c.sec < Infinity) {
          this.book.write(h, c);
          this.do({ type: 'plan', hh, plan: c.plan });
        }
        this.rules[hh] = c.policy;
      } else if (!h.s.loop) { // one plan for the whole house, out of a few
        const c = choose(mine, { ...this.style, among: 4, effort: { ...this.style.effort, plans: 8 } }, 'house');
        if (c.plan.length) this.do({ type: 'plan', hh, plan: c.plan });
        this.rules[hh] = c.policy;
      }
    }
    // what is not automated yet is done by hand: buying in rounds, and the Topple after a moment
    const topple = this.owns('au_topple');
    const policy: Policy = { ...(this.rules[hh] ?? this.style.effort.rules[0]!), stockEvery: this.owns('au_stock') ? 0 : style.react, topple };
    const now = g.s.households[hh]!.policy;
    if (!now || (Object.keys(policy) as (keyof Policy)[]).some((k) => policy[k] !== now[k])) this.do({ type: 'policy', hh, policy });
    if (topple) return NEVER;
    if (h.whyTopple()) { this.lit[hh] = NaN; return g.s.t + (h.s.rec.firstTop ? style.react : 15); }
    if (Number.isNaN(this.lit[hh] ?? NaN)) this.lit[hh] = g.s.t;
    if (g.s.t - this.lit[hh]! >= style.topple) { this.lit[hh] = NaN; this.do({ type: 'topple', hh }); return g.s.t + style.react; }
    return g.s.t + style.react;
  }

  /** The last house has no automation: buying in rounds, the Topple by hand. Then everybody pushes. */
  private finale(): number {
    const { g } = this;
    if (g.s.lastPush >= 0) { this.do({ type: 'pushMoon' }); return g.s.t + 3; }
    return g.houses[0] ? this.playByHand() : g.s.t + 60;
  }
  private playByHand(): number {
    const { g } = this;
    const h = g.houses[0]!;
    h.settle(g.houseNow(0));
    while (h.s.drafts.length) {
      const pick = chooseHabit(h, this.style, null);
      if (!pick || !this.do({ type: 'habit', hh: 0, card: pick.card, ...(pick.drop ? { drop: pick.drop } : {}) })) this.do({ type: 'skipDraft', hh: 0 });
    }
    const key = `finale ${h.s.loop} ${h.s.habits.length}`;
    if (this.planned[0] !== key) {
      this.planned[0] = key;
      const c = choose(h, this.style, key, this.book.read(h));
      if (c.plan.length) { this.book.write(h, c); this.do({ type: 'plan', hh: 0, plan: c.plan }); }
      this.rules[0] = c.policy;
      this.do({ type: 'policy', hh: 0, policy: { ...c.policy, stockEvery: Math.max(3, this.style.react), topple: false } });
    }
    if (h.whyTopple()) this.lit[0] = NaN;
    else if (Number.isNaN(this.lit[0] ?? NaN)) this.lit[0] = g.s.t;
    else if (g.s.t - this.lit[0]! >= this.style.topple) { this.lit[0] = NaN; this.do({ type: 'topple', hh: 0 }); }
    return g.s.t + this.style.react;
  }

  // ---------------------------------------------------------------- what to build
  private work(hh: HouseholdId): boolean {
    const order = this.nextOrder(hh);
    if (!order || !this.do({ type: 'build', hh, order })) return false;
    return true;
  }

  /** Lots for the front, jobs and Towers for the others; in a district everybody takes what is left. */
  private nextOrder(hh: HouseholdId): HouseOrder | null {
    const { g, v } = this;
    const { run } = g.s;
    if (run.kind === 'first') return null;
    const free = (o: HouseOrder): boolean => !v.whyBuild(hh, o);
    const jobs = run.jobs.map((_, job): HouseOrder => ({ kind: 'commission', job })).filter(free);
    if (hh === 0) {
      if (free({ kind: 'phase' })) return { kind: 'phase' };
      const exam = this.exam();
      if (exam) return exam;
      if (run.kind === 'eclipse' && run.complete) return null;
      // four lamps are needed as well: help when the Moonlight is there and they are not
      const lamps = run.kind === 'eclipse' && run.moonlight >= BALANCE.moonlight.goal;
      const card = this.card(hh);
      return lamps ? jobs[0] ?? card : card ?? jobs[0] ?? null;
    }
    if (jobs[0]) return jobs[0];
    // the last lot is for the front: it would only wait while a smaller, slower crew builds it
    if (run.kind === 'district' && run.slots.filter((x) => x.state === 'open').length > 1) { const card = this.card(hh); if (card) return card; }
    // a Tower takes hours, and the next phase needs its ropes
    return run.kind !== 'moon' && free({ kind: 'tower' }) ? { kind: 'tower' } : null;
  }

  private card(hh: HouseholdId): HouseOrder | null {
    const list = this.v.offers().filter((x) => !this.v.whyBuild(hh, { kind: 'lot', offer: x.offer }));
    if (!list.length) return null;
    const { lot } = list[0]!.offer;
    const { run } = this.g.s;
    const r = this.dice('card', run.no, lot);
    if (this.profile.cards === 'any') return { kind: 'lot', offer: list[r.int(list.length)]!.offer };
    // a Key is worth about 2% of the time of a house; new traits are interesting (and pay with mastery)
    const cost = (x: OfferView): number => {
      const time = x.offer.estimate / (1 + 0.02 * x.offer.keys);
      return this.profile.cards === 'fast' ? time : time * (x.bestStars ? 1 : 0.8) * (0.85 + 0.03 * r.int(11));
    };
    const ranked = list.map((x) => ({ x, cost: cost(x) })).sort((a, b) => a.cost - b.cost);
    return { kind: 'lot', offer: ranked[0]!.x.offer };
  }

  /** The dearest exam with cards that this Eclipse has not seen. */
  private exam(): HouseOrder | null {
    const { g, v } = this;
    const { run } = g.s;
    if (run.kind !== 'eclipse' || run.complete || run.moonlight >= BALANCE.moonlight.goal || g.houses[0]) return null;
    const { exam } = v.sky();
    if (exam.why) return null;
    const r = this.dice('exam', run.no, run.slots.length);
    const cards = r.sample(exam.cards, exam.cards.length).sort((a, b) => Number(a.used) - Number(b.used));
    for (let size = exam.maxCards; size >= 2; size--) {
      const found = this.legalCards(cards.filter((c) => c.counts === 1).map((c) => c.id), size, (pick) => !v.whyBuild(0, { kind: 'designed', use: 'exam', cards: pick as never }));
      if (found) return { kind: 'designed', use: 'exam', cards: found as never };
    }
    return null;
  }
  /** The first set of this size, in the order of the list, that is allowed. */
  private legalCards(list: readonly string[], size: number, ok: (pick: string[]) => boolean): string[] | null {
    let tries = 0;
    const search = (from: number, pick: string[]): string[] | null => {
      if (pick.length === size) return tries++ < 400 && ok(pick) ? pick : null;
      for (let i = from; i < list.length && tries < 400; i++) {
        const found = search(i + 1, [...pick, list[i]!]);
        if (found) return found;
      }
      return null;
    };
    return search(0, []);
  }

  /** Dares for their automations, Quick Calls for Treats: they make the front house wait. */
  private extras(): void {
    const { g, v } = this;
    const { s } = g;
    if (s.run.kind === 'first') return;
    const order = s.households[0]!.order;
    const busy = s.households[0]!.parked || order?.kind === 'phase' || (order?.kind === 'again' && order.mode === 'oldAddress');
    if (!busy) {
      const dare = v.dares().find((d) => !d.done && !d.why);
      if (dare && this.do({ type: 'build', hh: 0, order: { kind: 'dare', id: dare.id } })) return;
    }
    const calls = v.calls();
    // lost against the clock: one more try, then away with it. A lost one comes before a new one of the same name
    const trying = [s.households[0]!.order, s.households[0]!.parked?.order].flatMap((o) => (o?.kind === 'call' ? o.id : []));
    for (const id of this.retried) if (!calls.lost.includes(id) && !trying.includes(id)) this.retried.delete(id);
    for (const id of [...calls.lost]) if (this.retried.has(id) && !trying.includes(id) && this.do({ type: 'dismissCall', id })) this.retried.delete(id);
    if (!busy && !v.calls().why) {
      const [fresh] = calls.stored;
      const again = calls.lost.find((id) => !trying.includes(id));
      // decided once per call; the others stay on the board until it is full
      const wanted = this.dice('call', s.calls.arrived - calls.stored.length).int(100) < 100 * this.profile.calls || calls.stored.length >= calls.max;
      if (again) { if (this.do({ type: 'build', hh: 0, order: { kind: 'call', id: again } })) this.retried.add(again); }
      else if (fresh && wanted) this.do({ type: 'build', hh: 0, order: { kind: 'call', id: fresh } });
    }
    if (s.treats && g.houses[0] && order?.kind !== 'phase' && s.households[0]!.treatUntil <= s.t && !v.households()[0]!.treat) this.do({ type: 'treat', hh: 0 });
  }

  // ---------------------------------------------------------------- choices that wait
  private choices(): void {
    const { g, v } = this;
    const { s } = g;
    for (let round = 0; round < 12; round++) {
      let done = false;
      for (const p of v.pending()) {
        switch (p.what) {
          case 'quirk':
            done = this.do({ type: 'quirk', cat: p.id as CatId, quirk: byTaste(s.cats[p.id as CatId]!.quirkChoices[0]!, this.taste.quirks)[0]! }) || done;
            break;
          case 'landmark':
            done = this.do({ type: 'landmark', plot: Number(p.id), id: this.landmark(Number(p.id)) }) || done;
            break;
          case 'raise': {
            const plots = v.town().filter((x) => !x.raise && x.landmark);
            const best = plots.sort((a, b) => Number(b.touching) - Number(a.touching) || this.taste.landmarks.indexOf(a.landmark!) - this.taste.landmarks.indexOf(b.landmark!))[0];
            if (best) done = this.do({ type: 'raise', plot: best.plot }) || done;
            break;
          }
          case 'relight':
            done = this.do({ type: 'relight', id: byTaste(v.sky().dark, this.taste.relight)[0]! }) || done;
            break;
          case 'lighten': {
            const heavy = v.souvenirs().list.filter((x) => x.canLighten).sort((a, b) => b.weight - a.weight || this.taste.souvenirs.indexOf(a.id) - this.taste.souvenirs.indexOf(b.id))[0];
            if (heavy) done = this.do({ type: 'lighten', souvenir: heavy.id }) || done;
            break;
          }
          case 'contract': done = this.sign() || done; break;
          case 'run': if (!v.run().next.options[0]!.why) done = this.do({ type: 'startRun', order: this.nextRun() }) || done; break;
          default: // drafts and houses are looked at every time; the bags stay as they were packed
        }
      }
      if (!done) return;
    }
  }

  private landmark(plot: number): LandmarkId {
    const town = this.v.town();
    const at = (p: number) => town[p]?.landmark;
    const next = [plot % 4 ? plot - 1 : -1, plot % 4 < 3 ? plot + 1 : -1, plot - 4, plot + 4].filter((p) => p >= 0 && p < town.length).map(at);
    const pairs = (id: LandmarkId) => Number(next.includes(LANDMARKS[id]!.favourite)) + next.filter((x) => x && LANDMARKS[x]!.favourite === id).length;
    return [...town[plot]!.choices].sort((a, b) => pairs(b) - pairs(a) || this.taste.landmarks.indexOf(a) - this.taste.landmarks.indexOf(b))[0]!;
  }

  /** The next phase: the road is fixed, its cards and the tool that stays behind are not. */
  private sign(): boolean {
    const { v } = this;
    const moon = v.moon();
    const phase = moon.phases.find((p) => !p.done);
    const tool = byTaste(moon.tools.filter((t) => !t.away).map((t) => t.id), this.profile.farewells ?? this.taste.tools)[0];
    if (!phase || !tool) return false;
    const r = this.dice('phase', phase.id);
    const laws = phase.lawChoice ? r.sample(v.sky().laws, 4).map((x) => x.id) : [undefined];
    const cards = r.sample(moon.cards, moon.cards.length);
    const quiet = this.refused.length;
    for (const law of laws) {
      const sign = (pick: string[]): boolean => this.do({ type: 'contract', id: phase.id, tool, cards: pick as never, ...(law ? { law } : {}) });
      const found = phase.cards ? this.legalCards(cards, phase.cards, sign) : sign([]) && [];
      if (found) { this.refused.length = quiet; return true; }
    }
    return false;
  }

  // ---------------------------------------------------------------- runs and kits
  private instincts(cards: readonly InstinctId[], slots: number, fits: (list: InstinctId[]) => boolean): InstinctId[] {
    const out: InstinctId[] = [];
    const taste = this.profile.cards === 'any' ? this.dice('instincts', this.g.s.runsDone).sample(cards, cards.length) : byTaste(cards, this.taste.instincts);
    for (const id of taste) if (out.length < slots && fits([...out, id])) out.push(id);
    return out;
  }

  nextRun(): RunOrder {
    const { v } = this;
    const o = v.run().next.options[0]!;
    const r = this.dice('run', o.kind, this.g.s.runsDone);
    const pick = <T>(list: readonly T[]): T => list[r.int(list.length)]!;
    const { cards, slots } = o.instincts;
    const complete = (order: (list: InstinctId[]) => RunOrder): RunOrder => order(this.instincts(cards, slots, (list) => !this.whyRun(order(list))));
    switch (o.kind) {
      case 'district': {
        const { plot } = pick(o.plots!.filter((p) => !p.why));
        const uniform = v.town()[plot]?.bylaw === 'by_uniform' || !v.town().length ? o.uniform : undefined;
        const major = uniform?.length ? pick(uniform) : undefined;
        // whether this plot wants a uniform is only known by asking
        return complete((instincts) => {
          const plain: RunOrder = { kind: 'district', plot, instincts };
          return major && this.whyRun(plain) === 'needMore' ? { ...plain, uniform: major } : plain;
        });
      }
      case 'country': {
        const back = o.customs!.find((c) => c.resume);
        const custom = back ?? pick(o.customs!.filter((c) => !c.why));
        const kit = v.kit();
        const all = byTaste(Object.keys(this.g.s.cats) as CatId[], this.taste.cats);
        const base = { souvenirs: [] as SouvenirId[], cats: all.slice(0, BALANCE.luggageCats), plan: kit.plan ?? [] };
        const order = (tree: KeyId[], souvenirs: SouvenirId[], instincts: InstinctId[]): RunOrder =>
          ({ kind: 'country', customs: [custom.id], kit: { ...base, tree, souvenirs, instincts } });
        const tree: KeyId[] = [];
        for (const id of [...this.taste.trunk, ...this.branch('country')] as KeyId[]) if (!this.whyRun(order([...tree, id], [], []))) tree.push(id);
        const souvenirs: SouvenirId[] = [];
        for (const id of byTaste(this.g.s.souvenirs.owned, this.taste.souvenirs)) if (!this.whyRun(order(tree, [...souvenirs, id], []))) souvenirs.push(id);
        return complete((instincts) => order(tree, souvenirs, instincts));
      }
      case 'eclipse': {
        const law = pick(o.laws!);
        return complete((instincts) => ({ kind: 'eclipse', law, instincts }));
      }
      case 'finale': return { kind: 'finale' };
      default: { const { kind } = o; return complete((instincts) => ({ kind, instincts }) as RunOrder); }
    }
  }
  /** whyRun also says "not yet"; here only the order itself matters. */
  private whyRun(o: RunOrder): string | null {
    const why = this.v.whyRun(o);
    return why === 'notNow' || (why === 'needMore' && !this.g.s.run.complete) ? null : why;
  }

  /** Keys, Moonlight stars, souvenirs. */
  private spend(): void {
    const { g, v } = this;
    const { s } = g;
    if (s.run.kind !== 'first') {
      for (let again = true; again;) {
        again = false;
        const { nodes, left, why } = v.keys();
        if (why || left < 1) break;
        const wish = [...new Set([...(this.profile.keys ?? []), ...this.taste.trunk.slice(0, 7), ...this.branch(s.run.kind as RunOrder['kind']), ...this.taste.trunk.slice(7)])] as KeyId[];
        const node = wish.map((id) => nodes.find((n) => n.id === id)!).find((n) => !n.owned && (!n.why || n.why === 'cost'));
        if (node && !node.why) again = this.do({ type: 'buyKey', id: node.id as KeyId });
      }
    }
    const { nodes } = v.stars();
    const last = nodes.find((n) => n.id === LADDER)!;
    if (!last.why) this.do({ type: 'buyStar', id: LADDER });
    // the Ladder comes first once it can be bought at all
    const save = last.owned || s.boons.length < 3 ? 0 : last.cost;
    for (const id of this.taste.stars as StarId[]) {
      const n = nodes.find((x) => x.id === id);
      if (!n || n.owned) continue;
      if (n.why || s.moon.light - n.cost < save) break;
      this.do({ type: 'buyStar', id });
    }
    const bag = v.souvenirs();
    const state = `${bag.capacity} ${bag.list.length} ${s.souvenirs.lighter.length} ${s.run.no}`;
    if (!bag.why && bag.list.length && state !== this.worn) {
      this.worn = state;
      let room = bag.capacity;
      const wear: SouvenirId[] = [];
      for (const id of byTaste(bag.list.map((x) => x.id), this.taste.souvenirs)) {
        const { weight } = bag.list.find((x) => x.id === id)!;
        if (weight <= room) { wear.push(id); room -= weight; }
      }
      this.do({ type: 'wear', souvenirs: wear });
    }
  }

  /** The best cats work in front, the next ones with the side households, the rest learns at the window. */
  private teams(): void {
    const { g, v } = this;
    const { s } = g;
    const sides = s.households.filter((h) => h.id === 1 || h.id === 2);
    if (!sides.length) return;
    const cats = byTaste(Object.keys(s.cats) as CatId[], this.taste.cats);
    const packed = s.run.packed?.cats ?? null;
    const state = `${cats.length} ${sides.length} ${s.run.no} ${packed?.join()}`;
    if (state === this.crewed) return;
    this.crewed = state;
    const posts = v.households()[0]!.posts;
    // Union Rules: a crew of four works in pairs
    const most = v.households()[1]!.posts + Number(s.run.bylaw === 'by_union');
    const front = Math.min(posts, cats.length - BALANCE.sidePosts);
    const rest = cats.filter((id) => (packed ? !packed.includes(id)
      : this.profile.bestCats ? cats.indexOf(id) < Math.min(most * sides.length, cats.length - 1) : cats.indexOf(id) >= front));
    const each = Math.min(most, Math.floor(rest.length / sides.length));
    // dealt like cards, so that both get something good
    sides.forEach((h, i) => {
      const crew = rest.filter((_, n) => n % sides.length === i).slice(0, each);
      if (crew.length && crew.join() !== h.crew.join()) this.do({ type: 'crew', hh: h.id, cats: crew });
    });
  }

  // ---------------------------------------------------------------- going away
  leave(g: Game): void {
    this.bind(g);
    const { v } = this;
    const { s } = g;
    if (s.run.kind !== 'finale') {
      for (const h of s.households) {
        if (h.id === 3 || s.run.kind === 'first') continue;
        const queue: QueuedOrder[] = [];
        const { queueSize } = v.households()[h.id]!;
        while (queue.length < queueSize) {
          const order = this.queued(h.id, queue);
          if (!order) break;
          const quiet = this.refused.length;
          if (!this.do({ type: 'queue', hh: h.id, orders: [...queue, order] })) { this.refused.length = quiet; break; }
          queue.push(order);
        }
      }
      if (!s.nextRuns.length && s.run.kind !== 'first') {
        const quiet = this.refused.length;
        const order = this.nextRun();
        if (order.kind !== 'finale') this.do({ type: 'planRuns', orders: [order] });
        this.refused.length = quiet; // not every run can be planned from here
      }
      this.byHand(false);
      for (const h of s.households) if (h.policy) this.do({ type: 'policy', hh: h.id, policy: null });
      const { sweepGain, packGain } = this.style.effort.rules[0]!;
      if (s.auto.policy.sweepGain !== sweepGain) this.do({ type: 'auto', patch: { policy: { ...s.auto.policy, sweepGain, packGain } } });
      this.do({ type: 'presence', away: true });
    }
    this.planned = [];
  }
  private queued(hh: HouseholdId, before: readonly QueuedOrder[]): QueuedOrder | null {
    const { g, v } = this;
    const { run } = g.s;
    const taken = (job: number) => before.some((o) => o.kind === 'commission' && o.job === job);
    const jobs = run.jobs.map((j, job) => ({ j, job })).filter(({ j, job }) => j.state === 'open' && !taken(job)).map(({ job }): HouseOrder => ({ kind: 'commission', job }));
    const cards = v.offers();
    const lot: HouseOrder[] = cards.length && !run.complete ? [this.cardFor(cards)] : [];
    const list = hh === 0 ? [...lot, ...(run.kind === 'district' ? jobs : [])] : [...jobs, ...(run.kind === 'district' ? lot : [])];
    if (list[0]) return list[0];
    return hh !== 0 && !before.length && !v.whyBuild(hh, { kind: 'tower' }) ? { kind: 'tower' } : null;
  }
  private cardFor(cards: OfferView[]): HouseOrder {
    const r = this.dice('queue', this.g.s.run.no, cards[0]!.offer.lot);
    const list = this.profile.cards === 'any' ? [cards[r.int(cards.length)]!] : [...cards].sort((a, b) => a.offer.estimate - b.offer.estimate);
    return { kind: 'lot', offer: list[0]!.offer };
  }
}

export const BOTS: Record<string, (seed: number) => Player> = Object.fromEntries(
  Object.values(PROFILES).map((p) => [p.id, (seed: number) => new Player(p, seed)]));

/**
 * A profile with a habit of its own: 'active', 'optimizer:sides' (the best cats work in the side households),
 * 'active:keys-stars-autos' (tools put away in this order, the others after them as usual), 'active:nosweep', 'active:shove', 'active:waits',
 * 'active:plain' (gets no achievement that is not on the way), 'optimizer:hoarder-wanderer' (always these Keys branches),
 * 'optimizer:in_heavy-ml_shove' (wants these Instincts, landmarks, stars, souvenirs or cats before all others).
 */
export function botOf(name: string, seed: number): Player {
  const [id, change] = name.split(':') as [Profile['id'], string?];
  const profile = PROFILES[id];
  if (!profile) throw new Error(`no bot "${name}", have: ${Object.keys(BOTS).join(', ')}`);
  if (!change) return new Player(profile, seed);
  if (change === 'sides') return new Player({ ...profile, bestCats: 'sides' }, seed);
  if (change === 'helper') return new Player({ ...profile, keys: ['key_t2', 'key_t3'] }, seed); // comfort before strength
  if ((WAYS as string[]).includes(change)) return new Player({ ...profile, way: change as Way }, seed);
  if (change === 'plain') return Object.assign(new Player(profile, seed), { plain: true });
  const parts = change.split('-');
  if (parts.every((x) => BRANCH_PAIRS.flat().includes(x as Branch))) return new Player({ ...profile, branches: parts as Branch[] }, seed);
  if (parts.every((x) => Object.values(TASTE).some((list) => list.includes(x)))) return new Player({ ...profile, first: parts }, seed);
  const first = parts.map((x) => `tl_${x}`);
  for (const tool of first) if (!TASTE.tools.includes(tool)) throw new Error(`no such tool: ${tool}`);
  return new Player({ ...profile, farewells: [...first, ...TASTE.tools.filter((x) => !first.includes(x))] }, seed);
}
