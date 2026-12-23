// Who builds what: the household a tap on "Move in" or "Build" speaks for, and what happens when it is busy (the queue).
import { signal, useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { canQueue, metaStats, type HouseholdId, type HouseOrder, type JobView, type MetaViews, type OfferView, type Plan, type QueuedOrder } from '../../engine/index.ts';
import { BALANCE } from '../../content/index.ts';
import { fmtTime } from '../../format.ts';
import { houseName, ruleAt, starRule } from '../../text/content.ts';
import { entry, name, t } from '../../text/index.ts';
import { RANK, spare } from '../../app/spare.ts';
import { game, session } from '../bridge.ts';
import { tab } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { toast } from '../toasts.ts';
import { Bar, Beads, Do, Emblem, New, Pips, Section, Stars, Tag } from './parts.tsx';
import { go, jobWord, orderName, runPace, runRule, standing, useView, views } from './read.ts';
import { etaText, houseEta } from '../times.ts';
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
  const { list, rerolls } = useView(() => {
    const offers = views().offers(true);
    const { run } = game().s;
    const slot = offers.length ? run.slots[offers[0]!.offer.lot] : null;
    return { list: offers, rerolls: slot ? slot.rerolls : 0 };
  });
  const way = useView(() => { const o = views().offers(true)[0]; const w = o && wayFor({ kind: 'lot', offer: o.offer }, wanted.value); return { queue: w?.how === 'queue', full: w?.why === 'limit', who: hhName(w?.hh ?? 0) }; });
  if (!list.length) return null;
  const corner = list[0]!.offer.kind !== 'lot';
  // nothing can be chosen now, so there is nothing to compare
  if (way.full) {
    return (
      <Section id="offers" testid="offers" title={t('offers.later')}>
        <Hands order={{ kind: 'lot', offer: list[0]!.offer }} />
        <p class="note" data-testid="offers-full">{t('offers.full', { hh: way.who })}</p>
      </Section>
    );
  }
  return (
    <Section id="offers" testid="offers" title={t(corner ? `offers.${list[0]!.offer.kind}` : way.queue ? 'offers.forQueue' : 'offers')} note={t(corner ? 'offers.cornerNote' : 'offers.note')}
      end={<More lot={list[0]!} rerolls={rerolls} />}>
      <Hands order={{ kind: 'lot', offer: list[0]!.offer }} />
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

/**
 * Times and buttons of a card: never more than two times, and each button says which one it leads to. The faster one is the main button.
 * One time where nobody has to choose. Nothing below moves when the answer comes: the last line keeps the height of a button.
 */
function MoveIn({ x }: { x: OfferView }) {
  const { offer, timed } = x;
  // the seats are those of the front house; another household sits down as it is used to
  const plan = useView(() => (wayFor({ kind: 'lot', offer }, wanted.value).hh === 0 ? JSON.stringify(game().s.households[0]!.plan) : '[]'));
  const v = useSeats(offer, timed, plan);
  const own = plan !== '[]';
  const order: HouseOrder = { kind: 'lot', offer };
  const better = own && v?.suggested;
  const time = (sec: number) => `≈ ${fmtTime(sec)}`;
  return (
    <>
      <dl class="offer-times" data-testid="offer-times">
        {better && <div class="best"><dt>{t('offers.suggested')}</dt><dd class="num">{time(better.sec)}</dd></div>}
        <div><dt>{t(own && v ? 'offers.own' : 'offers.time')}</dt><dd class="num">{!timed || (own && v === undefined) ? '…' : time(v ? v.sec : offer.estimate)}</dd></div>
      </dl>
      {better
        ? <Build order={{ ...order, plan: better.plan }} main testid="move-in" seats={t('seats.suggested')}>{t('moveIn')}</Build>
        : <Build order={order} main testid="move-in" {...(own ? { seats: t('seats.own') } : {})}>{t('moveIn')}</Build>}
      {own && (
        <div class="offer-other" data-testid={v === undefined ? undefined : 'seats-known'}>
          {better ? <Build order={order} testid="move-in-own" seats={t('seats.own')}>{t('moveIn')}</Build> : v !== undefined && <p class="offer-small">{t(v && !v.fits ? 'offers.reseat' : 'offers.fits')}</p>}
        </div>
      )}
    </>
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
  const extra = [...recipe.laws, ...recipe.customs, ...(recipe.bylaw ? [recipe.bylaw] : [])].filter((id) => !run.includes(id));
  return (
    <article class="offer" data-testid="offer" ref={card}>
      <header><h3 class="story">{houseName(offer.name)}</h3><Pips n={offer.pips} /></header>
      {offer.majors.map((id) => (
        <div key={id} class="offer-trait"><Emblem id={id} size={44} /><p><b>{name(id)}</b> <New id={id} /><br />{ruleAt(id, runPace())}<em>{entry(id).hint && t('hintLine', { hint: entry(id).hint! })}</em></p></div>
      ))}
      {!offer.majors.length && <p class="offer-trait">{t('offers.plain')}</p>}
      {offer.turns && <p class="offer-small">{t('offers.turns')}</p>}
      {offer.minors.map((id) => <p key={id} class="offer-small"><Emblem id={id} size={20} /><span><b>{name(id)}.</b> {ruleAt(id, runPace())}</span></p>)}
      {extra.length > 0 && <p class="offer-small muted-ink">{t('offers.also', { list: extra.map(name).join(', ') })}</p>}
      <dl class="offer-facts">
        <div><dt>{t('done.keys')}</dt><dd class="num"><Icon id="key" size={16} />{x.ready ? offer.keys : '…'}{x.slowest && <small>{t('offers.slowest')}</small>}</dd></div>
        <div><dt>{t('offers.best')}</dt><dd><Stars n={x.bestStars} /></dd></div>
      </dl>
      <details class="offer-stars"><summary>{t('offers.stars')}</summary>
        <ol><li>{t('star.1')}</li><li>{t('star.2', { time: fmtTime(x.par) })}</li><li>{thirdStar(offer.majors)}</li></ol>
      </details>
      <MoveIn x={x} />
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
    const full = !!o && wayFor({ kind: 'lot', offer: o.offer }).why === 'limit'; // then no house is being chosen
    return { full, kind: x.kind, index: x.index, lots: x.lots, complete: x.complete, jobs: x.commissions, light: x.moonlight, lamps: x.lamps, open: x.total === null };
  });
  if (r.kind === 'moon' || r.kind === 'finale' || r.kind === 'first') return null;
  return (
    <div class="run-progress" data-testid="run-progress">
      <ol class="lots" aria-label={t('lots')}>
        {r.lots.map((l, i) => (
          <li key={i} class={`lot${l.done ? ' lot-done' : l.queued ? ' lot-queued' : l.current ? (r.lots.findIndex((x) => x.current) === i ? ' lot-now' : r.full ? '' : ' lot-next') : ''}${l.corner ? ' lot-corner' : ''}`} title={`${l.name ? houseName(l.name) : t('house.lot', { n: l.address })}${l.queued ? `, ${t('inQueue')}` : ''}`}>
            <Icon id={l.corner ? 'town' : 'house'} size={l.corner ? 26 : 22} /><span class="num">{l.address}</span>{l.done && <Stars n={l.stars} />}{l.queued && <Icon id="clock" size={12} />}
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
