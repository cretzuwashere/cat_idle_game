// One running house: exact, event driven, no clock of its own. See ARCHITECTURE 4 and 5.
//
// `s` is the saved state. Everything else on the class is derived from it by refresh() and never saved, so a house
// rebuilt from its state behaves identically. Amounts are read with cashAt / zoomAt; only settle() writes them.
import { BALANCE, HABITS, SHELVES, SOURCES } from '../../content/index.ts';
import { rng } from '../rng.ts';
import { BASE_CAT, BASE_STATS, NEVER, buildSheet, type ModUse } from '../sheet.ts';
import type {
  CatId, CatSheet, Draft, Factor, HabitId, HouseEvent, HouseSpec, HouseState, HouseTime, LoopRecord, LoopSpec, Placement, Plan, Policy,
  PostState, PostureId, Reason, Result, Rule, RuleName, RuleState, RuleUse, SourceId, Stats, SweepHow,
} from '../types.ts';
import { nextMove, type Move } from './automation.ts';
import { familiarHabits, usefulHabits } from './needs.ts';
import { skill } from './plans.ts';
import { POSTURES } from './postures.ts';
import { RULES } from './rules.ts';

const OK: Result = { ok: true };
const no = (why: Reason): Result => ({ ok: false, why });

export class EngineError extends Error {}

/** Nothing plays by itself. */
export const MANUAL: Policy = {
  stock: false, stockEvery: 0, saveForTop: 0, top: false, topple: false, sweep: false, sweepGain: 1.4, keepZoom: 0,
  onlyWhenFull: false, onlyFree: false, dash: false,
};

/**
 * A house that nobody finishes keeps leaning and stacking. These bounds keep its numbers finite (ECONOMY E-14.13).
 * The Lean goes far enough to end any loop: 2^600 is more than a goal can cost.
 */
const LEAN_MAX = 600;
/** Savings that miss a price only by rounding are enough, see pays(). */
const PAID = 1 - 1e-12;
const INCOME_MAX = 1e200;
const RUBBLE_MAX = 1e150;
/** GDD 17, plan not allowed: what a cat does instead. */
const INSTEAD: PostureId[] = ['shove', 'knead', 'stare', 'nap'];

type HookName = keyof Rule;

export class House {
  readonly s: HouseState;
  /** Set by the owner of the house; forks have none, so lookahead is silent. */
  emit: ((e: HouseEvent) => void) | null = null;

  // ---- derived, see refresh()
  st!: Stats;
  uses: ModUse<Stats>[] = [];
  rules: RuleUse[] = [];
  shelves = 0;
  top = 0; // goods on the goal shelf
  goodsAt: number[] = [];
  placeOf: number[] = [];
  /** per house second, 0 while pushing is stopped */
  income = 0;
  /** the same without stops, for decisions */
  gross = 0;
  charge = 0;
  cashCap = Infinity;
  /** house time of the next event; anything between now and then is a straight line */
  next: HouseTime = 0;
  move: Move | null = null;
  /** effects of the cats in s.posts, in that order */
  effects: number[] = [];
  /** posts that can be filled in this loop */
  seats = 0;
  private zoomGoal = 0;
  private zoomGoalAt: HouseTime = NEVER;
  private hooks: { [K in HookName]?: RuleUse[] } = {};

  /** Takes any saved house: fields added since it was saved start at "nothing has happened". known = made by this version. */
  constructor(state: HouseState, known = false) {
    this.s = state;
    if (!known) complete(state);
    this.compile();
    this.adopt();
    this.refresh();
  }

  static start(spec: HouseSpec, policy: Policy = MANUAL): House {
    const s = blankState(spec, policy);
    const h = new House(s, true);
    s.zoom = spec.startZoom === 'full' ? h.st.zoomBank : spec.startZoom;
    for (let i = 0; i < spec.drafts.atStart; i++) h.addDraft(0, i === 0 ? spec.drafts.firstCards : 0);
    if (spec.fixedPlan) s.plan = spec.fixedPlan.map(placement);
    h.startLoop();
    h.refresh();
    return h;
  }

  /** An independent copy for lookahead. The frozen spec is shared. */
  fork(): House {
    return new House(cloneHouseState(this.s), true);
  }

  get spec(): HouseSpec { return this.s.spec; }
  get loopSpec(): LoopSpec { return this.s.spec.loops[Math.min(this.s.loop, this.s.spec.loops.length - 1)]!; }
  get need(): number { return this.loopSpec.need; }
  get lastLoop(): boolean { return this.s.loop === this.s.spec.loops.length - 1; }
  /** The most Zoomies that fit: the bank, or what a rule sets instead. */
  get zoomCap(): number {
    let cap = 0;
    for (const r of this.hooks.zoomCap ?? []) cap = Math.max(cap, r.impl.zoomCap!(this, r.p, this.ruleState(r)));
    return cap || this.st.zoomBank;
  }
  /** The first top item is here: Sweeps now also pack a box for the next loop. */
  get packing(): boolean { return this.canPack && !this.packBlockedBy && this.s.items[this.top]! > 0; }
  /** Is there a Packing to speak of: learned, and another loop to pack for? */
  private get canPack(): boolean { return !this.s.done && !this.lastLoop && this.st.pack > 0; }
  /** The trait that forbids it. */
  get packBlockedBy(): SourceId | null {
    return this.canPack ? this.hooks.blockPack?.find((r) => r.impl.blockPack!(this, r.p))?.source ?? null : null;
  }

  // ---------------------------------------------------------------- time
  cashAt(t: HouseTime): number {
    const { cash, at } = this.s;
    return cash >= this.cashCap ? this.cashCap : Math.min(this.cashCap, cash + this.income * (t - at));
  }

  zoomAt(t: HouseTime): number {
    const { zoom, at } = this.s;
    return zoom >= this.st.zoomBank ? zoom : Math.min(this.st.zoomBank, zoom + this.charge * (t - at));
  }

  /** Play all events up to and including t. Returns false if maxEvents ran out first. */
  runTo(t: HouseTime, maxEvents = Infinity): boolean {
    while (this.next <= t) {
      if (maxEvents-- <= 0) return false;
      this.step();
    }
    return true;
  }

  /** Play exactly the next event. Order of operations: GDD 3.4. */
  step(): void {
    const { s } = this;
    const t = this.next;
    if (t === NEVER) return;
    this.settle(t); // 1 income and Zoomies; 2 deadlines that end now simply compare false from here on
    if (t >= this.zoomGoalAt) s.zoom = Math.max(s.zoom, this.zoomGoal); // rounding must not leave 0.9999
    for (const p of s.posts) { // 3 Knead
      if (p.posture !== 'knead' || p.stepAt > t) continue;
      p.step = Math.min(this.st.kneadCap, p.step + 1);
      p.stepAt = p.step < this.st.kneadCap ? p.stepAt + this.kneadEvery(p) : NEVER;
    }
    if (s.paws && s.pawsAt <= t) { s.paws--; s.pawsAt = s.paws ? t + BALANCE.paws.cool / this.spec.pace : 0; }
    if (s.leanAt <= t) this.leanOn(); // 4 Lean
    for (const r of this.hooks.fire ?? []) { // 5 rules
      const st = this.ruleState(r);
      for (let n = 0; st.at !== undefined && st.at <= t; n++) {
        if (n > 1000) throw new EngineError(`timer of ${r.key} does not move on`);
        r.impl.fire!(this, r.p, st, r.power);
      }
    }
    this.refresh();
    while (this.move && this.move.at <= t) { // 6 automation, 7 recompute after each move
      this.perform(this.move);
      this.refresh();
    }
  }

