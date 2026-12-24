// One shelf: the furniture with everything on it, who sits there, the price tag and the Sweep.
import { useComputed, useSignal, useSignalEffect, type Signal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import type { CatId, PostureId } from '../../engine/index.ts';
import { fmt, fmtGain, fmtMul, fmtTime } from '../../format.ts';
import { name, t } from '../../text/index.ts';
import { act, house, refusal, shown } from '../bridge.ts';
import { calm } from '../settings.ts';
import { Icon } from '../shell/Icon.tsx';
import { CatPic, ShelfPic } from './art.tsx';
import { Hint } from './Hints.tsx';
import { amount, clockLabel, openShelf, selected, shoveFull, stockOffers, sweepOffers, unlocked, zoomWait } from './model.ts';

export const shelfName = (goods: number): string => name(`sh_${goods + 1}`);

/** A refused tap: the button itself answers. It shakes, and for a moment it says what is missing. */
function useRefusal(type: 'stock' | 'sweep', goods: number): [ref: { current: HTMLButtonElement | null }, missing: Signal<boolean>] {
  const ref = useRef<HTMLButtonElement>(null);
  const missing = useSignal(false);
  const first = useRef(refusal.peek()?.n ?? 0);
  useSignalEffect(() => {
    const r = refusal.value;
    if (!r || r.type !== type || r.goods !== goods || r.n === first.current) return;
    if (!calm.peek()) ref.current?.animate([0, -4, 4, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260);
    missing.value = true;
    const timer = setTimeout(() => { missing.value = false; }, 1400);
    return () => { clearTimeout(timer); missing.value = false; };
  });
  return [ref, missing];
}
/** "clock −9 s": what this tap does to the Topple. '' = nothing to say. */
const clockText = (sec: number | null): string => (sec ? `${sec < 0 ? '−' : '+'}${fmtTime(Math.abs(sec))}` : '');
const toneOf = (text: string): string => (text.startsWith('−') ? ' sooner' : text.startsWith('+') ? ' delay' : '');

/** Everything a shelf shows that changes in steps. Rows select themselves from the view (ARCHITECTURE 12). */
function useRow(pos: number) {
  const row = useComputed(() => house.value?.shelves[pos]);
  const goods = useComputed(() => row.value?.goods ?? 0);
  const items = useComputed(() => row.value?.items ?? 0);
  const need = useComputed(() => row.value?.need ?? null);
  const rubble = useComputed(() => row.value?.rubble ?? 1);
  const marks = useComputed(() => {
    const r = row.value;
    return r ? [...r.marks, ...(r.closed ? ['closed'] : []), ...(r.packed ? ['packed'] : []), ...(r.counts || r.closed ? [] : ['idle'])].join(' ') : '';
  });
  return { row, goods, items, need, rubble, marks };
}

/** where seven shelves share a small phone there is room for one word */
const SHORT: Record<string, string> = { idle: 'mark.idleShort', flooded: 'mark.floodedShort' };

export function Shelf({ pos }: { pos: number }) {
  const { row, goods, items, need, rubble, marks } = useRow(pos);
  const g = goods.value;
  // nothing stocked anywhere yet: one thing stands there all the same, the one that Push pushes. Only drawn.
  const drawn = useComputed(() => items.value || (pos === 0 && house.value?.shelves.every((s) => !s.items && s.rubble === 1) ? 1 : 0));
  const seat = useComputed(() => {
    const c = house.value?.cats.find((x) => x.pos === pos);
    return c ? `${c.cat} ${c.posture}${c.works ? '' : ' off'}` : '';
  });
  const effect = useComputed(() => {
    const c = house.value?.cats.find((x) => x.pos === pos);
    if (!c) return '';
    if (c.posture === 'shove' && shoveFull.value.split(' ').includes(String(pos))) return `${fmtMul(c.effect)} ${t('atMost')}`;
    return c.posture === 'nap' ? `+${fmt(c.charge)}` : c.posture === 'stare' && c.effect === 1 ? '' : fmtMul(c.effect);
  });
  const factor = useComputed(() => (row.value ? fmtMul(row.value.factor) : ''));
  const freeSeat = useComputed(() => { const v = house.value; return !!v && v.cats.length < v.posts; });
  const rubbleText = useComputed(() => {
    const o = sweepOffers.value[goods.value];
    const now = rubble.value;
    if (need.value !== null || (now === 1 && (!o || o.gain <= 1))) return '';
    return o && o.gain > 1 ? `${fmtMul(now)} → ${fmtMul(o.rubbleAfter)}` : fmtMul(now);
  });
  const sweeps = useComputed(() => !!house.value && unlocked(house.value, 'sweep'));
  const list = marks.value.split(' ').filter(Boolean);
  const [cat, posture, off] = seat.value.split(' ') as [CatId | '', PostureId, string | undefined];
  const isTop = need.value !== null;
  return (
    <li class={`shelf${isTop ? ' shelf-top' : ''}${isTop || !sweeps.value ? ' shelf-wide' : ''}${list.map((m) => ` is-${m}`).join('')}`} data-goods={g} data-testid={`shelf-${pos}`} aria-label={shelfName(g)}>
      <button class="shelf-art" aria-pressed={selected.value === pos} onClick={() => openShelf(pos)}>
        <ShelfPic goods={g} items={drawn.value} rubble={rubble.value} marks={list} />
        {cat ? (
          <span class={`seat${off ? ' seat-off' : ''}`}>
            <CatPic cat={cat} posture={posture} />
            <span class="posture"><Icon id={posture} size={14} /><span class="sr">{name(cat)}: {t(posture)} </span><b class="num">{effect}</b></span>
          </span>
        ) : (
          <span class={`seat seat-empty${freeSeat.value ? ' seat-free' : ''}`}><Icon id="paw" size={22} /><span class="sr">{t('seatEmpty')}</span></span>
        )}
      </button>
      <p class={`shelf-line${list.length ? ' has-mark' : ''}`}>
        <b class="story">{shelfName(g)}</b>
        <span class="count num"><span data-testid="items">{items}</span>{isTop && <> / {need}</>}</span>
        <span class="num muted factor" title={t('shelfFactor')}>{factor}</span>
        {rubbleText.value && <span class="rubble num"><Icon id="sweep" size={14} /><span class="sr">{t('rubble')} </span>{rubbleText}</span>}
        {list.map((m) => <span key={m} class={`mark mark-${m}`}>{m in SHORT ? <><span class="long">{t(`mark.${m}`)}</span><span class="short">{t(SHORT[m]!)}</span></> : t(`mark.${m}`)}</span>)}
      </p>
      <Tag goods={g} pos={pos} top={isTop} />
      {!isTop && sweeps.value && <SweepButton goods={g} pos={pos} />}
      {pos < 2 && <Hint at={`seat-${pos}`} />}
    </li>
  );
}

/** The price tag. Three lines of the same height in every state, so nothing jumps. */
function Tag({ goods, pos, top }: { goods: number; pos: number; top: boolean }) {
  const offer = useComputed(() => stockOffers.value[goods]);
  const decades = useComputed(() => house.value?.spec.decades ?? 0);
  const why = useComputed(() => offer.value?.why ?? null);
  const price = useComputed(() => (offer.value ? offer.value.why === 'full' ? '–' : fmt(offer.value.cost, decades.value) : ''));
  const long = useComputed(() => price.value.length > 8); // 4.27e1131
  const count = useComputed(() => (offer.value && amount.value !== 1 && !top ? `+${offer.value.count}` : ''));
  const gain = useComputed(() => (offer.value ? fmtGain(offer.value.gain) : ''));
  const wait = useComputed(() => {
    const o = offer.value;
    if (!o || !o.why) return '';
    if (o.why === 'cash') return o.eta > 1800 ? t('tag.later') : fmtTime(o.eta); // at today's income: only true for a short while
    if (o.why === 'van') return fmtTime(house.value!.vanLeft);
    return t(`tag.${o.why}`) === `tag.${o.why}` ? t(`why.${o.why}`) : t(`tag.${o.why}`);
  });
  const fill = useComputed(() => {
    const o = offer.value;
    const have = o && o.why === 'cash' ? Math.min(1, house.value!.cash / o.cost) : 0;
    return `transform:scaleX(${have.toFixed(2)})`;
  });
  const [ref, missing] = useRefusal('stock', goods);
  const short = useComputed(() => {
    const o = offer.value;
    return missing.value && o?.why === 'cash' ? t('tag.missing', { n: fmt(Math.max(0, o.cost - house.value!.cash), decades.value) }) : '';
  });
  const clock = useComputed(() => clockText(clockLabel('stock', goods)));
  const label = useComputed(() => t(top ? 'orderLabel' : 'stockLabel', { shelf: shelfName(goods), n: offer.value?.count ?? 1, price: price.value, gain: gain.value }));
  return (
    <div class="tag-box">
      <button ref={ref} class={`tag${missing.value ? ' tag-short' : ''}`} aria-label={label} aria-disabled={why.value !== null} data-why={why.value ?? undefined}
        onClick={() => act({ type: 'stock', hh: shown.value, goods, count: top ? 1 : amount.value })}>
        <i class="tag-fill" style={fill} />
        <span class="tag-word">{short.value ? <b class="num">{short}</b> : <>{t(top ? 'order' : 'stock')} <b>{count}</b></>}</span>
        <span class={`tag-price num${long.value ? ' tag-long' : ''}`}>{price}</span>
        <span class="tag-more num">{clock.value ? <span class={`tag-gain${toneOf(clock.value)}`}><Icon id="clock" size={12} />{clock}</span> : <span class="tag-gain">{gain}</span>}<span class="tag-wait">{why.value === 'van' && <Icon id="van" size={14} />}{wait}</span></span>
      </button>
      {pos < 2 && <Hint at={`stock-${pos}`} />}
    </div>
  );
}

function SweepButton({ goods, pos }: { goods: number; pos: number }) {
  const offer = useComputed(() => sweepOffers.value[goods]);
  const why = useComputed(() => (offer.value ? offer.value.why : 'locked'));
  /** what the income will be once the same items stand there again */
  const gain = useComputed(() => { const o = offer.value; return o && o.items > 0 && o.gain > 1 ? fmtMul(o.then) : '–'; });
  const [ref, missing] = useRefusal('sweep', goods);
  const clock = useComputed(() => clockText(clockLabel('sweep', goods)));
  /** two short lines: how long the Zoomies still charge, then what it does to the income at once. The way back is on the shelf card. */
  const lines = useComputed(() => {
    const o = offer.value;
    if (!o || !(o.items > 0 && o.gain > 1)) return '|';
    if (missing.value && o.why === 'zoom') return `${fmt(Math.ceil((o.cost - house.value!.zoom) * 10) / 10)}|${t('sweep.missing')}`;
    if (o.why === 'zoom') { const wait = zoomWait(house.value!, o.cost); return Number.isFinite(wait) ? `${t('readyIn')}|${fmtTime(Math.max(1, Math.ceil(wait)))}` : `${t('zoomies')}|${t('zoomStopped')}`; }
    if (clock.value) return `${t('clock')}|${clock.value}`;
    return `${t('butNow')}|${fmtGain(o.income)}`;
  });
  const useless = useComputed(() => !offer.value || offer.value.gain <= 1);
  const label = useComputed(() => {
    const o = offer.value;
    if (!o || o.gain <= 1) return t('sweepNothing', { shelf: shelfName(goods) });
    return t('sweepLabel', { shelf: shelfName(goods), before: fmtMul(o.rubbleBefore), after: fmtMul(o.rubbleAfter), income: fmtGain(o.income) });
  });
  return (
    <div class="sweep-box">
      <button ref={ref} class={`sweep${missing.value ? ' sweep-short' : ''}`} aria-label={label} aria-disabled={why.value !== null || useless.value} data-why={why.value ?? undefined}
        onClick={() => { if (useless.value && why.value === null) openShelf(pos); else act({ type: 'sweep', hh: shown.value, goods }); }}>
        <span class="sweep-gain"><Icon id="sweep" size={14} /><b class="num">{gain}</b></span>
        <small>{lines.value.split('|')[0]}</small>
        <small class={`num${clock.value && !missing.value ? toneOf(clock.value) : ''}`}>{lines.value.split('|')[1]}</small>
      </button>
      {pos === 0 && <Hint at="sweep" />}
    </div>
  );
}
