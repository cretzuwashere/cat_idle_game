// After a house: what it brought, in the words of the outer game, and what can be built next.
import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { RANK, spare } from '../../app/spare.ts';
import { fmt, fmtTime } from '../../format.ts';
import { name, rule, t } from '../../text/index.ts';
import { game, shown } from '../bridge.ts';
import { lastEnd } from '../house/HouseDone.tsx';
import { Icon } from '../shell/Icon.tsx';
import { hhName, Jobs, Offers, RunProgress, thirdStar } from './build.tsx';
import { news, rise } from './ending.ts';
import { Pic } from './parts.tsx';
import { IdleAdvice, idleAdvice } from './Idle.tsx';
import { runRule, runTitle, useView, views } from './read.ts';
import { RunCall } from './RunStart.tsx';
import { PhaseDoor } from './Moon.tsx';
import { WhatNext } from './WhatNext.tsx';

/** Lines on the card of the finished house. */
export function HouseEnd() {
  const hh = shown.value;
  const e = hh === 0 ? lastEnd.value : null; // the engine tells the whole story of a house only for the front one
  const strength = useSignal<{ without: number; you: number } | null | undefined>(undefined);
  useEffect(() => { // costs two whole houses: once, after the card is on the screen
    strength.value = undefined;
    let stop = () => {};
    const wait = setTimeout(() => {
      stop = spare((more) => {
        const found = views().strength(hh, more);
        strength.value = found;
        return found !== undefined;
      }, RANK.line);
    }, 250);
    return () => { clearTimeout(wait); stop(); };
  }, [e, hh]);
  useEffect(() => { if (e) scrollTo({ top: 0 }); }, [e]);
  const majors = useView(() => [...(game().ended[0]?.spec.majors ?? [])]);
  const up = rise.value;
  const s = strength.value;
  return (
    <div class="end" data-testid="house-end">
      {e && up && up.to > up.from && <p class="end-rise" data-testid="end-rise"><b class="num">{t('end.rise', { from: fmt(up.from, up.decades), to: fmt(up.to, up.decades) })}</b>{up.most > 0 && <span class="num">{t('end.most', { n: fmt(up.most) })}</span>}</p>}
      {e && e.stars > 0 && e.par !== undefined && (
        <ol class="end-stars">
          <Star on>{t('star.1')}</Star>
          <Star on={e.sec <= e.par}>{t('star.2', { time: fmtTime(e.par) })}</Star>
          <Star on={e.stars === 3 || (e.stars === 2 && e.sec > e.par)}>{thirdStar(majors)}</Star>
        </ol>
      )}
      {e && ((e.moonlight ?? 0) > 0 || (e.treats ?? 0) > 0) && (
        <p class="end-gains">
          {(e.moonlight ?? 0) > 0 && <span><Pic name="moonlight" size={20} />+{e.moonlight} {t('gain.moonlight')}</span>}
          {(e.treats ?? 0) > 0 && <span><Pic name="treat" size={20} />+{e.treats} {t('gain.treat')}</span>}
        </p>
      )}
      {s !== null && ( // the line keeps its place while it is counted, and when there is nothing to say
        s === undefined || s.without <= s.you * 1.02 ? <p class="end-strength" aria-hidden="true">{s ? '\u00a0' : '…'}</p>
          : <p class="end-strength" data-testid="strength">{t('strength', { without: fmtTime(s.without), you: fmtTime(s.you) })}</p>)}
      {e?.lost && e.order?.kind === 'call' && <p class="end-gains" data-testid="end-lost">{t('end.lost')}</p>}
      {e && <News />}
    </div>
  );
}
const MOST = 6;
/** What would otherwise lie over this page as bubbles. */
function News() {
  const list = news.value;
  const rows: { key: string; what: string; name: string; text: string }[] = [];
  for (const x of list) {
    if (x.type === 'achievement') rows.push({ key: x.id, what: t('news.achievement'), name: name(x.id), text: rule(x.id) });
    else if (x.type === 'level') rows.push({ key: `${x.cat} ${x.level}`, what: name(x.cat), name: '', text: t('news.level', { n: x.level }) });
    else if (x.type === 'houseEnd') rows.push({ key: `side ${x.hh} ${x.t}`, what: '', name: '', text: t('news.sideDone') });
    else if (x.type === 'seen' && /^(sh|cat|sy)_/.test(x.id) && name(x.id) !== x.id) rows.push({ key: x.id, what: t('news.new'), name: name(x.id), text: rule(x.id) === x.id ? '' : rule(x.id) });
  }
  const habits = list.filter((x) => x.type === 'seen' && x.id.startsWith('hb_')).length;
  if (habits) rows.push({ key: 'habits', what: t('news.new'), name: '', text: t('news.habits', { n: habits }) });
  if (!rows.length) return null;
  return (
    <ul class="end-news" data-testid="end-news">
      {rows.slice(0, MOST).map((r) => <li key={r.key}>{r.what && <small>{r.what}</small>}<span>{r.name && <b class="story">{r.name}{r.text && '.'}</b>} {r.text}</span></li>)}
      {rows.length > MOST && <li><span>{t('end.more', { n: rows.length - MOST })}</span></li>}
    </ul>
  );
}
const Star = ({ on, children }: { on: boolean; children: string }) => <li class={on ? 'on' : ''}><span aria-hidden="true">{on ? '★' : '☆'}</span><span class="sr">{t(on ? 'star.won' : 'star.open')} </span>{children}</li>;

/** The House tab while nothing stands: straight to the next decision. */
export function NextHouse() {
  const v = useView(() => {
    const { run } = game().s;
    return { kind: run.kind, index: run.index, complete: run.complete, rule: runRule(run), jobs: run.jobs.some((j) => j.state === 'open') };
  });
  if (shown.value !== 0) return <div class="next-house"><SideIdle key={shown.value} /></div>;
  return (
    <div class="next-house" data-testid="next-house">
      <div class="next-main">
        <header class="run-head"><h2 class="story">{runTitle(v.kind, v.index)}</h2>{v.rule.map((id) => <span key={id} class="chip">{name(id)}</span>)}</header>
        <RunProgress />
        <IdlePanel />
        {v.complete ? <RunCall /> : null}
        {v.kind === 'moon' && <PhaseDoor />}
        <Offers />
        <Jobs />
      </div>
      <aside class="next-side"><WhatNext /></aside>
    </div>
  );
}
function IdlePanel() {
  const any = useView(() => !!idleAdvice(0));
  return any ? <section class="panel meta-panel"><h2>{t('idle.front')}</h2><IdleAdvice hh={0} /></section> : null;
}
function SideIdle() {
  const hh = shown.value;
  return (
    <section class="panel meta-panel" data-testid="side-idle"><h2>{hhName(hh)}</h2><p>{t('side.idle')}</p><IdleAdvice hh={hh} />
      <button class="btn" onClick={() => { shown.value = 0; }}><Icon id="house" size={18} />{t('household.front')}</button></section>
  );
}
