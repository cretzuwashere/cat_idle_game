// The house rules on the wall: traits, minors, laws, customs, with the counter hint; loops, floors and running clocks.
import { useComputed } from '@preact/signals';
import type { HouseView } from '../../engine/index.ts';
import { fmtMul, fmtTime } from '../../format.ts';
import { ruleAt, time } from '../../text/content.ts';
import { entry, name, t } from '../../text/index.ts';
import { game, house, shown } from '../bridge.ts';
import { Emblem } from '../../art/index.tsx';
import { standing } from '../meta/read.ts';
import { Icon } from '../shell/Icon.tsx';
import { Sheet } from '../shell/Sheet.tsx';
import { list } from './Cats.tsx';
import { FALLS, leaning, leanTimes, open, sheet } from './model.ts';

const rulesOf = ({ spec }: HouseView): string[] => [...spec.majors, ...spec.laws, ...spec.customs, ...(spec.bylaw ? [spec.bylaw] : []), ...spec.minors];
/** times in a sentence are the seconds of this house */
export const usePace = () => useComputed(() => house.value?.spec.pace ?? 1);
const useRules = () => useComputed(() => (house.value ? rulesOf(house.value).join(' ') : ''));

/** The same name as in all lists. The view comes first: without it nothing here would notice that another house stands. */
const houseName = (): string => (house.value ? standing(shown.value) : '');
/** What a Dare, a Quick Call or a phase asks is a rule of the house, although it is no trait. */
const useTask = () => useComputed(() => {
  if (!house.value) return '';
  const { households, moon } = game().s;
  const order = households[shown.value]?.order;
  return order?.kind === 'dare' || order?.kind === 'call' ? order.id : order?.kind === 'phase' ? moon.contract?.id ?? '' : '';
});

export function HouseHead({ slim = false }: { slim?: boolean }) {
  const title = useComputed(houseName);
  const task = useTask();
  const pace = usePace();
  const ids = useRules();
  const loops = useComputed(() => { const v = house.value; return v ? `${v.loop} ${v.loops} ${v.floor} ${v.floors}` : '0 1 0 1'; });
  const lean = useComputed(() => {
    const v = house.value;
    if (!v) return '';
    const at = v.lean ? leanTimes() : null;
    if (at) {
      const x = fmtMul(at.mul ** v.lean);
      return leaning.value === FALLS ? t('lean.falls', { x }) : t('lean.on', { x, time: fmtTime(v.leanIn) });
    }
    return v.leanIn < 90 ? t('lean.soon', { time: fmtTime(v.leanIn) }) : '';
  });
  const clocks = useComputed(() => house.value?.clocks.map((c) => `${name(c.source)} ${fmtTime(c.left)}`).join('|') ?? '');
  const [loop, all, floor, floors] = loops.value.split(' ').map(Number) as [number, number, number, number];
  const perFloor = all / floors;
  const major = list(ids.value)[0];
  const rules = [task.value && ruleAt(task.value, pace.value), ...list(ids.value).map(name)].filter(Boolean).join(', ').replace('., ', '. '); // the task has its name in the title
  const packing = useComputed(() => house.value?.packing ?? false);
  if (slim) return (
    <section class="house-head">
      <button class="rules-slim" onClick={() => open('traits')} aria-label={`${title.value}, ${t('loopOf', { n: loop + 1, all })}. ${t('rulesTitle')}: ${rules}`} data-testid="rules">
        <span class="rule-pics">{list(ids.value).slice(0, title.value.length > 22 ? 1 : 4).map((id) => <Emblem key={id} id={id} size={26} />)}</span>
        <span class="rules-text"><b class="story">{title}</b>
          <small class="num loops" aria-label={t('loopOf', { n: loop + 1, all })}>{t('loopOf', { n: loop + 1, all })}{lean.value ? <span class="lean-line"> · {lean}</span> : clocks.value ? ` · ${clocks.value.split('|')[0]}` : packing.value ? <span class="pack-line"> · {t('packingShort')}</span> : ''}{rules ? ` · ${rules}` : ''}</small></span>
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
      {(task.value || major) && (
        <button class="rules" onClick={() => open('traits')} data-testid="rules-wide">
          <span class="rule-names">{list(ids.value).map((id) => <b key={id} class="story">{name(id)}</b>)}</span>
          {task.value && <span class="rule-hint" data-testid="task-rule">{ruleAt(task.value, pace.value)}</span>}
          {major && <span class="rule-hint">{entry(major).hint ? t('hintLine', { hint: entry(major).hint! }) : ruleAt(major, pace.value)}</span>}
        </button>
      )}
      {(lean.value || clocks.value) && (
        <p class="clocks num">
          {lean.value && <button class="chip chip-alert" onClick={() => { sheet.value = 'traits'; }} data-testid="lean"><Icon id="lean" size={16} />{lean}</button>}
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
  const task = useTask();
  const ids = useRules();
  const lean = useComputed(() => {
    house.value;
    const at = leanTimes();
    return at ? t(at.fall > at.start ? 'lean.rule' : 'lean.ruleLate', { start: time(at.start), fall: time(at.fall), fast: time(at.fast) }) : '';
  });
  return (
    <Sheet title={t('rulesTitle')} onClose={() => { sheet.value = null; }}>
      {!task.value && !ids.value && !lean.value && <p class="muted">{t('noRules')}</p>}
      <ul class="rule-list">
        {[...list(task.value), ...list(ids.value)].map((id) => {
          const e = entry(id);
          return <li key={id}><h3>{e.name}</h3><p>{ruleAt(id, pace.value)}</p>{e.hint && <p class="rule-hint">{t('hintLine', { hint: e.hint })}</p>}<p class="story flavour">{e.text}</p></li>;
        })}
        {lean.value && <li><h3>{t('lean')}</h3><p data-testid="lean-rule">{lean}</p></li>}
      </ul>
    </Sheet>
  );
}