  /** Move the anchor to t. t must not lie beyond the next event. */
  settle(t: HouseTime): void {
    const { s, st } = this;
    if (t === s.at) return;
    const { rec } = s;
    if (s.fullAt === NEVER && this.charge > 0 && s.zoom < st.zoomBank) {
      const full = s.at + (st.zoomBank - s.zoom) / this.charge;
      if (full <= t) s.fullAt = full;
    }
    s.cash = this.cashAt(t);
    s.zoom = this.zoomAt(t);
    s.at = t;
    if (s.done) return;
    if (s.cash > rec.peak) rec.peak = s.cash;
    if (s.posts.length < this.seats) rec.emptyPost = true;
    if (s.fullAt !== NEVER) rec.fullZoom = Math.max(rec.fullZoom, t - s.fullAt);
    if (s.poseAt !== NEVER) {
      const { posture } = s.posts[0]!;
      if (posture === 'nap') rec.allNap = Math.max(rec.allNap, t - s.poseAt);
      if (posture === 'stare') rec.allStare = Math.max(rec.allStare, t - s.poseAt);
    }
  }

  // ---------------------------------------------------------------- derived values
  /** Sheet and rules from spec + Habits. Pure: writes nothing into the state, so a load changes nothing. */
  private compile(): void {
    const { spec, habits } = this.s;
    this.uses = [];
    this.rules = [];
    this.hooks = {};
    const add = (id: string, power: number) => {
      const def = SOURCES[id];
      if (!def) throw new EngineError(`unknown source ${id}`);
      if (def.mods) this.uses.push({ id, mods: def.mods, power });
      for (const [name, p] of Object.entries(def.rules ?? {})) this.addRule(id, name as RuleName, p, power);
    };
    for (const src of spec.sources) if (!src.turn || this.s.loop % src.turn.of === src.turn.is) add(src.id, src.power);
    for (const id of habits) add(id, 1);
    const base = { ...BASE_STATS, ...spec.base };
    this.st = buildSheet(base, this.uses);
    this.st.vanSec = Math.max(this.st.vanSec, base.vanSec * BALANCE.vanMin);
    this.st.zoomBank = Math.max(this.st.zoomBank, this.st.sweepCost);
    this.st.keepRubble = Math.min(this.st.keepRubble, this.st.keepMax);
    if (this.hooks.kneadLost) { this.st.kneadCap += this.st.kneadStart; this.st.kneadStart = 0; }
    this.st.kneadStart = Math.min(this.st.kneadStart, this.st.kneadCap);
    this.arrange();
  }

  /** Rules seen for the first time get their state. onLoopStart must therefore be safe to call twice. */
  private adopt(): void {
    const fresh = this.rules.filter((r) => !this.s.rules[r.key]);
    for (const r of fresh) this.s.rules[r.key] = {};
    for (const r of fresh) r.impl.onLoopStart?.(this, r.p, this.ruleState(r));
  }

  /**
   * One doubling more. The Lean pulls quickly at first and tires: after its n-th doubling the next one takes n / leanRamp of leanEvery,
   * later all of it. From leanFalls on the tower falls, and a doubling comes every leanFast seconds.
   */
  private leanOn(): void {
    const { s, st } = this;
    const { leanRamp, leanFast } = BALANCE;
    s.lean++;
    const left = s.loopAt + st.leanFalls - s.leanAt; // seconds until it falls
    const next = left > 0 ? Math.min(st.leanEvery * Math.min(1, s.lean / leanRamp), Math.max(leanFast, left)) : leanFast;
    s.leanAt = s.lean < LEAN_MAX ? s.leanAt + next : NEVER;
  }

  /** The Habits have changed in the middle of a loop: clocks that are running follow the new numbers at once. */
  private rebuild(): void {
    const { s } = this;
    const old = this.st;
    const wait = this.vanWait();
    const pose = this.pose();
    this.compile();
    this.adopt();
    const { st } = this;
    if (s.vanAt > s.at) s.vanAt = Math.max(s.at, s.vanAt + this.vanWait() - wait);
    if (st.leanAfter !== old.leanAfter || st.leanFalls !== old.leanFalls || st.leanEvery !== old.leanEvery || st.leanMul > 1 !== old.leanMul > 1) {
      s.lean = 0;
      s.leanAt = st.leanMul > 1 ? s.loopAt + st.leanAfter : NEVER;
      while (s.leanAt <= s.at) this.leanOn();
    }
    for (const p of s.posts) {
      if (p.posture !== 'knead' || this.hooks.kneadLost) continue;
      if (p.step >= st.kneadCap) { p.step = st.kneadCap; p.stepAt = NEVER; } else if (p.stepAt === NEVER) p.stepAt = s.at + this.kneadEvery(p);
    }
    this.syncKnead();
    this.holdPose(pose);
  }

  private addRule(source: string, name: RuleName, p: unknown, power: number): void {
    const impl = RULES[name] as Rule | undefined;
    if (!impl) throw new EngineError(`rule "${name}" of ${source} is not implemented`);
    const use: RuleUse = { key: `${source}:${name}`, source, name, p, major: source.startsWith('tr_'), power, impl };
    this.rules.push(use);
    for (const hook of Object.keys(impl) as HookName[]) (this.hooks[hook] ??= []).push(use);
  }

  ruleState(r: RuleUse): RuleState { return this.s.rules[r.key]!; }

  /** For rules: something happened that the player should see. */
  tell(name: RuleName, what: string): void {
    if (this.emit) this.emit({ type: 'rule', source: this.rules.find((r) => r.name === name)?.source ?? name, name, what });
  }

  /** For rules: no income for this long. Stops do not add up. */
  stopPushing(sec: number): void { this.s.stopAt = Math.max(this.s.stopAt, this.s.at + sec); }

  /** Which goods stand where. After a Topple or a new sheet. */
  arrange(): void {
    const k = this.loopSpec.shelves;
    this.shelves = k;
    this.top = k - 1;
    this.goodsAt = [];
    this.placeOf = [];
    for (let pos = 0; pos < k; pos++) {
      const g = this.spec.reversed ? k - 1 - pos : pos;
      this.goodsAt[pos] = g;
      this.placeOf[g] = pos;
    }
    const cats = Object.keys(this.spec.cats) as CatId[];
    this.seats = Math.min(this.loopSpec.posts, k, cats.filter((id) => this.s.loop >= (this.spec.gates[id] ?? 0)).length);
  }

  /** Counted from the bottom without the goal shelf: 0 = the lowest shelf that can be swept. */
  rank(g: number): number { return this.placeOf[g]! - (this.placeOf[this.top] === 0 ? 1 : 0); }

  /** Recompute everything that follows from the state at `s.at`, then find the next event. */
  refresh(): void {
    const { s, st } = this;
    this.gross = Math.min(INCOME_MAX, this.product(null));
    if (!(this.gross >= 0)) throw new EngineError(`income is not a number: ${this.gross}`);
    let stopped = s.done || s.at < s.stopAt;
    for (const r of this.hooks.push ?? []) {
      const f = r.impl.push!(this, r.p, this.ruleState(r));
      if (f === 0) stopped = true;
      else this.gross *= f;
    }
    this.income = stopped ? 0 : this.gross;
    this.charge = this.chargeRate();
    if (s.zoom < st.zoomBank) s.fullAt = NEVER;
    else if (s.fullAt === NEVER) s.fullAt = s.at;
    if (!s.done) this.note();
    this.cashCap = Infinity;
    for (const r of this.hooks.cashCap ?? []) this.cashCap = Math.min(this.cashCap, r.impl.cashCap!(this, r.p, this.ruleState(r), this.gross));

    if (s.done) { this.next = NEVER; this.move = null; return; }
    let t = s.leanAt;
    const deadline = (at: HouseTime) => { if (at > s.at && at < t) t = at; };
    deadline(s.stopAt);
    deadline(s.vanAt);
    deadline(s.dawnAt);
    deadline(s.earlyAt);
    if (s.paws && s.pawsAt < t) t = s.pawsAt;
    deadline(s.chainAt);
    for (const p of s.posts) if (p.posture === 'knead' && p.stepAt < t) t = p.stepAt;
    for (const r of this.hooks.fire ?? []) t = Math.min(t, this.ruleState(r).at ?? NEVER);
    this.zoomGoalAt = NEVER;
    if (st.napPush && this.charge > 0 && s.zoom < st.zoomBank) { // only Dream Pushing cares about whole Zoomies
      this.zoomGoal = Math.min(st.zoomBank, Math.floor(s.zoom) + 1);
      this.zoomGoalAt = s.at + (this.zoomGoal - s.zoom) / this.charge;
      t = Math.min(t, this.zoomGoalAt);
    }
    // a long chain of automated actions pauses here and goes on at the next event, at most one second later
    const resting = s.autoAt === s.at && s.autoCount >= BALANCE.autoMoves;
    if (resting) deadline(s.at + 1);
    this.next = t;
    this.move = resting ? null : nextMove(this);
    if (this.move && this.move.at < t) this.next = this.move.at;
  }

