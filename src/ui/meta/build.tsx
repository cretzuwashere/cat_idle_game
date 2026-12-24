// Who builds what: the household a tap on "Move in" or "Build" speaks for, and what happens when it is busy (the queue).
import { signal, useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { canQueue, isTimed, metaStats, type HouseholdId, type HouseOrder, type JobView, type MetaViews, type OfferView, type Plan, type QueuedOrder } from '../../engine/index.ts';
import { BALANCE } from '../../content/index.ts';
import { fmtTime } from '../../format.ts';
import { houseName, ruleAt, starRule } from '../../text/content.ts';
import { entry, name, t } from '../../text/index.ts';
import { RANK, spare } from '../../app/spare.ts';
import { game, session } from '../bridge.ts';
import { atDoor, chooseAtDoor, promise, sweepsItself } from '../house/play.ts';
import { PlayStyle } from '../house/PlayStyle.tsx';
import { tab } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { toast } from '../toasts.ts';
import { Bar, Beads, Do, Emblem, New, Pips, Section, Stars, Tag } from './parts.tsx';
import { go, jobWord, orderName, runPace, runRule, standing, useView, views } from './read.ts';
import { etaText, houseEta } from '../times.ts';
import { lotStates, QUEUE_FROM, queueOpen } from './street.ts';
import { openTable } from './Table.tsx';

export const hhName = (id: number): string => t(id === 0 ? 'household.front' : id === 3 ? 'household.half' : 'household.side', { n: id });
/** null = whoever is free */
const wanted = signal<HouseholdId | null>(null);
export const forHousehold = (hh: HouseholdId): void => { wanted.value = hh; };

/** Could this household do such a thing at all, busy or not? */
export function able(hh: HouseholdId, o: HouseOrder): boolean {
  const { s } = game();
  if (!s.households[hh] || hh === 3) return false;
  const { kind } = s.run;
  if (o.kind === 'tower') return hh !== 0;
  if (o.kind === 'commission' || (o.kind === 'designed' && o.use === 'commission')) {
    if (hh !== 0 || kind === 'district' || kind === 'eclipse') return true;
    return s.households[0]!.house ? false : !views().whyBuild(0, o);
  }
  if (o.kind === 'lot' || o.kind === 'designed') return hh === 0 || kind === 'district';
  return hh === 0 || o.kind === 'again';
}
const hands = (o: HouseOrder): HouseholdId[] => ([0, 1, 2] as HouseholdId[]).filter((hh) => able(hh, o));

export interface Way { hh: HouseholdId; how: 'now' | 'queue' | 'no'; why: string | null }
/** What the button would do: build now with a free household, else wait in a queue. */
export function wayFor(o: HouseOrder, only: HouseholdId | null = null): Way {
  const { s } = game();
  const all = only !== null && able(only, o) ? [only] : hands(o);
  const free = all.find((hh) => !views().whyBuild(hh, o));
  if (free !== undefined) return { hh: free, how: 'now', why: null };
  const view = views().households();
  // an idle household can queue what only waits for its turn: the last house of a street, a second Tower
  const turn = o.kind === 'lot' ? 'order' : o.kind === 'tower' ? 'exclusive' : null;
  const waits = (hh: HouseholdId) => !!s.households[hh]!.house || (!!turn && views().whyBuild(hh, o) === turn);
  const room = !canQueue(o) ? undefined : all.filter((hh) => waits(hh) && view[hh]!.queue.length < view[hh]!.queueSize).sort((a, b) => view[a]!.queue.length - view[b]!.queue.length)[0];
  if (room !== undefined) return { hh: room, how: 'queue', why: null };
  const hh = all[0] ?? 0;
  return { hh, how: 'no', why: s.households[hh]?.house && canQueue(o) ? 'limit' : views().whyBuild(hh, o) };
}

export function send(o: QueuedOrder, way: Way): boolean {
  const { hh } = way;
  const { plan, ...order } = o as HouseOrder & { plan?: Plan };
  if (o.kind === 'lot') promise(o.offer.seed);
  const r = way.how === 'queue'
    ? go({ type: 'queue', hh, orders: [...game().s.households[hh]!.queue, o] })
    : go({ type: 'build', hh, order: order as HouseOrder, ...(plan ? { plan } : {}) });
  if (!r.ok) return false;
  if (way.how === 'queue') toast({ kind: 'good', text: t('queued', { hh: hhName(hh) }), key: 'queue' });
  else if (hh === 0) tab.value = 'house';
  else toast({ kind: 'good', text: t('started', { hh: hhName(hh) }), key: 'queue' });
  return true;
}

/** Why a small house by hand cannot start: another one stands. */
export const smallReason = (): string => t('busy.small', { house: standing(0) });

/** `seats` = which seats this button uses, said under its word. */
export function Build({ order, children, main, testid, seats }: { order: HouseOrder & { plan?: Plan }; children?: string; main?: boolean; testid?: string; seats?: string }) {
  const way = useView(() => wayFor(order, wanted.value));
  const word = way.how === 'queue' ? t('toQueue') : children ?? t('build');
  const many = game().s.households.length > 1 && hands(order).length > 1;
  return (
    <Do a={() => { send(order, wayFor(order, wanted.value)); }} why={way.why} reason={way.why === 'limit' ? t('queueFull', { hh: hhName(way.hh) }) : way.why === 'order' ? t('cornerWaits') : way.why && !canQueue(order) && game().houses[0] ? smallReason() : undefined} main={main ?? false} testid={testid}>
      {word}{(seats || (many && way.how !== 'no')) && <small>{[seats, many && way.how !== 'no' && hhName(way.hh)].filter(Boolean).join(' · ')}</small>}
    </Do>
  );
}

/** Only there when there is a choice. */
export function Hands({ order }: { order: HouseOrder }) {
  const list = useView(() => hands(order).map((hh) => ({ hh, busy: !!game().s.households[hh]!.house, queue: game().s.households[hh]!.queue.length })));
  if (list.length < 2) return null;
  return (
    <div class="hands"><span class="muted">{t('whoBuilds')}</span>
      <div class="seg" role="group" aria-label={t('whoBuilds')}>
        <button aria-pressed={wanted.value === null} onClick={() => { wanted.value = null; }}>{t('anybody')}</button>
        {list.map(({ hh, busy }) => <button key={hh} aria-pressed={wanted.value === hh} onClick={() => { wanted.value = hh; }}>{t(hh === 0 ? 'hand.front' : 'hand.side', { n: hh })}{busy ? '' : ` · ${t('isFree')}`}</button>)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the cards
export function Offers() {
  const { list, rerolls, number } = useView(() => {
    const offers = views().offers(true);
    const { run } = game().s;
    const slot = offers.length ? run.slots[offers[0]!.offer.lot] : null;
    return { list: offers, rerolls: slot ? slot.rerolls : 0, number: lotStates(true).find((x) => x.lot === offers[0]?.offer.lot)?.address ?? 0 };
  });
  const way = useView(() => { const o = views().offers(true)[0]; const w = o && wayFor({ kind: 'lot', offer: o.offer }, wanted.value); return { queue: w?.how === 'queue', full: w?.why === 'limit', who: hhName(w?.hh ?? 0), open: queueOpen(), topples: game().houses[0]?.s.log.length ?? 0, hands: o ? hands({ kind: 'lot', offer: o.offer }).length : 0 }; });
  if (!list.length) return null;
  const corner = list[0]!.offer.kind !== 'lot';
  if (way.queue && !way.open) {
    return <Section id="offers" testid="offers-soon" title={t('offers.soon', { n: number })}><p class="note">{t('offers.soon.when', { all: QUEUE_FROM, n: way.topples })}</p></Section>;
  }
  // nothing can be chosen now, so there is nothing to compare; with one household the queue below says so itself
  if (way.full) {
    if (way.hands < 2) return null;
    return (
      <Section id="offers" testid="offers" title={t('offers.later')}>
        <Hands order={{ kind: 'lot', offer: list[0]!.offer }} />
        <p class="note" data-testid="offers-full">{t('offers.full', { hh: way.who })}</p>
      </Section>
    );
  }
  return (
    <Section id="offers" testid="offers" title={corner ? t(`offers.${list[0]!.offer.kind}`) : t('offers', { n: number })}
      note={[t(corner ? 'offers.cornerNote' : 'offers.note'), way.queue && t('offers.forQueue')].filter(Boolean).join(' ')} end={<More lot={list[0]!} rerolls={rerolls} />}>
      <Hands order={{ kind: 'lot', offer: list[0]!.offer }} />
      {!sweepsItself() && <PlayStyle at={atDoor()} title="play.door" onChange={chooseAtDoor} />}
      <div class="offer-list">{list.map((x) => <OfferCard key={x.offer.seed} x={x} />)}</div>
      <p class="note" data-testid="offers-away">{t('offers.away')}{way.queue && ` ${t('offers.queue')}`}</p>
    </Section>
  );
}
function More({ lot, rerolls }: { lot: OfferView; rerolls: number }) {
  const { left, table } = useView(() => ({ left: rerollsLeft(rerolls), table: lot.offer.kind === 'corner' && 'sy_table' in game().s.seen }));
  return (
    <div class="btn-row">
      {table && <button class="btn" onClick={() => openTable({ use: 'corner' })}>{t('table.own')}</button>}
      {left > 0 && <Do a={{ type: 'rerollOffers' }} testid="reroll">{t('reroll', { n: left })}</Do>}
    </div>
  );
}
const rerollsLeft = (used: number): number => Math.max(0, metaStats(game()).offerRerolls - used);

/** The third star: the conditions of all traits, or a present where there is none. */
export const thirdStar = (majors: readonly string[]): string => majors.map(starRule).join(' ') || t('star.free');

type Seats = ReturnType<MetaViews['misfit']>;
/** How the saved plan does in this house. undefined = still being counted; it costs up to three whole houses, so a few milliseconds at a time. */
function useSeats(offer: OfferView['offer'], timed: boolean, plan: string): Seats {
  const found = useSignal<Seats>(undefined);
  useEffect(() => {
    found.value = undefined;
    if (!timed || plan === '[]') return undefined; // its own time first
    return spare((more) => {
      const now = views().misfit(offer, more);
      found.value = now;
      return now !== undefined;
    }, () => (visible.has(offer.seed) ? RANK.shown : RANK.seats));
  }, [offer.seed, plan, timed]);
  return found.value;
}

/** The time without Sweeps, counted when it is asked for. */
function useCalm(offer: OfferView['offer'], wanted: boolean): number | undefined {
  const found = useSignal<number | undefined>(undefined);
  useEffect(() => {
    found.value = undefined;
    if (!wanted) return undefined;
    return spare((more) => { found.value = views().withoutSweeps(offer, more); return found.value !== undefined; }, () => (visible.has(offer.seed) ? RANK.shown : RANK.seats));
  }, [offer.seed, wanted]);
  return found.value;
}

/** "55 min": nobody plans a house by the second. */
export const aboutTime = (sec: number): string => (sec < 3570 ? t('minutes', { n: Math.max(1, Math.round(sec / 60)) }) : fmtTime(sec));
/** What a card said when its house was queued: the same number stands in the queue. After a reload it is the time with good seats. */
const told = new Map<number, number>();
export const timeOf = (o: OfferView['offer']): number | null => told.get(o.seed) ?? (isTimed(o) && o.estimate > 0 ? o.estimate : null);

/** One time and one button. The time belongs to the way the house will be played: the best seats in every loop, with or without Sweeps, or for
 * who seats by hand one set of seats, his own or, when they are faster, those that suit the house. */
function MoveIn({ x, v, plan }: { x: OfferView; v: Seats; plan: string }) {
  const { offer, timed } = x;
  const better = plan !== '[]' && v?.suggested;
  const order: HouseOrder = { kind: 'lot', offer };
  const play = atDoor();
  const calm = useCalm(offer, play === 'alone' && timed);
  const byHand = !timed || (plan !== '[]' && v === undefined) ? null : better ? better.sec : v ? v.sec : offer.estimate;
  const sec = play === 'own' ? byHand : play === 'alone' ? calm ?? null : timed ? offer.estimate : null;
  if (sec !== null) told.set(offer.seed, sec);
  return (
    <>
      <p class="offer-time" data-testid="offer-time">{t('offers.time')} <b class="num">{sec === null ? '…' : aboutTime(sec)}</b>{x.slowest && <small><Icon id="key" size={14} />{t('offers.slowest')}</small>}</p>
      <Build order={{ ...order, ...(better ? { plan: better.plan } : {}) }} main testid="move-in">{t('moveIn')}</Build>
    </>
  );
}
/** In the fold: how the cats sit there, and the way in with your own seats when those are the slower ones. */
function OwnSeats({ x, v }: { x: OfferView; v: Seats }) {
  if (!v || atDoor() !== 'own') return null;
  if (!v.suggested) return <p data-testid="seats-known">{t(v.fits ? 'offers.fits' : 'offers.reseat')}</p>;
  return (
    <div class="offer-own" data-testid="seats-known">
      <p>{t('offers.seats', { time: aboutTime(v.sec) })}</p>
      <Build order={{ kind: 'lot', offer: x.offer }} testid="move-in-own" seats={t('seats.own')}>{t('moveIn')}</Build>
    </div>
  );
}

/** Cards the player can see: their times are counted before all others. */
const visible = new Set<number>();
function onScreen(el: HTMLElement, seed: number): () => void {
  session().first = (o) => visible.has(o.seed);
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const eye = new IntersectionObserver((list) => { if (list.at(-1)!.isIntersecting) visible.add(seed); else visible.delete(seed); });
  eye.observe(el);
  return () => { eye.disconnect(); visible.delete(seed); };
}

function OfferCard({ x }: { x: OfferView }) {
  const { offer, recipe } = x;
  const run = useView(() => runRule(game().s.run)); // said once, above the cards
  const card = useRef<HTMLElement>(null);
  useEffect(() => onScreen(card.current!, offer.seed), [offer.seed]);
  // the seats are those of the front house; another household sits down as it is used to
  const plan = useView(() => (wayFor({ kind: 'lot', offer }, wanted.value).hh === 0 ? JSON.stringify(game().s.households[0]!.plan) : '[]'));
  const v = useSeats(offer, x.timed, plan);
  const extra = [...recipe.laws, ...recipe.customs, ...(recipe.bylaw ? [recipe.bylaw] : [])].filter((id) => !run.includes(id));
  const also = [...offer.minors, ...extra];
  return (
    <article class="offer" data-testid="offer" ref={card}>
      <header><h3 class="story">{houseName(offer.name)}</h3></header>
      {offer.majors.map((id) => (
        <div key={id} class="offer-trait"><Emblem id={id} size={44} /><p><b>{name(id)}</b> <New id={id} /><br />{ruleAt(id, runPace())}<em>{entry(id).hint && t('hintLine', { hint: entry(id).hint! })}</em></p></div>
      ))}
      {!offer.majors.length && <p class="offer-trait">{t('offers.plain')}</p>}
      {offer.turns && <p class="offer-small">{t('offers.turns')}</p>}
      {also.length > 0 && <p class="offer-small">{t('offers.also', { list: also.map(name).join(', ') })}</p>}
      <MoveIn x={x} v={v} plan={plan} />
      <details class="offer-more" data-testid="offer-more"><summary>{t('offers.more')}</summary>
        {offer.minors.map((id) => <p key={id} class="offer-small"><Emblem id={id} size={20} /><span><b>{name(id)}.</b> {ruleAt(id, runPace())}</span></p>)}
        <dl class="offer-facts">
          <div><dt>{t('done.keys')}</dt><dd class="num"><Icon id="key" size={16} />{x.ready ? offer.keys : '…'}</dd></div>
          <div><dt>{t('offers.pips')}</dt><dd><Pips n={offer.pips} /></dd></div>
          <div><dt>{t('offers.best')}</dt><dd><Stars n={x.bestStars} /></dd></div>
        </dl>
        <p>{t('offers.stars')}</p>
        <ol><li>{t('star.1')}</li><li>{t('star.2', { time: fmtTime(x.par) })}</li><li>{thirdStar(offer.majors)}</li></ol>
        <OwnSeats x={x} v={v} />
      </details>
    </article>
  );
}

// ---------------------------------------------------------------- jobs of the run
export function Jobs() {
  const v = useView(() => {
    const run = views().run();
    return { jobs: run.jobs, kind: run.kind, table: 'sy_table' in game().s.seen && run.kind !== 'moon', asked: views().offers(true).length > 0 };
  });
  if (!v.jobs.length) return null;
  const done = v.jobs.filter((j) => j.state === 'done').length;
  const first = v.jobs.find((j) => j.state === 'open');
  return (
    <Section id="jobs" testid="jobs" title={t(`jobs.${v.kind}`)} note={t(`jobs.${v.kind}.note`, { n: BALANCE.postcardsPerPage })} end={<Beads done={done} need={v.jobs.length} label={t(`jobs.${v.kind}`)} />}>
      {first && !v.asked && <Hands order={{ kind: 'commission', job: first.job }} />}
      <ul class="job-list">{v.jobs.filter((j) => j.state !== 'done').map((j) => <JobRow key={j.job} j={j} table={v.table} kind={v.kind} />)}</ul>
      {done > 0 && <p class="note">{t('jobs.done', { n: done })}</p>}
    </Section>
  );
}
function JobRow({ j, table, kind }: { j: JobView; table: boolean; kind: Parameters<typeof jobWord>[0] }) {
  const eta = useView(() => (j.state === 'building' && j.hh !== null ? houseEta(game(), j.hh) : null));
  return (
    <li class="job">
      <span class="job-what">{j.major ? <><Tag id={j.major} /><small class="muted">{ruleAt(j.major, runPace())}</small></> : <b class="story">{jobWord(kind)} {j.job + 1}</b>}</span>
      {j.state === 'building' && <span class="muted num">{hhName(j.hh ?? 1)}{eta !== null && `, ${t('eta', { time: etaText(eta) })}`}</span>}
      {j.state === 'queued' && <span class="muted">{t('inQueue')}</span>}
      {j.state === 'open' && (
        <span class="btn-row">
          {!(kind === 'eclipse') && <Build order={{ kind: 'commission', job: j.job }} testid="job-build" />}
          {table && <button class="btn" onClick={() => openTable({ use: 'commission', job: j.job })} data-testid="job-design">{t(kind === 'eclipse' ? 'table.lamp' : 'table.own')}</button>}
          {kind === 'eclipse' && <Build order={{ kind: 'commission', job: j.job }} testid="job-build">{t('table.random')}</Build>}
        </span>
      )}
    </li>
  );
}

// ---------------------------------------------------------------- how far the run is
export function RunProgress() {
  const r = useView(() => {
    const x = views().run();
    const o = views().offers(true)[0];
    const way = o ? wayFor({ kind: 'lot', offer: o.offer }).how : 'no';
    return { kind: x.kind, lots: lotStates(way === 'now' || (way === 'queue' && queueOpen())), jobs: x.commissions, light: x.moonlight, lamps: x.lamps };
  });
  if (r.kind === 'moon' || r.kind === 'finale' || r.kind === 'first') return null;
  return (
    <div class="run-progress" data-testid="run-progress">
      <ol class="lots" aria-label={t('lots')}>
        {r.lots.map((l) => (
          <li key={l.lot} class={`lot lot-${l.state}${l.corner ? ' lot-corner' : ''}`} title={l.name ? houseName(l.name) : undefined} data-state={l.state}>
            <span class="lot-head"><Icon id={l.corner ? 'town' : 'house'} size={18} /><span class="sr">{t('lot.house')} </span><b class="num">{l.address}</b></span>
            <span class="lot-word">{t(`lot.${l.state}`, { n: l.n ?? 0 })}</span>
            {l.state === 'done' && <Stars n={l.stars} />}
          </li>
        ))}
      </ol>
      {r.light && <p class="run-line"><span>{t('gain.moonlight')}</span><Bar have={r.light.have} need={r.light.need} label={t('gain.moonlight')} /><b class="num">{r.light.have}/{r.light.need}</b></p>}
      {r.lamps && <p class="run-line"><span>{t('jobs.eclipse')}</span><Beads done={r.lamps.lit} need={r.lamps.need} label={t('jobs.eclipse')} /><b class="num">{r.lamps.lit}/{r.lamps.need}</b></p>}
      {r.jobs.need > 0 && !r.lamps && <p class="run-line"><span>{t(`jobs.${r.kind}`)}</span><Beads done={r.jobs.done} need={r.jobs.need} label={t(`jobs.${r.kind}`)} /><b class="num">{r.jobs.done}/{r.jobs.need}</b></p>}
    </div>
  );
}
export { orderName };
