// node sim/house1.ts [--seeds 24] [--need 2,3,3,3,3,3] [--price 30,60]
// (need = top items of the loops of house 1; price = first price of the Side Table, the Bookcase...: sensitivity runs)
// House 1 as a new player meets it: no automation is owned yet, so the bot looks every few seconds and does what it wants by hand.
// Checks the targets of ECONOMY E-10 for the first hour.
import { parseArgs } from 'node:util';
import { FIRST_HOUSE_LEAN, FIRST_HOUSE_NEED, SHELVES } from '../src/content/index.ts';
import { Game, type GameEvent, type Policy } from '../src/engine/index.ts';
import { choose, chooseHabit, STYLES, type Style } from './house-player.ts';
import { isMain, mean, median, parallel } from './pool.ts';

export interface House1 {
  firstBuy: number;
  firstTopple: number;
  /** seconds from the start until the house is over, NaN = not within the time limit */
  sec: number;
  /** seconds until the amount of money, and the income, are above the best of the loop before */
  loops: { sec: number; money: number | null; income: number | null; vanShare: number; sweeps: number; items: number; plan: string }[];
  /** times without a purchase, Sweep, Topple or choice: [seconds, loop] */
  pauses: [sec: number, loop: number][];
  unlocks: { id: string; t: number }[];
}

/** `presses` = times a second that this player presses Push while nothing can be bought, in the first two loops. */
export function playHouse1(style: Style, seed: number, maxHours = 3, presses = 0): House1 {
  const g = Game.create(seed);
  const r: House1 = { firstBuy: NaN, firstTopple: NaN, sec: NaN, loops: [], pauses: [], unlocks: [] };
  // the best of the loop before, and when it was passed
  const old = { money: Infinity, income: Infinity };
  let passed: { money: number | null; income: number | null } = { money: null, income: null };
  let bestIncome = 0;
  let lastDeed = 0;
  let plan = '';
  const deed = (t: number) => { r.pauses.push([t - lastDeed, r.loops.length + 1]); lastDeed = t; };
  g.onEvent = (e: GameEvent) => {
    if (e.type === 'buy' && Number.isNaN(r.firstBuy)) r.firstBuy = e.t;
    if (e.type === 'seen') r.unlocks.push({ id: e.id, t: e.t });
    if (e.type === 'buy' || e.type === 'sweep' || e.type === 'topple') deed(e.t);
    if (e.type === 'topple') {
      const { sec, sweeps, items } = e.record;
      if (!r.loops.length) r.firstTopple = e.t;
      const first = !r.loops.length;
      r.loops.push({
        sec, sweeps, items, plan, money: first ? null : passed.money ?? sec, income: first ? null : passed.income ?? sec,
        vanShare: Math.min(1, g.houses[0]!.st.vanSec / sec),
      });
      old.money = e.record.peak;
      old.income = bestIncome;
      bestIncome = 0;
      passed = { money: null, income: null };
    }
    if (e.type === 'houseEnd') r.sec = e.t;
  };
  const hands: Policy = { ...style.effort.rules[0]!, stockEvery: style.react, topple: false };
  g.dispatch({ type: 'policy', hh: 0, policy: hands });
  let planned = '';
  let ready = NaN; // since when the Topple button is lit
  const end = maxHours * 3600;
  while (g.s.t < end && Number.isNaN(r.sec)) {
    const h = g.houses[0]!;
    const now = g.s.t;
    h.settle(g.houseNow(0));
    bestIncome = Math.max(bestIncome, h.income);
    if (h.income > old.income) passed.income ??= h.s.at - h.s.loopAt;
    if (h.s.cash > old.money) passed.money ??= h.s.at - h.s.loopAt;
    while (h.s.drafts.length) {
      const pick = chooseHabit(h, style, h.s.plan);
      if (!pick || !g.dispatch({ type: 'habit', hh: 0, card: pick.card, ...(pick.drop ? { drop: pick.drop } : {}) }).ok) g.dispatch({ type: 'skipDraft', hh: 0 });
      deed(now);
    }
    const key = `${h.s.loop}:${h.s.habits.length}:${h.seats}`;
    if (planned !== key) {
      planned = key;
      const c = choose(h, style, key);
      plan = c.plan.map((p) => p.posture.slice(0, 2) + (p.pos + 1)).join(' ');
      if (c.plan.length) g.dispatch({ type: 'plan', hh: 0, plan: c.plan });
    }
    if (h.whyTopple()) ready = NaN;
    else if (Number.isNaN(ready)) ready = now;
    else if (now - ready >= style.topple) { g.dispatch({ type: 'topple', hh: 0 }); ready = NaN; }
    const next = now + Math.min(style.react, 5);
    if (presses && h.s.loop < 2) for (let t = now + 1 / presses; t < next; t += 1 / presses) { g.advanceTo(t); g.dispatch({ type: 'push', hh: 0 }); }
    g.advanceTo(next);
  }
  return r;
}

