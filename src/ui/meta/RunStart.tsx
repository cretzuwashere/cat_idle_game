// The next run: what resets, what stays, what comes, then the choices, then the button (GDD 9 to 16).
import { signal, useComputed, useSignal, type Signal } from '@preact/signals';
import type { BylawId, CatId, CustomId, InstinctId, KeyId, Kit, LawId, RunKind, RunOption, RunOrder, SouvenirId, TraitId } from '../../engine/index.ts';
import { BALANCE, CUSTOMS, LAWS, SYSTEMS } from '../../content/index.ts';
import { name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { CatFace } from '../house/art.tsx';
import { tab } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { Sheet } from '../shell/Sheet.tsx';
import { toast } from '../toasts.ts';
import { TreeCards } from './KeyTree.tsx';
import { Do, Emblem, Fold, Pick, Section, Tag, whyText } from './parts.tsx';
import { go, runTitle, useView, views, whyRunOrder } from './read.ts';
import { nextStreetNear } from './street.ts';
import { showStar } from './Map.tsx';
import { LADDER } from './Sky.tsx';
import { TownGrid } from './TownGrid.tsx';

const open = signal(false);
export const openRun = (): void => { open.value = true; };
const COUNTER = { litter: 'L', district: 'V', country: 'G', eclipse: 'E' } as const;

/** Which one it will be: Street 3, District 1... */
function nextIndex(kind: RunKind): number {
  const { s } = game();
  const key = COUNTER[kind as keyof typeof COUNTER];
  if (!key) return kind === 'endless' && s.run.kind === 'endless' ? s.run.index + 1 : 1;
  return (s.counters[key] ?? 0) + s.nextRuns.filter((o) => o.kind === kind).length + 1;
}
const ringNext = (): number => {
  const { s } = game();
  const { ringBase, ringPerRun, ringMax } = BALANCE.keys;
  return Math.min(ringMax, ringBase + ringPerRun * (s.runsDone + (s.run.complete ? 0 : 1) + s.nextRuns.length));
};
/** new systems this very run brings */
const news = (kind: RunKind, n: number): string[] => {
  const key = kind === 'moon' ? 'P:0' : kind === 'finale' ? 'P:8' : COUNTER[kind as keyof typeof COUNTER] ? `${COUNTER[kind as keyof typeof COUNTER]}:${n}` : '';
  return Object.entries(SYSTEMS).filter(([id, x]) => x.from === key && !(id in game().s.seen)).map(([id]) => name(id));
};

/** The invitation, wherever a run is over. */
export function RunCall() {
  const v = useView(() => {
    const { next } = views().run();
    const o = next.options[0]!;
    return { kind: o.kind, why: next.planned.length ? null : o.why, n: nextIndex(o.kind), planned: next.planned.length };
  });
  if (v.planned) return null;
  return (
    <section class="panel meta-panel run-call" data-testid="run-call">
      <h2>{t(`call.${v.kind}`)}</h2>
      <p class="story flavour">{t(`call.${v.kind}.text`)}</p>
      <Do a={openRun} main why={v.why} reason={t(`call.${v.why === 'cost' || v.why === 'locked' || v.why === 'needMore' ? 'ladder' : 'wait'}`)} wide testid="run-open">{t('call.choose', { run: runTitle(v.kind, v.n) })}</Do>
      {v.kind === 'moon' && (v.why === 'cost' || v.why === 'locked' || v.why === 'needMore') && <button class="btn" onClick={() => showStar(LADDER)} data-testid="to-ladder">{t('call.toLadder')}</button>}
      {v.why && <p class="note">{t(v.kind === 'moon' ? 'call.ladder' : 'call.wait')}</p>}
    </section>
  );
}

export function RunSheet() {
  if (!open.value) return null;
  return <RunForm key={game().s.nextRuns.length} onClose={() => { open.value = false; }} />;
}

function RunForm({ onClose }: { onClose: () => void }) {
  const v = useView(() => {
    const { next, complete } = views().run();
    const o = next.options[0]!;
    return { o, now: complete && !next.planned.length, n: nextIndex(o.kind), ring: ringNext(), news: news(o.kind, nextIndex(o.kind)), more: next.planned.length < next.ahead, firstDark: o.kind === 'eclipse' && nextIndex(o.kind) === 1 };
  });
  const { o } = v;
  const { kind } = o;
  const form = useForm(o);
  const order = useComputed(() => form.order());
  const why = useView(() => { const x = order.value; if (typeof x === 'string') return t(x); const no = whyRunOrder(x) ?? (v.now ? o.why : null); return no ? whyText(no) : null; });
  const start = () => {
    const x = order.peek();
    if (typeof x === 'string') return;
    const done = v.now ? go({ type: 'startRun', order: x }) : go({ type: 'planRuns', orders: [...game().s.nextRuns, x] });
    if (!done.ok) return;
    onClose();
    if (v.now) { tab.value = 'house'; scrollTo({ top: 0 }); } else toast({ kind: 'good', text: t('run.planned') });
  };
  const list = (what: 'resets' | 'stays' | 'gains') => t(`${kind}.${what}`, { ring: v.ring }).split('|').filter(Boolean);
  const gains = [...list('gains'), ...v.news.map((x) => t('run.news', { what: x })), ...(form.law.value[0] ? [name(LAWS[form.law.value[0]]!.boon)] : []), ...form.customs.value.map((c) => name(CUSTOMS[c]!.stamp))];
  return (
    <Sheet title={runTitle(kind, v.n)} onClose={onClose} wide testid="run-sheet">
      <p class="story flavour">{t(`call.${kind}.text`)}</p>
      <div class="trade">
        <TradeList kind="gains" items={gains} />
        <TradeList kind="stays" items={list('stays')} />
        <TradeList kind="resets" items={[...list('resets'), ...(v.firstDark ? [t('eclipse.dark')] : [])]} />
      </div>

      {kind === 'district' && <PlotPick form={form} o={o} />}
      {kind === 'country' && <CountryPick form={form} o={o} />}
      {kind === 'eclipse' && <Pick from={o.laws ?? []} at={form.law} max={1} legend={t('pick.law')} />}
      {kind === 'endless' && <EndlessPick form={form} o={o} />}
      {o.instincts.slots > 0 && o.instincts.cards.length > 0 && kind !== 'finale' && (
        <Pick from={o.instincts.cards} at={form.instincts} max={o.instincts.slots} legend={t('pick.instincts')} />
      )}
      {kind === 'country' && <Packing form={form} ring={v.ring} any={o.customs?.find((c) => !c.why)?.id ?? 'cu_frost'} />}

      <div class="run-go">
        {why && <p class="note" role="status">{why}</p>}
        <Do a={start} main why={why} reason={why ?? undefined} wide testid="run-start">{t(v.now ? `go.${kind}` : 'run.plan')}</Do>
        {!v.now && <p class="note">{t('run.planNote')}</p>}
      </div>
    </Sheet>
  );
}

const TradeList = ({ kind, items }: { kind: 'gains' | 'stays' | 'resets'; items: string[] }) => (
  <section class={`trade-${kind}`}><h3><Icon id={kind === 'gains' ? 'plus' : kind === 'stays' ? 'check' : 'down'} size={18} />{t(`trade.${kind}`)}</h3><ul>{items.map((x) => <li key={x}>{x}</li>)}</ul></section>
);

// ---------------------------------------------------------------- the choices
interface Form {
  instincts: Signal<InstinctId[]>; plot: Signal<number>; uniform: Signal<TraitId[]>; customs: Signal<CustomId[]>; law: Signal<LawId[]>; bylaw: Signal<BylawId[]>;
  tree: Signal<KeyId[]>; souvenirs: Signal<SouvenirId[]>; cats: Signal<CatId[]>;
  /** the order, or the text key of what is still missing */
  order(): RunOrder | string;
}
function useForm(o: RunOption): Form {
  const kit = views().kit();
  const cats = useSignal<CatId[]>(kit.cats.length ? kit.cats.slice(0, BALANCE.luggageCats) : (Object.keys(game().s.cats) as CatId[]).slice(0, BALANCE.luggageCats));
  const form = {
    instincts: useSignal<InstinctId[]>([]), plot: useSignal(-1), uniform: useSignal<TraitId[]>([]), customs: useSignal<CustomId[]>([]), law: useSignal<LawId[]>([]), bylaw: useSignal<BylawId[]>([]),
    tree: useSignal<KeyId[]>(kit.tree), souvenirs: useSignal<SouvenirId[]>(kit.souvenirs), cats,
  };
  const slots = Math.min(o.instincts.slots, o.instincts.cards.length);
  return {
    ...form,
    order() {
      const instincts = form.instincts.value;
      const law = form.law.value[0];
      const missing = instincts.length < slots ? 'need.instincts' : '';
      switch (o.kind) {
        case 'district': {
          if (form.plot.value < 0) return 'need.plot';
          const uniform = needsUniform(form.plot.value) ? form.uniform.value[0] : undefined;
          if (needsUniform(form.plot.value) && !uniform) return 'need.uniform';
          return missing || { kind: 'district', plot: form.plot.value, instincts, ...(uniform ? { uniform } : {}) };
        }
        case 'country': {
          if (!form.customs.value.length) return 'need.custom';
          const packed: Kit = { tree: form.tree.value, souvenirs: form.souvenirs.value, instincts, cats: form.cats.value, plan: views().kit().plan ?? [] };
          return missing || { kind: 'country', customs: form.customs.value, kit: packed };
        }
        case 'eclipse': return !law ? 'need.law' : missing || { kind: 'eclipse', law, instincts };
        case 'finale': return { kind: 'finale' };
        case 'endless': return missing || {
          kind: 'endless', instincts, ...(form.bylaw.value[0] ? { bylaw: form.bylaw.value[0] } : {}), ...(form.customs.value[0] ? { custom: form.customs.value[0] } : {}), ...(law ? { law } : {}),
        };
        default: return missing || ({ kind: o.kind, instincts } as RunOrder);
      }
    },
  };
}
/** Asking is the only way to know: before the first district nobody has seen the plan of the town. */
const needsUniform = (plot: number): boolean => game().s.town.plots[plot]?.bylaw === 'by_uniform' || whyRunOrder({ kind: 'district', plot, instincts: [] }) === 'needMore';

function PlotPick({ form, o }: { form: Form; o: RunOption }) {
  const plot = form.plot.value;
  const bylaw = useView(() => (form.plot.value < 0 ? undefined : game().s.town.plots[form.plot.value]?.bylaw ?? null));
  const town = useView(() => game().s.town.plots.length > 0);
  return (
    <section class="pick"><h3>{t('pick.plot')}</h3>
      {!town && <p class="note">{t('pick.plotFirst')}</p>}
      <TownGrid selected={plot} onPick={(i) => { form.plot.value = i; }} why={(i) => o.plots?.[i]?.why ?? null} />
      {plot >= 0 && town && (bylaw ? <p class="picked"><Emblem id={bylaw} size={36} /><span><b class="story">{name(bylaw)}</b><br />{rule(bylaw)}</span></p> : <p class="picked">{t('plot.quiet')}</p>)}
      {plot >= 0 && needsUniform(plot) && o.uniform && <Pick small from={o.uniform} at={form.uniform} max={1} legend={t('pick.uniform')} />}
    </section>
  );
}

function CountryPick({ form, o }: { form: Form; o: RunOption }) {
  const free = (o.customs ?? []).filter((c) => !c.why);
  const closed = useView(() => views().tour().filter((c) => c.state === 'closed').length);
  const back = free.filter((c) => c.resume);
  return (
    <>
      <Pick from={free.map((c) => c.id)} at={form.customs} max={o.ticket ? 2 : 1} legend={t(o.ticket ? 'pick.ticket' : 'pick.custom')}
        why={(list) => (list.length < 2 ? null : whyPair(list))} />
      {back.length > 0 && <p class="note">{t('pick.resume', { list: back.map((c) => name(c.id)).join(', ') })}</p>}
      {closed > 0 && <p class="note">{t('pick.closed', { n: closed })}</p>}
      {form.customs.value.length === 2 && <p class="note">{t('pick.ticketNote', { stops: BALANCE.ticket.stops, jobs: BALANCE.ticket.commissions })}</p>}
    </>
  );
}
const whyPair = (customs: CustomId[]): string | null => {
  const why = whyRunOrder({ kind: 'country', customs, kit: { tree: [], souvenirs: [], instincts: [], cats: [] } });
  return why === 'exclusive' || why === 'locked' ? why : null;
};

function EndlessPick({ form, o }: { form: Form; o: RunOption }) {
  return (
    <>
      <p class="note">{t('endless.note')}</p>
      <Fold title={t('endless.bylaw')} count={form.bylaw.value.map(name).join()}>{() => <Pick small from={o.bylaws ?? []} at={form.bylaw} max={1} legend={t('endless.bylaw')} />}</Fold>
      <Fold title={t('endless.custom')} count={form.customs.value.map(name).join()}>{() => <Pick small from={(o.customs ?? []).map((c) => c.id)} at={form.customs} max={1} legend={t('endless.custom')} />}</Fold>
      <Fold title={t('endless.law')} count={form.law.value.map(name).join()}>{() => <Pick small from={o.laws ?? []} at={form.law} max={1} legend={t('endless.law')} />}</Fold>
    </>
  );
}

// ---------------------------------------------------------------- the luggage
function Packing({ form, ring, any }: { form: Form; ring: number; any: CustomId }) {
  return (
    <section class="pick"><h3>{t('pack')}</h3><p class="note">{t('pack.note')}</p>
      <Luggage form={form} ring={ring} why={(kit) => whyRunOrder({ kind: 'country', customs: form.customs.peek().length ? form.customs.peek() : [any], kit })} />
    </section>
  );
}
interface Bag { tree: Signal<KeyId[]>; souvenirs: Signal<SouvenirId[]>; cats: Signal<CatId[]> }

/** Keys, souvenirs, cats. Also used for the free repack on the way. */
export function Luggage({ form, ring, why }: { form: Bag; ring: number; why: (kit: Kit) => string | null }) {
  const kit = (x: Partial<Kit>): Kit => ({ tree: form.tree.peek(), souvenirs: [], instincts: [], cats: [], ...x });
  const legal = (x: Partial<Kit>): string | null => { const no = why(kit(x)); return no === 'cost' || no === 'exclusive' || no === 'full' ? no : null; };
  const cats = useView(() => Object.keys(game().s.cats) as CatId[]);
  const bag = useView(() => views().souvenirs().list.map((x) => x.id));
  const sets = useView(() => game().s.auto.kits.map((k) => k.name));
  const flip = (id: CatId) => {
    const now = form.cats.value;
    if (!now.includes(id) && now.length >= BALANCE.luggageCats) { toast({ kind: 'refused', text: t('pick.full', { n: BALANCE.luggageCats }), key: 'refused' }); return; }
    form.cats.value = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  };
  return (
    <>
      {sets.length > 0 && game().s.autos.includes('au_kits') && (
        <div class="btn-row">{sets.map((n, i) => <button key={i} class="btn" onClick={() => { const { kit: k } = game().s.auto.kits[i]!; form.tree.value = k.tree; form.souvenirs.value = k.souvenirs; form.cats.value = k.cats.slice(0, BALANCE.luggageCats); }}>{n}</button>)}</div>
      )}
      <Fold title={t('tab.keys')} count={t('pack.keys', { n: ring })} testid="pack-keys">
        {() => <TreeCards owned={form.tree.value} why={(id) => legal({ tree: [...form.tree.peek(), id] })} onFlip={(id) => { form.tree.value = form.tree.value.includes(id) ? form.tree.value.filter((x) => x !== id) : [...form.tree.value, id]; }} />}
      </Fold>
      {bag.length > 0 && <Fold title={t('part.souvenirs')} count={form.souvenirs.value.length}>{() => <Pick from={bag} at={form.souvenirs} max={12} legend={t('part.souvenirs')} why={(list) => legal({ souvenirs: list })} />}</Fold>}
      <Fold title={t('cats')} count={t('ofAll', { n: form.cats.value.length, all: BALANCE.luggageCats })} open testid="pack-cats">
        {() => <><p class="note">{t('pack.cats')}</p><div class="faces">{cats.map((id) => <button key={id} class="face" aria-pressed={form.cats.value.includes(id)} onClick={() => flip(id)}><CatFace cat={id} size={44} /><b>{name(id)}</b></button>)}</div></>}
      </Fold>
    </>
  );
}

// ---------------------------------------------------------------- chosen in advance
export function Ahead() {
  const v = useView(() => {
    const { next, complete } = views().run();
    return { list: next.planned.map((o) => ({ kind: o.kind, rule: 'law' in o && o.law ? o.law : 'customs' in o ? o.customs[0]! : '' })), ahead: next.ahead, complete, near: nextStreetNear(), first: game().s.run.kind, next: next.options[0]!.kind };
  });
  if (!v.near || v.first === 'first' || v.first === 'finale' || v.first === 'moon' || (v.complete && !v.list.length)) return null;
  const full = v.list.length >= v.ahead;
  const byHand = v.next === 'moon' || v.next === 'finale';
  return (
    <Section title={t('ahead')} note={t('ahead.note')} end={<span class="chip num">{t('ofAll', { n: v.list.length, all: v.ahead })}</span>} testid="ahead">
      {v.list.map((o, i) => <div key={i} class="row"><span class="story">{i + 1}. {t(`kind.${o.kind}`)} {o.rule && <Tag id={o.rule} />}</span></div>)}
      <div class="btn-row">
        <Do a={openRun} why={full ? 'limit' : byHand ? 'notNow' : null} reason={byHand ? t('ahead.byHand') : t('ahead.full')} testid="plan-run">{t('ahead.add')}</Do>
        {v.list.length > 0 && <Do a={{ type: 'planRuns', orders: [] }}>{t('ahead.clear')}</Do>}
      </div>
    </Section>
  );
}
