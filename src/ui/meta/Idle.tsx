// A household without a house always gets one piece of advice that can be followed at once: what to build, queue, answer or look at.
import type { HouseholdId, HouseOrder } from '../../engine/index.ts';
import { DARES } from '../../content/index.ts';
import { t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { goTo } from '../registry.ts';
import { etaText, houseEta } from '../times.ts';
import { streetPart } from './Automation.tsx';
import { forHousehold, hhName, send, wayFor } from './build.tsx';
import { openHousehold } from './Household.tsx';
import { Do } from './parts.tsx';
import { go, lotName, orderName, standing, useView, views } from './read.ts';
import { openRun } from './RunStart.tsx';

/** `order` = one tap builds or queues it here; else the button leads to `to`. */
export interface Advice { hh: HouseholdId; text: string; why: string; button: string; order?: HouseOrder; to?: 'treat' | 'street' | 'run' | 'home'; other?: HouseholdId }

/** Who keeps the next house of this run waiting: a house of the run, else whatever stands. */
function blocker(hh: HouseholdId): HouseholdId | null {
  const busy = game().s.households.filter((h) => h.id !== hh && h.id !== 3 && h.house);
  return (busy.find((h) => h.order && !['tower', 'again'].includes(h.order.kind)) ?? busy[0])?.id ?? null;
}

/** null = it has a house, or the page of the street asks already (cards to choose, a run to start, a phase to prepare). */
export function idleAdvice(hh: HouseholdId): Advice | null {
  const { s, houses } = game();
  const h = s.households[hh];
  if (!h || hh === 3 || houses[hh] || s.run.kind === 'first' || s.lastPush >= 0) return null;
  const v = views();
  const free = (o: HouseOrder) => !v.whyBuild(hh, o);
  const next = h.queue[0];
  const late = blocker(hh);
  const why = late === null ? '' : t('idle.late', { hh: hhName(late), house: standing(late), time: etaText(houseEta(game(), late)) || t('idle.long') });
  if (next) return { hh, text: t('idle.queued', { house: orderName(next) }), why, ...(late === null ? { button: t('look'), to: 'street' } : { button: t('look'), to: 'home', other: late }) };

  if (hh > 0) {
    const job = s.run.jobs.findIndex((_, i) => free({ kind: 'commission', job: i }));
    if (job >= 0) { const order: HouseOrder = { kind: 'commission', job }; return { hh, text: t('idle.build', { house: orderName(order) }), why: '', button: t('build'), order }; }
    const card = v.offers(true)[0];
    if (card && free({ kind: 'lot', offer: card.offer })) return { hh, text: t('idle.lot'), why: '', button: t('offers.any'), to: 'street' };
    const tower: HouseOrder = { kind: 'tower' };
    const no = v.whyBuild(hh, tower);
    if (!no) return { hh, text: t('idle.tower'), why: t('tower.note'), button: t('build'), order: tower };
    if (no === 'exclusive') return { hh, text: t('idle.tower2'), why: '', button: t('toQueue'), order: tower };
  } else if (v.pending().some((p) => p.what === 'run' || p.what === 'contract' || (p.what === 'house' && p.hh === 0))) return null;

  // nothing to build: what makes the others faster, then the small jobs, then the run after this one
  const slow = [late, ...s.households.map((x) => x.id)].find((id) => id !== null && houses[id] && !v.households()[id]?.treatLeft && !v.households()[id]?.treat);
  if (slow !== undefined && slow !== null) return { hh, text: t('idle.treat', { hh: hhName(slow) }), why, button: t('giveTreat', { n: s.treats }), to: 'treat', other: slow };
  if (hh === 0) {
    const call = s.calls.stored[0];
    if (call && free({ kind: 'call', id: call })) return { hh, text: t('idle.small', { house: orderName({ kind: 'call', id: call }) }), why, button: t('answer'), order: { kind: 'call', id: call } };
    const dare = v.dares().find((d) => !d.done && !d.why && DARES[d.id]);
    if (dare) return { hh, text: t('idle.small', { house: orderName({ kind: 'dare', id: dare.id }) }), why, button: t('dares.go'), order: { kind: 'dare', id: dare.id } };
    const lot = s.history.findLast((x) => x.stars < 3 && free({ kind: 'again', mode: 'rematch', lot: x.id }));
    if (lot) return { hh, text: t('idle.stars', { house: lotName(lot) }), why, button: t('house.rematch'), order: { kind: 'again', mode: 'rematch', lot: lot.id } };
  }
  const { next: after } = v.run();
  const kind = after.options[0]?.kind;
  if (after.planned.length < after.ahead && kind !== 'moon' && kind !== 'finale' && s.run.kind !== 'moon' && s.run.kind !== 'finale') return { hh, text: t('idle.plan'), why, button: t('ahead.add'), to: 'run' };
  return { hh, text: t('idle.wait'), why, button: t('look'), ...(late === null ? { to: 'street' } : { to: 'home', other: late }) };
}

/** What the button does; from "What next" an order is shown first, not started. */
export function follow(a: Advice): void {
  switch (a.to) {
    case 'treat': go({ type: 'treat', hh: a.other! }); break;
    case 'home': openHousehold(a.other!); break;
    case 'run': openRun(); break;
    case 'street': forHousehold(a.hh); streetPart.value = 'street'; goTo('street'); break;
    default: if (a.order) send(a.order, wayFor(a.order, a.hh));
  }
}

export function IdleAdvice({ hh, onDone }: { hh: HouseholdId; onDone?: () => void }) {
  const a = useView(() => idleAdvice(hh));
  if (!a) return null;
  return (
    <div class="idle-advice" data-testid="idle-advice">
      <p><b class="story">{a.text}</b></p>
      {a.why && <p class="note num">{a.why}</p>}
      <Do a={() => { follow(a); if (a.to === 'street') onDone?.(); }} main testid="idle-go">{a.button}</Do>
    </div>
  );
}
