// The first ten minutes (GDD 19): one line at a time, shown once, near the thing it explains. Nothing waits for it.
import { computed, effect, signal } from '@preact/signals';
import type { Game, HouseView } from '../../engine/index.ts';
import { t } from '../../text/index.ts';
import { act, counter, frame, game, house, progress, shown } from '../bridge.ts';
import { change, settings } from '../settings.ts';
import { tab } from '../registry.ts';
import { hinting } from '../toasts.ts';
import { sheet, unlocked, whyRead } from './model.ts';

interface HintDef {
  id: string; // text key `hint.<id>`
  at: string;
  when(v: HouseView, g: Game): boolean;
  /** learned; missing = it goes after a while */
  done?(v: HouseView, g: Game): boolean;
  sec?: number; // longest time on screen, default 40
}
const first = (v: HouseView) => v.spec.kind === 'first';

const HINTS: HintDef[] = [
  { id: 'push', at: 'push', when: (v) => first(v) && v.loop === 0 && !v.shelves[0]!.items, done: (v) => v.shelves[0]!.items > 0 || v.cash >= 5 },
  { id: 'stock', at: 'stock-0', when: (v) => first(v) && v.loop === 0 && !v.shelves[0]!.items && v.cash >= 5, done: (v) => v.shelves[0]!.items > 0 },
  { id: 'seat', at: 'seat-0', when: (v) => first(v) && v.loop === 0 && v.cats.length > 0, sec: 14 },
  { id: 'product', at: 'income', when: (v) => first(v) && v.loop === 0 && v.shelves[1]!.items > 0, sec: 14 },
  { id: 'goal', at: 'goal', when: (v, g) => first(v) && v.loop === 0 && (v.shelves[1]!.items > 1 || g.s.t > 200), done: (v) => v.loop > 0, sec: 20 },
  { id: 'why', at: 'income', when: (v, g) => first(v) && (g.s.t > 240 || v.loop > 0), done: () => sheet.value === 'why' || whyRead.value, sec: 20 },
  { id: 'sweep', at: 'sweep', when: (v) => unlocked(v, 'sweep') && v.loop <= 2 && v.shelves[0]!.items > 3, done: () => false, sec: 16 },
  { id: 'paws', at: 'push', when: (v) => first(v) && v.loop === 1 && v.loopTime > 6, done: (v) => v.paws >= 1.5, sec: 25 },
  { id: 'max', at: 'amount', when: (v) => v.loop >= 1 && v.loopTime > 45, sec: 12 },
  { id: 'full', at: 'zoom', when: (v) => unlocked(v, 'sweep') && v.zoom >= 1 && v.shelves.some((s) => s.items >= 8), done: (v) => v.zoom < 1, sec: 25 },
  { id: 'nap', at: 'cats', when: (v) => first(v) && unlocked(v, 'nap') && v.loopTime > 90, done: (v) => v.cats.some((c) => c.posture === 'nap'), sec: 16 },
  { id: 'second', at: 'cats', when: (v) => first(v) && v.loop === 1 && v.cats.length < v.posts, done: (v) => v.cats.length >= v.posts, sec: 40 },
  { id: 'packing', at: 'goal', when: (v) => v.packing, sec: 20 },
];

const active = signal<{ id: string; since: number; house: number } | null>(null);
export const anchor = computed(() => HINTS.find((h) => h.id === active.value?.id)?.at ?? null);

effect(() => { hinting.value = ['push', 'amount', 'income'].includes(anchor.value ?? ''); }); // they stand right above the bar

export function read(id: string): void {
  if (!settings.peek().hints.includes(id)) change({ hints: [...settings.peek().hints, id] });
  if (active.peek()?.id === id) active.value = null;
}

/** Runs with the frame; cheap, because it looks at one hint while one is open and at a dozen plain comparisons otherwise. */
effect(() => {
  if (!frame.value) return; // before the first tick there is no game
  const v = house.value;
  const now = active.peek();
  if (progress.value !== null) return;
  if (!v) { if (now) active.value = null; return; }
  const g = game();
  if (now) {
    if (now.house !== v.spec.seed) { active.value = null; return; } // another house: the line may make no sense there
    const def = HINTS.find((h) => h.id === now.id)!;
    if (def.done?.(v, g) || Date.now() - now.since > (def.sec ?? 40) * 1000) read(now.id);
    return;
  }
  if (counter('H') > 2) return; // an old hand with a new browser
  const known = settings.value.hints;
  const next = HINTS.find((h) => !known.includes(h.id) && h.when(v, g) && !h.done?.(v, g));
  if (next) active.value = { id: next.id, since: Date.now(), house: v.spec.seed };
});

/** The first cat needs nobody to tell her where to sit. From the first Topple on the player decides. */
effect(() => {
  if (!frame.value) return;
  const v = house.value;
  if (!v || progress.value !== null || !first(v) || v.loop > 0 || v.cats.length || v.shelves[0]!.items < 2 || counter('H') > 0) return;
  setTimeout(() => { if (!house.peek()?.cats.length) act({ type: 'place', hh: shown.peek(), cat: 'cat_pudding', pos: 0, posture: 'shove' }); });
});

/** Put next to the thing; it floats over the page and never moves anything. */
export function Hint({ at }: { at: string }) {
  const id = active.value?.id;
  if (!id || anchor.value !== at || tab.value !== 'house') return null; // the head is on every page, what it talks about is not
  return (
    <div class={`hint hint-${at.split('-')[0]}`} role="status" data-testid="hint">
      <button onClick={() => read(id)}>{t(`hint.${id}`)}<span class="sr"> {t('close')}</span></button>
    </div>
  );
}