  /** ECONOMY E-1. With `out` it also lists every factor, so the explanation can never drift from the number. */
  product(out: Factor[] | null): number {
    const { s, st, spec } = this;
    let total = 1;
    const mul = (value: number, kind: Factor['kind'], id: string, extra?: Partial<Factor>) => {
      total *= value;
      if (out && value !== 1) out.push({ kind, id, value, ...extra });
    };
    mul(spec.push * (this.loopSpec.weight ?? 1), 'push', 'push');
    mul(spec.extra, 'extra', 'extra');
    mul(st.push, 'bonus', 'push');
    mul(this.loopSpec.boost, 'loop', 'topples');
    for (let g = 0; g < this.shelves; g++) {
      if (!this.shelfCounts(g)) continue;
      if (s.items[g]) mul(SHELVES[g]!.v ** (s.items[g]! * st.vExp), 'shelf', `sh_${g + 1}`, { goods: g });
      if (s.rubble[g] !== 1) mul(s.rubble[g]!, 'rubble', `sh_${g + 1}`, { goods: g });
    }
    this.effects = s.posts.map((p) => this.effect(p));
    s.posts.forEach((p, i) => mul(this.effects[i]!, 'cat', p.cat, { cat: p.cat }));
    if (st.perItem) mul(1 + st.perItem * this.standing(), 'bonus', 'perItem');
    if (st.perSweep) mul(1 + st.perSweep * s.rec.sweeps, 'bonus', 'perSweep');
    if (st.quartet !== 1 && new Set(s.posts.map((p) => p.posture)).size === 4) mul(st.quartet, 'bonus', 'quartet');
    if (st.oneMind) mul(this.oneMind(), 'bonus', 'oneMind');
    if (st.dawn !== 1 && s.at < s.dawnAt) mul(st.dawn, 'bonus', 'dawn');
    if (st.lastLoop !== 1 && this.lastLoop) mul(st.lastLoop, 'bonus', 'lastLoop');
    if (s.lean) mul(st.leanMul ** s.lean, 'lean', 'lean');
    if (s.paws) mul(1 + BALANCE.paws.step * s.paws, 'bonus', 'paws');
    return total;
  }

  /** Highest values of the loop, for achievements. */
  private note(): void {
    const { s } = this;
    const { rec } = s;
    let items = 0;
    for (let g = 0; g < this.shelves; g++) items += s.items[g]!;
    if (items > rec.maxStanding) rec.maxStanding = items;
    let full = 0;
    for (let i = 0; i < s.posts.length; i++) {
      const p = s.posts[i]!;
      if (p.posture === 'shove' && this.effects[i]! > rec.maxShove) rec.maxShove = this.effects[i]!;
      if (p.posture !== 'knead') continue;
      if (p.step > rec.maxKnead) rec.maxKnead = p.step;
      if (p.step >= this.kneadCap(p)) full++;
    }
    if (full > rec.kneadsAtCap) rec.kneadsAtCap = full;
  }

  standing(): number {
    let n = 0;
    for (let g = 0; g < this.shelves; g++) n += this.s.items[g]! + this.st.perItemSwept * this.s.swept[g]!;
    return n;
  }

  private oneMind(): number {
    const awake = this.s.posts.filter((p) => p.posture !== 'nap');
    const one = awake.length > 0 && awake[0]!.posture !== 'stare' && awake.every((p) => p.posture === awake[0]!.posture);
    return one ? 1 + this.st.oneMind * awake.length : 1;
  }

  /** Factor of the rules on Zoomies; 0 = they never charge, whatever the source. */
  private chargeFactor(): number {
    let f = 1;
    for (const r of this.hooks.charge ?? []) f *= r.impl.charge!(this, r.p, this.ruleState(r));
    return f;
  }

  private gainZoom(amount: number): void {
    const { s, st } = this;
    if (amount > 0) s.zoom = Math.max(s.zoom, Math.min(st.zoomBank, s.zoom + amount * this.chargeFactor()));
  }

  chargeRate(): number {
    const { s, st } = this;
    if (s.done || s.loop < (this.spec.gates.sweep ?? 0)) return 0;
    let naps = 0;
    for (const p of s.posts) if (this.works(p)) naps += POSTURES[p.posture].charge?.(this, p, this.cat(p)) ?? 0;
    return Math.min(1 / st.zoomMin, (1 + naps) / st.zoomSec) * this.chargeFactor();
  }

  shelfCounts(g: number): boolean {
    for (const r of this.hooks.shelfCounts ?? []) if (!r.impl.shelfCounts!(this, r.p, this.ruleState(r), g)) return false;
    return true;
  }

  // ---------------------------------------------------------------- cats
  cat(p: Placement): CatSheet {
    const own = this.spec.cats[p.cat] ?? BASE_CAT;
    if (!own.copyBelow) return own;
    let below: PostState | null = null;
    for (const q of this.s.posts) if (q.pos < p.pos && (!below || q.pos > below.pos)) below = q;
    if (!below) return own;
    if (this.ditto?.cat !== below.cat) this.ditto = { cat: below.cat, sheet: blend(own, (this.spec.tempers ?? this.spec.cats)[below.cat] ?? BASE_CAT) };
    return this.ditto.sheet;
  }
  private ditto?: { cat: CatId; sheet: CatSheet };

  countPosture(m: PostureId): number {
    let n = 0;
    for (const p of this.s.posts) if (p.posture === m) n++;
    return n;
  }
  neighbours(p: Placement): PostState[] { return this.s.posts.filter((q) => Math.abs(q.pos - p.pos) === 1); }
  catOnGoods(g: number): PostState | undefined { return this.s.posts.find((p) => p.pos === this.placeOf[g]); }
  /** Is there a cat in Stare next to this place who does her job? */
  private staredAt(pos: number): boolean {
    return this.s.posts.some((p) => p.posture === 'stare' && Math.abs(p.pos - pos) === 1 && this.works(p));
  }

  /** `except` = ask as if this rule did not exist. */
  works(p: PostState, except?: RuleName): boolean {
    const hooks = this.hooks.catWorks;
    if (!hooks) return true;
    for (const r of hooks) {
      if (r.name === except || (r.major && this.cat(p).ignoreMajor)) continue;
      if (!r.impl.catWorks!(this, r.p, this.ruleState(r), p)) return false;
    }
    return true;
  }

