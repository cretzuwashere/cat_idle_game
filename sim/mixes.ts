// Which big traits meet in the houses of the game? Every way in which a house can come about, over many seeds: the cards of every kind of
// run (also a Uniform Street for every trait, two countries at once, every law), Commissions, lamps, ropes, phases, Dares, Quick Calls,
// the House of the week. Counts loops in which two things meet that exclude each other, and how many different cards a lot has.
//   node sim/mixes.ts [--seeds 40] [--without tr_library+tr_carpet] [--triples]
// --without forgets an exclusion (in memory), to compare; --triples lists the houses with three big traits.
import { parseArgs } from 'node:util';
import { listCheckpoints, openCheckpoint } from '../src/admin/checkpoints.ts';
import { BYLAWS, CALLS, CUSTOMS, DARES, LAWS, PHASES, TOOLS, TRAITS } from '../src/content/index.ts';
import { Game, type HouseSpec, type LawId, type Offer, type PhaseId, type TraitId } from '../src/engine/index.ts';
import { whyContract } from '../src/engine/meta/actions.ts';
import { rowNow } from '../src/engine/meta/base.ts';
import { drawJobs, drawOffers } from '../src/engine/meta/generate.ts';
import { whyCards } from '../src/engine/meta/lots.ts';
import { clash, drawMajors, fits, rulesOf } from '../src/engine/meta/mix.ts';
import { specOf } from '../src/engine/meta/spec.ts';
import { rng } from '../src/engine/rng.ts';

const { values } = parseArgs({ options: { seeds: { type: 'string', default: '40' }, without: { type: 'string' }, triples: { type: 'boolean', default: false } } });
if (values.without) {
  const [a, b] = values.without.split('+') as [TraitId, TraitId];
  for (const [x, y] of [[a, b], [b, a]] as const) TRAITS[x]!.excludes = (TRAITS[x]!.excludes ?? []).filter((id) => id !== y);
}
const ALL = Object.keys(TRAITS) as TraitId[];
const PAIR = ['tr_library', 'tr_carpet'];

interface Count { houses: number; loops: number; illegal: Map<string, number>; pair: number; turns: number; lots: number; cards: number; same: number; corners: number[]; bare: number }
const counts = new Map<string, Count>();
const of = (what: string): Count => counts.get(what) ?? (counts.set(what, { houses: 0, loops: 0, illegal: new Map(), pair: 0, turns: 0, lots: 0, cards: 0, same: 0, corners: [0, 0, 0, 0, 0], bare: 0 }), counts.get(what)!);
const triples = new Map<string, number>();

/** Asks the finished house, not the recipe: what acts in each of its loops. */
function look(what: string, spec: HouseSpec | null): void {
  if (!spec) return;
  const c = of(what);
  c.houses++;
  const known = (id: string) => id in TRAITS || id in LAWS || id in CUSTOMS;
  if (PAIR.every((id) => spec.majors.includes(id as TraitId))) c.turns++;
  spec.loops.forEach((_, i) => {
    c.loops++;
    const ids = [...new Set(spec.sources.filter((x) => !x.kit && known(x.id) && (!x.turn || i % x.turn.of === x.turn.is)).map((x) => x.id))];
    if (PAIR.every((id) => ids.includes(id))) c.pair++;
    ids.forEach((a, n) => ids.slice(n + 1).forEach((b) => { if (clash(a, b)) { const key = [a, b].sort().join(' + '); c.illegal.set(key, (c.illegal.get(key) ?? 0) + 1); } }));
    const big = ids.filter((id) => id in TRAITS);
    if (big.length > 2 && !i) { const key = `${spec.loops[0]!.posts} posts ${spec.laws.join('+') || 'none'} ${ALL.filter((id) => big.includes(id)).join('+')}`; triples.set(key, (triples.get(key) ?? 0) + 1); }
  });
}

