// The cats: who is where, what they learned at the window, which quirk they keep.
import type { CatId, QuirkId } from '../../engine/index.ts';
import { metaStats } from '../../engine/index.ts';
import { BALANCE } from '../../content/index.ts';
import { fmtTime } from '../../format.ts';
import { entry, name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { CatFace, CatPic } from '../house/art.tsx';
import { Bar, Do, Section, useLook } from './parts.tsx';
import { go, useView, views } from './read.ts';
import { hhName } from './build.tsx';
import { openHousehold } from './Household.tsx';
import type { HouseholdId } from '../../engine/index.ts';

export function Cats() {
  const v = useView(() => {
    const { seen, households, run } = game().s;
    return { cats: views().cats().map((c) => ({ ...c, hours: Math.floor(c.hours * 100) / 100 })), sill: 'sy_sill' in seen, sides: households.filter((h) => h.id === 1 || h.id === 2).map((h) => ({ id: h.id, crew: h.crew })), packed: run.packed?.cats ?? [] };
  });
  useLook(['sy_sill']);
  const waiting = v.cats.filter((c) => c.choices);
  const rest = v.cats.filter((c) => !c.choices);
  return (
    <main class="meta">
      {waiting.map((c) => <QuirkChoice key={c.id} id={c.id} choices={c.choices!} />)}
      {v.sides.length > 0 && (
        <Section title={t('teams')} note={t('teams.note')} testid="teams">
          {v.sides.map((h) => <button key={h.id} class="team" onClick={() => openHousehold(h.id as HouseholdId)}><b class="story">{hhName(h.id)}</b><span class="team-faces">{h.crew.map((id) => <CatFace key={id} cat={id} size={36} />)}{!h.crew.length && <em>{t('nobody')}</em>}</span><span class="muted">{t('change')}</span></button>)}
        </Section>
      )}
      <Section title={t('cats.all', { n: v.cats.length })} note={v.sill ? t('sill.note') : t('sill.later')} testid="cats-list">
        <ul class="cat-cards">{rest.map((c) => <CatCard key={c.id} c={c} sill={v.sill} packed={v.packed.includes(c.id)} />)}</ul>
      </Section>
    </main>
  );
}

function CatCard({ c, sill, packed }: { c: { id: CatId; level: number; hours: number; nextLevelHours: number | null; where: string; quirks: QuirkId[] }; sill: boolean; packed: boolean }) {
  const next = BALANCE.quirkLevels.find((n) => n > c.level);
  return (
    <li class="cat-card" data-testid={`cat-${c.id}`}>
      <CatFace cat={c.id} size={52} />
      <div>
        <p><b class="story">{name(c.id)}</b> {sill && <span class="chip num">{t('levelN', { n: c.level })}</span>} <span class="muted where">{t(`where.${c.where}`)}</span></p>
        <p class="cat-rule">{rule(c.id)}</p>
        {c.quirks.map((q) => <p key={q} class="cat-rule"><b class="quirk">{name(q)}</b> {rule(q)}</p>)}
        {sill && c.nextLevelHours !== null && <p class="run-line"><Bar have={c.hours} need={c.nextLevelHours} label={t('levelN', { n: c.level + 1 })} /><span class="num muted">{c.where === 'sill' ? t('eta', { time: fmtTime((c.nextLevelHours - c.hours) * 3600 / metaStats(game()).sillSpeed) }) : t('hoursOf', { n: Math.floor(c.hours * 10) / 10, all: c.nextLevelHours })}</span></p>}
        <div class="cat-foot"><span class="note">{sill && next && c.nextLevelHours !== null ? t('quirkAt', { n: next }) : ''}</span>
      {sill && c.where !== 'sill' && <Do a={{ type: 'sill', cats: [c.id] }} why={packed ? 'notNow' : null} reason={t('crew.travels', { cat: name(c.id) })} label={t('toSill.label', { cat: name(c.id) })}>{t('toSill')}</Do>}</div>
      </div>
    </li>
  );
}

function QuirkChoice({ id, choices }: { id: CatId; choices: QuirkId[] }) {
  return (
    <section class="panel meta-panel quirk-choice" data-testid="quirk-choice">
      <div class="quirk-head"><CatPic cat={id} posture="stare" size={96} /><h2>{t('quirk.choose', { cat: name(id) })}</h2></div>
      <div class="cards">{choices.map((q) => <button key={q} class="card card-plain" onClick={() => go({ type: 'quirk', cat: id, quirk: q })}><b class="story">{name(q)}</b><span>{rule(q)}</span><em>{entry(q).text}</em></button>)}</div>
    </section>
  );
}