  /** The exponent on this cat: staring neighbours and her own friends. A Stare cat is not made stronger by Stares. */
  look(p: PostState): number {
    const { st } = this;
    let x = 1;
    if (p.posture !== 'stare') {
      for (const q of this.s.posts) {
        const d = Math.abs(q.pos - p.pos);
        if (q === p || d > 2 || !this.works(q)) continue;
        const near = d === 1 ? 1 : 0;
        if (q.posture === 'nap') x += near * st.napStare;
        if (q.posture !== 'stare') continue;
        const cat = this.cat(q);
        const reach = near || Math.max(st.stareFar, cat.reach2);
        if (!reach) continue;
        const each = st.stareStare ? 1 + st.stareStare * this.neighbours(q).filter((o) => o.posture === 'stare' && this.works(o)).length : 1;
        x += (st.stare + (p.posture === 'shove' ? st.stareShove : 0)) * cat.stare * reach * each;
      }
    }
    const { friends } = this.cat(p);
    if (friends && this.neighbours(p).some((q) => q.posture === p.posture)) x += friends;
    return x;
  }

  effect(p: PostState): number {
    if (!this.works(p)) return 1;
    const { s, st } = this;
    const cat = this.cat(p);
    let e = POSTURES[p.posture].effect(this, p, cat);
    for (const r of this.hooks.effect ?? []) if (!r.major || !cat.ignoreMajor) e *= r.impl.effect!(this, r.p, this.ruleState(r), p);
    if (e === 1) return 1;
    let bonus = cat.bonus;
    if (st.alone * cat.alone !== 1 && !this.neighbours(p).length) bonus *= st.alone * cat.alone;
    if (p.pos >= this.shelves - 2) bonus *= cat.topTwo;
    if (p.pos * 2 >= this.shelves) bonus *= cat.upperHalf;
    if (cat.early !== 1 && s.at < s.earlyAt) bonus *= cat.early;
    for (const r of this.hooks.bonus ?? []) if (!r.major || !cat.ignoreMajor) bonus *= r.impl.bonus!(this, r.p, this.ruleState(r), p);
    return (1 + (e - 1) * bonus) ** this.look(p);
  }

  /** Where Kneads start full, a cat that starts higher has a higher cap. */
  kneadCap(p: Placement): number { return this.st.kneadCap + (this.hooks.kneadLost ? this.cat(p).kneadStart : 0); }

  private kneadEvery(p: PostState): number { return this.st.kneadEvery * this.cat(p).kneadEvery; }

  restartKnead(p: PostState, keep = 0): void {
    p.stepAt = NEVER;
    const rule = this.hooks.kneadLost?.[0];
    if (rule) {
      const lost = rule.impl.kneadLost!(this, rule.p, this.ruleState(rule), this.goodsAt[p.pos]!);
      p.step = p.posture === 'knead' ? Math.max(0, this.kneadCap(p) - lost) : 0;
      return;
    }
    p.step = Math.max(Math.floor(p.step * keep), Math.min(this.st.kneadCap, this.st.kneadStart + this.cat(p).kneadStart));
    if (p.posture === 'knead' && p.step < this.st.kneadCap) p.stepAt = this.s.at + this.kneadEvery(p);
  }

  /** Where a rule keeps the Knead steps, read them again. */
  syncKnead(): void {
    if (this.hooks.kneadLost) for (const p of this.s.posts) this.restartKnead(p);
  }

  /** `plan` = the whole arrangement this placement is part of; missing = the present one with this change. */
  whyPlace(q: Placement, plan?: Plan): Reason | null {
    const { s } = this;
    if (s.done) return 'finished';
    if (!Number.isInteger(q.pos) || q.pos < 0 || q.pos >= this.shelves || !this.spec.cats[q.cat] || !POSTURES[q.posture]) return 'badTarget';
    if (s.loop < Math.max(this.spec.gates[q.posture] ?? 0, this.spec.gates[q.cat] ?? 0)) return 'locked';
    if (!this.hooks.blockPlace) return null;
    const whole = plan ?? [...s.posts.filter((p) => p.cat !== q.cat), q];
    for (const r of this.hooks.blockPlace) { const why = r.impl.blockPlace!(this, r.p, this.ruleState(r), q, whole); if (why) return why; }
    return null;
  }

  /** May this arrangement be made now? Cats that stay as they are need no permission. */
  whyPlan(plan: Plan): Reason | null {
    if (this.s.done) return 'finished';
    if (plan.length > this.loopSpec.posts) return 'noPost';
    if (new Set(plan.map((q) => q.pos)).size < plan.length || new Set(plan.map((q) => q.cat)).size < plan.length) return 'taken';
    for (const q of plan) {
      if (this.s.posts.some((p) => sameSeat(p, q))) continue;
      const why = this.whyPlace(q, plan);
      if (why) return why;
    }
    return null;
  }

  /**
   * One cat by hand. Whoever has that shelf takes the seat she leaves and keeps her posture, or rests if there is none; the plan changes in the
   * same way (`planAfter`). Where all cats must share a posture (One Trick), the others follow her, and she leads in the next loops too.
   */
  place(q: Placement): Result {
    const { s } = this;
    const from = s.posts.find((p) => p.cat === q.cat);
    const there = s.posts.find((p) => p.pos === q.pos && p.cat !== q.cat);
    const target: Plan = s.posts.filter((p) => p !== from && p !== there).map(placement);
    if (there && from) target.push({ ...placement(there), pos: from.pos });
    target.push(q);
    const wish = planAfter(s.plan, q, s.posts);
    const why = this.whyPlan(target);
    if (!why) return this.sit(target, wish);
    const together = target.map((p) => ({ ...p, posture: q.posture }));
    if (why !== 'rule' || this.whyPlan(together)) return no(why);
    return this.sit(together, [...wish.filter((w) => w.cat === q.cat), ...wish.filter((w) => w.cat !== q.cat)]);
  }

  unplace(cat: CatId): Result {
    const { s } = this;
    if (s.done) return no('finished');
    return this.sit(s.posts.filter((p) => p.cat !== cat), s.plan.filter((p) => p.cat !== cat));
  }

  /**
   * The whole arrangement at once. Cats that keep shelf and posture keep their Knead.
   * loose = as far as it is possible now, the rest waits (saved plans, GDD 17); otherwise all or nothing.
   */
  setPlan(plan: Plan, loose = false): Result {
    if (loose) {
      if (this.s.done) return no('finished');
      const known = plan.filter((q, i) => this.spec.cats[q.cat] && POSTURES[q.posture] && q.pos >= 0 && plan.findIndex((x) => x.cat === q.cat) === i);
      return this.sit(this.possible(known), known);
    }
    const why = this.whyPlan(plan);
    return why ? no(why) : this.sit(plan, plan);
  }

  /**
   * The team has changed in the middle of a loop: `gone` works somewhere else now. Nobody gets up for that, everybody stays until the next Topple.
   * A free post goes to whoever is in the plan and has no seat: her own shelf, or the nearest free one. `most` = at work at the same time.
   */
  regroup(gone: readonly CatId[] = [], most = Infinity): Result {
    const { s } = this;
    if (s.done) return no('finished');
    const stays = (p: Placement): boolean => !gone.includes(p.cat);
    const posts: Plan = s.posts.filter(stays).map(placement);
    const wish = s.plan.filter(stays);
    for (const q of wish) {
      if (posts.length >= Math.min(most, this.loopSpec.posts)) break;
      if (posts.some((p) => p.cat === q.cat)) continue;
      const near = Array.from({ length: this.shelves }, (_, pos) => pos).filter((pos) => !posts.some((p) => p.pos === pos))
        .sort((a, b) => Math.abs(a - q.pos) - Math.abs(b - q.pos) || b - a);
      const found = near.map((pos) => this.allowed({ ...q, pos }, posts)).find((x) => x !== undefined);
      if (found) posts.push(found);
    }
    return this.sit(posts, wish);
  }

