// Numbers of the house screen that the engine does not hand out ready-made. Everything is read from the real house or
// from a silent copy of it, so nothing here can drift from what a tap really does. No state is written.
import { signal } from '@preact/signals';
import { previewSweep, type CatId, type House, type HouseView, type Placement, type Plan, type PostureId, type Reason, type SweepPreview } from '../../engine/index.ts';
import { game, house, live, seen, shown } from '../bridge.ts';

export const POSTURES: PostureId[] = ['shove', 'knead', 'stare', 'nap'];

/** How many items one tap on a price tag buys. */
export type Amount = 1 | 10 | 'max';
export const amount = signal<Amount>(1);
/** place of the shelf whose card is open */
export const selected = signal<number | null>(null);
export type SheetId = 'why' | 'habits' | 'cats' | 'plans' | 'helpers' | 'shelf' | 'draft' | 'traits' | 'more';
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

// ---------------------------------------------------------------- the first minutes
/** Nothing is on screen before it means something (GDD 19): the very first loop starts with one table, one button. */
export const shows = live(() => {
  const v = house.value;
  if (!v) return { top: true, goal: true, cats: true, why: true };
  const started = v.spec.kind !== 'first' || v.loop > 0;
  const [first, second] = [v.shelves[0]!.items, v.shelves[1]?.items ?? 0];
  return {
    top: started || first >= 2 || second > 0,
    goal: started || second > 0 || seen('ba_topplecard'),
    cats: started || first >= 2 || v.cats.length > 0,
    why: started || second > 0 || seen('ba_panel'),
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

/** One entry per goods, for the chosen amount. Once per frame, one copy of the house for all shelves. */
export const stockOffers = live<StockOffer[]>(() => {
  const h = running();
  const v = house.value;
  if (!h || !v) return [];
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
  return offers;
});

// ---------------------------------------------------------------- sweeping
export interface SweepOffer extends SweepPreview {
  gain: number; // factor on the rubble; 1 = a Sweep would bring nothing
  income: number; // factor on the income right after it
}
let sweepKey = '';
let sweepCache: SweepOffer[] = [];

/** One entry per goods. A preview only changes when something happened in the house, so between two events it is kept. */
export const sweepOffers = live<SweepOffer[]>(() => {
  const h = running();
  const v = house.value;
  if (!h || !v || !unlocked(v, 'sweep')) { sweepKey = ''; return []; }
  const { s } = h;
  const paid = v.shelves.map((x) => v.zoom >= h.sweepCost(x.goods)).join();
  const key = `${game().s.seed}|${shown.value}|${s.spec.seed}|${s.loop}|${s.at}|${s.items}|${s.habits}|${s.posts.map((p) => p.cat + p.pos + p.posture)}|${paid}`;
  if (key !== sweepKey) {
    sweepKey = key;
    sweepCache = [];
    for (const { goods } of v.shelves) {
      const p = previewSweep(h, goods, now());
      sweepCache[goods] = { ...p, gain: p.rubbleAfter / p.rubbleBefore, income: p.incomeBefore > 0 ? p.incomeAfter / p.incomeBefore : 1 };
    }
  }
  return sweepCache;
});

// ---------------------------------------------------------------- cats
export const unlocked = (v: HouseView, id: PostureId | 'sweep' | CatId): boolean => v.loop >= (v.spec.gates[id] ?? 0);
/** Cats that may work in this house now, in the order they joined. */
export const crew = (v: HouseView): CatId[] => (Object.keys(v.spec.cats) as CatId[]).filter((c) => unlocked(v, c));

/** The arrangement after putting this cat here. Whoever sat there takes her old place, or rests. */
export function planWith(v: HouseView, q: Placement): Plan {
  const plan: Plan = v.cats.map(({ cat, pos, posture }) => ({ cat, pos, posture }));
  const me = plan.find((p) => p.cat === q.cat);
  const there = plan.find((p) => p.pos === q.pos && p.cat !== q.cat);
  const next = plan.filter((p) => p !== me && p !== there);
  if (there && me) next.push({ ...there, pos: me.pos });
  return [...next, q];
}

export interface PlanPreview {
  why: Reason | null;
  income: number; // factor on the income, right now
  grown: number; // the same when Knead has all its steps
  charge: number; // factor on the Zoomies rate
}

/** What an arrangement would do, tried on a copy. About 0.05 ms; still only for what is on screen. */
export function previewPlan(plan: Plan): PlanPreview {
  const h = running();
  if (!h) return { why: 'noHouse', income: 1, grown: 1, charge: 1 };
  const copy = h.fork();
  copy.settle(now());
  const before = copy.gross;
  const charge = copy.charge;
  const done = copy.setPlan(plan);
  if (!done.ok) return { why: done.why, income: 1, grown: 1, charge: 1 };
  const income = copy.gross / before;
  for (const p of copy.s.posts) if (p.posture === 'knead') p.step = copy.st.kneadCap;
  return { why: null, income, grown: copy.product(null) / before, charge: charge > 0 ? copy.charge / charge : 1 };
}

// ---------------------------------------------------------------- the goal
export interface Reward {
  upstairs: boolean;
  end: boolean; // the house is finished
  goods: number | null; // new furniture
  push: number; // factor on push
  posts: number; // more posts
  cats: CatId[];
  postures: PostureId[];
  sweep: boolean;
  habit: boolean;
}

/** What the next Topple brings, read from the spec of the house. */
export function reward(v: HouseView): Reward {
  const { spec, loop } = v;
  const here = spec.loops[loop]!;
  const next = spec.loops[loop + 1];
  const opens = (id: string) => spec.gates[id as PostureId] === loop + 1;
  const upstairs = !!next && next.floor !== here.floor;
  return {
    upstairs, end: !next, goods: next && next.shelves > here.shelves ? next.shelves - 1 : null,
    push: next && !upstairs ? next.boost / here.boost : 1, posts: next ? next.posts - here.posts : 0,
    cats: (Object.keys(spec.cats) as CatId[]).filter(opens), postures: POSTURES.filter(opens), sweep: opens('sweep'),
    habit: !!next && spec.drafts.perTopple > 0 && spec.drafts.pool.length > 0,
  };
}
