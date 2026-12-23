// Everything that plays by itself, in one place: inside a house (the switches of the House tab), between houses, and what is still to come.
import { signal, useSignal } from '@preact/signals';
import type { AutoId, AutoSettings, CustomId, HabitId, HouseholdId, LawId, StandingOrder, TraitId } from '../../engine/index.ts';
import { AUTOS, CUSTOMS, DARES, LAWS } from '../../content/index.ts';
import { name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { HelpersPanel } from '../house/Helpers.tsx';
import { goTo } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { Switch } from '../shell/Settings.tsx';
import { hhName } from './build.tsx';
import { keysPart } from './Keys.tsx';
import { Fold, New, Section, useLook } from './parts.tsx';
import { go, lotName, useView } from './read.ts';

const patch = (p: Partial<AutoSettings>) => go({ type: 'auto', patch: p });
const auto = () => game().s.auto;
const owns = (id: AutoId) => game().s.autos.includes(id);

export function Automation() {
  const v = useView(() => ({ autos: game().s.autos, dares: Object.entries(DARES).filter(([id]) => id in game().s.seen).map(([id]) => id), helper: 'sy_houses' in game().s.seen }));
  useLook(v.autos);
  const outer = (['au_house', 'au_move', 'au_tower', 'au_kits', 'au_orders', 'au_runs'] as AutoId[]).filter((id) => v.autos.includes(id));
  const all = Object.entries(DARES).flatMap(([id, { reward }]) => (reward && !v.autos.includes(reward) ? [[id, reward] as const] : []));
  const locked = all.filter(([id]) => v.dares.includes(id));
  const unknown = all.length - locked.length;
  return (
    <>
      <Section title={t('auto.house')} note={t('auto.houseNote')} testid="auto-house">
        <HelpersPanel setup={{ au_habits: Taste, au_traitplans: TraitPlans }} />
      </Section>
      {outer.length > 0 && <Section title={t('auto.between')} note={t('auto.betweenNote')} testid="auto-between">{outer.map((id) => <Outer key={id} id={id} />)}</Section>}
      {all.length > 0 && (
        <Section title={t('auto.locked')} note={t('auto.lockedNote')}>
          <ul class="plain">{locked.map(([id, reward]) => <li key={id} class="row"><div><b class="story">{name(reward)}</b><p>{rule(reward)}</p></div><button class="btn" onClick={() => { streetPart.value = 'extras'; }}>{name(id)}</button></li>)}</ul>
          {unknown > 0 && <p class="note" data-testid="helpers-unknown">{t(unknown === 1 ? 'auto.unknown1' : 'auto.unknown', { n: unknown })}</p>}
        </Section>
      )}
    </>
  );
}
/** which part of the Street tab is open; lives here because both sides point at each other */
export const streetPart = signal('street');

function Outer({ id }: { id: AutoId }) {
  const on = useView(() => auto().on[id] ?? true);
  return (
    <section class="helper" data-testid={id}>
      <div class="row"><div><b class="story">{name(id)}</b> <New id={id} /><p>{rule(id)}</p></div>
        {id === 'au_kits' ? <button class="btn" onClick={() => { keysPart.value = 'bags'; goTo('keys'); }}>{t('open')}</button> : <Switch label={name(id)} on={on} onChange={(x) => { patch({ on: { ...auto().on, [id]: x } }); }} />}
      </div>
      {on && id === 'au_house' && <HouseList />}
      {on && id === 'au_tower' && <Porter />}
      {on && id === 'au_orders' && <Orders />}
      {on && id === 'au_runs' && <Pilot />}
    </section>
  );
}

// ---------------------------------------------------------------- ranked lists
function Ranked<T extends string>({ all, ranked, onChange, empty }: { all: T[]; ranked: T[]; onChange: (list: T[]) => void; empty: string }) {
  const adding = useSignal(false);
  const rest = all.filter((id) => !ranked.includes(id));
  const move = (i: number, by: number) => { const list = [...ranked]; const [x] = list.splice(i, 1); list.splice(i + by, 0, x!); onChange(list); };
  return (
    <div class="ranked">
      {!ranked.length && <p class="note">{empty}</p>}
      <ol>{ranked.map((id, i) => (
        <li key={id} class="row"><span title={rule(id)}><b class="num">{i + 1}.</b> <span class="story">{name(id)}</span></span>
          <span class="btn-row">
            <button class="btn btn-bare" aria-label={t('rank.up', { what: name(id) })} disabled={!i} onClick={() => move(i, -1)}><Icon id="up" /></button>
            <button class="btn btn-bare" aria-label={t('rank.down', { what: name(id) })} disabled={i === ranked.length - 1} onClick={() => move(i, 1)}><Icon id="down" /></button>
            <button class="btn btn-bare" aria-label={t('plans.remove', { name: name(id) })} onClick={() => onChange(ranked.filter((x) => x !== id))}><Icon id="close" /></button>
          </span></li>
      ))}</ol>
      {rest.length > 0 && <button class="btn" aria-expanded={adding.value} onClick={() => { adding.value = !adding.value; }}><Icon id="plus" size={18} />{t('rank.add')}</button>}
      {adding.value && <ul class="adds">{rest.map((id) => <li key={id}><button onClick={() => onChange([...ranked, id])}><b class="story">{name(id)}</b><small>{rule(id)}</small></button></li>)}</ul>}
    </div>
  );
}
const known = <T extends string>(prefix: string): T[] => Object.keys(game().s.seen).filter((id) => id.startsWith(prefix)) as T[];

function Taste() {
  const v = useView(() => ({ taste: auto().taste, all: known<HabitId>('hb_') }));
  return <><p class="note">{t('taste.note')}</p><Ranked all={v.all} ranked={v.taste} onChange={(taste) => patch({ taste })} empty={t('taste.empty')} /></>;
}
function HouseList() {
  const v = useView(() => ({ ...auto().houseList, all: known<TraitId>('tr_') }));
  return (
    <div class="helper-more">
      <label class="slider"><span>{t('houseList.pips')} <b class="num">{v.maxPips}</b></span><input type="range" min={1} max={6} step={1} value={v.maxPips} onInput={(e) => { patch({ houseList: { majors: v.majors, maxPips: Number(e.currentTarget.value) } }); }} /></label>
      <Fold title={t('houseList.majors')} count={v.majors.length}>{() => <Ranked all={v.all} ranked={v.majors} onChange={(majors) => patch({ houseList: { majors, maxPips: v.maxPips } })} empty={t('houseList.empty')} />}</Fold>
    </div>
  );
}

// ---------------------------------------------------------------- House Rules
interface ChoiceProps { label: string; value: string; options: [string, string][]; onChange: (x: string) => void }
const Select = ({ label, value, options, onChange }: ChoiceProps) => (
  <label class="select"><span>{label}</span><select class="field" value={value} onChange={(e) => onChange(e.currentTarget.value)}>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>
);
const planOptions = (): [string, string][] => [['', t('none')], ...auto().plans.map((p, i): [string, string] => [String(i), p.name])];

function TraitPlans() {
  const v = useView(() => ({ rules: auto().planByTrait, all: known<TraitId>('tr_'), plans: planOptions() }));
  if (v.plans.length < 2) return <p class="note">{t('traitplans.noPlans')}</p>;
  return <><p class="note">{t('traitplans.note')}</p>{v.all.map((id) => (
    <Select key={id} label={name(id)} value={String(v.rules[id] ?? '')} options={v.plans} onChange={(x) => {
      const next = { ...auto().planByTrait };
      if (x === '') delete next[id]; else next[id] = Number(x);
      patch({ planByTrait: next });
    }} />
  ))}</>;
}

// ---------------------------------------------------------------- Night Porter
function Porter() {
  const v = useView(() => game().s.households.filter((h) => h.id === 1 || h.id === 2).map((h) => ({ id: h.id, on: h.repeatTower })));
  return <div class="helper-more">{v.map((h) => <div key={h.id} class="row tick"><span>{t('porter', { hh: hhName(h.id) })}</span><Switch label={t('porter', { hh: hhName(h.id) })} on={h.on} onChange={(on) => { go({ type: 'repeatTower', hh: h.id as HouseholdId, on }); }} /></div>)}</div>;
}

// ---------------------------------------------------------------- Standing Orders
type If = StandingOrder['if'];
const IFS = ['trait', 'law', 'custom', 'loopFrom', 'secFrom'] as const;
function Orders() {
  const v = useView(() => ({ list: auto().orders, plans: planOptions(), kits: [['', t('none')], ...auto().kits.map((k, i): [string, string] => [String(i), k.name])] as [string, string][], traits: known<TraitId>('tr_') }));
  const set = (list: StandingOrder[]) => patch({ orders: list });
  const change = (i: number, o: StandingOrder) => set(v.list.map((x, j) => (j === i ? o : x)));
  const options: Record<(typeof IFS)[number], [string, string][]> = {
    trait: v.traits.map((id) => [id, name(id)]), law: (Object.keys(LAWS) as LawId[]).map((id) => [id, name(id)]), custom: (Object.keys(CUSTOMS) as CustomId[]).map((id) => [id, name(id)]),
    loopFrom: Array.from({ length: 11 }, (_, i) => [String(i + 2), t('loopShort', { n: i + 2 })]), secFrom: [10, 20, 30, 60, 120, 240].map((m) => [String(m * 60), t('minutes', { n: m })]),
  };
  return (
    <div class="helper-more">
      <p class="note">{t('orders.note')}</p>
      <ol class="orders">{v.list.map((o, i) => {
        const what = IFS.find((k) => o.if[k] !== undefined) ?? 'trait';
        const then = (patchThen: Partial<StandingOrder['then']>) => { const next = { ...o.then, ...patchThen }; for (const k of ['kit', 'plan', 'sweepGain'] as const) if (next[k] === undefined) delete next[k]; change(i, { ...o, then: next }); };
        const pick = (k: (typeof IFS)[number], x: string): If => ({ [k]: k === 'loopFrom' || k === 'secFrom' ? Number(x) : x });
        return (
          <li key={i} data-testid="order">
            <div class="row"><b class="story">{t('orders.n', { n: i + 1 })}</b><span class="btn-row"><Switch label={t('orders.n', { n: i + 1 })} on={o.on} onChange={(on) => change(i, { ...o, on })} /><button class="btn btn-bare" aria-label={t('plans.remove', { name: t('orders.n', { n: i + 1 }) })} onClick={() => set(v.list.filter((_, j) => j !== i))}><Icon id="close" /></button></span></div>
            <div class="order-line">
              <Select label={t('orders.if')} value={what} options={IFS.map((k) => [k, t(`orders.${k}`)])} onChange={(k) => change(i, { ...o, if: pick(k as (typeof IFS)[number], options[k as (typeof IFS)[number]][0]?.[0] ?? '') })} />
              <Select label={t('orders.is')} value={String(o.if[what] ?? '')} options={options[what]} onChange={(x) => change(i, { ...o, if: pick(what, x) })} />
              <Select label={t('orders.plan')} value={String(o.then.plan ?? '')} options={v.plans} onChange={(x) => then({ plan: x === '' ? undefined : Number(x) } as Partial<StandingOrder['then']>)} />
              {owns('au_kits') && <Select label={t('orders.kit')} value={String(o.then.kit ?? '')} options={v.kits} onChange={(x) => then({ kit: x === '' ? undefined : Number(x) } as Partial<StandingOrder['then']>)} />}
              <Select label={t('policy.gain')} value={String(o.then.sweepGain ?? '')} options={[['', t('none')], ...[1.2, 1.4, 1.7, 2, 2.5, 3, 4, 5].map((x): [string, string] => [String(x), `×${x}`])]} onChange={(x) => then({ sweepGain: x === '' ? undefined : Number(x) } as Partial<StandingOrder['then']>)} />
            </div>
          </li>
        );
      })}</ol>
      {v.list.length < AUTOS.au_orders!.slots! && <button class="btn" onClick={() => set([...v.list, { on: true, if: { trait: v.traits[0]! }, then: {} }])} data-testid="order-add"><Icon id="plus" size={18} />{t('orders.add')}</button>}
    </div>
  );
}

// ---------------------------------------------------------------- Autopilot
function Pilot() {
  const v = useView(() => {
    const { autopilot } = auto();
    return { ...autopilot, names: autopilot.lots.map((id) => { const lot = game().s.history.find((x) => x.id === id); return lot ? lotName(lot) : '?'; }), sides: game().s.households.filter((h) => h.id !== 3).map((h) => h.id) };
  });
  const set = (x: Partial<AutoSettings['autopilot']>) => patch({ autopilot: { ...auto().autopilot, ...x } });
  return (
    <div class="helper-more">
      <div class="row tick"><span>{t('pilot.run')}</span><Switch label={t('pilot.run')} on={v.on} onChange={(on) => { set({ on }); }} /></div>
      <Select label={t('whoBuilds')} value={String(v.hh)} options={v.sides.map((id) => [String(id), hhName(id)])} onChange={(x) => set({ hh: Number(x) as HouseholdId })} />
      {!v.names.length && <p class="note">{t('pilot.empty')}</p>}
      <ol class="queue">{v.names.map((n, i) => <li key={i} class="row"><span class="story">{i + 1}. {n}</span><button class="btn btn-bare" aria-label={t('queue.drop', { what: n })} onClick={() => set({ lots: auto().autopilot.lots.filter((_, j) => j !== i) })}><Icon id="close" /></button></li>)}</ol>
      <button class="btn" onClick={() => { streetPart.value = 'extras'; }}>{t('pilot.choose')}</button>
    </div>
  );
}
