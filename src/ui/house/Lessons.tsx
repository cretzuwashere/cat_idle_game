// "Why does it do that?": one short card per thing, beside the wall, once, when it first matters. It stays until it is closed, nothing waits
// for it, and the ? in the head opens all of them that were met so far.
import { useComputed } from '@preact/signals';
import type { HouseView } from '../../engine/index.ts';
import { fmt } from '../../format.ts';
import { t } from '../../text/index.ts';
import { counter, house, live, progress, seen } from '../bridge.ts';
import { change, settings } from '../settings.ts';
import { Icon, type IconId } from '../shell/Icon.tsx';
import { running, unlocked } from './model.ts';

interface Lesson {
  id: string; // text keys `learn.<id>`, `.what`, `.so`
  icon: IconId;
  /** in the list behind the ? */
  met(): boolean;
  /** by itself on the House tab; missing = only in the list */
  when?(v: HouseView): boolean;
}
const first = (v: HouseView) => v.spec.kind === 'first';

const LESSONS: Lesson[] = [
  { id: 'topple', icon: 'house', met: () => true },
  { id: 'push', icon: 'paw', met: () => true },
  { id: 'jobs', icon: 'stare', met: () => seen('ba_stare'), when: (v) => first(v) && v.loop === 1 && v.cats.length > 1 },
  { id: 'van', icon: 'van', met: () => seen('ba_van'), when: (v) => first(v) && v.loop >= 1 && v.vanLeft > 1 && v.shelves.some((s) => s.why === 'van') },
  { id: 'zoom', icon: 'sweep', met: () => seen('ba_sweep'), when: (v) => first(v) && unlocked(v, 'sweep') && v.shelves[0]!.items > 2 },
  { id: 'habits', icon: 'card', met: () => counter('T') >= 3 },
  { id: 'nap', icon: 'nap', met: () => seen('ba_nap'), when: (v) => first(v) && unlocked(v, 'nap') && v.loopTime > 20 },
  { id: 'lean', icon: 'lean', met: () => seen('ba_lean'), when: (v) => v.lean > 0 },
  { id: 'knead', icon: 'knead', met: () => seen('ba_knead'), when: (v) => !first(v) && unlocked(v, 'knead') && v.loopTime > 5 },
];

const key = (id: string) => `learn-${id}`;
const close = (id: string): void => { change({ hints: [...settings.peek().hints, key(id)] }); };

/** Numbers in the texts come from the house. */
function numbers(): Record<string, string | number> {
  const st = running()?.st;
  return { every: fmt(st?.kneadEvery ?? 10), steps: st?.kneadCap ?? 12 };
}

let on = ''; // one that is open stays, whatever happens in the house
const current = live(() => {
  const v = house.value;
  if (!v || progress.value !== null || counter('H') > 2) return on = ''; // an old hand looks behind the ? when she wants to
  const known = settings.value.hints;
  if (on && !known.includes(key(on))) return on;
  return on = LESSONS.find((x) => x.when && !known.includes(key(x.id)) && x.when(v))?.id ?? '';
});

const Body = ({ id }: { id: string }) => {
  const so = t(`learn.${id}.so`, numbers());
  return <><p>{t(`learn.${id}.what`, numbers())}</p>{so !== `learn.${id}.so` && <p class="lesson-so">{so}</p>}</>;
};

export function LessonCard() {
  const id = current.value;
  if (!id) return null;
  return (
    <section class="lesson" data-testid="lesson" aria-label={t(`learn.${id}`)}>
      <Icon id={LESSONS.find((x) => x.id === id)!.icon} size={26} />
      <div><h2>{t(`learn.${id}`)}</h2><Body id={id} /></div>
      <button class="btn" onClick={() => close(id)}>{t('gotIt')}</button>
    </section>
  );
}

/** Behind the ?: everything met so far. */
export function LessonList() {
  const ids = useComputed(() => LESSONS.filter((x) => x.met()).map((x) => x.id).join(' '));
  return (
    <div class="lessons">
      {ids.value.split(' ').map((id) => (
        <section key={id} class="lesson-row"><Icon id={LESSONS.find((x) => x.id === id)!.icon} size={24} /><div><h3>{t(`learn.${id}`)}</h3><Body id={id} /></div></section>
      ))}
    </div>
  );
}
