// Small houses beside the run: Dares, Quick Calls and Treats, replays, and after the finale the shared seeds.
import { useSignal } from '@preact/signals';
import type { CallId, DareId, LotResult } from '../../engine/index.ts';
import { DARES } from '../../content/index.ts';
import { fmtTime } from '../../format.ts';
import { name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { toast } from '../toasts.ts';
import { Build, send, smallReason, wayFor } from './build.tsx';
import { Do, Fold, New, Pic, Section, Stars, Tag, useLook } from './parts.tsx';
import { go, lotName, useView, views } from './read.ts';

export function Extras() {
  const v = useView(() => { const { seen, finished } = game().s; return { dares: 'sy_dares' in seen, calls: 'sy_calls' in seen, replays: 'sy_replays' in seen, free: finished > 0 }; });
  useLook(['sy_dares', 'sy_calls', 'sy_replays', ...Object.keys(DARES)]);
  return <>{v.calls && <Calls />}{v.dares && <Dares />}{v.free && <Free />}{v.replays && <Replays />}</>;
}

/** Small houses are played by hand, one at a time: says it once, above the buttons that wait for it. */
function OneAtATime() {
  const why = useView(() => (game().houses[0] && isSmall(game().s.households[0]!.order?.kind) ? smallReason() : ''));
  return why ? <p class="note" data-testid="small-busy">{why}</p> : null;
}
const isSmall = (kind?: string): boolean => ['dare', 'call', 'again', 'free'].includes(kind ?? '');

// ---------------------------------------------------------------- Quick Calls and Treats
function Calls() {
  const v = useView(() => { const c = views().calls(); return { ...c, nextIn: c.nextIn === null ? null : Math.ceil(c.nextIn), best: game().s.calls.best }; });
  return (
    <Section title={t('calls')} note={t('calls.note')} testid="calls" end={<span class="chip num"><Pic name="treat" size={18} />{t('treatsHave', { n: v.treats })}</span>}>
      {v.stored.length + v.lost.length > 0 && <OneAtATime />}
      <ul class="shelf-list">
        {v.stored.map((id, i) => (
          <li key={`${i} ${id}`} class="souvenir"><Icon id="clock" /><div><b class="story">{name(id)}</b> <New id={id} /><p>{rule(id)}</p>{v.best[id] !== undefined && <p class="muted num">{t('bestTime', { time: fmtTime(v.best[id]!) })}</p>}</div><Build order={{ kind: 'call', id: id as CallId }} testid="call-go">{t('answer')}</Build></li>
        ))}
        {v.lost.map((id) => (
          <li key={`lost ${id}`} class="souvenir call-lost" data-testid="call-lost"><Icon id="clock" /><div><b class="story">{name(id)}</b> <span class="chip">{t('calls.lost')}</span><p>{rule(id)}</p><p class="muted">{t('calls.lostNote')}</p></div>
            <div class="btn-row"><Build order={{ kind: 'call', id }} testid="call-again">{t('calls.again')}</Build><Do a={{ type: 'dismissCall', id }} testid="call-away">{t('calls.away')}</Do></div></li>
        ))}
      </ul>
      {!v.stored.length && !v.lost.length && <p class="empty">{t('calls.none')}</p>}
      <p class="note num">{v.nextIn === null ? t('calls.full') : t('calls.next', { time: fmtTime(v.nextIn), n: v.stored.length, all: v.max })}</p>
    </Section>
  );
}

// ---------------------------------------------------------------- Dares
function Dares() {
  const v = useView(() => views().dares());
  const open = v.filter((d) => !d.done);
  const done = v.filter((d) => d.done);
  return (
    <Section title={t('dares')} note={t('dares.note')} testid="dares" end={<span class="chip num">{t('ofAll', { n: done.length, all: Object.keys(DARES).length })}</span>}>
      {open.length > 0 && <OneAtATime />}
      <ul class="dare-list">{open.map((d) => <Dare key={d.id} id={d.id} />)}</ul>
      {!open.length && <p class="empty">{t('dares.none')}</p>}
      {done.length > 0 && <Fold title={t('dares.done')} count={done.length}>{() => <ul class="plain">{done.map((d) => <li key={d.id}><Icon id="check" size={16} /> <b class="story">{name(d.id)}</b> {t('dares.gave', { what: prize(d.id) })}</li>)}</ul>}</Fold>}
    </Section>
  );
}
/** What the first win brings besides the Key. */
function prize(id: DareId): string {
  const { reward, treats = 0 } = DARES[id]!;
  return reward ? name(reward) : t('dares.treats', { n: treats });
}
function Dare({ id }: { id: DareId }) {
  const { reward } = DARES[id]!;
  return (
    <li class="offer offer-dare" data-testid={id}>
      <header><h3 class="story">{name(id)}</h3><New id={id} /></header>
      <p>{rule(id)}</p>
      <p class="dare-reward"><Icon id="helper" size={18} /><span><b>{prize(id)}</b> {reward ? rule(reward) : t('dares.treatsNote')}</span></p>
      <Build order={{ kind: 'dare', id }} testid="dare-go">{t('dares.go')}</Build>
    </li>
  );
}

// ---------------------------------------------------------------- replays
const PAGE = 8;
function Replays() {
  const more = useSignal(PAGE);
  const open = useSignal(false); // only stars that are missing
  const v = useView(() => {
    const all = game().s.history.filter((l) => l.kind !== 'phase').reverse();
    const list = open.value ? all.filter((l) => l.stars < 3) : all;
    return { all: all.length, n: list.length, list: list.slice(0, more.value), pilot: game().s.autos.includes('au_runs'), lots: game().s.auto.autopilot.lots };
  });
  return (
    <Section title={t('replays')} note={t('replays.note')} testid="replays">
      <div class="seg" role="group" aria-label={t('replays')}><button aria-pressed={!open.value} onClick={() => { open.value = false; }}>{t('replays.all', { n: v.all })}</button><button aria-pressed={open.value} onClick={() => { open.value = true; }}>{t('replays.stars')}</button></div>
      <ul class="shelf-list">{v.list.map((lot) => <Replay key={lot.id} lot={lot} pilot={v.pilot} listed={v.lots.includes(lot.id)} />)}</ul>
      {!v.n && <p class="empty">{t('replays.none')}</p>}
      {v.n > v.list.length && <button class="btn btn-wide" onClick={() => { more.value += 20; }}>{t('andMore', { n: v.n - v.list.length })}</button>}
    </Section>
  );
}
function Replay({ lot, pilot, listed }: { lot: LotResult; pilot: boolean; listed: boolean }) {
  const r = lot.recipe;
  const rules = [...r.majors, ...r.laws, ...r.customs];
  const start = (mode: 'rematch' | 'stroll') => { const o = { kind: 'again', mode, lot: lot.id } as const; send(o, wayFor(o)); };
  const list = () => {
    const { autopilot } = game().s.auto;
    go({ type: 'auto', patch: { autopilot: { ...autopilot, lots: listed ? autopilot.lots.filter((x) => x !== lot.id) : [...autopilot.lots, lot.id] } } });
    toast({ kind: 'good', text: t(listed ? 'pilot.off' : 'pilot.on', { house: lotName(lot) }), key: 'pilot' });
  };
  return (
    <li class="replay" data-testid="replay">
      <div><p><b class="story">{lotName(lot)}</b> <Stars n={lot.stars} /></p><p class="muted num">{t('address', { n: lot.address })} · {t('bestTime', { time: fmtTime(lot.sec) })}</p>{rules.length > 0 && <p class="tags">{rules.map((id) => <Tag key={id} id={id} />)}</p>}</div>
      <div class="btn-row">
        <button class="btn" onClick={() => start('rematch')} data-testid="rematch">{t('house.rematch')}</button>
        <button class="btn" onClick={() => start('stroll')} data-testid="stroll">{t('house.stroll')}</button>
        {pilot && <button class="btn" aria-pressed={listed} onClick={list}><Icon id={listed ? 'check' : 'plus'} size={18} />{t('pilot.list')}</button>}
      </div>
    </li>
  );
}

// ---------------------------------------------------------------- after the finale
/** ISO week: the same Monday to Sunday everywhere. */
export function weekOf(d: Date): string {
  const day = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const first = Date.UTC(day.getUTCFullYear(), 0, 1);
  return `${day.getUTCFullYear()}-${String(Math.ceil(((day.getTime() - first) / 86400000 + 1) / 7)).padStart(2, '0')}`;
}
const WEEK_ADDRESS = 100;
function Free() {
  const seed = useSignal('1972');
  const address = useSignal('100');
  const week = weekOf(new Date());
  const v = useView(() => {
    const { weekly, seeds } = game().s.records;
    return { week: weekly[week] ?? null, seeds: Object.entries(seeds).slice(-5).reverse(), tower: game().s.records.tower };
  });
  const number = (x: string, most: number) => Math.max(1, Math.min(most, Math.floor(Number(x.replace(/\D/g, '')) || 1)));
  return (
    <Section title={t('free')} note={t('free.note')} testid="free">
      <div class="souvenir"><Icon id="clock" /><div><b class="story">{t('free.week')} <span class="num">{week}</span></b><p>{v.week === null ? t('free.noTime') : t('bestTime', { time: fmtTime(v.week) })}</p></div><Build order={{ kind: 'free', seed: Number(week.replace('-', '')), address: WEEK_ADDRESS, week }} testid="week-go">{t('play')}</Build></div>
      <div class="souvenir seed"><Pic name="dice" size={24} /><div class="seed-fields">
        <label>{t('free.seedLabel')}<input class="field num" inputMode="numeric" maxLength={9} value={seed.value} onInput={(e) => { seed.value = e.currentTarget.value; }} data-testid="seed" /></label>
        <label>{t('free.address')}<input class="field num" inputMode="numeric" maxLength={3} value={address.value} onInput={(e) => { address.value = e.currentTarget.value; }} /></label></div>
        <Build key={`${seed.value} ${address.value}`} order={{ kind: 'free', seed: number(seed.value, 999_999_999), address: number(address.value, 999) }} testid="seed-go">{t('play')}</Build></div>
      {v.seeds.length > 0 && <ul class="plain num">{v.seeds.map(([k, sec]) => <li key={k}>{t('free.record', { seed: k.split('/')[0]!, address: k.split('/')[1]!, time: fmtTime(sec) })}</li>)}</ul>}
    </Section>
  );
}
