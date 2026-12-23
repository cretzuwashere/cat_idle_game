// "What next": what waits for a decision, what is running, what comes. The one panel that answers it for every layer.
import { useMemo } from 'preact/hooks';
import type { Game, HouseholdId, PendingChoice } from '../../engine/index.ts';
import { PHASES } from '../../content/index.ts';
import { isAway, metaStats } from '../../engine/index.ts';
import { fmtTime } from '../../format.ts';
import { name, t } from '../../text/index.ts';
import { game, shown } from '../bridge.ts';
import { sheet } from '../house/model.ts';
import { goTo } from '../registry.ts';
import { Icon, type IconId } from '../shell/Icon.tsx';
import { etaText, houseEta, loopTime, type HouseEta } from '../times.ts';
import { hhName, wayFor } from './build.tsx';
import { openHousehold } from './Household.tsx';
import { streetPart } from './Automation.tsx';
import { follow, idleAdvice } from './Idle.tsx';
import { mapPart, showStar } from './Map.tsx';
import { LADDER } from './Sky.tsx';
import { keysPart } from './Keys.tsx';
import { orderName, runTitle, standing, useView, views } from './read.ts';
import { openRun } from './RunStart.tsx';
import { queueOpen } from './street.ts';

// ---------------------------------------------------------------- decisions
interface Decision { key: string; icon: IconId; text: string; small?: string; soft?: boolean }
const ICONS: Record<PendingChoice['what'], IconId> = { draft: 'card', quirk: 'cat', landmark: 'town', raise: 'up', relight: 'bolt', lighten: 'tour', contract: 'moon', run: 'street', house: 'house', repack: 'tour' };

/** Everything that waits, the things that stop somebody first. */
export function decisions(): Decision[] {
  const v = views();
  const { s } = game();
  const out: Decision[] = [];
  const rank: PendingChoice['what'][] = ['house', 'run', 'contract', 'draft', 'landmark', 'relight', 'raise', 'quirk', 'lighten', 'repack'];
  const pending = v.pending();
  const over = pending.some((p) => p.what === 'run'); // a finished run comes before one more house in it
  for (const p of pending.filter((x) => !(over && x.what === 'house' && !x.hh)).sort((a, b) => rank.indexOf(a.what) - rank.indexOf(b.what))) {
    const kind = p.what === 'run' ? v.run().next.options[0]!.kind : '';
    out.push({
      key: `${p.what} ${p.hh ?? ''} ${p.id ?? ''}`, icon: ICONS[p.what],
      text: p.what === 'run' ? t(`next.run.${kind}`) : t(`next.${p.what}`, { cat: p.id ? name(p.id) : '', hh: hhName(p.hh ?? 0) }),
      ...(p.what === 'draft' && s.households.length > 1 ? { small: hhName(p.hh ?? 0) } : {}),
    });
  }
  // nothing stops, but something lies on the table
  const keys = v.keys();
  if (!keys.why && s.run.kind !== 'first' && keys.nodes.some((n) => !n.owned && !n.why && !isAway(s, n.id))) out.push({ key: 'keys  ', icon: 'key', text: t('next.keys', { n: keys.left }), soft: true });
  const stars = v.stars().nodes.filter((n) => !n.owned && !n.why && !isAway(s, n.id));
  const ladder = stars.find((n) => n.id === LADDER);
  if (ladder) out.push({ key: `stars  ${LADDER}`, icon: 'sky', text: t('next.ladder', { star: name(LADDER) }), soft: true });
  else if (stars.length) out.push({ key: 'stars  ', icon: 'sky', text: t('next.stars', { n: v.stars().light }), soft: true });
  const bag = v.souvenirs();
  if (!bag.why && bag.list.some((x) => !x.worn && !isAway(s, x.id) && x.weight <= bag.capacity - bag.used)) out.push({ key: 'wear  ', icon: 'tour', text: t('next.wear'), soft: true });
  const offer = v.offers(true)[0];
  if (offer && queueOpen() && s.households[0]!.house && !s.households[0]!.queue.length && !(s.autos.includes('au_house') && s.auto.on.au_house !== false) && wayFor({ kind: 'lot', offer: offer.offer }).how === 'queue') out.push({ key: 'queue  ', icon: 'street', text: t('next.queue'), small: t('next.queue.why'), soft: true });
  for (const { id: hh, queue } of s.households) {
    if (queue.length || out.some((d) => d.key.startsWith(`house ${hh} `))) continue;
    const a = idleAdvice(hh);
    if (a) out.push({ key: `idle ${hh} `, icon: 'house', text: a.text, small: [s.households.length > 1 && hhName(hh), a.why].filter(Boolean).join('. '), soft: true });
  }
  return out;
}
/** without the Habit: the House tab shows that one itself */
export const waiting = (): number => decisions().filter((d) => !d.soft && !d.key.startsWith('draft')).length;

