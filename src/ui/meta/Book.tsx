// The Scrapbook: album, achievements, stars of every trait, Reputation, and the numbers of this game.
import { signal, useSignal } from '@preact/signals';
import type { CatId, Era, TraitId } from '../../engine/index.ts';
import { Scene } from '../../art/index.tsx';
import { ALBUM, BALANCE, CATS, FRAMES } from '../../content/index.ts';
import { fmt, fmtMul, fmtTime } from '../../format.ts';
import { entry, name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { CatPic } from '../house/art.tsx';
import { Icon } from '../shell/Icon.tsx';
import { replay } from './Finale.tsx';
import { Bar, Emblem, Fold, Parts, Pic, Section, Stars } from './parts.tsx';
import { useView, views } from './read.ts';

const part = signal('album');
export function Book() {
  const parts = [{ id: 'album', label: t('part.album') }, { id: 'done', label: t('part.done') }, { id: 'traits', label: t('part.traits') }, { id: 'numbers', label: t('part.numbers') }];
  return (
    <main class="meta" data-testid="book">
      <Parts parts={parts} at={part} label={t('tab.book')} />
      {part.value === 'album' ? <Album /> : part.value === 'done' ? <Achievements /> : part.value === 'traits' ? <Traits /> : <Numbers />}
    </main>
  );
}

/** Where it began, and who is here: from the first house on this page has something to show. */
function FirstPages() {
  const v = useView(() => {
    const { history, cats } = game().s;
    const lot = history.find((x) => x.kind === 'first');
    return { lot: lot ? { sec: Math.round(lot.sec), stars: lot.stars } : null, cats: (Object.keys(CATS) as CatId[]).filter((id) => cats[id]) };
  });
  return <>
    {v.lot && <Section title={t('album.first')} testid="album-first"><div class="first-house"><div class="first-pic" aria-hidden="true"><Scene id="sc_1" /></div><div><p>{t('album.first.note')}</p><p class="first-facts"><Stars n={v.lot.stars} /><b class="num">{fmtTime(v.lot.sec)}</b></p></div></div></Section>}
    {v.cats.length > 0 && <Section title={t('album.cats')} testid="album-cats" end={<span class="chip num">{t('ofAll', { n: v.cats.length, all: Object.keys(CATS).length })}</span>}>
      <ul class="cat-pages">{v.cats.map((id) => <li key={id}><CatPic cat={id} posture="stare" size={72} /><div><b class="story">{name(id)}</b><p>{rule(id)}</p></div></li>)}</ul>
    </Section>}
  </>;
}

const KINDS = [['fv', ALBUM.fv], ['pc', ALBUM.pc], ['lt', ALBUM.lt], ['fr', FRAMES]] as const;
function Album() {
  const v = useView(() => ({ have: game().s.album, ended: game().s.finished > 0, open: { fv: 'sy_town' in game().s.seen, pc: 'sy_world' in game().s.seen, lt: 'sy_moon' in game().s.seen, fr: 'sy_towers' in game().s.seen } }));
  const at = useSignal('');
  const kinds = KINDS.filter(([k]) => v.open[k] || v.have.some((id) => id.startsWith(k)));
  const end = v.ended && <Section title={t('run.finale')} note={t('finale.keep')} testid="album-finale"><button class="btn" onClick={replay} data-testid="finale-again"><Icon id="moon" />{t('finale.again')}</button></Section>;
  if (!kinds.length) return <><FirstPages />{end}<p class="empty">{t('album.empty')}</p></>;
  return <>{end}<FirstPages />{kinds.map(([k, n]) => {
    const got = v.have.filter((id) => id.startsWith(`${k}_`));
    return (
      <Section key={k} title={t(`album.${k}`)} note={t(`album.${k}.note`)} end={<span class="chip num">{t('ofAll', { n: got.length, all: n })}</span>}>
        <div class={`album album-${k}`}>{Array.from({ length: n }, (_, i) => `${k}_${i + 1}`).map((id) => (got.includes(id)
          ? <button key={id} class="page" aria-expanded={at.value === id} onClick={() => { at.value = at.value === id ? '' : id; }}><b class="story">{name(id)}</b>{at.value === id && <span>{entry(id).text}</span>}</button>
          : <span key={id} class="page page-empty" aria-hidden="true" />))}</div>
      </Section>
    );
  })}</>;
}

const NEAR = 6;
function Achievements() {
  const v = useView(() => views().achievements().map((a) => ({ ...a, have: Math.floor(a.have) })));
  const done = v.filter((a) => a.done);
  const open = v.filter((a) => !a.done).sort((a, b) => Number(a.hidden) - Number(b.hidden) || b.have / b.need - a.have / a.need);
  const List = ({ of }: { of: typeof v }) => (
    <ul class="achievements">{of.map((a) => (
      <li key={a.id} class={a.done ? 'done' : ''}><Icon id={a.done ? 'check' : 'lock'} size={18} /><div><b class="story">{a.hidden ? t('done.hidden') : name(a.id)}</b><p>{a.hidden ? t('done.hiddenNote') : rule(a.id)}</p>{!a.done && !a.hidden && a.need > 1 && <p class="run-line"><Bar have={a.have} need={a.need} label={name(a.id)} /><span class="num muted">{fmt(a.have)}/{fmt(a.need)}</span></p>}</div></li>
    ))}</ul>
  );
  return (
    <Section title={t('part.done')} note={t('done.note')} testid="achievements" end={<span class="chip num">{t('ofAll', { n: done.length, all: v.length })}</span>}>
      {open.length > 0 && <><h3>{t('done.near')}</h3><List of={open.slice(0, NEAR)} /></>}
      {open.length > NEAR && <Fold title={t('done.far')} count={open.length - NEAR}>{() => <List of={open.slice(NEAR)} />}</Fold>}
      {done.length > 0 && <Fold title={t('done.have')} count={done.length} testid="achieved">{() => <List of={done} />}</Fold>}
    </Section>
  );
}

const ERAS: Era[] = ['street', 'town', 'tour', 'eclipse'];
function Traits() {
  const v = useView(() => {
    const { majors, seen } = game().s;
    const eras = ERAS.filter((e) => e === 'street' || (e === 'town' && 'sy_town' in seen) || (e === 'tour' && 'sy_world' in seen) || (e === 'eclipse' && 'sy_eclipse' in seen));
    return { eras, list: (Object.keys(majors) as TraitId[]).filter((id) => id in seen).map((id) => ({ id, ...majors[id]! })) };
  });
  return (
    <Section title={t('part.traits')} note={t('traits.note', { n: BALANCE.mastery.finishes })} testid="trait-album">
      <ul class="trait-list">{v.list.map((m) => (
        <li key={m.id}><Emblem id={m.id} size={44} /><div><b class="story">{name(m.id)}</b> {m.mastered && <span class="chip"><Icon id="check" size={14} />{t('traits.mastered')}</span>}<p>{rule(m.id)}</p>
          <p class="era-stars">{v.eras.map((e) => <span key={e}><small>{t(`era.${e}`)}</small><Stars n={m.stars[e] ?? 0} /></span>)}</p></div></li>
      ))}</ul>
    </Section>
  );
}

/** shown from the start; the other parts appear once they count */
const BASIC = ['achievements', 'stars', 'album'];
function Numbers() {
  const v = useView(() => {
    const { s } = game();
    return {
      parts: views().extra(), rep: views().reputation(), t: Math.floor(s.t), online: Math.floor(s.tOnline), credit: views().offlineCredit(), peak: s.peakLog10, best: s.bestAddress,
      n: { houses: s.counters.H ?? 0, topples: s.tally.topples ?? 0, items: s.tally.items ?? 0, sweeps: s.tally.sweeps ?? 0, runs: s.runsDone, towers: s.town.towers, calls: s.calls.answered }, finished: s.finished,
    };
  });
  return (
    <>
      <Section title={t('extra')} note={t('rep.note')} testid="reputation" end={<b class="num rep"><Pic name="reputation" size={22} />{fmtMul(v.rep)}</b>}>
        <ul class="plain rep-list">{v.parts.filter((p) => p.id !== 'side' && (p.value > 1 || BASIC.includes(p.id))).map((p) => <li key={p.id} class="row"><div><span>{t(`rep.${p.id}`)}</span><p>{t(`rep.${p.id}.note`)}</p></div><b class={`num${p.value > 1 ? '' : ' muted'}`}>{fmtMul(p.value)}</b></li>)}</ul>
      </Section>
      <Section title={t('stats')} testid="stats">
        <dl class="stats">
          <div><dt>{t('stats.time')}</dt><dd class="num">{fmtTime(v.t)}</dd></div><div><dt>{t('stats.online')}</dt><dd class="num">{fmtTime(v.online)}</dd></div>
          <div><dt>{t('stats.credit')}</dt><dd class="num">{Math.round(v.credit * 100)}%</dd></div><div><dt>{t('stats.best')}</dt><dd class="num">{v.best}</dd></div>
          <div><dt>{t('stats.peak')}</dt><dd class="num">{fmt(1, v.peak)}</dd></div>
          {Object.entries(v.n).filter(([, n]) => n > 0).map(([k, n]) => <div key={k}><dt>{t(`stats.${k}`)}</dt><dd class="num">{fmt(n)}</dd></div>)}
          {v.finished > 0 && <div><dt>{t('stats.finished')}</dt><dd class="num">{v.finished}</dd></div>}
        </dl>
      </Section>
    </>
  );
}
