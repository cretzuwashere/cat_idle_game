// One side household: what it does, what comes after, who works there. Reached from "What next" and from the town.
import { signal } from '@preact/signals';
import type { CatId, HouseholdId, HouseOrder, QueuedOrder } from '../../engine/index.ts';
import { BALANCE } from '../../content/index.ts';
import { fmtTime } from '../../format.ts';
import { name, t } from '../../text/index.ts';
import { game, shown } from '../bridge.ts';
import { CatFace } from '../house/art.tsx';
import { goTo } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { Switch } from '../shell/Settings.tsx';
import { Sheet } from '../shell/Sheet.tsx';
import { toast } from '../toasts.ts';
import { aboutTime, hhName, send, timeOf, wayFor } from './build.tsx';
import { Do, Emblem, Sure, Tag } from './parts.tsx';
import { go, jobWord, orderName, standing, useView, views, tooEarly } from './read.ts';
import { IdleAdvice } from './Idle.tsx';
import { lotOf, lotStates } from './street.ts';
import { etaText, houseEta } from '../times.ts';

export const household = signal<HouseholdId | null>(null);
export const openHousehold = (hh: HouseholdId): void => { household.value = hh; };

export function HouseholdSheet() {
  const hh = household.value;
  if (hh === null) return null;
  return <Sheet key={hh} title={hhName(hh)} onClose={() => { household.value = null; }} testid="household"><Body hh={hh} /></Sheet>;
}

function Body({ hh }: { hh: HouseholdId }) {
  return <div class="hh"><Now hh={hh} /><Work hh={hh} /><Queue hh={hh} />{hh > 0 && <Crew hh={hh} />}</div>;
}

function Now({ hh }: { hh: HouseholdId }) {
  const v = useView(() => {
    const h = views().households()[hh];
    const house = game().houses[hh];
    if (!h) return null;
    return {
      name: standing(hh), busy: !!house, loop: house ? t('loopOf', { n: house.s.loop + 1, all: house.spec.loops.length }) : '', eta: houseEta(game(), hh),
      treat: h.treat, treats: game().s.treats, left: Math.ceil(h.treatLeft), towers: game().s.autos.includes('au_tower') && hh > 0, repeat: game().s.households[hh]!.repeatTower,
      calls: 'sy_calls' in game().s.seen, early: tooEarly(hh),
    };
  });
  if (!v) return null;
  const inside = () => { shown.value = hh; household.value = null; goTo('house'); };
  return (
    <section>
      <p class="hh-now"><b class="story">{v.name}</b>{v.busy && <span class="num muted">{v.loop}{v.eta !== null && ` · ${t('eta', { time: etaText(v.eta) })}`}</span>}</p>
      {!v.busy && <IdleAdvice hh={hh} onDone={() => { household.value = null; }} />}
      <div class="btn-row">
        {v.busy && <button class="btn" onClick={inside}><Icon id="house" size={18} />{t('lookInside')}</button>}
        {v.busy && v.calls && <Do a={{ type: 'treat', hh }} why={v.left > 0 ? 'taken' : v.treat} reason={v.left > 0 ? t('treatOn', { time: fmtTime(v.left) }) : v.treat === 'cost' ? t('noTreats') : undefined} testid="treat"><Icon id="paw" size={18} />{v.left > 0 ? t('treatOn', { time: fmtTime(v.left) }) : t('giveTreat', { n: v.treats })}</Do>}
        {v.busy && <Sure ask={t('leave.ask')} yes={t('leave.yes')} why={v.early ? 'notNow' : null} reason={t('leave.early')} onYes={() => go({ type: 'leave', hh })}>{t('leave')}</Sure>}
      </div>
      {v.towers && <div class="row"><div><span>{t('towerAgain')}</span><p>{t('towerAgain.note')}</p></div><Switch label={t('towerAgain')} on={v.repeat} onChange={(on) => { go({ type: 'repeatTower', hh, on }); }} /></div>}
    </section>
  );
}

/** What this household could build or queue next. */
function Work({ hh }: { hh: HouseholdId }) {
  const v = useView(() => {
    const { run } = game().s;
    const jobs = run.kind === 'first' ? [] : run.jobs.map((j, job) => ({ job, major: j.major, open: j.state === 'open' })).filter((j) => j.open);
    const tower: HouseOrder = { kind: 'tower' };
    return { kind: run.kind, jobs, towers: 'sy_towers' in game().s.seen, tower: wayFor(tower, hh), busy: !!game().s.households[hh]!.house, lots: run.kind === 'district' && views().offers(true).length > 0 };
  });
  const word = v.busy ? t('toQueue') : t('build');
  const give = (o: QueuedOrder) => () => { send(o, wayFor(o as HouseOrder, hh)); };
  if (!v.jobs.length && !v.towers && !v.lots) return null;
  return (
    <section>
      <h3>{t('hh.work')}</h3>
      <ul class="job-list">
        {v.jobs.map((j) => (
          <li key={j.job} class="job"><span class="job-what">{j.major ? <Tag id={j.major} /> : <b class="story">{jobWord(v.kind)} {j.job + 1}</b>}</span><Do a={give({ kind: 'commission', job: j.job })}>{word}</Do></li>
        ))}
        {v.towers && <li class="job"><span class="job-what"><b class="story">{t('house.tower')}</b><small class="muted">{t('tower.note')}</small></span><Do a={give({ kind: 'tower' })} why={v.tower.why} testid="tower">{v.tower.how === 'queue' ? t('toQueue') : word}</Do></li>}
        {v.lots && <li class="job"><span class="job-what"><b class="story">{t('hh.lots')}</b></span><button class="btn" onClick={() => { household.value = null; goTo('street'); }}>{t('look')}</button></li>}
      </ul>
    </section>
  );
}

