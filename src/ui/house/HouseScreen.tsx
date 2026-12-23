// Bare vertical slice of the house screen. The UI house package replaces the looks and keeps the way data flows.
import { useComputed, useSignal } from '@preact/signals';
import { explainIncome, previewSweep, type CatId, type HouseView, type PostureId } from '../../engine/index.ts';
import { fmt, fmtMul, fmtTime } from '../../format.ts';
import { name, rule, t } from '../../text/index.ts';
import { act, frame, game, house, refused, shown } from '../bridge.ts';

const POSTURES: PostureId[] = ['shove', 'knead', 'stare', 'nap'];

/** Text that follows the house on screen. */
function useText(read: (h: HouseView) => string) {
  return useComputed(() => (house.value ? read(house.value) : ''));
}

export function HouseScreen() {
  const has = useComputed(() => house.value !== null);
  const cash = useText((h) => fmt(h.cash, h.spec.decades));
  const income = useText((h) => fmt(h.income, h.spec.decades));
  const zoom = useText((h) => `${h.zoom.toFixed(1)} / ${h.zoomBank}`);
  const loop = useText((h) => `${h.loop + 1} / ${h.loops}`);
  const goal = useText((h) => fmtTime(h.goalEta));
  const places = useComputed(() => house.value?.shelves.length ?? 0);
  const canTopple = useComputed(() => house.value?.toppleWhy === null);
  const packing = useComputed(() => house.value?.packing ?? false);
  if (!has.value) return <p>{t('houseDone')}</p>;
  return (
    <main>
      <header>
        <strong class="cash" data-testid="cash">{cash}</strong>
        <span>{income} {t('perSecond')}</span>
        <span>{t('zoomies')} {zoom}</span>
        <span>{t('loop')} {loop} · {goal}</span>
      </header>
      <Draft />
      {packing.value && <p class="note">{t('packing')}</p>}
      <ol class="shelves" reversed>
        {Array.from({ length: places.value }, (_, i) => <Shelf key={places.value - 1 - i} pos={places.value - 1 - i} />)}
      </ol>
      <footer>
        <button onClick={() => act({ type: 'push', hh: shown.value })}>{t('push')}</button>
        <button disabled={!canTopple.value} onClick={() => act({ type: 'topple', hh: shown.value })}>{t('topple')}</button>
        <span role="status">{refused.value && t(`why.${refused.value}`)}</span>
      </footer>
      <Why />
    </main>
  );
}

function Shelf({ pos }: { pos: number }) {
  const row = useComputed(() => house.value?.shelves[pos]);
  const goods = useComputed(() => row.value?.goods ?? 0);
  const items = useComputed(() => (row.value ? `${row.value.items}${row.value.need ? ` / ${row.value.need}` : ''}` : ''));
  const price = useComputed(() => (row.value ? fmt(row.value.price, house.value!.spec.decades) : ''));
  const wait = useComputed(() => (row.value?.why === 'cash' ? fmtTime(row.value.eta) : ''));
  const blocked = useComputed(() => row.value?.why ?? null);
  const factor = useComputed(() => (row.value ? fmtMul(row.value.factor * row.value.rubble) : ''));
  const marks = useComputed(() => row.value?.marks.map((m) => t(`mark.${m}`)).join(', ') ?? '');
  const isTop = useComputed(() => row.value?.need !== null);
  const sweep = useComputed(() => {
    frame.value;
    const h = game().houses[shown.value];
    if (!h || isTop.value) return '';
    const p = previewSweep(h, goods.value, game().houseNow(shown.value));
    return p.why && p.why !== 'zoom' ? '' : `${fmtMul(p.rubbleAfter / p.rubbleBefore)}`;
  });
  const hh = shown.value;
  return (
    <li data-testid={`shelf-${pos}`}>
      <Seat pos={pos} />
      <span class="goods">{name(`sh_${goods.value + 1}`)} <b data-testid="items">{items}</b> <small>{factor} {marks}</small></span>
      <button aria-disabled={blocked.value !== null} onClick={() => act({ type: 'stock', hh, goods: goods.value, count: 1 })}>
        {t('stock')} {price} <small>{wait}</small>
      </button>
      <button aria-disabled={sweep.value === ''} onClick={() => act({ type: 'sweep', hh, goods: goods.value })}>
        {t('sweep')} <small>{sweep}</small>
      </button>
    </li>
  );
}

/** Who sits here. One select is enough to prove the plan flow; the real screen drags cats. */
function Seat({ pos }: { pos: number }) {
  const here = useComputed(() => {
    const c = house.value?.cats.find((x) => x.pos === pos);
    return c ? `${c.cat}:${c.posture}` : '';
  });
  const effect = useComputed(() => {
    const c = house.value?.cats.find((x) => x.pos === pos);
    return c ? fmtMul(c.effect) : '';
  });
  const options = useComputed(() => {
    const h = house.value;
    if (!h) return '';
    const open = (id: string) => h.loop >= (h.spec.gates[id as PostureId] ?? 0);
    return Object.keys(h.spec.cats).filter(open).flatMap((c) => POSTURES.filter(open).map((m) => `${c}:${m}`)).join(' ');
  });
  const change = (value: string) => {
    const hh = shown.value;
    const [cat, posture] = (value || here.value).split(':') as [CatId, PostureId];
    act(value ? { type: 'place', hh, cat, pos, posture } : { type: 'unplace', hh, cat });
  };
  return (
    <span class="seat">
      <select aria-label={`shelf ${pos + 1}`} value={here} onChange={(e) => change(e.currentTarget.value)}>
        <option value="">-</option>
        {options.value.split(' ').filter(Boolean).map((o) => {
          const [cat, posture] = o.split(':') as [string, string];
          return <option key={o} value={o}>{name(cat)}: {t(posture)}</option>;
        })}
      </select>
      <small>{effect}</small>
    </span>
  );
}

function Draft() {
  const cards = useComputed(() => house.value?.draft?.cards.join(' ') ?? '');
  if (!cards.value) return null;
  return (
    <section class="draft">
      <h2>{t('chooseHabit')}</h2>
      {cards.value.split(' ').map((id, card) => (
        <button key={id} onClick={() => act({ type: 'habit', hh: shown.value, card, drop: house.value?.dropNeeded ? house.value.habits[0] : undefined })}>
          <b>{name(id)}</b> {rule(id)}
        </button>
      ))}
    </section>
  );
}

/** Why this number: straight from the engine, so it always adds up. Computed only while open. */
function Why() {
  const open = useSignal(false);
  const lines = useComputed(() => {
    frame.value;
    const h = game().houses[shown.value];
    return open.value && h ? explainIncome(h).map((f) => `${label(f.id)}${f.kind === 'rubble' ? ' (rubble)' : ''}  ${fmtMul(f.value)}`).join('\n') : '';
  });
  return (
    <details onToggle={(e) => { open.value = e.currentTarget.open; }}>
      <summary>{t('perSecond')}?</summary>
      <pre>{lines}</pre>
    </details>
  );
}
const label = (id: string) => (id.includes('_') ? name(id) : t(id));