  /** This cat beside those that sit already: as she is meant to sit, else in another posture. */
  private allowed(q: Placement, posts: Plan): Placement | undefined {
    return [q.posture, ...INSTEAD].map((posture) => ({ ...q, posture })).find((x) => !this.whyPlace(x, [...posts, x]));
  }

  /** Who sits where in this loop: GDD 17 "plan not allowed" and 3.9 "a cat on a shelf that no longer exists". The plan stays as it is. */
  private possible(plan: Plan): Plan {
    const { s, spec } = this;
    const taken = new Set(plan.filter((q) => q.pos < this.shelves).map((q) => q.pos));
    const seats = plan.map((q) => {
      if (q.pos < this.shelves) return q;
      let pos = this.shelves - 1;
      while (pos >= 0 && taken.has(pos)) pos--;
      if (pos < 0) return q; // she waits until a shelf opens
      taken.add(pos);
      return { ...q, pos };
    });
    const posts: Plan = [];
    const failed: Placement[] = [];
    for (const q of seats) {
      if (posts.length + failed.length >= this.loopSpec.posts) break;
      if (q.pos >= this.shelves || s.loop < (spec.gates[q.cat] ?? 0) || posts.some((p) => p.pos === q.pos)) continue;
      const ok = this.allowed(q, posts);
      if (ok) posts.push(ok);
      else failed.push(q);
    }
    for (const q of failed) {
      const resting = (Object.keys(spec.cats) as CatId[]).filter((cat) => ![...posts, ...failed].some((p) => p.cat === cat));
      const best = resting.map((cat) => this.allowed({ ...q, cat }, posts)).filter((x) => x !== undefined)
        .sort((a, b) => Number(b.posture === q.posture) - Number(a.posture === q.posture) || skill(this, b) - skill(this, a))[0];
      if (best) posts.push(best);
    }
    return posts;
  }

  /** Puts the cats on their places. `wish` = what was asked for, also shelves that open later: every loop begins with it. */
  private sit(posts: Plan, wish: Plan): Result {
    const { s } = this;
    const pose = this.pose();
    s.posts = posts.map((q) => {
      const old = s.posts.find((p) => sameSeat(p, q));
      if (old) return old;
      const p: PostState = { ...placement(q), step: 0, stepAt: NEVER };
      this.restartKnead(p);
      this.emit?.({ type: 'place', post: placement(q) });
      return p;
    });
    s.plan = wish.map(placement);
    this.holdPose(pose);
    for (const r of this.hooks.onPlace ?? []) r.impl.onPlace!(this, r.p, this.ruleState(r));
    this.recordPosts();
    this.refresh();
    return OK;
  }

  /** For rules (music): everybody goes somewhere else. Knead restarts. The plan stays: the next loop begins with it (D-030). */
  moveCats(to: (p: PostState) => number): void {
    const { s } = this;
    for (const p of s.posts) p.pos = to(p);
    for (const p of s.posts) this.restartKnead(p);
    this.recordPosts();
  }

  /** The posture all posts share, if they do. */
  private pose(): PostureId | null {
    const { posts } = this.s;
    return posts.length > 0 && posts.length >= this.seats && posts.every((p) => p.posture === posts[0]!.posture) ? posts[0]!.posture : null;
  }

  /** Since when everybody does the same; before = what pose() said until now. */
  private holdPose(before: PostureId | null): void {
    const { s } = this;
    const now = this.pose();
    if (!now) s.poseAt = NEVER;
    else if (now !== before || s.poseAt === NEVER) s.poseAt = s.at;
  }

  // ---------------------------------------------------------------- items
  price(g: number): number {
    const { s, st } = this;
    const d = SHELVES[g]!;
    const pos = this.placeOf[g]!;
    let cut = st.allCut * (g === this.top ? st.topCut : 1);
    if (st.stareCut !== 1 && this.staredAt(pos)) cut *= st.stareCut;
    const cat = this.catOnGoods(g);
    if (cat) cut *= this.cat(cat).priceCut;
    for (const r of this.hooks.priceCut ?? []) cut *= r.impl.priceCut!(this, r.p, this.ruleState(r), g);
    return ((d.p * d.r ** s.items[g]!) / cut) * (g >= 4 ? st.highCost : 1);
  }

  /** What is left to pay for the top order. */
  goalCost(): number {
    const missing = this.need - this.s.items[this.top]!;
    if (missing <= 0) return 0;
    const r = SHELVES[this.top]!.r;
    return (this.price(this.top) * (r ** missing - 1)) / (r - 1);
  }

  /** Van time that is still to come if the rest of the order is bought as early as possible. */
  vanLeft(): number {
    const missing = this.need - this.s.items[this.top]!;
    return missing <= 0 ? 0 : Math.max(0, this.s.vanAt - this.s.at) + (missing - 1) * this.vanWait();
  }

  private vanWait(): number { return this.need > 1 ? this.st.vanSec / (this.need - 1) : 0; }

  /** Everything except the price. */
  whyStock(g: number): Reason | null {
    const { s } = this;
    if (s.done) return 'finished';
    if (!(g >= 0 && g < this.shelves)) return 'badTarget';
    if (s.closed[g]) return 'closed';
    if (g === this.top && s.items[g]! >= this.need) return 'full';
    if (g === this.top && s.at < s.vanAt) return 'van';
    for (const r of this.hooks.itemCap ?? []) if (s.items[g]! >= r.impl.itemCap!(this, r.p, this.ruleState(r), g)) return 'full';
    for (const r of this.hooks.blockBuy ?? []) { const why = r.impl.blockBuy!(this, r.p, this.ruleState(r), g); if (why) return why; }
    return null;
  }

  /**
   * Are the savings enough? The price of a whole order and the prices of its items differ in the last bits. Who has saved
   * for the order, and then swept the shelves for the next loop, would wait hours for the last bit.
   */
  pays(price: number, cash = this.s.cash): boolean { return cash >= price * PAID; }

  /**
   * What "Buy all" takes, per goods: the order of the top shelf first, then always the cheapest next item. A count only, nothing is bought.
   * Items of other shelves do not change a price, so the order of the shelves does not matter when it is bought.
   */
  allCounts(): number[] {
    const { s } = this;
    const had = [...s.items];
    const cash = s.cash;
    const vanAt = s.vanAt;
    const open = this.goodsAt.filter((g) => !this.whyStock(g));
    const price = new Map(open.map((g) => [g, this.price(g)]));
    for (let n = 0; n < 10_000 && open.length; n++) {
      let best = open[0]!;
      for (const g of open) if (price.get(g)! < price.get(best)!) best = g;
      if (open.includes(this.top) && this.pays(price.get(this.top)!)) best = this.top;
      if (!this.pays(price.get(best)!)) break;
      s.cash = Math.max(0, s.cash - price.get(best)!);
      s.items[best]!++;
      if (best === this.top) s.vanAt = s.at + this.vanWait();
      if (this.whyStock(best)) open.splice(open.indexOf(best), 1);
      else price.set(best, this.price(best));
    }
    const counts = s.items.map((n, g) => n - had[g]!);
    s.items.splice(0, s.items.length, ...had);
    s.cash = cash;
    s.vanAt = vanAt;
    return counts;
  }

  /** One tap for the whole wall. Each shelf is a purchase of its own, for the rules that count purchases. */
  stockAll(): Result {
    let done: Result = no(this.s.done ? 'finished' : 'cash');
    const counts = this.allCounts();
    for (const g of [this.top, ...this.goodsAt.filter((x) => x !== this.top)]) {
      if (!(counts[g]! > 0)) continue;
      const r = this.stock(g, counts[g]!);
      if (r.ok) done = r;
      else if (!done.ok) done = r;
    }
    return done;
  }

