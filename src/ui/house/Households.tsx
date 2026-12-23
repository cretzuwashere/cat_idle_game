// The strip of households. Only there when there is more than one.
import { useComputed } from '@preact/signals';
import type { HouseholdId } from '../../engine/index.ts';
import { fmtTime } from '../../format.ts';
import { t } from '../../text/index.ts';
import { frame, game, live, shown } from '../bridge.ts';
import { houseTime } from '../times.ts';
import { Icon } from '../shell/Icon.tsx';

const count = live(() => game().s.households.length);

export function Households() {
  if (count.value < 2) return null;
  return (
    <div class="households" role="group" aria-label={t('households')}>
      {Array.from({ length: count.value }, (_, i) => <HouseholdChip key={i} id={i as HouseholdId} />)}
    </div>
  );
}

function HouseholdChip({ id }: { id: HouseholdId }) {
  const state = useComputed(() => {
    frame.value;
    const h = game().houses[id];
    return h ? `${h.s.loop + 1} ${h.spec.loops.length} ${h.s.drafts.length ? 1 : 0}` : '';
  });
  const eta = useComputed(() => { // to the end of the house, the same as in "What next"
    frame.value;
    const h = game().houses[id];
    if (!h) return t('idle');
    if (h.whyTopple() === null) return t('ready');
    const left = houseTime(game(), id);
    return left === null ? '' : fmtTime(left);
  });
  const [loop, all, draft] = state.value.split(' ').map(Number);
  return (
    <button class="household" aria-pressed={shown.value === id} onClick={() => { shown.value = id; }}>
      <b class="story">{t(id === 0 ? 'household.front' : 'household.side', { n: id })}</b>
      <span class="num muted">{loop ? `${loop}/${all}` : ''}{loop && eta.value ? ' · ' : ''}{eta}</span>
      {draft === 1 && <span class="badge"><Icon id="card" size={14} /><span class="sr">{t('chooseHabit')}</span></span>}
    </button>
  );
}
