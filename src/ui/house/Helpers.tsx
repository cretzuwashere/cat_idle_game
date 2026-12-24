// Everything that plays by itself, as it unlocks (GDD 17), and the saved plans.
// Owned automations are listed in GameState.autos; the two helpers of the Keys tree count as owned once their Key was bought.
import { useComputed, useSignal } from '@preact/signals';
import type { ComponentType } from 'preact';
import { fit, type AutoId, type AutoSettings, type KeyId, type Plan, type Policy } from '../../engine/index.ts';
import { name, t } from '../../text/index.ts';
import { act, frame, game, house, shown } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { Switch } from '../shell/Settings.tsx';
import { toast } from '../toasts.ts';
import { list } from './Cats.tsx';
import { running } from './model.ts';
import { byHand } from './seating.ts';
import { shelfName } from './Shelf.tsx';

type HelperId = AutoId | 'helper' | 'reflex';
/** Automations with a switch on this screen. The others belong to the outer screens. */
const HERE: HelperId[] = ['helper', 'reflex', 'au_stock', 'au_topple', 'au_sweep', 'au_plans', 'au_habits', 'au_traitplans', 'au_stock2', 'au_sweep2'];

/** bought once, they stay for good */
const hasKey = (id: KeyId) => (game().s.permanentKeys ?? []).includes(id) || game().s.run.tree.includes(id);
const owned = (id: HelperId): boolean => {
  const { s } = game();
  if (id === 'helper') return hasKey('key_t2');
  if (id === 'reflex') return hasKey('key_t3');
  return s.autos.includes(id);
};
export const useHelpers = () => useComputed(() => { frame.value; return HERE.filter(owned).join(' '); });

const patch = (p: Partial<AutoSettings>) => act({ type: 'auto', patch: p });
const patchPolicy = (p: Partial<Policy>) => patch({ policy: { ...game().s.auto.policy, ...p } });
const helperName = (id: HelperId) => (id === 'helper' ? name('key_t2') : id === 'reflex' ? name('key_t3') : name(id));

/** `setup`: lists the outer screens know how to edit. In the house itself there is only the switch for them. */
type Setup = Partial<Record<HelperId, ComponentType>>;
export function HelpersPanel({ setup = {} }: { setup?: Setup }) {
  const ids = useHelpers();
  if (!ids.value) return <p class="muted">{t('noHelpers')}</p>;
  return <div class="helpers">{list<HelperId>(ids.value).filter((id) => id !== 'au_stock2' && id !== 'au_sweep2' && id !== 'au_plans').map((id) => <Helper key={id} id={id} {...(setup[id] ? { Setup: setup[id] } : {})} />)}</div>;
}

function Helper({ id, Setup }: { id: HelperId; Setup?: ComponentType }) {
  const open = useSignal(false);
  const on = useComputed(() => { frame.value; return game().s.auto.on[id] !== false; });
  const more = useComputed(() => { frame.value; return on.value && (!!Setup || id === 'au_sweep' || id === 'au_topple' || (id === 'au_stock' && owned('au_stock2'))); });
  return (
    <section class="helper">
      <div class="row">
        <div><b class="story">{helperName(id)}</b><p>{t(`helper.${id}`)}</p></div>
        <Switch label={helperName(id)} on={on.value} onChange={(x) => patch({ on: { ...game().s.auto.on, [id]: x } })} />
      </div>
      {more.value && <button class="btn btn-bare helper-open" aria-expanded={open.value} aria-label={`${t('adjust')}: ${helperName(id)}`} onClick={() => { open.value = !open.value; }} data-testid={`adjust-${id}`}><Icon id={open.value ? 'up' : 'down'} size={18} />{t('adjust')}</button>}
      {more.value && open.value && <>
      {Setup && <div class="helper-more"><Setup /></div>}
      {id === 'au_sweep' && <SweepSettings />}
      {id === 'au_topple' && <ToppleSettings />}
      {id === 'au_stock' && <StockSettings />}
      </>}
    </section>
  );
}

function usePolicy<K extends keyof Policy>(key: K) { return useComputed(() => { frame.value; return game().s.auto.policy[key]; }); }

