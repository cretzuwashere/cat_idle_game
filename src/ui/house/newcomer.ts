// Cats that are new: who has not been introduced yet, who comes next and when, what a new cat could do first. Everything is asked from the
// running game. The card itself is in Arrival.tsx.
import { computed, effect } from '@preact/signals';
import { CATS } from '../../content/index.ts';
import { cleanName } from '../../engine/meta/names.ts';
import type { CatId, Counter, HouseView, PostureId } from '../../engine/index.ts';
import { entry, readNames } from '../../text/index.ts';
import { act, counter, frame, game, house, live, playState, progress, shown } from '../bridge.ts';
import { bare, crew, POSTURES, previewSeat, seatsNow, unlocked } from './model.ts';
import { choosing } from './seating.ts';

// ---------------------------------------------------------------- names
const NONE = {};
const names = live(() => game().s.catNames ?? NONE); // the same object until somebody gets another name, so nothing is drawn again
readNames((cat) => (frame.peek() ? (names.value as Partial<Record<CatId, string>>)[cat] : undefined));

/** What was typed becomes the name; nothing, or the old name, gives the old one back. */
export function rename(cat: CatId, typed: string): void {
  const next = cleanName(typed);
  const wish = next === entry(cat).name ? '' : next;
  if (wish !== (game().s.catNames?.[cat] ?? '')) act({ type: 'nameCat', cat, name: wish });
}

// ---------------------------------------------------------------- who is new
/** The first look at a game, a new one or one from before the cards: whoever is there needs no introduction. */
effect(() => {
  if (!frame.value || progress.value !== null || playState.value !== 'running' || game().s.catsMet) return;
  setTimeout(() => {
    const { s } = game();
    if (!s.catsMet && playState.peek() === 'running') act({ type: 'meetCats', cats: Object.keys(s.cats) as CatId[] });
  });
});

/** The cat whose card is due, '' = none. The one who came first is first. */
export const newcomer = live<CatId | ''>(() => {
  const { cats, catsMet, seen } = game().s;
  if (!catsMet) return '';
  const waiting = (Object.keys(CATS) as CatId[]).filter((id) => cats[id] && !catsMet.includes(id));
  return waiting.sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0))[0] ?? '';
});

// ---------------------------------------------------------------- who comes next
export interface NextCat { cat: CatId; counter: Counter; /** of the counter: houses, Moonlight, or the number of a run */ at: number; left: number }
/** The table is in the order in which they come. */
export function nextCat(): NextCat | null {
  const { cats } = game().s;
  for (const id of Object.keys(CATS) as CatId[]) {
    if (cats[id]) continue;
    const [what, amount] = CATS[id]!.from.split(':') as [Counter, string];
    return { cat: id, counter: what, at: Number(amount), left: Math.max(1, Number(amount) - counter(what)) };
  }
  return null;
}

/** Houses that count for the cats who wait for a number of houses. */
const COUNTED: HouseView['spec']['kind'][] = ['first', 'lot', 'corner', 'capital', 'exam'];
export interface Watching { cat: CatId; until: 'topple' | 'house' }
/** Somebody who comes in with the next Topple, or when this house is over. Exactly one loop before. */
export const watching = computed<Watching | null>(() => {
  const v = house.value;
  if (!v || shown.value !== 0) return null;
  const cat = (Object.keys(v.spec.cats) as CatId[]).find((id) => v.spec.gates[id] === v.loop + 1 && !game().s.cats[id]);
  if (cat) return { cat, until: 'topple' };
  if (v.loop < v.spec.loops.length - 1 || !COUNTED.includes(v.spec.kind)) return null;
  const next = nextCat();
  return next?.counter === 'H' && next.left === 1 ? { cat: next.cat, until: 'house' } : null;
});

// ---------------------------------------------------------------- what they are good at
const MARKS: [stat: string, posture: PostureId][] = [
  ['stare', 'stare'], ['reach2', 'stare'], ['nap', 'nap'], ['shove', 'shove'], ['shoveShelf', 'shove'],
  ['kneadEvery', 'knead'], ['kneadStep', 'knead'], ['kneadKeep', 'knead'],
];
/** The posture this temperament is about; null = it is about something else. */
export function goodAt(cat: CatId): PostureId | null {
  const { temper } = CATS[cat]!;
  const stats = Object.keys({ ...temper.mul, ...temper.add, ...temper.max });
  return MARKS.find(([stat]) => stats.includes(stat))?.[1] ?? null;
}

// ---------------------------------------------------------------- the first job
export interface Job { pos: number; goods: number; posture: PostureId; /** factors, see SeatPreview */ income: number; grown: number; charge: number; /** for a Stare: who gets stronger */ beside: CatId | null }
/**
 * Two things this cat could do now, each on the best free shelf: what she is good at, and the best of the rest. Empty when there is no real
 * choice: no house, no free post, fewer than two seats that change anything, or the cats seat themselves (seating.ts): a job taken here
 * would end that for the whole house without a word. Same numbers as in the Cats panel.
 */
export function firstJobs(cat: CatId): { jobs: Job[]; bare: boolean } {
  const none = { jobs: [], bare: false };
  const v = house.peek();
  if (!v || shown.peek() !== 0 || choosing.peek() || v.spec.fixedPlan || !crew(v).includes(cat) || v.cats.some((c) => c.cat === cat) || v.cats.length >= seatsNow(v)) return none;
  const free = v.shelves.map((_, pos) => pos).filter((pos) => !v.cats.some((c) => c.pos === pos));
  const best: Job[] = [];
  for (const posture of POSTURES) {
    if (!unlocked(v, posture) || (posture === 'nap' && !unlocked(v, 'sweep'))) continue;
    let top: Job | null = null;
    for (const pos of free) {
      const p = previewSeat({ cat, pos, posture });
      if (p.why || p.all) continue;
      const job: Job = { pos, posture, goods: v.shelves[pos]!.goods, income: p.income, grown: p.grown, charge: p.charge, beside: posture === 'stare' ? v.cats.find((c) => Math.abs(c.pos - pos) === 1)?.cat ?? null : null };
      if (!top || job.grown > top.grown * 1.0001 || (posture === 'nap' && job.grown >= top.grown * 0.9999)) top = job; // a Nap leaves the low shelves to others
    }
    if (top && (posture === 'nap' ? top.charge : top.grown) > 1.005) best.push(top);
  }
  best.sort((a, b) => b.grown - a.grown);
  const own = best.find((x) => x.posture === goodAt(cat));
  const jobs = (own ? [own, ...best.filter((x) => x !== own)] : best).slice(0, 2);
  return jobs.length < 2 ? none : { jobs, bare: bare.peek() };
}
