// The house: a wall of shelves in the middle, everything about it beside it on a wide screen or in sheets on a phone.
import { useComputed, useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { CatId } from '../../engine/index.ts';
import { sound } from '../../sound/index.ts';
import { FxLayer } from '../../art/index.tsx';
import { name, t } from '../../text/index.ts';
import { act, house, onGame, shown } from '../bridge.ts';
import { Icon, type IconId } from '../shell/Icon.tsx';
import { Sheet } from '../shell/Sheet.tsx';
import { filled, Slot } from '../shell/Slot.tsx';
import { CatPic } from './art.tsx';
import { CatsPanel, list } from './Cats.tsx';
import { attachFx, playEvent } from './effects.ts';
import { Goal } from './Goal.tsx';
import { DraftSheet, HabitsPanel } from './Habits.tsx';
import { HelpersPanel, PlansPanel, useHelpers, usePlans } from './Helpers.tsx';
import { Hint } from './Hints.tsx';
import { HouseDone } from './HouseDone.tsx';
import { Households } from './Households.tsx';
import { amount, crew, open, sheet, shows, type Amount, type SheetId } from './model.ts';
import { HouseHead, RulesSheet } from './Rules.tsx';
import { Shelf, shelfName } from './Shelf.tsx';
import { ShelfCard, usePlace } from './ShelfCard.tsx';
import { WhyPanel } from './Why.tsx';

/** The side columns exist only where there is room; the same panels open as sheets everywhere else. */
function useWide(query: string) {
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
  const later = useLater();
  const see = useComputed(() => Object.entries(shows.value).filter(([, on]) => on).map(([k]) => k).join(' '));
  if (!has.value) return <><Households /><HouseDone /></>;
  const cats = <Panel title={t('cats')} id="cats"><CatsPanel /></Panel>;
  return (
    <main class="house">
      <div class="room">
        <Households />
        <HouseHead />
        <Slot name="houseHead" />
        {see.value.includes('goal') && <Goal />}
        {!two.value && see.value.includes('cats') && <Tools plans={plans.value} helpers={helpers.value !== ''} />}
        <Wall />
        <ActionBar />
      </div>
      {three.value && (
        <aside class="side side-left">
          {see.value.includes('why') && <Panel title={t('whyTitle')} id="why"><WhyPanel /></Panel>}
          {later.value && <Panel title={t('habits')} id="habits"><HabitsPanel /></Panel>}
        </aside>
      )}
      {two.value && (
        <aside class="side side-right">
          {see.value.includes('cats') && <><SelectedShelf />{cats}</>}
          {!three.value && later.value && <Panel title={t('habits')} id="habits"><HabitsPanel /></Panel>}
          {plans.value && <Panel title={t('plans')} id="plans"><PlansPanel /></Panel>}
          {helpers.value && <Panel title={t('helpers')} id="helpers"><HelpersPanel /></Panel>}
          <Slot name="aside" />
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
  return <section class="panel panel-shelf"><h2>{title}</h2><ShelfCard pos={pos.value} /></section>;
}

// ---------------------------------------------------------------- the wall
function Wall() {
  const box = useRef<HTMLDivElement>(null);
  const places = useComputed(() => { const k = house.value?.shelves.length ?? 0; return shows.value.top ? k : Math.min(1, k); });
  const roomy = useComputed(() => (house.value?.shelves.length ?? 9) <= 2);
  const lean = useComputed(() => `--lean:${Math.min(5, house.value?.lean ?? 0)}`);
  useEffect(() => onGame((e) => { if ('hh' in e && e.hh === shown.peek() && box.current) playEvent(e, box.current); }), []);
  return (
    <div class={`wall${roomy.value ? ' wall-roomy' : ''}`} ref={box} style={lean}>
      <ol class="shelves" aria-label={t('shelves')}>
        {Array.from({ length: places.value }, (_, i) => <Shelf key={places.value - 1 - i} pos={places.value - 1 - i} />)}
      </ol>
      <Floor />
      <div class="fx"><FxLayer onReady={attachFx} /></div>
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
const AMOUNTS: Amount[] = [1, 10, 'max'];

/** after the first Topple of all */
const useLater = () => useComputed(() => (house.value?.loop ?? 0) > 0 || (house.value?.habits.length ?? 0) > 0 || house.value?.spec.kind !== 'first');

function ActionBar() {
  const later = useLater();
  const ready = useComputed(() => house.value?.toppleWhy === null);
  const hh = shown.value;
  return (
    <div class="action-bar">
      {later.value && (
        <div class="seg" role="group" aria-label={t('amount')}>
          {AMOUNTS.map((x) => <button key={x} aria-pressed={amount.value === x} onClick={() => { amount.value = x; }}>{x === 'max' ? t('max') : `×${x}`}</button>)}
        </div>
      )}
      <Hint at="amount" />
      <button class={`btn push${later.value ? '' : ' btn-main'}`} onClick={() => { sound.cue('tap'); act({ type: 'push', hh }); }}><Icon id="paw" />{t('push')}</button>
      <Hint at="push" />
      <button class={`btn topple${ready.value ? ' btn-main topple-ready' : ''}`} aria-disabled={!ready.value} onClick={() => { if (act({ type: 'topple', hh }).ok && house.value?.draft) sheet.value = 'draft'; }}>
        {t('topple')}
      </button>
    </div>
  );
}

/** Doors to the sheets on a phone. */
function Tools({ plans, helpers }: { plans: boolean; helpers: boolean }) {
  const cats = useComputed(() => (house.value ? `${house.value.cats.length}/${house.value.posts}` : ''));
  const habits = useComputed(() => String(house.value?.habits.length ?? 0));
  const later = useLater();
  const draft = useComputed(() => !!house.value?.draft);
  const Tool = ({ id, icon, label, count, hot }: { id: SheetId; icon: IconId; label: string; count?: ComponentChildren; hot?: boolean }) => (
    <button class={`btn tool${hot ? ' tool-hot' : ''}`} onClick={() => { sheet.value = id; }}><Icon id={icon} size={18} /><span>{label}</span>{count !== undefined && <b class="num">{count}</b>}</button>
  );
  return (
    <div class="tools">
      <Tool id="cats" icon="cat" label={t('cats')} count={cats} />
      {later.value && (draft.value ? <Tool id="draft" icon="card" label={t('chooseHabitShort')} hot /> : <Tool id="habits" icon="card" label={t('habits')} count={habits} />)}
      {plans && <Tool id="plans" icon="plan" label={t('plans')} />}
      {helpers && <Tool id="helpers" icon="helper" label={t('helpers')} />}
      {filled('aside') && <Tool id="more" icon="more" label={t('more')} />}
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
  more: ['more', () => <Slot name="aside" />],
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
