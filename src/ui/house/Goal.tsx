// The note on the wall: what is still missing for the Topple, and what it brings. Requirement and reward, always both.
import { useComputed } from '@preact/signals';
import { fmtMul, fmtTime } from '../../format.ts';
import { t } from '../../text/index.ts';
import { game, house, shown } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { WatchLine } from './Arrival.tsx';
import { GoodPic } from './art.tsx';
import { Hint } from './Hints.tsx';
import { heavierText, reward, starTime, toGo } from './model.ts';
import { shelfName } from './Shelf.tsx';

/** What the next Topple brings, as words. A cat is not in the list: she has a line of her own, without a name. */
function rewardText(): string {
  const v = house.value;
  if (!v) return '';
  const r = reward(v);
  if (v.spec.kind === 'first' && v.loop === 0 && r.goods !== null) // four unknown words at once teach nothing
    return [shelfName(r.goods), t('reward.trick'), t('reward.push', { x: fmtMul(r.push) }), heavierText(r.heavier)].filter(Boolean).join(', ');
  if (r.end) return t('reward.end');
  const weight = heavierText(r.heavier);
  if (r.upstairs) return [t('reward.upstairs'), weight].filter(Boolean).join(', ');
  return [
    r.goods !== null && shelfName(r.goods),
    r.posts > 0 && t(r.posts === 1 ? 'reward.post' : 'reward.posts', { n: r.posts }),
    r.sweep && t('reward.sweep'),
    ...r.postures.map((p) => t('reward.posture', { posture: t(p) })),
    r.habit && t('reward.habit'),
    r.push > 1 && t('reward.push', { x: fmtMul(r.push) }), // after what is new, and right before what the new shelf weighs
    weight,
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
    const eta = toGo.value;
    return eta === null ? t('goal.never') : t('goal.eta', { time: fmtTime(eta) });
  });
  const mode = useComputed(() => { const v = house.value; return !v ? '' : v.toppleWhy === null ? 'ready' : v.vanLeft > 0 ? 'van' : ''; });
  const packing = useComputed(() => house.value?.packing ?? false);
  const star = useComputed(() => {
    const v = house.value;
    const time = v && v.loop > 0 ? starTime(v) : null;
    if (!v || time === null) return '';
    const gone = (game().houses[shown.value]?.s.at ?? 0) * v.spec.pace;
    return t(gone <= time ? 'goal.star' : 'goal.starGone', { time: fmtTime(time), left: fmtTime(time - gone) });
  });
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
      <WatchLine />
      {star.value && <p class="goal-star num"><span aria-hidden="true">★</span><span>{star}</span></p>}
      {packing.value && <p class="goal-pack"><Icon id="box" size={16} />{t('packing')}</p>}
      <Hint at="goal" />
    </section>
  );
}
