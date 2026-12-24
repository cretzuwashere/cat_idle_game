// Numbers of the house screen that the engine does not hand out ready-made. Everything is read from the real house or
// from a silent copy of it, so nothing here can drift from what a tap really does. No state is written.
import { computed, signal } from '@preact/signals';
import { BALANCE, HABITS } from '../../content/index.ts';
import { MANUAL, previewSweep, type CatId, type House, type HouseView, type HabitId, type LoopSpec, type Placement, type PostureId, type Reason, type SweepPreview } from '../../engine/index.ts';
import { fmt, fmtMul } from '../../format.ts';
import { t } from '../../text/index.ts';
import { beat, counter, frame, game, house, live, seen, shown, thrifty } from '../bridge.ts';
import { change, settings } from '../settings.ts';
import { clockChange, loopTime } from '../times.ts';

export const POSTURES: PostureId[] = ['shove', 'knead', 'stare', 'nap'];

/** How many items one tap on a price tag buys. */
export type Amount = 1 | 'max';
export const amount = signal<Amount>(settings.peek().amount);
export const chooseAmount = (x: Amount): void => { amount.value = x; change({ amount: x }); };
/** place of the shelf whose card is open */
export const selected = signal<number | null>(null);
export type SheetId = 'why' | 'habits' | 'cats' | 'plans' | 'helpers' | 'shelf' | 'draft' | 'traits' | 'more' | 'goal' | 'learn';
export const sheet = signal<SheetId | null>(null);
/** Beside the wall there is a panel for it already: point at that one. Otherwise a sheet opens. */
export function open(id: SheetId): void {
  const panel = document.querySelector<HTMLElement>(`.panel-${id}`);
  if (!panel) { sheet.value = id; return; }
  const calm = document.documentElement.dataset.motion === 'reduced';
  panel.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  panel.animate([{ boxShadow: '0 0 0 3px #ffe9b0' }, { boxShadow: '0 0 0 3px transparent' }], { duration: 900 });
  if (id === 'why') whyRead.value = true;
}
/** for the hint: the breakdown was looked at */
export const whyRead = signal(false);
export const openShelf = (pos: number): void => { selected.value = pos; open('shelf'); };

export const running = (): House | null => game().houses[shown.value] ?? null;
const now = () => game().houseNow(shown.value);

/** What was bought or toppled last: after that the time below is asked again at once. */
const lately = live(() => { const h = running(); return h ? `${shown.value} ${h.s.spec.seed} ${h.s.loop} ${h.s.items}` : ''; });
/** Seconds to the next Topple of the house on screen (times.ts), null = nobody knows. Counting it can take some milliseconds. */
const askTime = thrifty(() => loopTime(game(), shown.value));
const again = signal(0);
let askedFor = '';
let time: number | null = null;
export const toGo = computed(() => {
  beat.value; again.value;
  const key = lately.value;
  if (!key) return time = null;
  if (key !== askedFor) { // not in the same breath as the purchase or the Topple
    askedFor = key;
    setTimeout(() => { again.value++; });
    return time;
  }
  return time = askTime(key);
});

// ---------------------------------------------------------------- the first minutes
/** Nothing is on screen before it means something (GDD 19): the very first loop starts with one table, one button. */
export const shows = live(() => {
  const v = house.value;
  if (!v) return { top: true, goal: true, cats: true, why: true, panels: true, habits: true, next: true };
  const started = v.spec.kind !== 'first' || v.loop > 0;
  const [first, second] = [v.shelves[0]!.items, v.shelves[1]?.items ?? 0];
  return {
    top: started || first >= 2 || second > 0,
    goal: started || second > 0 || seen('ba_topplecard'),
    cats: started || first >= 2 || v.cats.length > 0,
    why: started || second > 0 || seen('ba_panel'),
    habits: started && (v.habits.length > 0 || v.loop >= (v.spec.drafts.from ?? 0)), // nothing to show before the first cards
    panels: started, // side columns, and their buttons on a phone
    next: v.spec.kind !== 'first' || counter('H') > 0, // beyond this house there is nothing yet
  };
});

// ---------------------------------------------------------------- buying
export interface StockOffer {
  count: number; // what this tap buys, or would buy
  cost: number;
  gain: number; // factor on the income
  eta: number; // game seconds until it is affordable, 0 = now
  why: Reason | null;
}