  stock(g: number, count: number | 'max', auto = false): Result {
    const { s, st } = this;
    const why = this.whyStock(g);
    if (why) return no(why);
    let n = 0;
    const most = count === 'max' ? 10_000 : count;
    for (let price = this.price(g); n < most && this.pays(price) && !this.whyStock(g); price = this.price(g)) {
      s.cash = Math.max(0, s.cash - price);
      s.items[g]!++;
      n++;
      if (g === this.top) s.vanAt = s.at + this.vanWait();
    }
    if (!n) return no('cash');
    // rebuying what was swept charges nothing, so a Sweep can never pay for itself
    this.gainZoom(st.zoomPerBuy * Math.max(0, s.items[g]! - s.highest[g]!));
    s.highest[g] = Math.max(s.highest[g]!, s.items[g]!);
    if (g === this.top && s.items[g] === n) this.topArrived();
    s.rec.buys++;
    s.rec.items += n;
    s.rec.maxItems = Math.max(s.rec.maxItems, s.items[g]!);
    if (g >= 2 && g !== this.top) s.rec.maxItemsHigh = Math.max(s.rec.maxItemsHigh, s.items[g]!);
    this.emit?.({ type: 'buy', goods: g, count: n, auto });
    for (const r of this.hooks.onBuy ?? []) r.impl.onBuy!(this, r.p, this.ruleState(r), g, n);
    this.refresh();
    return OK;
  }

  /** The first top item: the wait for the Van begins, and the next draft can already be chosen. */
  private topArrived(): void {
    const { s } = this;
    s.rec.firstTop = s.at - s.loopAt;
    if (!this.lastLoop && this.spec.kind !== 'first') this.openDrafts(); // in house 1 a Habit is the reward after the Topple, not one more thing during it
  }

  // ---------------------------------------------------------------- Sweep
  rubbleExp(g: number): number {
    const { st } = this;
    const pos = this.placeOf[g]!;
    let x = SHELVES[g]!.s * st.sMul + st.sAdd;
    if (g === 0) x += st.sFirst;
    if (g >= 4) x += st.sHigh;
    if (g === this.top - 1) x += st.sUnderTop;
    if (st.sStare && this.staredAt(pos)) x += st.sStare;
    x = Math.max(0, Math.min(st.sMax, x));
    for (const r of this.hooks.rubbleExp ?? []) x = r.impl.rubbleExp!(this, r.p, this.ruleState(r), g, x);
    return x;
  }

  /** Rubble factor this shelf would have after a Sweep now. */
  rubbleAfter(g: number, share = 1): number {
    const old = this.s.rubble[g]!;
    const fresh = SHELVES[g]!.v ** (this.s.items[g]! * this.st.vExp * this.rubbleExp(g) * share);
    return Math.min(RUBBLE_MAX, this.st.stacks && share === 1 ? old * fresh : Math.max(old, fresh));
  }

  sweepIsFree(): boolean {
    return (this.hooks.sweepIsFree ?? []).some((r) => r.impl.sweepIsFree!(this, r.p, this.ruleState(r)));
  }

  sweepCost(g: number): number {
    if (this.sweepIsFree()) return 0;
    const cat = this.catOnGoods(g);
    const chain = this.st.chainCost && this.s.at < this.s.chainAt ? this.st.chainCost : 1;
    return this.st.sweepCost * chain * (cat ? this.cat(cat).sweepCost : 1);
  }

  /** Everything except the Zoomies. how = 'chain': may a rule sweep this shelf? */
  whySweep(g: number, how: SweepHow = 'player'): Reason | null {
    const { s } = this;
    if (s.done) return 'finished';
    if (!(g >= 0 && g < this.shelves)) return 'badTarget';
    if (s.loop < (this.spec.gates.sweep ?? 0)) return 'locked';
    if (g === this.top) return 'topShelf';
    if (s.closed[g]) return 'closed';
    if (!s.items[g]) return 'empty';
    for (const r of this.hooks.blockSweep ?? []) { const why = r.impl.blockSweep!(this, r.p, this.ruleState(r), g, how); if (why) return why; }
    return null;
  }

  sweep(g: number, how: 'player' | 'auto' = 'player'): Result {
    const { s, st } = this;
    const why = this.whySweep(g);
    if (why) return no(why);
    const cost = this.sweepCost(g);
    if (s.zoom < cost) return no('zoom');
    s.zoom -= cost;
    // Chain Reaction: a full-price Sweep opens the discount, the next one uses it up; free Sweeps do neither
    if (st.chainCost && cost > 0) s.chainAt = s.at < s.chainAt ? 0 : s.at + st.chainSec;
    const cat = this.catOnGoods(g);
    if (cat) this.gainZoom(Math.min(cost, this.cat(cat).sweepRefund)); // a refund, never a gift
    this.doSweep(g, how);
    this.refresh();
    return OK;
  }

  /** For rules (Echo) and Domino: free, needs no turn. Passes over empty, closed and flooded shelves. */
  chainSweep(g: number): void {
    if (!this.whySweep(g, 'chain')) this.doSweep(g, 'chain');
  }

  private doSweep(g: number, how: SweepHow): void {
    const { s, st } = this;
    const { rec } = s;
    const pos = this.placeOf[g]!;
    const items = s.items[g]!;
    const after = this.rubbleAfter(g);
    const gain = after / s.rubble[g]!;
    s.rubble[g] = after;
    if (this.packing) s.packed[g] = true;
    if (st.splashUp && pos + 1 < this.shelves) this.leaveRubble(this.goodsAt[pos + 1]!, st.splashUp);
    if (st.splashDown && pos > 0) this.leaveRubble(this.goodsAt[pos - 1]!, st.splashDown);
    if (!st.phantom) this.clearShelf(g);
    if (gain > 1) { // a Sweep that brings nothing counts for nothing
      rec.sweeps++;
      s.sweptTimes[g]!++;
      rec.maxSameSweeps = Math.max(rec.maxSameSweeps, s.sweptTimes[g]!);
      rec.sweptAll ||= s.sweptTimes.every((n, i) => n > 0 || i >= this.top);
    }
    rec.maxRubble = Math.max(rec.maxRubble, after);
    this.emit?.({ type: 'sweep', goods: g, items, gain, how });
    for (const r of this.hooks.onSweep ?? []) r.impl.onSweep!(this, r.p, this.ruleState(r), g, items, how, gain);
    if (st.domino && how !== 'chain' && pos > 0) this.chainSweep(this.goodsAt[pos - 1]!);
  }

  private leaveRubble(g: number, share: number): void {
    const { s } = this;
    s.rubble[g] = this.rubbleAfter(g, share);
    s.rec.maxRubble = Math.max(s.rec.maxRubble, s.rubble[g]!);
  }

  private clearShelf(g: number): void {
    const { s, st } = this;
    s.swept[g]! += s.items[g]!;
    s.items[g] = 0;
    const p = this.catOnGoods(g);
    if (p?.posture !== 'knead') return;
    const keep = Math.max(st.kneadKeep, this.cat(p).kneadKeep);
    if (keep < 1) this.restartKnead(p, keep);
  }

  // ---------------------------------------------------------------- Dash
  /** Of several sources of Dash only the strongest counts (law and Boon). */
  get dashRule(): RuleUse<{ push: number; sec: number }> | null {
    let best: RuleUse<{ push: number; sec: number }> | null = null;
    for (const r of this.hooks.onDash ?? []) {
      const use = r as RuleUse<{ push: number; sec: number }>;
      if (!best || use.p.push > best.p.push) best = use;
    }
    return best;
  }

  whyDash(): Reason | null {
    if (this.s.done) return 'finished';
    if (!this.dashRule || this.s.loop < (this.spec.gates.sweep ?? 0)) return 'locked';
    return this.s.zoom < 1 ? 'zoom' : null;
  }

