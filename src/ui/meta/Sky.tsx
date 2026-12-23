// Eclipse: the law that holds, lamps to light, Moonlight to spend, exams, and the Night Log.
import { signal, useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { LandmarkId, LawId, StampId, StarId, TraitId } from '../../engine/index.ts';
import { Landmark } from '../../art/index.tsx';
import { BALANCE, LANDMARKS, STARS } from '../../content/index.ts';
import { name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { RunProgress } from './build.tsx';
import { Do, Emblem, Fold, New, Pic, Section, Stars, useLook } from './parts.tsx';
import { runTitle, useView, views } from './read.ts';
import { openTable } from './Table.tsx';

/** The star that opens New Moon. */
export const LADDER = Object.keys(STARS).find((id) => STARS[id as StarId]!.opens === 'moon')!;
/** Somebody was sent here for the stars; with an id, for this one. */
export const starAt = signal<{ id: string } | null>(null);

export function Sky() {
  const v = useView(() => {
    const sky = views().sky();
    const { run, seen } = game().s;
    return { laws: sky.laws, dark: sky.dark, lamps: sky.lamps, exam: sky.exam.why, most: sky.exam.maxCards, dust: sky.dust, now: run.kind === 'eclipse', goal: (({ moonlight, lamps: l }) => ({ moonlight, lamps: l }))(views().run()), title: runTitle(run.kind, run.index), exams: 'sy_exams' in seen, stars: 'sy_stars2' in seen, log: 'sy_log' in seen, lawcards: 'sy_lawcards' in seen };
  });
  useLook(['sy_eclipse', 'sy_lamps', 'sy_log', 'sy_stars2', 'sy_exams', 'sy_lawcards', ...v.laws.map((l) => l.id)]);
  return (
    <>
      {v.lamps > 0 && v.dark.length > 0 && <Relight dark={v.dark} n={v.lamps} />}
      {v.now && <Section title={v.title} note={t('eclipse.goal', { light: v.goal.moonlight?.need ?? 0, lamps: v.goal.lamps?.need ?? 0 })} testid="eclipse"><RunProgress /></Section>}
      <Section title={t('laws')} note={t('laws.note')} testid="laws">
        <ul class="laws">{v.laws.map((l) => (
          <li key={l.id} class={`law law-${l.state}`}><Emblem id={l.id} size={48} /><div><b class="story">{name(l.id)}</b> <New id={l.id} /> <span class="chip">{t(`law.${l.state}`)}</span><p>{rule(l.id)}</p><p class="law-boon"><Icon id={l.state === 'done' ? 'check' : 'lock'} size={16} /><span>{rule(l.boon)}</span></p></div></li>
        ))}</ul>
      </Section>
      {v.exams && (
        <Section title={t('exams')} note={t('exams.note', { n: v.most })} testid="exams">
          <p class="exam-pays num">{Array.from({ length: v.most - 1 }, (_, i) => <span key={i} class="chip">{t('exams.pays', { n: i + 2, light: BALANCE.moonlight.exam[i + 2] ?? 0 })}</span>)}</p>
          {v.lawcards && <p class="note">{t('exams.laws')}</p>}
          <Do a={() => openTable({ use: 'exam' })} why={v.exam} reason={t(v.exam === 'order' ? 'exams.order' : 'exams.notNow')} testid="exam-open">{t('exams.open')}</Do>
          {v.exam && <p class="note">{t(v.exam === 'order' ? 'exams.order' : 'exams.notNow')}</p>}
        </Section>
      )}
      {v.stars && <StarShop />}
      {v.log && <Fold title={t('log')} count={<LogCount />} testid="night-log">{() => <NightLog />}</Fold>}
    </>
  );
}

function Relight({ dark, n }: { dark: (LandmarkId | StampId)[]; n: number }) {
  return (
    <Section title={t('relight', { n })} note={t('relight.note')} testid="relight">
      <div class="cards relight">{dark.map((id) => (
        <Do key={id} a={{ type: 'relight', id }}>
          {id in LANDMARKS ? <Landmark id={id} size={44} lit={false} /> : <Emblem id={id} size={40} />}<span class="relight-text"><b class="story">{name(id)}</b><small>{rule(id)}</small></span>
        </Do>
      ))}</div>
    </Section>
  );
}

/** One star is looked at at a time: name, what it does, one button. */
function StarShop() {
  const v = useView(() => ({ ...views().stars(), dust: views().sky().dust }));
  const at = useSignal<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const sent = starAt.value;
  useEffect(() => {
    if (!sent) return;
    if (sent.id) at.value = sent.id;
    starAt.value = null;
    top.current?.closest('section')?.scrollIntoView({ block: 'start' });
  }, [sent]);
  const first = v.nodes.find((n) => !n.owned && !n.why) ?? v.nodes.find((n) => !n.owned) ?? v.nodes[0]!;
  const node = v.nodes.find((n) => n.id === at.value) ?? first;
  const all = v.nodes.every((n) => n.owned);
  return (
    <Section title={t('stars2')} note={t('stars2.note')} testid="stars2" end={<span class="chip num"><Pic name="moonlight" size={18} />{v.light}</span>}>
      <div class="sky-map" ref={top} role="group" aria-label={t('stars2')}>
        {v.nodes.map((n) => <button key={n.id} class={`sky-star${n.owned ? ' on' : n.why ? '' : ' can'}`} aria-pressed={node.id === n.id} aria-label={`${name(n.id)}, ${n.owned ? t('owned') : t('costs', { n: n.cost })}`} onClick={() => { at.value = n.id; }} data-testid={n.id}><i aria-hidden="true">{n.owned ? '★' : '☆'}</i><span class="sky-name" aria-hidden="true">{name(n.id)}</span><small class="num">{n.owned ? '' : n.cost}</small></button>)}
      </div>
      <div class="star-card"><div><b class="story">{name(node.id)}</b><p>{rule(node.id)}</p>{node.why === 'notNow' && <p class="note">{t('ladder.when')}</p>}</div>
        {node.owned ? <span class="chip"><Icon id="check" size={16} />{t('owned')}</span> : <Do a={{ type: 'buyStar', id: node.id as StarId }} why={node.why} reason={node.why === 'cost' ? t('stars2.cost', { n: node.cost - v.light }) : node.why === 'notNow' ? t('ladder.when') : undefined} testid="buy-star">{t('costs', { n: node.cost })}</Do>}
      </div>
      {all && <div class="star-card"><div><b class="story">{t('dust')}</b><p>{t('dust.note', { n: v.dust.bought, all: v.dust.max })}</p></div><Do a={{ type: 'buyDust' }} why={v.dust.why} testid="dust">{t('costs', { n: v.dust.cost })}</Do></div>}
      {!all && <p class="note">{t('stars2.later', { n: v.nodes.filter((n) => n.owned).length, all: Object.keys(STARS).length })}</p>}
    </Section>
  );
}

const cells = () => views().sky().log;
function LogCount() {
  const v = useView(() => { const c = cells(); return { n: c.filter((x) => x.filled).length, all: c.filter((x) => x.filled !== null).length }; });
  return <>{t('ofAll', v)}</>;
}
function NightLog() {
  const v = useView(cells);
  const laws = [...new Set(v.map((c) => c.law))] as LawId[];
  const majors = [...new Set(v.map((c) => c.major))] as TraitId[];
  return (
    <div class="log"><p class="note">{t('log.note')}</p>
      <table><thead><tr><th><span class="sr">{t('rulesTitle')}</span></th>{laws.map((l) => <th key={l} scope="col"><Emblem id={l} size={28} label={name(l)} /></th>)}</tr></thead>
        <tbody>{majors.map((m) => <tr key={m}><th scope="row">{name(m)}</th>{laws.map((l) => {
          const c = v.find((x) => x.major === m && x.law === l)!;
          return <td key={l}>{c.filled === null ? <span class="muted" title={t('log.never')}>-<span class="sr">{t('log.never')}</span></span> : c.filled ? <Stars n={c.stars} /> : <span class="log-open"><span class="sr">{t('log.open')}</span></span>}</td>;
        })}</tr>)}</tbody></table>
    </div>
  );
}
