// What the outer layers add to a running house: the Dash, a Treat, advice, and the way out.
import { useSignal } from '@preact/signals';
import { useComputed } from '@preact/signals';
import type { CatId, Plan } from '../../engine/index.ts';
import { fmtTime } from '../../format.ts';
import { houseName, starRule } from '../../text/content.ts';
import { name, t } from '../../text/index.ts';
import { game, house, shown } from '../bridge.ts';
import { CatFace } from '../house/art.tsx';
import { sheet } from '../house/model.ts';
import { shelfName } from '../house/Shelf.tsx';
import { Icon } from '../shell/Icon.tsx';
import { toast } from '../toasts.ts';
import { Rest } from './Household.tsx';
import { Do, Stars, Sure } from './parts.tsx';
import { go, orderName, useView, views, tooEarly } from './read.ts';

/** Under the head of the house: only what is there to press or to know now. */
export function HouseLine() {
  const dash = useComputed(() => { const d = house.value?.dash; return d ? `${d.push} ${Math.ceil(d.left)} ${d.why ?? ''}` : ''; });
  const parked = useView(() => { const h = game().s.households[shown.value]; return h?.parked ? orderName(h.parked.order) : null; });
  if (!dash.value && parked === null) return null;
  const [push, left, why] = dash.value.split(' ');
  return (
    <div class="house-line">
      {dash.value && <Do a={{ type: 'dash', hh: shown.value }} why={why || null} testid="dash"><Icon id="bolt" size={18} />{Number(left) > 0 ? t('dash.on', { x: push!, time: fmtTime(Number(left)) }) : t('dash', { x: push! })}</Do>}
      {parked !== null && <span class="chip">{t('parked', { house: parked })}</span>}
    </div>
  );
}

/** In the side column and in the "Next" sheet of a phone. */
export function ThisHouse() {
  const v = useView(() => {
    const hh = shown.value;
    const { s } = game();
    const h = s.households[hh];
    const spec = game().houses[hh]?.spec;
    if (!h || !spec || spec.kind === 'first') return null;
    const view = views().households()[hh]!;
    const stars = h.order?.kind === 'lot' || (h.order?.kind === 'designed' && h.order.use !== 'commission') || (h.order?.kind === 'again' && h.order.mode === 'rematch');
    return {
      hh, name: h.order?.kind === 'lot' ? houseName(h.order.offer.name) : orderName(h.order), advice: 'ba_advice' in s.seen, calls: 'sy_calls' in s.seen, treats: s.treats, treat: view.treat, left: Math.ceil(view.treatLeft),
      star: stars ? spec.majors[0] ?? null : null, leave: h.order?.kind !== 'finale', early: tooEarly(hh),
    };
  });
  if (!v) return null;
  return (
    <section class="panel meta-panel" data-testid="this-house">
      <header class="meta-head"><h2>{v.name}</h2></header>
      {v.star && <p class="note"><Stars n={3} of={3} /> {starRule(v.star)}</p>}
      <Rest hh={v.hh} />
      {v.advice && <Advice key={v.hh} />}
      <div class="btn-row">
        {v.calls && <Do a={{ type: 'treat', hh: v.hh }} why={v.left > 0 ? 'taken' : v.treat} reason={v.left > 0 ? t('treatOn', { time: fmtTime(v.left) }) : v.treat === 'cost' ? t('noTreats') : undefined} testid="treat-here"><Icon id="paw" size={18} />{v.left > 0 ? t('treatOn', { time: fmtTime(v.left) }) : t('giveTreat', { n: v.treats })}</Do>}
        {v.leave && <Sure ask={t('leave.ask')} yes={t('leave.yes')} why={v.early ? 'notNow' : null} reason={t('leave.early')} onYes={() => { if (go({ type: 'leave', hh: v.hh }).ok) sheet.value = null; }}>{t('leave')}</Sure>}
      </div>
      {v.leave && v.early && <p class="note">{t('leave.early')}</p>}
    </section>
  );
}

/** Ask the Professor: costs a moment of thinking, so only when asked. */
function Advice() {
  const list = useSignal<{ plan: Plan; sec: number }[] | null>(null);
  const loop = useView(() => game().houses[shown.value]?.s.loop ?? 0);
  const asked = useSignal(-1);
  const ask = () => { list.value = views().advice(shown.value); asked.value = loop; };
  const fresh = list.value !== null && asked.value === loop;
  return (
    <div class="advice" data-testid="advice">
      <button class="btn btn-wide" onClick={ask}><CatFace cat={'cat_professor' as CatId} size={28} />{t('advice')}</button>
      {fresh && (list.value!.length ? (
        <ol>{list.value!.map((a, i) => (
          <li key={i} class="advice-plan"><div><b class="num">{t('eta', { time: fmtTime(a.sec) })}</b><p>{a.plan.map((p) => `${name(p.cat)}: ${t(p.posture)}, ${shelfName(game().view(shown.value)?.shelves[p.pos]?.goods ?? p.pos)}`).join('; ')}</p></div>
            <Do a={() => { if (go({ type: 'plan', hh: shown.value, plan: a.plan }).ok) toast({ kind: 'good', text: t('advice.done') }); }}>{t('plans.use')}</Do></li>
        ))}</ol>
      ) : <p class="note">{t('advice.none')}</p>)}
    </div>
  );
}