  /** 1 Zoomies: push is stronger for a while. During a Dash the time starts again. */
  dash(auto = false): Result {
    const why = this.whyDash();
    if (why) return no(why);
    this.s.zoom -= 1;
    const r = this.dashRule!;
    r.impl.onDash!(this, r.p, this.ruleState(r));
    this.emit?.({ type: 'dash', auto });
    this.refresh();
    return OK;
  }

  /** The Push button: something falls at once, and the paws get warm. Nothing automatic ever does this. */
  push(): Result {
    if (this.s.done) return no('finished');
    const { s } = this;
    s.cash += this.spec.push * this.st.push;
    s.paws = Math.min(BALANCE.paws.most, s.paws + 1);
    s.pawsAt = s.at + BALANCE.paws.hold / this.spec.pace; // the time of the player, whatever the Pace
    this.refresh();
    return OK;
  }

  // ---------------------------------------------------------------- loops
  whyTopple(): Reason | null {
    if (this.s.done) return 'finished';
    if (this.s.items[this.top]! < this.need) return 'needMore';
    for (const r of this.hooks.blockTopple ?? []) { const why = r.impl.blockTopple!(this, r.p, this.ruleState(r)); if (why) return why; }
    return null;
  }

  topple(): Result {
    const { s, st } = this;
    const why = this.whyTopple();
    if (why) return no(why);
    for (const r of this.hooks.onTopple ?? []) r.impl.onTopple!(this, r.p, this.ruleState(r));
    s.rec.sec = s.at - s.loopAt;
    s.rec.closed = s.closed.filter(Boolean).length;
    s.log.push(s.rec);
    const upstairs = !this.lastLoop && this.spec.loops[s.loop + 1]!.floor !== this.loopSpec.floor;
    this.emit?.({ type: 'topple', loop: s.loop, record: s.rec, upstairs });
    if (!this.lastLoop && !s.draftOpen) this.openDrafts();
    s.loop++;
    if (s.loop >= this.spec.loops.length) {
      this.end(false);
      return OK;
    }
    s.cash = 0;
    s.items = s.items.map((n) => Math.floor(n * st.keepItems));
    s.rubble = s.rubble.map((x, g) => x ** Math.max(st.keepRubble, s.packed[g] ? st.pack : 0));
    const { shelves } = this.loopSpec; // of the loop that begins: its goal shelf is new, whatever stood there
    for (let g = shelves - 1; g < s.items.length; g++) { s.items[g] = 0; s.rubble[g] = 1; }
    s.packed.fill(false);
    s.draftOpen = false;
    s.highest = [...s.items];
    s.swept.fill(0);
    s.sweptTimes.fill(0);
    s.closed.fill(false);
    if (st.zoomRefill && this.chargeFactor() > 0) s.zoom = Math.max(s.zoom, st.zoomBank + st.zoomRefill);
    if (this.spec.sources.some((x) => x.turn)) {
      this.compile();
      for (const r of this.rules) s.rules[r.key] ??= {};
    }
    this.arrange();
    this.startLoop();
    this.refresh();
    return OK;
  }

  private end(lost: boolean): void {
    this.s.done = true;
    this.s.lost = lost;
    this.refresh();
    this.emit?.({ type: 'houseDone', lost });
  }

  /** For rules: the time is up. The house is over and pays nothing. */
  lose(): void {
    const { s } = this;
    if (s.done) return;
    s.rec.sec = s.at - s.loopAt;
    s.log.push(s.rec);
    this.end(true);
  }

  private startLoop(): void {
    const { s, st } = this;
    s.loopAt = s.at;
    s.rec = emptyRecord(this.loopSpec);
    s.lean = 0;
    s.leanAt = st.leanMul > 1 ? s.at + st.leanAfter : NEVER;
    s.vanAt = s.at;
    s.stopAt = s.at;
    s.chainAt = s.at;
    s.dawnAt = s.at + st.dawnSec;
    s.earlyAt = s.at + st.earlySec;
    if (st.zoomStart) s.zoom = Math.max(s.zoom, Math.min(this.hooks.zoomCap ? this.zoomCap : st.zoomBank + 1, s.zoom + st.zoomStart));
    const pose = this.pose();
    s.posts = this.possible(s.plan).map((q) => ({ ...placement(q), step: 0, stepAt: NEVER }));
    for (const r of this.hooks.onLoopStart ?? []) r.impl.onLoopStart!(this, r.p, this.ruleState(r));
    for (const p of s.posts) this.restartKnead(p);
    this.holdPose(pose);
    this.recordPosts();
  }

  private recordPosts(): void {
    const { postures } = this.s.rec;
    for (const m of ['shove', 'knead', 'stare', 'nap'] as const) {
      const n = this.countPosture(m);
      if (n > (postures[m] ?? 0)) postures[m] = n;
    }
    if (this.countPosture('nap') > Math.ceil(this.loopSpec.posts / 2)) this.s.rec.manyNaps = true;
    this.s.rec.shoveBetween ||= this.s.posts.some((p) => p.posture === 'shove' && this.neighbours(p).filter((q) => q.posture === 'stare').length === 2);
  }

  // ---------------------------------------------------------------- Habits
  private drawCards(no: number, reroll: number, cards: number, loop: number): HabitId[] {
    const { s, spec } = this;
    const posts = spec.loops[Math.min(loop, spec.loops.length - 1)]!.posts;
    const pool = spec.drafts.pool.filter((id) => {
      const { posture, minPosts = 0 } = HABITS[id] ?? {};
      return !s.habits.includes(id) && !s.dropped.includes(id) && !s.drafts.some((d) => d.no !== no && d.cards.includes(id))
        && posts >= minPosts && (!posture || loop >= (spec.gates[posture] ?? 0));
    });
    let list = usefulHabits(this, pool);
    if (!list.length) list = pool; // better a dull draft than none
    if (spec.kind === 'first') { // its cards come with the Topple into this loop: everything before it has been played
      const familiar = familiarHabits(this, list, loop);
      if (familiar.length >= cards) list = familiar;
    }
    return rng(spec.seed, 'draft', no, reroll).sample(list, cards);
  }

  /** The drafts of the next Topple. */
  private openDrafts(): void {
    this.s.draftOpen = true;
    if (this.s.loop + 1 < (this.spec.drafts.from ?? 0)) return;
    for (let i = 0; i < this.spec.drafts.perTopple; i++) this.addDraft(this.s.loop + 1, 0);
  }

  private addDraft(loop: number, extraCards: number): void {
    const { s, spec } = this;
    const draft: Draft = { cards: [], picks: spec.drafts.picks, no: s.draftNo++, reroll: 0, loop };
    draft.cards = this.drawCards(draft.no, 0, spec.drafts.cards + extraCards, loop);
    if (!draft.cards.length) return;
    s.drafts.push(draft);
    this.emit?.({ type: 'draft', draft });
  }

  /** The house is full of Habits: a new one needs a place. */
  get dropNeeded(): boolean { return this.s.habits.length >= this.spec.drafts.keepAtMost; }

  /** Works at once, also when the draft opened before the Topple. */
  pickHabit(card: number, drop: HabitId | null = null): Result {
    const { s } = this;
    const draft = s.drafts[0];
    const id = draft?.cards[card];
    if (!draft || !id) return no('cardGone');
    if (this.dropNeeded && (drop === null || !s.habits.includes(drop))) return no('full');
    const dropped = this.dropNeeded ? drop : null;
    draft.cards.splice(card, 1);
    if (--draft.picks <= 0 || !draft.cards.length) s.drafts.shift();
    this.takeHabit(id, dropped);
    return OK;
  }