/** All lots of the running street, the first card taken every time, and its jobs. */
function street(g: Game, what: string, lots: number, jobs: number): void {
  const { s } = g;
  s.run.slots = [];
  s.run.total = s.run.kind === 'eclipse' || s.run.kind === 'endless' ? null : lots;
  for (let lot = 0; lot < lots; lot++) {
    const offers = drawOffers(g, lot, 0);
    const c = of(what);
    const text = (o: Offer) => [...o.majors].sort().join();
    c.lots++;
    c.cards += offers.length;
    c.same += offers.length - new Set(offers.map((o) => `${text(o)}/${[...o.minors].sort().join()}`)).size;
    if (offers[0]!.majors.length > 1 && !offers[0]!.turns) c.corners[new Set(offers.map(text)).size]!++;
    c.bare += offers.filter((o) => !o.majors.length).length;
    s.run.slots.push({ offers, rerolls: 0, state: 'queued', no: lot + 1, paid: 0, result: null });
    for (const offer of offers) look(what, specOf(g, 0, { kind: 'lot', offer }));
    s.recentMajors = [...s.recentMajors, ...offers[0]!.majors].slice(-2);
  }
  s.run.jobs = drawJobs(g, jobs).map((major) => ({ major, page: 0, state: 'open' }));
  s.run.jobs.forEach((_, job) => look(`${what}, jobs`, specOf(g, 1, { kind: 'commission', job })));
}

const saves = await listCheckpoints();
async function at(id: string): Promise<Game> {
  const c = saves.find((x) => x.id === id);
  if (!c) throw new Error(`no milestone ${id}`);
  const g = Game.load(await openCheckpoint(c));
  g.hurry = true; // no times on the cards
  for (const major of ALL) { g.s.seen[major] ??= 0 as never; g.s.majors[major] = { stars: {}, finished: 1, mastered: true, underLaw: [], lawStars: {} }; }
  return g;
}
const seeds = Array.from({ length: Number(values.seeds) }, (_, i) => 1000 + i);
const saveOf = (kind: string): string => saves.findLast((x) => x.id.startsWith(kind))!.id;
const town = await at(saveOf('town-')), tour = await at(saveOf('tour-')), eclipse = await at(saveOf('eclipse-')), moon = await at(saveOf('moon-')), litter = await at(saveOf('litter-'));
const lotsOf = (g: Game) => rowNow(g).lots;