/** What one tap on "Buy all" does now; null = nothing can be paid. Twice a second is enough. */
export const allOffer = computed<{ count: number; gain: number } | null>(() => {
  beat.value;
  const h = running();
  if (!h || !buysAll.value) return null;
  const copy = h.fork();
  copy.settle(now());
  const before = copy.product(null);
  const counts = copy.allCounts();
  const count = counts.reduce((a, b) => a + b, 0);
  if (!count) return null;
  counts.forEach((n, g) => { copy.s.items[g]! += n; });
  return { count, gain: before > 0 ? copy.product(null) / before : 1 };
});
/** From four shelves on it is work to go from tag to tag. */
export const buysAll = live(() => { const v = house.value; return !!v && (v.spec.kind !== 'first' || v.loop >= 2); });

/** Once per frame, one copy of the house for all shelves. */
const counted = live<{ offers: StockOffer[]; full: string }>(() => {
  const h = running();
  const v = house.value;
  if (!h || !v) return { offers: [], full: '' };
  const copy = h.fork();
  copy.settle(now());
  const before = copy.product(null);
  const { items } = copy.s;
  const offers: StockOffer[] = [];
  for (const shelf of v.shelves) {
    const g = shelf.goods;
    const have = items[g]!;
    const most = shelf.need !== null || amount.value === 1 ? 1 : amount.value === 'max' ? 10_000 : 10;
    let count = 0;
    let cost = 0;
    for (; count < most; count++) { // same loop as House.stock
      const price = copy.price(g);
      if (count > 0 && (cost + price > v.cash || copy.whyStock(g))) break;
      cost += price;
      items[g]!++;
    }
    const gain = before > 0 ? copy.product(null) / before : 1;
    items[g] = have;
    offers[g] = { count, cost, gain, eta: shelf.eta, why: shelf.why };
  }
  // one item more changes nothing for her: she is at her limit
  const full = copy.s.posts.filter((p) => {
    if (p.posture !== 'shove') return false;
    const g = copy.goodsAt[p.pos]!;
    const now = copy.effect(p);
    items[g]!++;
    const more = copy.effect(p);
    items[g]!--;
    return now > 1 && more <= now;
  }).map((p) => p.pos).join(' ');
  return { offers, full };
});
/** One entry per goods, for the chosen amount. */
export const stockOffers = computed(() => counted.value.offers);
/** places whose Shove cat does not get stronger with more items, joined */
export const shoveFull = computed(() => counted.value.full);

// ---------------------------------------------------------------- sweeping
export interface SweepOffer extends SweepPreview {
  gain: number; // factor on the rubble; 1 = a Sweep would bring nothing
  income: number; // factor on the income right after it
  then: number; // factor on the income once the same items stand there again
}
let sweepKey = '';
let sweepCache: SweepOffer[] = [];

/** One entry per goods. A preview only changes when something happened in the house, so between two events it is kept.
 *  `next` moves with every event; the time of the house also moves with every push, and that changes nothing here. */
export const sweepOffers = live<SweepOffer[]>(() => {
  const h = running();
  const v = house.value;
  if (!h || !v || !unlocked(v, 'sweep')) { sweepKey = ''; return []; }
  const { s } = h;
  const paid = v.shelves.map((x) => v.zoom >= h.sweepCost(x.goods)).join();
  const key = `${game().s.seed}|${shown.value}|${s.spec.seed}|${s.loop}|${h.next}|${s.items}|${s.rubble}|${s.habits}|${s.posts.map((p) => p.cat + p.pos + p.posture)}|${paid}`;
  if (key !== sweepKey) {
    sweepKey = key;
    sweepCache = [];
    for (const { goods } of v.shelves) {
      const p = previewSweep(h, goods, now());
      sweepCache[goods] = { ...p, gain: p.rubbleAfter / p.rubbleBefore, income: p.incomeBefore > 0 ? p.incomeAfter / p.incomeBefore : 1, then: refilled(h, goods) };
    }
  }
  return sweepCache;
});

/** Game seconds until there are that many Zoomies; Infinity = they do not charge. */
export function zoomWait({ zoom, zoomEta }: Pick<HouseView, 'zoom' | 'zoomEta'>, cost: number): number {
  return cost <= zoom ? 0 : zoomEta * (cost - zoom) / (Math.floor(zoom) + 1 - zoom);
}