  /** Also for lookahead: a copy can try a Habit that is not on the table. */
  takeHabit(id: HabitId, dropped: HabitId | null = null): void {
    const { s } = this;
    if (dropped) s.dropped.push(dropped);
    s.habits = [...s.habits.filter((h) => h !== dropped && h !== id), id];
    this.rebuild();
    this.refresh();
    this.emit?.({ type: 'habit', habit: id, dropped });
  }

  skipDraft(): Result {
    return this.s.drafts.shift() ? OK : no('cardGone');
  }

  rerollDraft(): Result {
    const { s } = this;
    const draft = s.drafts[0];
    if (!draft) return no('cardGone');
    if (!s.rerolls) return no('limit');
    s.rerolls--;
    draft.cards = this.drawCards(draft.no, ++draft.reroll, draft.cards.length, draft.loop);
    return OK;
  }

  // ---------------------------------------------------------------- automation
  setPolicy(policy: Policy): void {
    this.s.policy = policy;
    this.refresh();
  }

  private perform(m: Move): void {
    const { s } = this;
    if (s.autoAt !== s.at) { s.autoAt = s.at; s.autoCount = 0; }
    s.autoCount++;
    let done: Result;
    if (m.kind === 'stock') {
      s.cash = Math.max(s.cash, m.cost); // the time was solved from this price; do not lose it to rounding
      s.roundAt = s.at;
      done = this.stock(m.goods, m.count, true);
    } else if (m.kind === 'sweep') {
      s.zoom = Math.max(s.zoom, m.cost);
      done = this.sweep(m.goods, 'auto');
    } else if (m.kind === 'dash') {
      s.zoom = Math.max(s.zoom, 1);
      done = this.dash(true);
    } else {
      done = this.topple();
    }
    if (!done.ok) throw new EngineError(`automation chose an illegal ${m.kind}: ${done.why}`);
  }
}

const placement = ({ cat, pos, posture }: Placement): Placement => ({ cat, pos, posture });

/**
 * The plan after the player puts one cat somewhere by hand. `posts` = who sat where before; the music, or shelves that open later, may have
 * put them elsewhere than planned, so what counts is what she did: another posture, a swap, or a move.
 */
function planAfter(plan: Plan, q: Placement, posts: readonly Placement[]): Plan {
  const from = posts.find((p) => p.cat === q.cat);
  const there = posts.find((p) => p.pos === q.pos);
  if (!there) return handOver(plan, q, posts.filter((p) => p.cat !== q.cat));
  const mine = plan.find((w) => w.cat === q.cat);
  const other = there === from ? undefined : plan.find((w) => w.cat === there.cat);
  // the cats change places in the list too: where shelves are missing, the first in it sits highest
  if (other && !from) return plan.filter((w) => w !== mine).map((w) => (w === other ? { ...q, pos: other.pos } : w));
  if (other && mine) return plan.map((w) => (w === other ? { ...q, pos: other.pos } : w === mine ? { ...other, pos: mine.pos } : w));
  return plan.map((w) => (w === mine ? { ...w, posture: q.posture } : w)); // her own shelf, or a stand-in: nobody's place changes
}

/**
 * She moves to a free shelf. Whoever has it in the plan takes the one she sits on now, and so on down the line; only a cat that is not seated
 * loses her place to it. Seated cats come first: they have the posts.
 */
function handOver(plan: Plan, q: Placement, others: readonly Placement[]): Plan {
  const now = (cat: CatId): Placement | undefined => others.find((p) => p.cat === cat);
  const rest = plan.filter((w) => w.cat !== q.cat);
  const next = [...rest.filter((w) => now(w.cat)), q, ...rest.filter((w) => !now(w.cat))];
  for (let { cat, pos } = q; ;) {
    const i = next.findIndex((w) => w.cat !== cat && w.pos === pos);
    if (i < 0) return next;
    const seat = now(next[i]!.cat);
    if (!seat) return next.filter((_, k) => k !== i);
    next[i] = { ...next[i]!, pos: seat.pos };
    ({ cat, pos } = seat);
  }
}

const sameSeat = (a: Placement, b: Placement): boolean => a.cat === b.cat && a.pos === b.pos && a.posture === b.posture;

/** Ditto: her own numbers (level, quirks) together with the temperament of the cat below. */
function blend(own: CatSheet, other: CatSheet): CatSheet {
  const out = { ...own };
  for (const key of Object.keys(BASE_CAT) as (keyof CatSheet)[]) {
    if (key === 'copyBelow') continue;
    if (key === 'reach2' || key === 'kneadKeep' || key === 'ignoreMajor') out[key] = Math.max(own[key], other[key]);
    else if (BASE_CAT[key] === 1) out[key] = own[key] * other[key];
    else out[key] = own[key] + other[key];
  }
  return out;
}

function complete(s: HouseState): void {
  const blank = blankState(s.spec, s.policy ?? MANUAL);
  const all = s as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(blank)) if (all[key] === undefined) all[key] = value;
  s.rec = { ...blank.rec, ...s.rec };
  if (!s.plan.length) s.plan = s.posts.map(placement);
}

function blankState(spec: HouseSpec, policy: Policy): HouseState {
  const zeros = () => SHELVES.map(() => 0);
  const none = () => SHELVES.map(() => false);
  return {
    spec, at: 0, cash: 0, zoom: 0, loop: 0, loopAt: 0,
    items: zeros(), rubble: SHELVES.map(() => 1), highest: zeros(), swept: zeros(), closed: none(), packed: none(),
    posts: [], plan: [], habits: [...spec.habits], dropped: [], drafts: [], draftOpen: false, draftNo: 0, rerolls: spec.drafts.rerolls,
    lean: 0, leanAt: 0, vanAt: 0, dawnAt: 0, earlyAt: 0, paws: 0, pawsAt: 0, stopAt: 0, chainAt: 0, roundAt: -NEVER, autoAt: -1, autoCount: 0,
    touched: false, policy, rules: {}, rec: emptyRecord(spec.loops[0]!), log: [], sweptTimes: zeros(), fullAt: NEVER, poseAt: NEVER,
    done: false, lost: false,
  };
}

function emptyRecord({ shelves, floor }: LoopSpec): LoopRecord {
  return {
    shelves, floor, sec: 0, firstTop: 0, peak: 0, sweeps: 0, buys: 0, items: 0, maxItems: 0, maxItemsHigh: 0, maxRubble: 1, closed: 0, maxSameSweeps: 0,
    dawns3: 0, rounds: 0, vacuums: 0, postures: {}, manyNaps: false, emptyPost: false,
    maxStanding: 0, maxKnead: 0, kneadsAtCap: 0, maxShove: 1, shoveBetween: false, sweptAll: false, allNap: 0, allStare: 0, fullZoom: 0,
  };
}

/** Deep copy except the frozen spec, the finished log entries and the policy (replaced, never edited). */
export function cloneHouseState(s: HouseState): HouseState {
  return {
    ...s,
    items: [...s.items], rubble: [...s.rubble], highest: [...s.highest], swept: [...s.swept], closed: [...s.closed], packed: [...s.packed],
    sweptTimes: [...s.sweptTimes], posts: s.posts.map((p) => ({ ...p })), plan: s.plan.map((q) => ({ ...q })),
    habits: [...s.habits], dropped: [...s.dropped],
    drafts: s.drafts.map((d) => ({ ...d, cards: [...d.cards] })),
    rules: Object.fromEntries(Object.entries(s.rules).map(([k, v]) => [k, structuredCloneFlat(v)])),
    rec: { ...s.rec, postures: { ...s.rec.postures } }, log: [...s.log],
  };
}

const structuredCloneFlat = (st: RuleState): RuleState =>
  Object.fromEntries(Object.entries(st).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])) as RuleState;