function answer(key: string): void {
  const [what, hh, id] = key.split(' ') as [string, string, string];
  sheet.value = null;
  switch (what) {
    case 'draft': shown.value = Number(hh) as HouseholdId; goTo('house'); sheet.value = 'draft'; break;
    case 'quirk': goTo('cats'); break;
    case 'landmark': case 'raise': mapPart.value = 'town'; goTo('map'); break;
    case 'stars': showStar(id); break;
    case 'idle': if (Number(hh) > 0) openHousehold(Number(hh) as HouseholdId); else { const a = idleAdvice(0); if (a?.order) { streetPart.value = 'extras'; goTo('street'); } else if (a?.to === 'treat') openHousehold(a.other!); else if (a) follow(a); } break;
    case 'relight': mapPart.value = 'sky'; goTo('map'); break;
    case 'contract': mapPart.value = 'moon'; goTo('map'); break;
    case 'lighten': case 'wear': keysPart.value = 'souvenirs'; goTo('keys'); break;
    case 'keys': case 'repack': keysPart.value = 'tree'; goTo('keys'); break;
    case 'run': openRun(); break;
    case 'queue': goTo('street'); break;
    case 'house': if (Number(hh) > 0 && id !== undefined) openHousehold(Number(hh) as HouseholdId); else goTo('street'); break;
  }
}