/** Factor on the income after a Sweep, with the same items back on the shelf. */
function refilled(h: House, goods: number): number {
  const copy = h.fork();
  copy.settle(now());
  const before = copy.product(null);
  const items = copy.s.items[goods]!;
  if (!items || !(before > 0)) return 1;
  copy.s.zoom = Math.max(copy.s.zoom, copy.sweepCost(goods));
  if (!copy.sweep(goods).ok) return 1;
  copy.s.items[goods] = items;
  return copy.product(null) / before;
}

export interface SweepReturn {
  /** game seconds until the income is where it was, if everything is bought again; null = not within ten minutes */
  back: number | null;
  /** factor on the income once the same items stand there again */
  then: number;
}
let returns: (SweepReturn | undefined)[] = [];
let returnsOf = '';

function countReturn(h: House, goods: number): SweepReturn {
  const copy = h.fork();
  copy.settle(now());
  const before = copy.gross;
  copy.s.zoom = Math.max(copy.s.zoom, copy.sweepCost(goods));
  if (!copy.sweep(goods).ok || !(before > 0)) return { back: null, then: 1 };
  const then = refilled(h, goods);
  copy.s.policy = { ...MANUAL, stock: true };
  copy.refresh();
  const from = copy.s.at;
  const end = from + 600 / h.spec.pace;
  while (copy.gross < before && !copy.s.done && copy.next <= end) copy.step();
  return { back: copy.gross >= before ? (copy.s.at - from) * h.spec.pace : null, then };
}

/** One entry per goods. Plays the buying on a copy, up to 2 ms: one shelf per frame, so every shelf about once a second. */
export const sweepReturns = live<(SweepReturn | undefined)[]>(() => {
  const h = running();
  const v = house.peek();
  if (!h || !v) return returns = [];
  const key = `${shown.value} ${v.spec.seed} ${v.loop}`;
  if (key !== returnsOf) { returnsOf = key; returns = []; }
  const goods = v.shelves[frame.value % v.shelves.length]!.goods;
  const offer = sweepOffers.value[goods];
  const next = [...returns];
  next[goods] = offer && offer.gain > 1 ? countReturn(h, goods) : undefined;
  return returns = next;
});

// ---------------------------------------------------------------- the last stretch
/** One top item is missing: from here on every tap is a question of time (T2 item 9). */
export const lastStretch = live(() => {
  const v = house.value;
  const top = v?.shelves.find((s) => s.need !== null);
  return !!top && v!.toppleWhy !== null && top.need! - top.items === 1;
});
let labels = new Map<string, number>();
let answered = new Set<string>();
let second = -1;
/** Seconds by which this tap moves the Topple, null = no answer. Asked at most once per second and button. */
export function clockLabel(type: 'stock' | 'sweep', goods: number): number | null {
  const beat = Math.floor(frame.value / 10);
  if (!lastStretch.value) return null;
  if (beat !== second) { second = beat; answered = new Set(); }
  const count = goods === house.peek()?.shelves.find((s) => s.need !== null)?.goods ? 1 : amount.value;
  const id = `${shown.value} ${type} ${goods} ${count}`;
  if (!answered.has(id)) {
    const change = clockChange(game(), shown.value, type === 'stock' ? { type, goods, count } : { type, goods });
    if (change === null) labels.delete(id);
    else { labels.set(id, change); answered.add(id); }
  }
  return labels.get(id) ?? null;
}

// ---------------------------------------------------------------- Habits
export type HabitEffect =
  | { what: 'income'; x: number; /** with ten items on every shelf, because nothing stands there yet */ later: boolean }
  | { what: 'zoomies'; x: number }
  | { what: 'rubble'; before: number; after: number; goods: number }
  | { what: 'needs'; posture: PostureId }
  | { what: 'sweep' }
  | { what: 'later' };