interface SliderProps { label: string; value: number; min: number; max: number; step: number; text: string; onChange: (x: number) => void }
function Slider({ label, value, min, max, step, text, onChange }: SliderProps) {
  return (
    <label class="slider"><span>{label} <b class="num">{text}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onInput={(e) => onChange(Number(e.currentTarget.value))} />
    </label>
  );
}
const Tick = ({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) => <div class="row tick"><span>{label}</span><Switch label={label} on={on} onChange={onChange} /></div>;

function SweepSettings() {
  const gain = usePolicy('sweepGain');
  const pack = usePolicy('packGain');
  const keep = usePolicy('keepZoom');
  const free = usePolicy('onlyFree');
  const within = usePolicy('withinTopple');
  const goods = usePolicy('sweepGoods');
  const fine = owned('au_sweep2');
  const bank = Math.max(1, Math.floor(house.peek()?.zoomBank ?? 2));
  return (
    <div class="helper-more">
      <Slider label={t('policy.gain')} text={`×${gain.value.toFixed(1)}`} min={1.1} max={5} step={0.1} value={gain.value} onChange={(sweepGain) => patchPolicy({ sweepGain })} />
      <Tick label={t('policy.pack')} on={pack.value !== undefined} onChange={(on) => patchPolicy({ packGain: on ? 1.5 : undefined })} />
      {fine && <>
        <Slider label={t('policy.keep')} text={String(keep.value)} min={0} max={bank} step={1} value={keep.value} onChange={(keepZoom) => patchPolicy({ keepZoom })} />
        <Tick label={t('policy.free')} on={free.value} onChange={(onlyFree) => patchPolicy({ onlyFree })} />
        <Slider label={t('policy.within')} text={within.value === undefined ? t('off') : t('seconds', { n: within.value })} min={0} max={120} step={10} value={within.value ?? 0} onChange={(x) => patchPolicy({ withinTopple: x || undefined })} />
        <Goods label={t('policy.shelves')} on={goods.value} onChange={(sweepGoods) => patchPolicy({ sweepGoods })} />
      </>}
    </div>
  );
}
function ToppleSettings() {
  // counted in shelves: the same number means the same thing in every house
  const stop = useComputed(() => { frame.value; return game().s.auto.stopAtShelves; });
  const [least, most] = [3, 13];
  return (
    <div class="helper-more">
      <Slider label={t('policy.stop')} text={stop.value === null ? t('off') : t('policy.shelvesN', { n: stop.value })} min={least} max={most} step={1} value={stop.value ?? most}
        onChange={(x) => patch({ stopAtShelves: x >= most ? null : x })} />
    </div>
  );
}
function StockSettings() {
  const every = usePolicy('stockEvery');
  const save = usePolicy('saveForTop');
  const below = usePolicy('stockBelowGain');
  const goods = usePolicy('stockGoods');
  return (
    <div class="helper-more">
      <Slider label={t('policy.every')} text={every.value ? t('seconds', { n: every.value }) : t('atOnce')} min={0} max={60} step={1} value={every.value} onChange={(stockEvery) => patchPolicy({ stockEvery })} />
      <Slider label={t('policy.save')} text={save.value ? t('seconds', { n: save.value }) : t('off')} min={0} max={120} step={5} value={save.value} onChange={(saveForTop) => patchPolicy({ saveForTop })} />
      <Slider label={t('policy.below')} text={below.value === undefined ? t('off') : `×${below.value.toFixed(1)}`} min={1} max={5} step={0.1} value={below.value ?? 1} onChange={(x) => patchPolicy({ stockBelowGain: x > 1 ? x : undefined })} />
      <Goods label={t('policy.shelves')} on={goods.value} onChange={(stockGoods) => patchPolicy({ stockGoods })} />
    </div>
  );
}
function Goods({ label, on, onChange }: { label: string; on: boolean[] | undefined; onChange: (on: boolean[]) => void }) {
  const count = Math.max(...(house.peek()?.spec.loops.map((l) => l.shelves) ?? [7])) - 1;
  const value = Array.from({ length: 12 }, (_, i) => on?.[i] !== false);
  return (
    <fieldset class="goods-list"><legend>{label}</legend>
      {Array.from({ length: count }, (_, i) => (
        <button key={i} class="chip" aria-pressed={value[i]} onClick={() => onChange(value.map((x, j) => (j === i ? !x : x)))}><Icon id={value[i] ? 'check' : 'close'} size={14} />{shelfName(i)}</button>
      ))}
    </fieldset>
  );
}

// ---------------------------------------------------------------- saved plans
const SLOTS = 6;
export const usePlans = () => useComputed(() => { frame.value; return owned('au_plans'); });

export function PlansPanel() {
  const names = useComputed(() => { frame.value; return JSON.stringify(game().s.auto.plans.map((p) => p.name)); });
  const editing = useSignal<number | null>(null);
  const saved = JSON.parse(names.value) as string[];
  const plans = () => game().s.auto.plans;
  const present = (): Plan => (house.peek()?.cats ?? []).map(({ cat, pos, posture }) => ({ cat, pos, posture }));
  const apply = (i: number) => {
    const h = running();
    if (!h) return;
    const all = plans()[i]!.plan;
    const plan = fit(h, all);
    if (!act({ type: 'plan', hh: shown.value, plan }).ok) return;
    byHand();
    toast({ kind: 'good', text: t(plan.length < all.length ? 'plans.partly' : 'plans.applied', { name: saved[i]! }), key: 'plan' });
  };
  const write = (i: number, name: string, plan: Plan) => patch({ plans: Object.assign([...plans()], { [i]: { name, plan } }) });
  return (
    <div class="plans">
      <p class="note">{t('plans.note')}</p>
      <ul>
        {saved.map((n, i) => (
          <li key={i} class="row">
            {editing.value === i
              ? <input aria-label={t('plans.name')} maxLength={20} value={n} autofocus onChange={(e) => write(i, e.currentTarget.value.trim() || n, plans()[i]!.plan)} onBlur={() => { editing.value = null; }} />
              : <button class="btn btn-bare plan-name" aria-label={t('plans.rename', { name: n })} onClick={() => { editing.value = i; }}>{n}</button>}
            <span class="btn-row">
              <button class="btn btn-main" onClick={() => apply(i)}>{t('plans.use')}</button>
              <button class="btn" aria-label={t('plans.overwrite', { name: n })} onClick={() => write(i, n, present())}><Icon id="check" /></button>
              <button class="btn" aria-label={t('plans.remove', { name: n })} onClick={() => patch({ plans: plans().filter((_, j) => j !== i) })}><Icon id="close" /></button>
            </span>
          </li>
        ))}
      </ul>
      {saved.length < SLOTS && <button class="btn btn-wide" onClick={() => write(saved.length, t('plans.new', { n: saved.length + 1 }), present())}><Icon id="plus" />{t('plans.save')}</button>}
    </div>
  );
}
