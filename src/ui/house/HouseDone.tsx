// The house is on the floor. The card of what happened, then whatever the outer screens offer next.
import { signal } from '@preact/signals';
import type { GameEvent, LoopRecord } from '../../engine/index.ts';
import { fmtTime } from '../../format.ts';
import { game, shown } from '../bridge.ts';
import { name, t } from '../../text/index.ts';
import { filled, Slot } from '../shell/Slot.tsx';
import { CatPic, MoonPic } from './art.tsx';
import { fresh } from './effects.ts';

export type EndEvent = Extract<GameEvent, { type: 'houseEnd' }>;
/** the last finished front house, until the next one starts */
export const lastEnd = signal<EndEvent | null>(null);

export function HouseDone() {
  const front = shown.value === 0;
  const e = front ? lastEnd.value : null;
  // a side household has only what the game kept of its last house; the front house, after a reload, only the record
  const side = front ? null : game().ended[shown.value];
  const known = front ? e ?? game().s.history.at(-1) : side && { sec: side.sec, stars: 0 };
  const best = e?.log.reduce<LoopRecord | null>((a, b) => (a && a.maxRubble >= b.maxRubble ? a : b), null); // a house may be left before its first Topple
  return (
    <main class={`house-done${fresh.value ? ' house-done-new' : ''}`} data-testid="house-done">
      <section class="done-card panel">
        <div class="done-art"><MoonPic /><CatPic cat="cat_pudding" posture="stare" size={130} /></div>
        <h2>{t(e?.left ? 'houseLeft' : 'houseDone')}</h2>
        <p class="story flavour">{t(e?.left ? 'houseLeftText' : 'houseDoneText')}</p>
        {known && (
          <dl class="facts">
            <div><dt>{t('done.time')}</dt><dd class="num">{fmtTime(known.sec)}</dd></div>
            {e && <><div><dt>{t('done.topples')}</dt><dd class="num">{e.log.length}</dd></div>
            <div><dt>{t('done.items')}</dt><dd class="num">{e.log.reduce((n, l) => n + l.items, 0)}</dd></div>
            <div><dt>{t('done.sweeps')}</dt><dd class="num">{e.log.reduce((n, l) => n + l.sweeps, 0)}</dd></div></>}
            {known.stars > 0 && <div><dt>{t('done.stars')}</dt><dd aria-label={t('done.starsOf', { n: known.stars })}>{'★'.repeat(known.stars)}{'☆'.repeat(Math.max(0, 3 - known.stars))}</dd></div>}
            {e && e.keys > 0 && <div><dt>{t('done.keys')}</dt><dd class="num">+{e.keys}</dd></div>}
          </dl>
        )}
        {best && best.maxRubble > 1 && <p class="note">{t('done.best', { shelves: best.shelves })}</p>}
        <Slot name="houseEnd" />
        {!filled('houseDone') && <p class="muted">{t('nextHouse', { cat: name('cat_biscuit') })}</p>}
      </section>
      <Slot name="houseDone" />
    </main>
  );
}