for (const seed of seeds) {
  for (const g of [town, tour, eclipse, moon, litter]) { g.s.seed = seed; g.s.t += 3600; g.s.run.no = seed; g.s.recentMajors = []; }
  street(litter, 'streets', lotsOf(litter), 0);
  for (const id of [null, ...(Object.keys(BYLAWS) as (keyof typeof BYLAWS)[])]) {
    const def = id ? BYLAWS[id]! : null;
    for (const uniform of def?.uniform ? ALL : [null]) {
      Object.assign(town.s.run, { bylaw: id, uniform });
      street(town, uniform ? `Uniform Street ${PAIR.includes(uniform) ? uniform : '(others)'}` : def?.duplex ? 'districts, Duplex' : 'districts', lotsOf(town) + (def?.lots ?? 0), rowNow(town).commissions);
    }
  }
  const ids = Object.keys(CUSTOMS) as (keyof typeof CUSTOMS)[];
  for (const [i, a] of ids.entries()) {
    tour.s.run.customs = [a] as never;
    street(tour, CUSTOMS[a]!.majors ? 'countries with two traits' : 'countries', lotsOf(tour), rowNow(tour).commissions);
    for (const b of ids.slice(i + 1)) if (fits([a, b])) { tour.s.run.customs = [a, b] as never; street(tour, 'two countries at once', 17, 4); }
  }
  for (const law of Object.keys(LAWS) as LawId[]) {
    eclipse.s.run.law = law;
    street(eclipse, 'Eclipses', 8, 5);
    // an exam: every law and up to three cards of the player's
    const cards = drawMajors(ALL, 3, rulesOf(eclipse.s.run), rng(seed, 'exam', law));
    if (whyCards(eclipse, 'exam', cards) === null) look('exams', specOf(eclipse, 0, { kind: 'designed', use: 'exam', cards, job: 0 }));
  }
  for (const id of Object.keys(PHASES) as PhaseId[]) {
    const def = PHASES[id]!, choice = def.laws?.includes('choice');
    const law = choice ? rng(seed, 'law', id).sample(Object.keys(LAWS) as LawId[], 1)[0]! : null;
    const rules = [...(def.laws ?? []).map((x) => (x === 'choice' ? law! : x)), ...(def.customs ?? []), ...(def.majors ?? [])];
    moon.s.moon.contract = { id, cards: drawMajors(ALL, def.cards, rules, rng(seed, 'cards', id)), law, tool: Object.keys(TOOLS)[0]!, instincts: [] } as never;
    look('phases', specOf(moon, 0, { kind: 'phase' }));
    look('ropes', specOf(moon, 1, { kind: 'commission', job: 0 }));
  }
  for (const g of [town, tour, eclipse]) {
    for (const id of Object.keys(DARES)) look('Dares', specOf(g, 0, { kind: 'dare', id } as never));
    g.s.calls.answered = seed;
    for (const id of Object.keys(CALLS)) look('Quick Calls', specOf(g, 0, { kind: 'call', id } as never));
    look('Towers', specOf(g, 1, { kind: 'tower' }));
    look('House of the week', specOf(g, 0, { kind: 'free', seed, address: 100 }));
  }
}

console.log(`${values.seeds} seeds${values.without ? `, without the exclusion ${values.without}` : ''}`);
console.log(`${''.padEnd(28)}houses    loops  forbidden meetings  loops with Library and Carpet  (houses with both, in turns)   lots  cards  equal cards  cards without a big trait  lots with two traits a house: 1 / 2 / 3 / 4 different mixes on the cards`);
for (const [what, c] of [...counts].sort((a, b) => a[0].localeCompare(b[0]))) {
  console.log(`${what.padEnd(28)}${String(c.houses).padStart(6)} ${String(c.loops).padStart(8)}  ${String([...c.illegal.values()].reduce((a, b) => a + b, 0)).padStart(18)}  ${String(c.pair).padStart(29)}  ${String(c.turns).padStart(29)} ${c.lots
    ? `${String(c.lots).padStart(6)} ${String(c.cards).padStart(6)} ${String(c.same).padStart(12)} ${String(c.bare).padStart(24)}   ${c.corners.slice(1).join(' / ')}` : ''}`);
  for (const [key, n] of c.illegal) console.log(`   ${key}: ${n} loops`);
}
// what a player asks for himself
const why = (g: Game, use: 'commission' | 'corner' | 'exam') => whyCards(g, use, PAIR as TraitId[]);
eclipse.s.run.law = 'law_up' as LawId;
console.log('asked for by hand: exam', why(eclipse, 'exam'), '| Corner House', why(town, 'corner'), '| lamp', why(eclipse, 'commission'),
  '| phases with two cards or more', (Object.keys(PHASES) as PhaseId[]).filter((id) => PHASES[id]!.cards > 1).map((id) => {
    moon.s.moon.phases = []; moon.s.moon.toolsAway = []; moon.s.households.forEach((h) => { h.order = null; h.house = null; });
    const cards = [...PAIR, 'tr_heatwave', 'tr_vacuum'].slice(0, PHASES[id]!.cards);
    return `${id} ${whyContract(moon, { type: 'contract', id, cards, law: PHASES[id]!.laws?.includes('choice') ? 'law_up' : undefined, tool: Object.keys(TOOLS)[0]! } as never)}`;
  }).join(', ') || 'none');
if (values.triples) for (const [key, n] of [...triples].sort((a, b) => b[1] - a[1])) console.log(n, key);
