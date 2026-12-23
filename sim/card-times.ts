// node sim/card-times.ts
// The time on a card when no seats are saved (meta/estimates.ts, plan = null) against a player who takes the best of 12 plans in every loop,
// for every card of every milestone: a table for reports/W4.md. tests/meta/spec-estimates.test.ts ("about the best of a dozen") asks four of
// them. The estimate tries 12 plans in the first loop, later the seats of the loop before and 8 more, and a try buys every second like the house.
// The other two lines are for comparison: 12 plans in every loop, and what it did until 2026-12-23 (8 and 4 plans, a purchase every 20 s).
import { listCheckpoints, openCheckpoint } from '../src/admin/checkpoints.ts';
import { candidatePlans, estimateLoop, Game, House, rankPlans, specOf, type GameState, type HouseSpec, type Offer, type Plan, type TraitId } from '../src/engine/index.ts';
import { shiftOf } from '../src/engine/meta/cats.ts';
import { Estimate, WHOLE_HOUSE } from '../src/engine/meta/estimates.ts';
import { sanitize } from '../src/save/sanitize.ts';
import { name } from '../src/text/index.ts';
import { isMain, median, parallel } from './pool.ts';

interface Played { sec: number; loops: number[]; plans: Plan[]; numbers: number[] }
/** The whole house with these seats in every loop and the first card of every draft. */
function whole(spec: HouseSpec, seats: (h: House, last: Plan | null) => Plan): Played {
  const h = House.start(spec);
  h.s.policy = WHOLE_HOUSE;
  h.refresh();
  const draft = () => { while (h.s.drafts.length) if (!h.pickHabit(0).ok) h.skipDraft(); };
  const plans: Plan[] = [];
  const numbers: number[] = [];
  while (!h.s.done) {
    const { loop } = h.s;
    draft();
    const plan = seats(h, plans.at(-1) ?? null);
    const same = JSON.stringify(plan);
    numbers.push(candidatePlans(h, 12).findIndex((p) => JSON.stringify(p) === same) + 1);
    plans.push(plan);
    h.setPlan(shiftOf(h, plan), true);
    while (h.s.loop === loop && !h.s.done) { h.step(); if (h.s.loop === loop && !h.s.done) draft(); }
  }
  return { sec: h.s.at * spec.pace, loops: h.s.log.map((l) => l.sec * spec.pace), plans, numbers };
}
/** How the estimate looks for seats: `first` plans in the first loop, later the seats of the loop before and `later` more. */
const searching = (first: number, later: number, every: number) => (h: House, last: Plan | null): Plan => {
  let best: Plan | null = null;
  let least = Infinity;
  for (const plan of [...(last ? [last] : []), ...candidatePlans(h, last ? later : first)]) {
    const { sec, finished } = estimateLoop(h, plan, h.s.at, { ...WHOLE_HOUSE, stockEvery: every });
    if (!best || (finished && sec < least)) { best = plan; if (finished) least = sec; }
  }
  return best ?? [];
};

interface Job { state: string; card: number }
interface Row { majors: string[]; shown: number; now: Played; best: Played; more: number; former: number }
const run = parallel('card-times', import.meta.url, ({ state, card }: Job): Row => {
  const g = Game.load(sanitize(JSON.parse(state) as GameState).state);
  const offer: Offer = { ...g.s.run.slots.findLast((x) => x.offers.length)!.offers[card]!, estimate: 0 };
  const spec = specOf(g, 0, { kind: 'lot', offer })!;
  const of12 = (h: House): Plan => rankPlans(h, h.s.at, 12, WHOLE_HOUSE)[0]!.plan;
  return {
    majors: offer.majors, shown: new Estimate(spec, null).finish(), now: whole(spec, searching(12, 8, 1)), best: whole(spec, of12),
    more: whole(spec, searching(12, 12, 1)).sec, former: whole(spec, searching(8, 4, 20)).sec,
  };
});

const min = (sec: number) => (sec / 60).toFixed(0);
const seats = (plan: Plan) => plan.map((p) => `${p.posture} ${p.pos + 1}`).join(', ');
if (isMain(import.meta.url)) {
  const jobs: (Job & { at: string })[] = [];
  for (const { id } of await listCheckpoints()) {
    const s = await openCheckpoint((await listCheckpoints()).find((c) => c.id === id)!);
    const cards = s.run.slots.findLast((x) => x.offers.length)?.offers ?? [];
    cards.forEach((_, card) => jobs.push({ at: id, state: JSON.stringify(s), card }));
  }
  const rows = (await run(jobs)).map((r, i) => ({ ...r, at: jobs[i]!.at, card: jobs[i]!.card, ratio: r.shown / r.best.sec }));
  const wrong = rows.filter((r) => Math.abs(r.now.sec / r.shown - 1) > 1e-9).length;
  if (wrong) console.log(`ATTENTION: this file no longer looks for seats as meta/estimates.ts does (${wrong} cards differ); only the first ratio counts`);
  const line = (what: string, l: number[]) => {
    const s = [...l].sort((a, b) => a - b);
    const q = (p: number) => s[Math.round(p * (s.length - 1))]!.toFixed(2);
    console.log(`| ${what} | ${q(0)} | ${q(0.1)} | ${median(s).toFixed(2)} | ${q(0.9)} | ${q(1)} | ${s.filter((x) => x <= 0.85 || x >= 1.25).length} of ${s.length} |`);
  };
  console.log('| Time without saved seats / time with the best of 12 plans | lowest | 10% | median | 90% | highest | outside 0.85-1.25 |\n|---|---|---|---|---|---|---|');
  line('as the card shows it', rows.map((r) => r.ratio));
  line('if the estimate tried 12 plans in every loop', rows.map((r) => r.more / r.best.sec));
  line('as it was: 8 and 4 plans, a purchase every 20 s', rows.map((r) => r.former / r.best.sec));
  console.log('\n| Milestone, card | Traits | Shown, min | Best of 12, min | Ratio | 12 plans | as it was | Best of the 12, loop by loop | Taken by the estimate |\n|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const bold = r.ratio <= 0.85 || r.ratio >= 1.25 ? '**' : '';
    console.log(`| ${r.at} ${r.card + 1} | ${r.majors.map((id) => name(id as TraitId)).join(', ') || '-'} | ${min(r.shown)} | ${min(r.best.sec)} | ${bold}${r.ratio.toFixed(2)}${bold} | ${(r.more / r.best.sec).toFixed(2)} | ${(r.former / r.best.sec).toFixed(2)} | ${r.best.numbers.join(' ')} | ${r.now.numbers.map((n) => n || '-').join(' ')} |`);
  }
  console.log('\n| The loop that loses most | Loop | Estimate, min | Best of 12, min | Seats of the estimate | Best seats |\n|---|---|---|---|---|---|');
  for (const r of rows.filter((x) => x.ratio <= 0.85 || x.ratio >= 1.25)) {
    const k = r.now.loops.map((sec, i) => sec - (r.best.loops[i] ?? 0)).reduce((a, x, i, l) => (x > l[a]! ? i : a), 0);
    console.log(`| ${r.at} ${r.card + 1} | ${k + 1} of ${r.now.loops.length} | ${min(r.now.loops[k]!)} | ${min(r.best.loops[k]!)} | ${seats(r.now.plans[k]!)} | ${seats(r.best.plans[k]!)} |`);
  }
}
