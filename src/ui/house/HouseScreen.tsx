// The house: a wall of shelves in the middle, everything about it beside it on a wide screen or in sheets on a phone.
import { effect, useComputed, useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { CatId } from '../../engine/index.ts';
import { FxLayer } from '../../art/index.tsx';
import { BALANCE } from '../../content/index.ts';
import { fmtGain, fmtMul } from '../../format.ts';
import { name, t } from '../../text/index.ts';
import { act, beat, house, onGame, refusal, shown } from '../bridge.ts';
import { waits } from '../registry.ts';
import { Icon, type IconId } from '../shell/Icon.tsx';
import { Sheet } from '../shell/Sheet.tsx';
import { useOnBody } from '../shell/onBody.ts';
import { filled, Slot } from '../shell/Slot.tsx';
import { CatPic } from './art.tsx';
import { CatsPanel, list } from './Cats.tsx';
import { afterMoment, attachFx, falling, jolt, playEvent, pushed } from './effects.ts';
import { Goal } from './Goal.tsx';
import { DraftSheet, HabitsPanel } from './Habits.tsx';
import { WatchLine } from './Arrival.tsx';
import { choosing } from './seating.ts';
import { LessonCard, LessonList } from './Lessons.tsx';
import { HelpersPanel, PlansPanel, useHelpers, usePlans } from './Helpers.tsx';
import { Hint } from './Hints.tsx';
import { HouseDone } from './HouseDone.tsx';
import { Households } from './Households.tsx';
import { allOffer, amount, betterSeat, buysAll, chooseAmount, crew, FALLS, leaning, open, sheet, seatsNow, shows, type Amount, type SheetId } from './model.ts';
import { HouseFall, StampView } from './Moments.tsx';
import { PushLayer } from './push.tsx';
import { HouseHead, RulesSheet } from './Rules.tsx';
import { Shelf, shelfName } from './Shelf.tsx';
import { ShelfCard, usePlace } from './ShelfCard.tsx';
import { WhyPanel } from './Why.tsx';

/** The side columns exist only where there is room; the same panels open as sheets everywhere else. */
export function useWide(query: string) {
  const wide = useSignal(matchMedia(query).matches);
  useEffect(() => {
    const q = matchMedia(query);
    const set = () => { wide.value = q.matches; };
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  }, []);
  return wide;
}

export function HouseScreen() {
  const has = useComputed(() => house.value !== null);
  const two = useWide('(min-width: 740px)');
  const three = useWide('(min-width: 1180px)');
  const helpers = useHelpers();
  const plans = usePlans();
  const slim = useComputed(() => !two.value && !!house.value && (house.value.spec.kind !== 'first' || house.value.shelves.length >= 4));
  const see = useComputed(() => Object.entries(shows.value).filter(([, on]) => on).map(([k]) => k).join(' '));
  if (!has.value) return <><Households />{falling.value ? <HouseFall /> : <HouseDone />}</>;
  const panels = see.value.includes('panels');
  const next = see.value.includes('next');
  const tools = !two.value && panels;
  const cats = <Panel title={t('cats')} id="cats"><CatsPanel /></Panel>;
  return (
    <main class={`house${tools && slim.value ? ' house-slim' : ''}${panels ? '' : ' house-alone'}`}>
      <div class="room">
        <Households />
        <HouseHead slim={slim.value} />
        <Slot name="houseHead" />
        {see.value.includes('goal') && !slim.value && <Goal />}
        {tools && <Tools plans={plans.value} helpers={helpers.value !== ''} slim={slim.value} />}
        {tools && slim.value && <WatchLine alone />}
        <LessonCard />
        <Wall />
        <ActionBar />
      </div>
      {three.value && panels && (
        <aside class="side side-left">
          {next && <Slot name="aside" />}
          {see.value.includes('why') && <Panel title={t('whyTitle')} id="why"><WhyPanel /></Panel>}
          {see.value.includes('habits') && <Panel title={t('habits')} id="habits"><HabitsPanel /></Panel>}
        </aside>
      )}
      {two.value && panels && (
        <aside class="side side-right">
          {!three.value && next && <Slot name="aside" />}
          {see.value.includes('cats') && <><SelectedShelf />{cats}</>}
          {!three.value && see.value.includes('habits') && <Panel title={t('habits')} id="habits"><HabitsPanel /></Panel>}
          {plans.value && <Panel title={t('plans')} id="plans"><PlansPanel /></Panel>}
          {helpers.value && <Panel title={t('helpers')} id="helpers"><HelpersPanel /></Panel>}
          <Slot name="asideEnd" />
        </aside>
      )}
      <Sheets />
    </main>
  );
}

const Panel = ({ title, id, children }: { title: string; id: string; children: ComponentChildren }) => <section class={`panel panel-${id}`}><h2>{title}</h2>{children}</section>;

function SelectedShelf() {
  const pos = usePlace();
  const title = useComputed(() => (pos.value >= 0 ? shelfName(house.value!.shelves[pos.value]!.goods) : ''));
  if (pos.value < 0) return null;
  return <section class="panel panel-shelf"><h2>{title}</h2><ShelfCard pos={pos.value} beside /></section>;
}

// ---------------------------------------------------------------- the wall
function Wall() {
  const box = useRef<HTMLDivElement>(null);
  const places = useComputed(() => { const k = house.value?.shelves.length ?? 0; return shows.value.top ? k : Math.min(1, k); });
  const roomy = useComputed(() => (house.value?.shelves.length ?? 9) <= 2);
  const tight = useComputed(() => (house.value?.shelves.length ?? 0) >= 6);
  const lean = useComputed(() => `--lean:${leaning.value}`);
  useEffect(() => onGame((e) => { if ('hh' in e && e.hh === shown.peek() && box.current) playEvent(e, box.current); }), []);
  useEffect(() => {
    let [loop, was] = ['', 0];
    return effect(() => {
      const now = leaning.value;
      const here = `${shown.value} ${house.peek()?.spec.seed} ${house.peek()?.loop}`;
      if (here === loop && box.current && ((!was && now) || (was < FALLS && now === FALLS))) jolt(box.current, now === FALLS); // not on coming back to it
      [loop, was] = [here, now];
    });
  }, []);
  return (
    <div class={`wall${roomy.value ? ' wall-roomy' : ''}${tight.value ? ' wall-tight' : ''}`} ref={box} style={lean}>
      <ol class={`shelves${tight.value ? ' shelves-tight' : ''}`} aria-label={t('shelves')}>
        {Array.from({ length: places.value }, (_, i) => <Shelf key={places.value - 1 - i} pos={places.value - 1 - i} />)}
      </ol>
      <Floor />
      <div class="fx"><FxLayer onReady={attachFx} /></div>
      <PushLayer />
      <StampView />
    </div>
  );
}

/** Cats without a post lie on the rug. */
function Floor() {
  const resting = useComputed(() => {
    const v = house.value;
    return v ? crew(v).filter((c) => !v.cats.some((x) => x.cat === c)).join(' ') : '';
  });
  return (
    <div class="floor">
      <span class="rug" aria-hidden="true" />
      {list<CatId>(resting.value).slice(0, 5).map((cat) => (
        <button key={cat} class="resting" onClick={() => open('cats')} data-testid={`resting-${cat}`}>
          <CatPic cat={cat} posture="nap" /><span>{name(cat)}</span><span class="sr">{t('resting')}</span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- below the thumb
const AMOUNTS: Amount[] = [1, 'max'];

/** after the first Topple of all */
const useLater = () => useComputed(() => (house.value?.loop ?? 0) > 0 || (house.value?.habits.length ?? 0) > 0 || house.value?.spec.kind !== 'first');

function ActionBar() {
  useOnBody('has-bar');
  const later = useLater();
  const ready = useComputed(() => house.value?.toppleWhy === null);
  const wide = useWide('(min-width: 740px)');
  const no = useComputed(() => { const r = refusal.value; return r ? `${t(r.type)}: ${t(`why.${r.why}`)}${r.n % 2 ? '' : ' '}` : ''; });
  const hh = shown.value;
  const paws = useComputed(() => { const x = house.value?.paws ?? 1; return x > 1 ? fmtMul(x) : t('pawsUpTo', { x: fmtMul(1 + BALANCE.paws.step * BALANCE.paws.most) }); });
  const warm = useComputed(() => `transform:scaleX(${(((house.value?.paws ?? 1) - 1) / (BALANCE.paws.step * BALANCE.paws.most)).toFixed(2)})`);
  return (
    <div class="action-bar">
      <button class={`btn push${later.value ? '' : ' btn-main'}`} onClick={() => { if (act({ type: 'push', hh }).ok) pushed(); }}>
        <i class="push-warm" style={warm} /><Icon id="paw" /><span>{t('push')}<small class="num" data-testid="paws">{paws}</small></span>
      </button>
      <Hint at="push" />
      {!wide.value && <Hint at="income" />}
      {later.value && ( // right of Push, so that it never appears under a finger that pushes
        <div class="seg" role="group" aria-label={t('amount')}>
          {AMOUNTS.map((x) => <button key={x} aria-pressed={amount.value === x} onClick={() => { chooseAmount(x); }}>{x === 'max' ? t('max') : `×${x}`}</button>)}
        </div>
      )}
      <BuyAll />
      <Hint at="amount" />
      <button class={`btn topple${ready.value ? ' btn-main topple-ready' : ''}`} aria-disabled={!ready.value} onClick={() => { if (act({ type: 'topple', hh }).ok) afterMoment(() => { if (house.value?.draft) sheet.value = 'draft'; }); }}>
        {t('topple')}
      </button>
      <p class="sr" role="status">{no}</p>{/* the eye sees the button shake */}
    </div>
  );
}

function BuyAll() {
  const count = useComputed(() => allOffer.value?.count ?? 0);
  const gain = useComputed(() => (allOffer.value ? fmtGain(allOffer.value.gain) : '–'));
  if (!buysAll.value) return null;
  return (
    <button class="btn buy-all" aria-disabled={count.value === 0} aria-label={t('buyAllLabel', { n: count.value, gain: gain.value })} data-testid="buy-all"
      onClick={() => act({ type: 'stockAll', hh: shown.value })}><span>{t('buyAll')}</span><small class="num">{gain}</small></button>
  );
}

const Tool = ({ id, icon, label, count, hot, dot }: { id: SheetId; icon: IconId; label: string; count?: ComponentChildren; hot?: boolean; dot?: boolean }) => (
  <button class={`btn tool${hot ? ' tool-hot' : ''}${count === undefined && !dot ? ' tool-plain' : ''}`} onClick={() => { sheet.value = id; }}><Icon id={icon} size={18} /><span>{label}</span>{count !== undefined && <b class="num">{count}</b>}{dot && <i class="tool-dot" data-testid="better-seat"><span class="sr">{t('betterSeat')}</span></i>}</button>
);
/** Doors to the sheets on a phone. */
function Tools({ plans, helpers, slim }: { plans: boolean; helpers: boolean; slim: boolean }) {
  const cats = useComputed(() => (house.value ? `${house.value.cats.length}/${seatsNow(house.value)}` : ''));
  const habits = useComputed(() => String(house.value?.habits.length ?? 0));
  const later = useComputed(() => shows.value.habits);
  const draft = useComputed(() => !!house.value?.draft);
  const next = useComputed(() => { beat.value; return waits.value() || undefined; });
  const ahead = useComputed(() => shows.value.next);
  const goal = useComputed(() => { const top = house.value?.shelves.find((s) => s.need !== null); return top ? `${top.items}/${top.need}` : ''; });
  const many = 1 + [later.value, plans, helpers, ahead.value && filled('aside')].filter(Boolean).length >= 3;
  return (
    <div class={`tools${slim ? ' tools-slim' : many ? ' tools-many' : ''}`}>
      {slim && <><Tool id="goal" icon="down" label={t('goalShort')} count={goal} /><Hint at="goal" /></>}
      <Tool id="cats" icon="cat" label={t('cats')} count={cats} dot={betterSeat.value && !choosing.value} />
      {later.value && (draft.value ? <Tool id="draft" icon="card" label={t(slim ? 'habitShort' : 'chooseHabitShort')} {...(slim ? { count: '!' } : {})} hot /> : <Tool id="habits" icon="card" label={t('habits')} count={habits} />)}
      {plans && <Tool id="plans" icon="plan" label={t('plans')} />}
      {helpers && <Tool id="helpers" icon="helper" label={t('helpers')} />}
      {ahead.value && filled('aside') && <Tool id="more" icon="street" label={t('nextShort')} count={next.value === undefined ? undefined : <span class="badge">{next}<span class="sr"> {t('waiting')}</span></span>} />}
      <Hint at="cats" />
    </div>
  );
}

const SIMPLE: Partial<Record<SheetId, [title: string, body: () => ComponentChildren]>> = {
  why: ['whyTitle', () => <WhyPanel />],
  habits: ['habits', () => <HabitsPanel />],
  cats: ['cats', () => <CatsPanel />],
  plans: ['plans', () => <PlansPanel />],
  helpers: ['helpers', () => <HelpersPanel />],
  goal: ['goal', () => <Goal />],
  learn: ['learnTitle', () => <LessonList />],
  more: ['nextShort', () => <div class="more-sheet"><Slot name="aside" /><Slot name="asideEnd" /></div>],
};

function Sheets() {
  const id = sheet.value;
  const pos = usePlace();
  const title = useComputed(() => (pos.value >= 0 ? shelfName(house.value!.shelves[pos.value]!.goods) : ''));
  const close = () => { sheet.value = null; };
  if (!id) return null;
  if (id === 'draft') return <DraftSheet />;
  if (id === 'traits') return <RulesSheet />;
  if (id === 'shelf') return pos.value < 0 ? null : <Sheet key="shelf" title={title} onClose={close} wide testid="shelf-sheet"><ShelfCard pos={pos.value} /></Sheet>;
  const [label, body] = SIMPLE[id]!;
  return <Sheet key={id} title={t(label)} onClose={close} wide={id === 'cats'} testid={`sheet-${id}`}>{body()}</Sheet>;
}