function Decisions() {
  const list = useView(decisions);
  if (!list.length) return <p class="next-calm"><Icon id="check" size={18} />{t('next.none')}</p>;
  return (
    <ul class="next-list">
      {list.map((d) => (
        <li key={d.key}><button class={`next-do${d.soft ? ' next-soft' : ''}`} onClick={() => answer(d.key)} data-testid={`next-${d.key.split(' ')[0]}`}>
          <Icon id={d.icon} /><span>{d.text}{d.small && <small>{d.small}</small>}</span><Icon id="down" size={16} />
        </button></li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- running
function Running() {
  const list = useView(() => {
    const g = game();
    return views().households().map((h) => ({
      id: h.id, what: standing(h.id), busy: h.building !== null, loop: g.houses[h.id] ? `${g.houses[h.id]!.s.loop + 1}/${g.houses[h.id]!.spec.loops.length}` : '',
      eta: houseEta(g, h.id), queue: h.queue.length, treat: h.treatLeft > 0 ? Math.ceil(h.treatLeft) : 0, parked: h.parked ? orderName(h.parked) : '',
    }));
  });
  return (
    <ul class="next-list">
      {list.map((h) => (
        <li key={h.id}><button class="next-run" onClick={() => { if (h.id === 1 || h.id === 2) openHousehold(h.id); else { shown.value = h.id; sheet.value = null; goTo('house'); } }} data-testid={`running-${h.id}`}>
          <span class="next-who">{hhName(h.id)}</span>
          <b class={h.busy ? 'story' : 'story idle'}>{h.busy ? h.what : t('idle')}</b>
          <span class="num next-eta">{h.busy ? etaText(h.eta) : ''}</span>
          <small class="num">{[h.loop && t('loopShort', { n: h.loop }), h.queue > 0 && t('queueN', { n: h.queue }), h.treat > 0 && t('treatOn', { time: fmtTime(h.treat) }), h.parked && t('parked', { house: h.parked })].filter(Boolean).join(' · ')}</small>
        </button></li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- goals: soon, today, overnight
/** what takes less than this is not "overnight" */
const NIGHT = 5 * 3600;
interface GoalLine { when: 'soon' | 'today' | 'night'; text: string; have?: number; need?: number; eta?: HouseEta }

function goalLines(g: Game): GoalLine[] {
  const v = views();
  const out: GoalLine[] = [];
  const goals = v.goals();
  const house = g.view(0);
  if (house) {
    const loop = loopTime(g, 0);
    const top = house.shelves.find((x) => x.need !== null);
    const text = house.loops > house.loop + 1 ? t('goal.topple', { n: house.loop + 1, all: house.loops }) : t('goal.last');
    out.push({ when: 'soon', text, ...(loop === null && top ? { have: top.items, need: top.need! } : { eta: loop }) });
  }
  const call = goals.find((x) => x.id === 'call' && x.eta !== null);
  if (call && call.eta! > 0 && out.length < 1) out.push({ when: 'soon', text: t('goal.call'), eta: call.eta });

  // today: the house, or better the thing a few more houses bring
  const unlock = goals.find((x) => /^(sy|da|cat|lm|sh)_/.test(x.id));
  const eta = houseEta(g, 0);
  if (unlock) out.push({ when: 'today', text: t('goal.unlock', { what: name(unlock.id) }), have: unlock.have, need: unlock.need });
  else if (eta !== null && house && house.loops > house.loop + 1) out.push({ when: 'today', text: t('goal.house'), eta });
  const light = goals.find((x) => x.id === 'moonlight');
  if (light) out.push({ when: 'today', text: t('gain.moonlight'), have: light.have, need: light.need });

  // overnight: the run, and the cats at the window
  const run = goals.find((x) => x.id === 'run');
  const next = v.run().next.options[0]?.kind;
  if (run && next) out.push({ when: 'night', text: t('goal.run', { run: runTitle(g.s.run.kind, g.s.run.index) }), have: run.have, need: run.need });
  if (g.s.run.kind === 'moon') out.push({ when: 'night', text: t('goal.phases'), have: g.s.moon.phases.length, need: Object.keys(PHASES).length });
  const cat = v.cats().filter((c) => c.where === 'sill' && c.nextLevelHours).sort((a, b) => a.nextLevelHours! - a.hours - (b.nextLevelHours! - b.hours))[0];
  if (cat) {
    const wait = (cat.nextLevelHours! - cat.hours) * 3600 / metaStats(g).sillSpeed;
    out.push({ when: wait < NIGHT ? 'today' : 'night', text: t('goal.level', { cat: name(cat.id), n: cat.level + 1 }), eta: wait });
  }
  return out.map((x) => ({ ...x, eta: x.eta === 'wait' ? x.eta : x.eta === undefined || x.eta === null || x.eta > 100 * 86400 ? null : Math.ceil(x.eta) }));
}

function Goals() {
  const list = useView(() => goalLines(game()));
  const groups = useMemo(() => (['soon', 'today', 'night'] as const).map((when) => ({ when, lines: list.filter((x) => x.when === when) })).filter((x) => x.lines.length), [list]);
  return (
    <dl class="goals">
      {groups.map(({ when, lines }) => (
        <div key={when}><dt>{t(`when.${when}`)}</dt>
          {lines.map((l) => <dd key={l.text}><span>{l.text}</span><b class="num">{l.need !== undefined ? `${Math.floor(l.have!)}/${l.need}` : typeof l.eta === 'number' && l.eta <= 0 ? t('ready') : etaText(l.eta ?? null)}</b></dd>)}
        </div>
      ))}
    </dl>
  );
}

export function WhatNext() {
  return (
    <section class="panel meta-panel what-next" data-testid="what-next">
      <header class="meta-head"><h2>{t('next')}</h2></header>
      <Decisions />
      <h3>{t('running')}</h3>
      <Running />
      <h3>{t('coming')}</h3>
      <Goals />
    </section>
  );
}
