// Everything about one shelf: what a Sweep would change, and who sits here.
import { useComputed, type ReadonlySignal } from '@preact/signals';
import { fmt, fmtGain, fmtMul, fmtTime } from '../../format.ts';
import { entry, t } from '../../text/index.ts';
import { act, house, shown } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { SeatPicker } from './Cats.tsx';
import { selected, sweepOffers, sweepReturns, unlocked } from './model.ts';

/** `beside` = the Cats panel is on the same screen and answers the same question: then the seats are in a fold. */
export function ShelfCard({ pos, beside }: { pos: number; beside?: boolean }) {
  const row = useComputed(() => house.value?.shelves[pos]);
  const goods = useComputed(() => row.value?.goods ?? -1);
  const isTop = useComputed(() => row.value?.need !== null);
  const sweeps = useComputed(() => !!house.value && unlocked(house.value, 'sweep'));
  const items = useComputed(() => fmt(row.value?.items ?? 0));
  const factor = useComputed(() => fmtMul(row.value?.factor ?? 1));
  const rubble = useComputed(() => fmtMul(row.value?.rubble ?? 1));
  if (goods.value < 0) return null;
  return (
    <div class="shelf-card" data-testid="shelf-card">
      <p class="story flavour">{entry(`sh_${goods.value + 1}`).text}</p>
      <dl class="facts">
        <Fact label={t('items')} value={items} /><Fact label={t('shelfFactor')} value={factor} /><Fact label={t('rubble')} value={rubble} />
      </dl>
      {isTop.value ? <p class="note">{t('topNote')}</p> : sweeps.value && <SweepPreview goods={goods.value} />}
      {beside ? <details class="seat-fold"><summary>{t('seatWho')}</summary><SeatPicker key={pos} pos={pos} /></details> : <SeatPicker key={pos} pos={pos} />}
    </div>
  );
}
const Fact = ({ label, value }: { label: string; value: ReadonlySignal<string> }) => <div><dt>{label}</dt><dd class="num">{value}</dd></div>;

/** Before and after, answered by the engine on a copy. */
function SweepPreview({ goods }: { goods: number }) {
  const o = useComputed(() => sweepOffers.value[goods]);
  const pick = (read: (x: NonNullable<typeof o.value>, d: number) => string) => useComputed(() => (o.value ? read(o.value, house.value?.spec.decades ?? 0) : ''));
  const items = pick((x) => fmt(x.items));
  const rubble0 = pick((x) => fmtMul(x.rubbleBefore));
  const rubble1 = pick((x) => fmtMul(x.rubbleAfter));
  const income0 = pick((x, d) => fmt(x.incomeBefore, d));
  const income1 = pick((x, d) => fmt(x.incomeAfter, d));
  const change = pick((x) => fmtGain(x.income));
  const cost = pick((x) => (x.cost > 0 ? t('sweepCost', { n: fmt(x.cost) }) : ''));
  const blocked = useComputed(() => (!o.value ? 'locked' : o.value.why ?? (o.value.gain <= 1 ? 'noGain' : '')));
  /** what the Sweep gives back: the way to the income of now, and the income with the same items */
  const gives = useComputed(() => !!o.value && o.value.gain > 1 && o.value.items > 0);
  const back = useComputed(() => {
    const r = sweepReturns.value[goods];
    if (!gives.value || !r) return '–';
    if (o.value!.income >= 1) return t('atOnce');
    if (r.back !== null && r.back < 3) return t('backSoon'); // the money in hand buys it all back
    return r.back === null ? t('backLong') : t('about', { time: fmtTime(Math.max(1, r.back)) });
  });
  const then = useComputed(() => { const r = sweepReturns.value[goods]; return gives.value && r ? fmtMul(r.then) : '–'; });
  const packing = useComputed(() => house.value?.packing ?? false);
  return (
    <section class="sweep-preview">
      <table>
        <thead><tr><th scope="col">{t('ifSweep')}</th><th scope="col">{t('before')}</th><th scope="col">{t('after')}</th></tr></thead>
        <tbody class="num">
          <tr><th scope="row">{t('items')}</th><td>{items}</td><td>0</td></tr>
          <tr><th scope="row">{t('rubble')}</th><td>{rubble0}</td><td class="better">{rubble1}</td></tr>
          <tr><th scope="row">{t('incomeNow')}</th><td>{income0}</td><td>{income1} <small>{change}</small></td></tr>
          <tr><th scope="row">{t('backToNow')}</th><td colSpan={2}>{back}</td></tr>
          <tr><th scope="row">{t('thenIncome')}</th><td colSpan={2} class="better">{then}</td></tr>
        </tbody>
      </table>
      <p class="note">{t(packing.value ? 'sweepNotePack' : 'sweepNote')}</p>
      <button class="btn btn-zoom btn-wide" aria-disabled={blocked.value !== ''} onClick={() => act({ type: 'sweep', hh: shown.value, goods })}>
        <Icon id="sweep" />{t('sweep')} <span class="num">{cost}</span>
      </button>
      <p class="note why-not">{blocked.value ? t(blocked.value === 'noGain' ? 'sweepNoGain' : `why.${blocked.value}`) : ' '}</p>
    </section>
  );
}

/** The side column on a wide screen always shows one shelf. */
export const usePlace = () => useComputed(() => {
  const k = house.value?.shelves.length ?? 0;
  return k ? Math.min(selected.value ?? 0, k - 1) : -1;
});
