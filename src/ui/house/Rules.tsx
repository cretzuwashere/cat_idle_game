// The house rules on the wall: traits, minors, laws, customs, with the counter hint; loops, floors and running clocks.
import { useComputed } from '@preact/signals';
import type { HouseView } from '../../engine/index.ts';
import { fmtTime } from '../../format.ts';
import { houseName as nameOfHouse, ruleAt } from '../../text/content.ts';
import { entry, name, t } from '../../text/index.ts';
import { game, house, shown } from '../bridge.ts';
import { Emblem } from '../../art/index.tsx';
import { Icon } from '../shell/Icon.tsx';
import { Sheet } from '../shell/Sheet.tsx';
import { list } from './Cats.tsx';
import { open, sheet } from './model.ts';

const rulesOf = ({ spec }: HouseView): string[] => [...spec.majors, ...spec.laws, ...spec.customs, ...(spec.bylaw ? [spec.bylaw] : []), ...spec.minors];
/** times in a sentence are the seconds of this house */
export const usePace = () => useComputed(() => house.value?.spec.pace ?? 1);
const useRules = () => useComputed(() => (house.value ? rulesOf(house.value).join(' ') : ''));

/** "The Crooked Kettle House", "Tower", "The First House" */
function houseName(): string {
  const order = game().s.households[shown.value]?.order;
  if (order?.kind === 'lot') {
    const known = nameOfHouse(order.offer.name);
    if (known) return known;
  }
  const v = house.value;
  return v ? t(`house.${v.spec.kind}`, { n: v.spec.address }) : '';
}

export function HouseHead({ slim = false }: { slim?: boolean }) {
  const title = useComputed(houseName);
  const pace = usePace();
  const ids = useRules();
  const loops = useComputed(() => { const v = house.value; return v ? `${v.loop} ${v.loops} ${v.floor} ${v.floors}` : '0 1 0 1'; });
  const lean = useComputed(() => {
    const v = house.value;
    if (!v) return '';
    if (v.lean) return t('lean.on', { x: 2 ** v.lean, time: fmtTime(v.leanIn) });
    return v.leanIn < 90 ? t('lean.soon', { time: fmtTime(v.leanIn) }) : '';
  });
  const clocks = useComputed(() => house.value?.clocks.map((c) => `${name(c.source)} ${fmtTime(c.left)}`).join('|') ?? '');
  const [loop, all, floor, floors] = loops.value.split(' ').map(Number) as [number, number, number, number];
  const perFloor = all / floors;
  const major = list(ids.value)[0];
  const packing = useComputed(() => house.value?.packing ?? false);
  if (slim) return (
    <section class="house-head">
      <button class="rules-slim" onClick={() => open('traits')} aria-label={`${title.value}, ${t('loopOf', { n: loop + 1, all })}. ${t('rulesTitle')}: ${list(ids.value).map(name).join(', ')}`} data-testid="rules">
        <span class="rule-pics">{list(ids.value).slice(0, 4).map((id) => <Emblem key={id} id={id} size={26} />)}</span>
        <span class="rules-text"><b class="story">{title}</b>
          <small class="num loops" aria-label={t('loopOf', { n: loop + 1, all })}>{t('loopOf', { n: loop + 1, all })}{lean.value ? <span class="lean-line"> · {lean}</span> : clocks.value ? ` · ${clocks.value.split('|')[0]}` : packing.value ? <span class="pack-line"> · {t('packingShort')}</span> : list(ids.value).length ? ` · ${list(ids.value).map(name).join(', ')}` : ''}</small></span>
        <Icon id="down" size={18} />
      </button>
    </section>
  );
  return (
    <section class="house-head">
      <div class="house-title">
        <h2>{title}</h2>
        <p class="loops" aria-label={t('loopOf', { n: loop + 1, all })}>
          {Array.from({ length: all }, (_, i) => <i key={i} class={`${i < loop ? 'done' : i === loop ? 'now' : ''}${i && i % perFloor === 0 ? ' stairs' : ''}`} />)}
          <span class="num">{t('loopOf', { n: loop + 1, all })}{floors > 1 && ` · ${t('floorOf', { n: floor + 1, all: floors })}`}</span>
        </p>
      </div>
      {major && (
        <button class="rules" onClick={() => open('traits')}>
          <span class="rule-names">{list(ids.value).map((id) => <b key={id} class="story">{name(id)}</b>)}</span>
          <span class="rule-hint">{entry(major).hint ? t('hintLine', { hint: entry(major).hint! }) : ruleAt(major, pace.value)}</span>
        </button>
      )}
      {(lean.value || clocks.value) && (
        <p class="clocks num">
          {lean.value && <span class="chip chip-alert"><Icon id="lean" size={16} />{lean}</span>}
          {clocks.value && clocks.value.split('|').map((_, i) => <Clock key={i} no={i} />)}
        </p>
      )}
    </section>
  );
}
function Clock({ no }: { no: number }) {
  const text = useComputed(() => { const c = house.value?.clocks[no]; return c ? `${name(c.source)} ${fmtTime(c.left)}` : ''; });
  return <span class="chip"><Icon id="clock" size={16} />{text}</span>;
}

export function RulesSheet() {
  const pace = usePace();
  const ids = useRules();
  return (
    <Sheet title={t('rulesTitle')} onClose={() => { sheet.value = null; }}>
      {!ids.value && <p class="muted">{t('noRules')}</p>}
      <ul class="rule-list">
        {list(ids.value).map((id) => {
          const e = entry(id);
          return <li key={id}><h3>{e.name}</h3><p>{ruleAt(id, pace.value)}</p>{e.hint && <p class="rule-hint">{t('hintLine', { hint: e.hint })}</p>}<p class="story flavour">{e.text}</p></li>;
        })}
      </ul>
    </Sheet>
  );
}