interface Job { id: Style['id']; seed: number; need: number[]; price: number[] }
const run = parallel('house1', import.meta.url, ({ id, seed, need, price }: Job) => {
  need.forEach((n, i) => { FIRST_HOUSE_NEED[i] = n; });
  price.forEach((x, i) => { SHELVES[i + 1]!.p = x; });
  return playHouse1(STYLES[id], seed);
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { seeds: { type: 'string', default: '24' }, need: { type: 'string', default: '' }, price: { type: 'string', default: '' } } });
  const numbers = (text: string): number[] => (text ? text.split(',').map(Number) : []);
  const ids: Style['id'][] = ['optimizer', 'active', 'casual'];
  const jobs = ids.flatMap((id) => Array.from({ length: Number(values.seeds) }, (_, i): Job => ({ id, seed: i + 1, need: numbers(values.need), price: numbers(values.price) })));
  const out = await run(jobs);
  for (const id of ids) {
    const list = out.filter((_, i) => jobs[i]!.id === id);
    const min = list.map((r) => r.sec / 60);
    // E-14 no. 8: loops 3 to 6
    const back = (key: 'money' | 'income') => median(list.flatMap((r) => r.loops.slice(2).map((l) => (l[key] ?? l.sec) / l.sec)));
    console.log(`${id.padEnd(10)} house ${median(min).toFixed(1)} min (${Math.min(...min).toFixed(1)}-${Math.max(...min).toFixed(1)}), first buy ${median(list.map((r) => r.firstBuy)).toFixed(0)} s,`
      + ` first Topple ${(median(list.map((r) => r.firstTopple)) / 60).toFixed(1)} min (max ${(Math.max(...list.map((r) => r.firstTopple)) / 60).toFixed(1)})`);
    console.log(`           loops ${[0, 1, 2, 3, 4, 5].map((i) => (median(list.map((r) => r.loops[i]?.sec ?? NaN)) / 60).toFixed(1)).join(' ')} min,`
      + ` old best passed after: money ${(100 * back('money')).toFixed(0)}%, income ${(100 * back('income')).toFixed(0)}% of a loop,`
      + ` Van ${(100 * mean(list.flatMap((r) => r.loops.map((l) => l.vanShare)))).toFixed(0)}%`);
    const lean = [0, 1, 2, 3, 4, 5].map((i) => list.filter((r) => (r.loops[i]?.sec ?? 0) > FIRST_HOUSE_LEAN).length);
    console.log(`           loops that end only after the Lean has begun, of ${list.length}: ${lean.join(' ')}`);
    console.log(`           longest pause by loop ${[1, 2, 3, 4, 5, 6].map((n) => median(list.map((r) => Math.max(0, ...r.pauses.filter((p) => p[1] === n).map((p) => p[0])))).toFixed(0)).join(' ')} s`
      + ` (worst ${Math.max(...list.flatMap((r) => r.pauses.map((p) => p[0]))).toFixed(0)}), over 90 s: ${mean(list.map((r) => r.pauses.filter((p) => p[0] > 90).length)).toFixed(1)} per house`);
  }
  console.log('unlocks of the active player, seed 1:', out[Number(values.seeds)]!.unlocks.map((u) => `${u.id} ${(u.t / 60).toFixed(1)}`).join(', '));
}
