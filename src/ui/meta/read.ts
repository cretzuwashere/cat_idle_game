// How the outer screens read the game. Their lists change rarely and cost more than the numbers of a house, so they are read
// twice a second and once after every tap, as plain data; a component renders again only when that data is different.
import { computed, effect, signal, useComputed } from '@preact/signals';
import { useMemo } from 'preact/hooks';
import { metaViews, type Action, type Game, type HouseholdId, type HouseOrder, type LotResult, type MetaViews, type Result, type RunKind, type RunOrder } from '../../engine/index.ts';
import { CALLS, KEYS, RUNS } from '../../content/index.ts';
import { houseName } from '../../text/content.ts';
import { name, t, WORDS } from '../../text/index.ts';
import { act, frame, game } from '../bridge.ts';

// ---------------------------------------------------------------- reading
let known: Game | null = null;
let read: MetaViews;
export function views(): MetaViews {
  if (known !== game()) { known = game(); read = metaViews(known); }
  return read;
}
const stamp = signal(0);
/** twice a second, and at once after go() */
export const beat = computed(() => `${Math.floor(frame.value / 5)} ${stamp.value}`);

/** Plain data for a screen. What the reader depends on besides the game must be a signal. */
export function useView<T>(get: () => T): T {
  const json = useComputed(() => { beat.value; return JSON.stringify(get()) ?? 'null'; });
  return useMemo(() => JSON.parse(json.value) as T, [json.value]);
}
/** The same for one line of text. */
export const useLine = (get: () => string) => useComputed(() => { beat.value; return get(); });

/** act() for the outer screens: they show the result at once. */
export function go(a: Action): Result {
  const r = act(a);
  stamp.value++;
  return r;
}

// ---------------------------------------------------------------- what this device has looked at already: the quiet marker
const KEY = 'cat_idle_game:meta-ui';
/** ids that get a marker until their place was visited */
const MARKED = /^(sy|da|au|cu|law|lm|sv|ml|ph|qc)_/;
interface Looked { seed: number; ids: string[] }
const looked = signal<Looked | null>(null);
function load(): Looked | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Looked | null;
    return x && typeof x.seed === 'number' && Array.isArray(x.ids) ? x : null;
  } catch { return null; }
}
effect(() => {
  if (!frame.value) return;
  const { s } = game();
  if (looked.peek()?.seed === s.seed) return;
  const stored = load();
  // another game or another browser: nothing in it is news, except what an update has just added
  looked.value = stored?.seed === s.seed ? stored : { seed: s.seed, ids: Object.keys(s.seen).filter((id) => MARKED.test(id) && !game().caughtUp.includes(id)) };
});
export const isNew = (id: string): boolean => !!looked.value && id in game().s.seen && MARKED.test(id) && !looked.value.ids.includes(id);
export function look(ids: readonly string[]): void {
  const now = looked.peek();
  const fresh = ids.filter(isNew);
  if (!now || !fresh.length) return;
  looked.value = { ...now, ids: [...now.ids, ...fresh] };
  try { localStorage.setItem(KEY, JSON.stringify(looked.value)); } catch { /* the marker comes back next time */ }
}

// ---------------------------------------------------------------- names
export const runTitle = (kind: RunKind, index: number): string => t(`run.${kind}`, { n: index });
/** Before its first Topple nobody walks out of a house that was built; small houses can be left at any time. */
export function tooEarly(hh: HouseholdId): boolean {
  const kind = game().s.households[hh]?.order?.kind;
  return !!kind && !['dare', 'call', 'again', 'free', 'phase'].includes(kind) && !game().houses[hh]?.s.log.length;
}
/** Slow clock of the houses of this run: times in their rules are shown as the player will see them. */
export function runPace(): number {
  const { run } = game().s;
  const rows = RUNS[run.kind] ?? [];
  return rows[Math.min(run.index, rows.length) - 1]?.pace ?? 1;
}
/** what is special about this run: bylaw, country, law */
export const runRule = (r: { bylaw: string | null; customs: string[]; law: string | null; uniform?: string | null }): string[] =>
  [r.bylaw, ...r.customs, r.law].filter((x): x is string => !!x);

/** The one name of a house: in the head, in every list, in the queue. */
export function orderName(o: HouseOrder | null, kind: RunKind = game().s.run.kind): string {
  if (!o) return t('idle');
  switch (o.kind) {
    case 'lot': return houseName(o.offer.name);
    case 'commission': case 'designed':
      return o.kind === 'designed' && o.use !== 'commission' ? t(`designed.${o.use}`) : jobName(o.job ?? null, kind);
    case 'tower': return t('house.tower');
    case 'dare': return `${t('house.dare')}: ${name(o.id)}`;
    case 'call': return `${t('house.call')}: ${name(o.id)}`;
    case 'phase': return name(game().s.moon.contract?.id ?? 'ph_1');
    case 'finale': return t('house.finale');
    case 'again': return t(`house.${o.mode}`);
    case 'free': return o.week ? t('free.week') : t('free.seed', { n: o.seed });
  }
}
/** The house that stands in this household, or "no house". The first one of all has no order. */
export function standing(hh: HouseholdId): string {
  const { s, houses } = game();
  return houses[hh]?.spec.kind === 'first' ? t('house.first') : orderName(s.households[hh]?.order ?? null);
}
/** "Postcard: Butterfingers"; where nobody asked for a trait, "Rope 2". */
export function jobName(job: number | null, kind: RunKind = game().s.run.kind): string {
  const major = job === null ? null : game().s.run.jobs[job]?.major;
  return major ? `${jobWord(kind)}: ${name(major)}` : job === null || job < 0 ? jobWord(kind) : `${jobWord(kind)} ${job + 1}`;
}
/** A Commission is a postcard on tour, a lamp in an Eclipse, a rope under the New Moon. */
export const jobWord = (kind: RunKind): string => t(kind === 'country' ? 'job.postcard' : kind === 'eclipse' ? 'job.lamp' : kind === 'moon' ? 'job.rope' : 'job.commission');
export const lotName = (lot: LotResult): string => (lot.name ? houseName(lot.name) : `designed.${lot.kind}` in WORDS ? t(`designed.${lot.kind}`) : t(`house.${lot.kind}`, { n: lot.address }));
export const callRules = (id: string): string[] => [CALLS[id as keyof typeof CALLS]?.major].filter((x): x is Exclude<typeof x, undefined> => !!x && x !== 'random');
export const branchOf = (id: string): string => KEYS[id as keyof typeof KEYS]!.branch;

/** the run order somebody may have half chosen, checked without "the present run is not over yet" */
export function whyRunOrder(o: RunOrder): string | null {
  const why = views().whyRun(o);
  return why === 'notNow' || (why === 'needMore' && !game().s.run.complete) ? null : why;
}
