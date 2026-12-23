// The note on the wall: what is still missing for the Topple, and what it brings. Requirement and reward, always both.
import { useComputed } from '@preact/signals';
import { fmtMul, fmtTime } from '../../format.ts';
import { name, t } from '../../text/index.ts';
import { house } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { GoodPic } from './art.tsx';
import { Hint } from './Hints.tsx';
import { reward } from './model.ts';
import { shelfName } from './Shelf.tsx';

/** What the next Topple brings, as words. */
function rewardText(): string {
  const v = house.value;
  if (!v) return '';
  const r = reward(v);
  if (r.end) return t('reward.end');
  if (r.upstairs) return t('reward.upstairs');
  return [
    r.goods !== null && shelfName(r.goods),
    r.push > 1 && t('reward.push', { x: fmtMul(r.push) }),
    ...r.cats.map(name),
    r.posts > 0 && t(r.posts === 1 ? 'reward.post' : 'reward.posts', { n: r.posts }),
    r.sweep && t('reward.sweep'),
    ...r.postures.map((p) => t('reward.posture', { posture: t(p) })),
    r.habit && t('reward.habit'),
  ].filter(Boolean).join(', ');
}

export function Goal() {
  const top = useComputed(() => { const s = house.value?.shelves.find((x) => x.need !== null); return s ? `${s.goods} ${s.items} ${s.need}` : ''; });
  const gain = useComputed(rewardText);
  const state = useComputed(() => {
    const v = house.value;
    if (!v) return '';
    if (v.toppleWhy === null) return t('goal.ready');
    if (v.vanLeft > 0) return t('goal.van', { time: fmtTime(v.vanLeft) });
    return v.goalEta < 100 * 86400 ? t('goal.eta', { time: fmtTime(v.goalEta) }) : t('goal.never');
  });
  const mode = useComputed(() => { const v = house.value; return !v ? '' : v.toppleWhy === null ? 'ready' : v.vanLeft > 0 ? 'van' : ''; });
  const packing = useComputed(() => house.value?.packing ?? false);
  if (!top.value) return null;
  const [goods, have, need] = top.value.split(' ').map(Number) as [number, number, number];
  return (
    <section class={`goal goal-${mode.value}`} aria-label={t('goal')} data-testid="goal">
      <div class="goal-need">
        <span class="goal-goods" aria-hidden="true">
          {Array.from({ length: Math.min(need, 8) }, (_, i) => <span key={i} class={i < have ? 'got' : 'missing'}><GoodPic goods={goods} size={30} /></span>)}
        </span>
        <p><b class="story">{t('goal.need', { have, need, shelf: shelfName(goods) })}</b><br /><span class="num goal-state">{mode.value === 'van' && <Icon id="van" size={16} />}{state}</span></p>
      </div>
      <p class="goal-gain"><Icon id="card" size={16} /><span><span class="goal-then">{t('goal.then')}</span> {gain}</span></p>
      {packing.value && <p class="goal-pack"><Icon id="box" size={16} />{t('packing')}</p>}
      <Hint at="goal" />
    </section>
  );
}
