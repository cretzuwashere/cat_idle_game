// For the admin panel and for tests of later layers: puts the game in front of any run. Everything on the way is paid through the
// code a player goes through; only the houses are over at once.
import { LAWS, PHASES, STARS, TOOLS } from '../../content/index.ts';
import type { Game } from '../game.ts';
import type { HouseholdId, HouseOrder, RunKind, RunOrder } from '../meta-types.ts';
import { rng } from '../rng.ts';
import type { LawId, PhaseId, Result, StarId, ToolId, TraitId } from '../types.ts';
import { no, OK } from './base.ts';
import { begin, wake } from './flow.ts';
import { landmarkCards } from './generate.ts';
import { darkThings, ladderBought, whyStar } from './kit.ts';
import { nextSlot, phaseCards } from './lots.ts';
import { drawMajors, fits } from './mix.ts';
import { beginRun, defaultRun, nextKind, whyRun } from './runs.ts';

/** Ends the house of a household at once. */
export function finishHouseNow(g: Game, hh: HouseholdId = 0): Result {
  return g.withHouse(hh, (h) => {
    const { s, spec } = h;
    for (let i = s.log.length; i < spec.loops.length; i++) s.log.push({ ...s.rec, postures: {}, shelves: spec.loops[i]!.shelves, floor: spec.loops[i]!.floor, sec: 1 });
    s.loop = spec.loops.length - 1;
    s.done = true;
    s.drafts = [];
    g.loopsSeen[hh] = s.log.length;
    return OK;
  }, false);
}

/** Answers what waits for a choice and would stop the run. */
function choose(g: Game): void {
  const { s } = g;
  s.town.plots.forEach((_, plot) => {
    const [id] = landmarkCards(g, plot);
    if (id) g.dispatch({ type: 'landmark', plot, id });
  });
  while (s.run.lamps.won > s.run.lamps.lit) {
    const [id] = darkThings(s);
    if (!id || !g.dispatch({ type: 'relight', id }).ok) break;
  }
}

/** Finishes the running run through the ordinary reward path. */
export function finishRunNow(g: Game): Result {
  const { run } = g.s;
  for (let i = 0; i < 400 && g.s.run === run && !run.complete; i++) {
    if (!step(g)) return no('notNow');
    choose(g);
  }
  return run.complete || g.s.run !== run ? OK : no('notNow');
}

/** One house of the present run, by whoever may build it. False = nothing left that can be done. */
function step(g: Game): boolean {
  const { s } = g;
  const { run } = s;
  const busy = s.households.find((h) => h.house && h.order?.kind !== 'tower');
  if (busy) return finishHouseNow(g, busy.id).ok;
  if (run.kind === 'finale') return g.dispatch({ type: 'pushMoon' }).ok;
  const go = (hh: HouseholdId, order: HouseOrder): true => { begin(g, hh, order); return true; };
  const job = run.jobs.findIndex((x) => x.state !== 'done');
  if (job >= 0) {
    const side: HouseholdId = run.kind === 'district' || run.kind === 'eclipse' ? 0 : 1;
    if (g.houses[side]) return finishHouseNow(g, side).ok; // a Tower gives way
    return go(side, { kind: 'commission', job });
  }
  const card = nextSlot(g)?.slot.offers[0];
  if (card) return go(0, { kind: 'lot', offer: card });
  if (run.kind !== 'moon') return false;
  return s.moon.contract ? go(0, { kind: 'phase' }) : sign(g);
}

/** Signs the first phase that is left, with cards that fit and the first tool that is left. */
export function sign(g: Game): boolean {
  const { moon, seed } = g.s;
  const id = (Object.keys(PHASES) as PhaseId[]).find((x) => !moon.phases.includes(x));
  const tool = (Object.keys(TOOLS) as ToolId[]).find((x) => !moon.toolsAway.includes(x));
  if (!id || !tool) return false;
  const def = PHASES[id]!;
  const choice = def.laws?.includes('choice') ? (Object.keys(LAWS) as LawId[])[0]! : null;
  const rules = [...(def.laws ?? []).map((x) => (x === 'choice' ? choice! : x)), ...(def.customs ?? []), ...(def.majors ?? [])];
  let cards: TraitId[] = [];
  for (let i = 0; i < 50 && (cards.length < def.cards || !fits([...cards, ...rules])); i++) cards = drawMajors(phaseCards(g), def.cards, rules, rng(seed, 'sign', id, i));
  return g.dispatch({ type: 'contract', id, tool, cards, ...(choice ? { law: choice } : {}) }).ok;
}

const ROAD: RunKind[] = ['first', 'litter', 'district', 'country', 'eclipse', 'moon', 'finale', 'endless'];

/**
 * Starts any later run. Earlier ones are finished with default choices; the order is used if it is legal by then, else a default one.
 * stay = false: this run is only passed through as well, so nobody will read the times on its first cards.
 */
export function forceRun(g: Game, order: RunOrder, stay = true): Result {
  const { s } = g;
  if (ROAD.indexOf(order.kind) < ROAD.indexOf(s.run.kind)) return no('order'); // there is no way back
  s.nextRuns = [];
  try { return walk(g, order, stay); } finally { g.hurry = false; }
}

function walk(g: Game, order: RunOrder, stay: boolean): Result {
  const { s } = g;
  for (let i = 0; i < 60; i++) {
    g.hurry = true;
    const done = finishRunNow(g);
    if (!done.ok) return done;
    if (!s.run.complete) { // house 1 has led into street 1
      if (order.kind === s.run.kind) return OK;
      continue;
    }
    if (nextKind(g) === 'moon' && !ladderBought(s)) buyLadder(g);
    const here = nextKind(g) === order.kind;
    if (!here && ROAD.indexOf(nextKind(g)) > ROAD.indexOf(order.kind)) return no('order');
    g.hurry = !here || !stay;
    beginRun(g, here && !whyRun(g, order) ? order : defaultRun(g));
    wake(g); // the cards of the first lot
    if (here) return OK;
  }
  return no('notNow');
}

function buyLadder(g: Game): void {
  const id = (Object.keys(STARS) as StarId[]).find((x) => STARS[x]!.opens === 'moon')!;
  if (whyStar(g, id) === 'cost') g.s.moon.light = STARS[id]!.cost;
  g.dispatch({ type: 'buyStar', id });
}