/** What this Habit would do here and now, tried on a copy: to the income, to the Zoomies, or to the rubble of your best shelf. */
export function habitEffect(id: HabitId): HabitEffect {
  const h = running();
  if (!h) return { what: 'later' };
  const start = h.fork();
  start.settle(now());
  const { s } = start;
  const low = start.goodsAt.filter((g) => g !== start.top);
  const later = low.every((g) => !s.items[g]);
  if (later) { for (const g of low) s.items[g] = 10; start.refresh(); }
  const taken = start.fork();
  taken.takeHabit(id);
  const income = taken.gross / start.gross;
  if (start.gross > 0 && Math.abs(income - 1) > 0.004) return { what: 'income', x: income, later };
  // rubble: with the items of now, or as many as stood on one shelf in the last loop
  const log = h.s.log.at(-1);
  const best = low.map((g) => ({ goods: g, items: Math.max(later ? 0 : s.items[g]!, (g === 0 ? log?.maxItems : g >= 2 ? log?.maxItemsHigh : 0) ?? 0, 5) }));
  let found: Extract<HabitEffect, { what: 'rubble' }> | null = null;
  for (const { goods, items } of best) {
    start.s.items[goods] = items;
    taken.s.items[goods] = items;
    const [before, after] = [start.rubbleAfter(goods), taken.rubbleAfter(goods)];
    if (after > before * 1.001 && (!found || after > found.after)) found = { what: 'rubble', before, after, goods };
  }
  if (found) return found;
  if (start.charge > 0 && Math.abs(taken.charge / start.charge - 1) > 0.004) return { what: 'zoomies', x: taken.charge / start.charge };
  const { posture } = HABITS[id]!;
  if (posture && !s.posts.some((p) => p.posture === posture)) return { what: 'needs', posture };
  return { what: /^hb_(sw|sh1|sh5|mx2)/.test(id) ? 'sweep' : 'later' };
}

// ---------------------------------------------------------------- cats
export const unlocked = (v: HouseView, id: PostureId | 'sweep' | CatId): boolean => v.loop >= (v.spec.gates[id] ?? 0);
/** Cats that may work in this house now, in the order they joined. */
export const crew = (v: HouseView): CatId[] => (Object.keys(v.spec.cats) as CatId[]).filter((c) => unlocked(v, c));

export interface SeatPreview {
  why: Reason | null;
  income: number; // factor on the income, right now
  grown: number; // the same when Knead has all its steps
  charge: number; // factor on the Zoomies rate
  all: boolean; // other cats change their posture with her (One Trick)
}

/** At the start of a loop hardly anything stands on the shelves, and every seat would read +0%: then the seats are judged with some items. */
export const BARE_ITEMS = 10;
const isBare = (h: House): boolean => h.goodsAt.every((g) => g === h.top || h.s.items[g]! < 3);
export const bare = live(() => { const h = running(); return !!h && isBare(h); });

/** What a tap would do that puts this cat here: the same `place`, on a copy. About 0.05 ms; still only for what is on screen. */
export function previewSeat(q: Placement): SeatPreview {
  const h = running();
  const none = { income: 1, grown: 1, charge: 1, all: false };
  if (!h) return { why: 'noHouse', ...none };
  const copy = h.fork();
  copy.settle(now());
  if (isBare(h)) { for (const g of copy.goodsAt) if (g !== copy.top) copy.s.items[g] = BARE_ITEMS; copy.refresh(); }
  const before = copy.gross;
  const charge = copy.charge;
  const done = copy.place(q);
  if (!done.ok) return { why: done.why, ...none };
  const all = h.s.posts.some((p) => p.cat !== q.cat && copy.s.posts.some((x) => x.cat === p.cat && x.posture !== p.posture));
  const income = copy.gross / before;
  // only the growth of the Knead: `product` knows nothing of rules that hold the whole push back, like the Heatwave, `gross` does
  const young = copy.product(null);
  for (const p of copy.s.posts) if (p.posture === 'knead') p.step = copy.st.kneadCap;
  return { why: null, income, grown: income * (copy.product(null) / young), charge: charge > 0 ? copy.charge / charge : 1, all };
}

/** One Trick: all cats share a posture. */
export const onePosture = live(() => !!running()?.rules.some((r) => r.name === 'onePosture'));

/** Heatwave, Sunday: almost no push until enough cats Nap. One more Nap often changes nothing, so the count has to be said. */
export const napGate = live(() => {
  const h = running();
  const rule = h?.rules.find((r) => r.name === 'heat');
  if (!h || !rule) return '';
  const { napShare, push } = rule.p as { napShare: number; push: number };
  const all = h.s.posts.length;
  return t('napGate', { x: fmtMul(push), need: Math.ceil(napShare * all), all, now: h.countPosture('nap') });
});

/** The Lean of the loop on screen, times in the player's seconds; null = none in this house. Habits can move it, so the house is asked. */
export function leanTimes(): { start: number; fall: number; fast: number; mul: number } | null {
  const h = running();
  if (!h || h.st.leanMul <= 1) return null;
  const { pace } = h.spec;
  return { start: h.st.leanAfter * pace, fall: h.st.leanFalls * pace, fast: BALANCE.leanFast * pace, mul: h.st.leanMul };
}
export const FALLS = 5;
/** 0 = straight, 1 to 3 = leans, more with time, FALLS = the tower falls. Few steps: each one styles the wall anew. */
export const leaning = live(() => {
  const v = house.value;
  const at = v?.lean ? leanTimes() : null;
  if (!v || !at) return 0;
  return v.loopTime >= at.fall ? FALLS : 1 + Math.min(2, Math.floor(3 * (v.loopTime - at.start) / (at.fall - at.start)));
});