export function Queue({ hh }: { hh: HouseholdId }) {
  const v = useView(() => {
    const h = views().households()[hh]!;
    const lots = lotStates(false);
    const row = (o: QueuedOrder) => {
      const lot = lotOf(o);
      const job = o.kind === 'commission' ? game().s.run.jobs[o.job]?.major : null;
      return { what: orderName(o), number: lot < 0 ? null : lots.find((x) => x.lot === lot)?.address ?? null, majors: o.kind === 'lot' ? o.offer.majors : job ? [job] : [], sec: o.kind === 'lot' ? timeOf(o.offer) : null };
    };
    return { size: h.queueSize, list: h.queue.map(row) };
  });
  const set = (f: (q: QueuedOrder[]) => QueuedOrder[]) => go({ type: 'queue', hh, orders: f([...game().s.households[hh]!.queue]) });
  if (!v.size) return null;
  const full = v.list.length >= v.size;
  return (
    <section class="queue-box">
      <h3>{t('queue')} <span class="chip num">{t('ofAll', { n: v.list.length, all: v.size })}</span></h3>
      <p class="note" data-testid={full ? 'queue-full' : 'queue-note'}>{full ? t('queue.full', { n: v.list.length }) : t(v.list.length ? 'queue.what' : 'queue.empty', { n: v.size })}</p>
      <ol class="queue" data-testid="queue">
        {v.list.map(({ what, number, majors, sec }, i) => (
          <li key={`${i} ${what}`} class="row">
            <span class="queue-no num">{number === null ? <Icon id="clock" size={18} /> : <><span class="sr">{t('lot.house')} </span>{number}</>}</span>
            {majors.slice(0, 2).map((id) => <Emblem key={id} id={id} size={34} />)}
            <span class="queue-what"><b class="story">{what}</b><small>{majors.map(name).join(', ')}{sec !== null && <>{majors.length > 0 && ' · '}<span>{t('queue.time', { time: aboutTime(sec) })}</span></>}</small></span>
            <span class="btn-row">
              {i > 0 && <button class="btn btn-bare" aria-label={t('queue.up', { what })} onClick={() => set((q) => { const [x] = q.splice(i, 1); q.splice(i - 1, 0, x!); return q; })}><Icon id="up" /></button>}
              <button class="btn btn-bare" aria-label={t('queue.drop', { what })} onClick={() => set((q) => q.filter((_, j) => j !== i))}><Icon id="close" /></button>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Union Rules: who rests in this loop. Nothing where the rule does not hold; `always` = the district has it, also between two houses. */
export function Rest({ hh, always = false }: { hh: HouseholdId; always?: boolean }) {
  const v = useView(() => { const r = views().households()[hh]?.rest; return r || always ? { rested: r?.rested.map(name) ?? [], tired: r?.tired.map(name) ?? [] } : null; });
  if (!v) return null;
  return (
    <div class="note" data-testid="union">
      <p>{t('crew.union')}</p>
      {v.tired.length > 0 && <p>{t('crew.tired', { cats: v.tired.join(', ') })}</p>}
      {v.rested.length > 0 && <p>{t('crew.rested', { cats: v.rested.join(', ') })}</p>}
    </div>
  );
}

export function Crew({ hh }: { hh: HouseholdId }) {
  const v = useView(() => {
    const { s } = game();
    const where = Object.fromEntries(views().cats().map((c) => [c.id, c.where]));
    return { crew: s.households[hh]!.crew, cats: (Object.keys(s.cats) as CatId[]).map((id) => ({ id, where: where[id]! })), posts: views().households()[hh]!.posts, union: !!views().households()[hh]!.rest || s.run.bylaw === 'by_union', packed: s.run.packed?.cats ?? null };
  });
  const most = BALANCE.sidePosts + 1;
  const flip = (id: CatId) => {
    if (v.packed?.includes(id)) { toast({ kind: 'refused', text: t('crew.travels', { cat: name(id) }), key: 'refused' }); return; }
    const next = v.crew.includes(id) ? v.crew.filter((x) => x !== id) : [...v.crew, id];
    if (next.length > most) { toast({ kind: 'refused', text: t('crew.full', { n: most }), key: 'refused' }); return; }
    go({ type: 'crew', hh, cats: next });
  };
  return (
    <section>
      <h3>{t('crew')} <span class="chip num">{t('ofAll', { n: v.crew.length, all: most })}</span></h3>
      {v.union ? <Rest hh={hh} always /> : <p class="note">{t('crew.note', { n: v.posts })}</p>}
      <div class="faces">
        {v.cats.map(({ id, where }) => (
          <button key={id} class="face" aria-pressed={v.crew.includes(id)} onClick={() => flip(id)}><CatFace cat={id} size={44} /><b>{name(id)}</b><small>{t(`where.${where}`)}</small></button>
        ))}
      </div>
    </section>
  );
}