/** Posts that can be used now: a cat needs a shelf. */
export const seatsNow = (v: HouseView): number => Math.min(v.posts, v.shelves.length);

/** What her place is worth, as a factor on the income of now: 1, or more for a Knead that still grows. */
export function worthNow({ cat, pos, posture }: Placement): number {
  return posture === 'knead' ? Math.max(1, previewSeat({ cat, pos, posture }).grown) : 1;
}

/** A cat who would at least double the income by sitting differently on her own shelf. Said once per loop, at the Cats button. */
let hintKey = '';
let hintOn = false;
export const catsSeen = signal('');
const loopKey = (v: HouseView) => `${shown.value} ${v.spec.seed} ${v.loop}`;
export const markCatsSeen = (): void => { const v = house.peek(); if (v) catsSeen.value = loopKey(v); };
export const betterSeat = live(() => {
  const v = house.value;
  if (!v || catsSeen.value === loopKey(v)) return false;
  const key = `${loopKey(v)} ${Math.floor(frame.value / 20)}`; // every two seconds
  if (key !== hintKey) {
    hintKey = key;
    hintOn = v.income > 0 && v.cats.some((c) => c.works && POSTURES.some((posture) => {
      if (posture === c.posture || !unlocked(v, posture)) return false;
      const p = previewSeat({ cat: c.cat, pos: c.pos, posture });
      return !p.why && p.income >= 2 && p.income >= 2 * worthNow(c);
    }));
  }
  return hintOn;
});

// ---------------------------------------------------------------- the goal
/** Game seconds in which the whole house has to fall for the second star; null = this house has none. Same rule as `parOf` of the engine (tests/ui/house.test.ts). */
export function starTime({ spec }: Pick<HouseView, 'spec'>): number | null {
  const share = BALANCE.star2[spec.base.vanSec ?? 0];
  if (spec.kind === 'first' && share !== undefined) return BALANCE.star2First;
  return share === undefined ? null : share * spec.loops.length * BALANCE.loopSec * spec.pace;
}

export interface Reward {
  upstairs: boolean;
  end: boolean; // the house is finished
  goods: number | null; // new furniture
  push: number; // factor on push
  heavier: number; // the house of the next loop against this one: 2 = twice as heavy, 0.5 = half; exactly 1 when it is not worth a word
  posts: number; // more posts
  cats: CatId[];
  postures: PostureId[];
  sweep: boolean;
  habit: boolean;
}

/** Shelves bring weight, and weight is taken from the push. Below 5% nobody needs to know. */
export function heavier(here: LoopSpec, next: LoopSpec | undefined): number {
  const x = next ? (here.weight ?? 1) / (next.weight ?? 1) : 1;
  return Math.max(x, 1 / x) > 1.05 ? x : 1;
}
/** "taller house: 2× heavier", a plain fact and no warning; '' = no change worth a word. It never breaks inside. */
export const heavierText = (x: number): string =>
  (x === 1 ? '' : t(x > 1 ? 'reward.heavier' : 'reward.lighter', { x: fmt(x > 1 ? x : 1 / x) }).replaceAll(' ', '\u00a0'));

/** What the next Topple brings, read from the spec of the house. */
export function reward(v: HouseView): Reward {
  const { spec, loop } = v;
  const here = spec.loops[loop]!;
  const next = spec.loops[loop + 1];
  const opens = (id: string) => spec.gates[id as PostureId] === loop + 1;
  const upstairs = !!next && next.floor !== here.floor;
  return {
    upstairs, end: !next, goods: next && next.shelves > here.shelves ? next.shelves - 1 : null,
    push: next && !upstairs ? next.boost / here.boost : 1, heavier: heavier(here, next), posts: next ? next.posts - here.posts : 0,
    cats: (Object.keys(spec.cats) as CatId[]).filter(opens), postures: POSTURES.filter(opens), sweep: opens('sweep'),
    habit: !!next && spec.drafts.perTopple > 0 && loop + 1 >= (spec.drafts.from ?? 0) && spec.drafts.pool.length > 0,
  };
}
