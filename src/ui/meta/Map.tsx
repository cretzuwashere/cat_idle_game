// The Map tab: Town, Tour, Sky and New Moon, each from the moment it exists.
import { signal, useSignal } from '@preact/signals';
import type { CustomId, HouseholdId, LandmarkId } from '../../engine/index.ts';
import { Landmark } from '../../art/index.tsx';
import { BALANCE, CUSTOMS, LANDMARKS, RUNS } from '../../content/index.ts';
import { fmtTime } from '../../format.ts';
import { entry, name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { CatFace } from '../house/art.tsx';
import { goTo } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { Sheet } from '../shell/Sheet.tsx';
import { hhName } from './build.tsx';
import { openHousehold } from './Household.tsx';
import { Moon } from './Moon.tsx';
import { Beads, Do, Emblem, New, Parts, Section, Sure, useLook } from './parts.tsx';
import { go, runTitle, standing, useView, views } from './read.ts';
import { etaText, houseEta } from '../times.ts';
import { Sky, starAt } from './Sky.tsx';
import { neighbours, TownGrid } from './TownGrid.tsx';

export const mapPart = signal('');
/** Opens the Sky at the stars; with an id, at that one. */
export function showStar(id = ''): void { starAt.value = { id }; mapPart.value = 'sky'; goTo('map'); }
const LAST: Record<string, string> = { district: 'town', country: 'tour', eclipse: 'sky', moon: 'moon', finale: 'moon' };

export function MapTab() {
  const v = useView(() => {
    const { seen, run } = game().s;
    const waits = views().pending().map((p) => p.what);
    return {
      run: run.kind, tour: 'sy_world' in seen, sky: 'sy_eclipse' in seen, moon: 'sy_moon' in seen,
      town: waits.filter((w) => w === 'landmark' || w === 'raise').length, lamps: waits.filter((w) => w === 'relight').length, contract: waits.filter((w) => w === 'contract').length,
    };
  });
  const parts = [
    { id: 'town', label: t('part.town'), icon: 'town' as const, count: v.town },
    ...(v.tour ? [{ id: 'tour', label: t('part.tour'), icon: 'tour' as const }] : []),
    ...(v.sky ? [{ id: 'sky', label: t('part.sky'), icon: 'sky' as const, count: v.lamps }] : []),
    ...(v.moon ? [{ id: 'moon', label: t('part.moon'), icon: 'moon' as const, count: v.contract }] : []),
  ];
  const wish = mapPart.value || LAST[v.run] || 'town';
  const here = parts.some((p) => p.id === wish) ? wish : 'town';
  if (mapPart.peek() !== here) mapPart.value = here;
  return (
    <main class={`meta${here === 'town' ? ' meta-two' : ''}`} data-testid={`map-${here}`}>
      <Parts parts={parts} at={mapPart} label={t('tab.map')} />
      {here === 'town' ? <Town /> : here === 'tour' ? <Tour /> : here === 'sky' ? <Sky /> : <Moon />}
    </main>
  );
}

// ---------------------------------------------------------------- town
const picked = signal(-1);
function Town() {
  const v = useView(() => {
    const { s } = game();
    const town = views().town();
    return { waiting: town.findIndex((p) => p.choices.length), now: town.findIndex((p) => p.current), trip: s.run.kind === 'country' && !s.run.complete, raises: s.town.raises, done: town.filter((p) => p.done).length, towers: s.town.towers, levels: 'sy_levels' in s.seen, record: s.records.tower };
  });
  useLook(['sy_town', 'sy_upstairs', 'sy_towers', 'sy_levels', 'sy_house3', 'sy_table']);
  const plot = picked.value >= 0 ? picked.value : v.waiting >= 0 ? v.waiting : Math.max(0, v.now);
  return (
    <>
      <div class="meta-main">
        <Section title={t('town')} note={t('town.note')} testid="town" end={<span class="chip num">{t('ofAll', { n: v.done, all: RUNS.district!.length })}</span>}>
          <TownGrid selected={plot} onPick={(p) => { picked.value = p; }} />
          <p class="legend"><span class="road-key" aria-hidden="true" /> {t('town.legend')}</p>
        </Section>
      </div>
      <div class="meta-side">
        {v.trip && v.done > 0 && <p class="panel meta-panel note" data-testid="landmarks-home">{t('tour.landmarks')}</p>}
        {v.raises > 0 && <p class="panel meta-panel call-line"><Icon id="up" /> {t('raise.wait', { n: v.raises })}</p>}
        <PlotCard key={plot} plot={plot} />
        <Homes />
        {v.levels && <Section title={t('towers')} note={t('towers.note')}><p class="run-line"><span>{t('towers.frame')}</span><Beads done={v.towers % BALANCE.towersPerFrame} need={BALANCE.towersPerFrame} label={t('towers.frame')} /><b class="num">{t('towers.n', { n: v.towers })}</b></p>{v.record !== null && <p class="muted num">{t('bestTime', { time: fmtTime(v.record) })}</p>}</Section>}
      </div>
    </>
  );
}

function PlotCard({ plot }: { plot: number }) {
  const p = useView(() => views().town()[plot] ?? null);
  const near = useView(() => neighbours(plot).map((n) => game().s.town.plots[n]?.landmark).filter((x): x is LandmarkId => !!x));
  if (!p) return null;
  const fav = p.landmark ? LANDMARKS[p.landmark]!.favourite : null;
  return (
    <Section title={t('plot', { n: plot + 1 })} testid="plot-card" end={p.current ? <span class="chip">{t('plot.now')}</span> : undefined}>
      <div class="thing">{p.bylaw ? <span class="thing-pic"><Emblem id={p.bylaw} size={36} /></span> : null}<div class="thing-text"><b class="story">{p.bylaw ? name(p.bylaw) : t('plot.quietShort')}</b><p>{p.bylaw ? rule(p.bylaw) : t('plot.quiet')}</p></div></div>
      {p.choices.length > 0 && (
        <div class="cards" data-testid="landmark-choice"><p class="note">{t('landmark.choose')}</p>
          {p.choices.map((id) => {
            const next = near.includes(LANDMARKS[id]!.favourite) || near.some((n) => LANDMARKS[n]!.favourite === id);
            return <button key={id} class="card card-pic" onClick={() => { picked.value = plot; go({ type: 'landmark', plot, id }); }}><Landmark id={id} size={64} /><b class="story">{name(id)}</b><span>{rule(id)}</span><em>{t(next ? 'landmark.next' : 'landmark.likes', { other: name(LANDMARKS[id]!.favourite) })}</em></button>;
          })}
        </div>
      )}
      {p.landmark && (
        <div class="landmark">
          <Landmark id={p.landmark} level={p.level} lit={p.lit} size={84} />
          <div><b class="story">{name(p.landmark)}</b> <span class="chip num">{t('levelN', { n: p.level })}</span><p>{rule(p.landmark)}</p>
            <p class="note">{p.lit ? t(p.touching ? 'landmark.doubled' : 'landmark.single', { other: name(fav!), n: p.power }) : t('landmark.dark')}</p></div>
        </div>
      )}
      {p.landmark && (p.raise === null ? <Do a={{ type: 'raise', plot }} main wide testid="raise">{t('raise', { n: p.level + 1 })}</Do> : null)}
      {!p.landmark && !p.choices.length && !p.current && <p class="note">{t(p.why === null ? 'plot.next' : p.why === 'limit' ? 'plot.limit' : p.why === 'finished' ? 'plot.never' : 'plot.far')}</p>}
    </Section>
  );
}

/** The households at work, and what waits behind them. */
function Homes() {
  const v = useView(() => views().households().filter((h) => h.id !== 3).map((h) => ({ id: h.id, what: standing(h.id), busy: h.building !== null, eta: houseEta(game(), h.id), queue: h.queue.length, size: h.queueSize, crew: game().s.households[h.id]!.crew })));
  if (v.length < 2) return null;
  return (
    <Section title={t('households')} note={t('households.note')} testid="homes">
      <ul class="next-list">{v.map((h) => (
        <li key={h.id}><button class="next-run" onClick={() => openHousehold(h.id as HouseholdId)}>
          <span class="next-who">{hhName(h.id)}</span><b class={h.busy ? 'story' : 'story idle'}>{h.busy ? h.what : t('idle')}</b><span class="num next-eta">{etaText(h.eta)}</span>
          <small class="num">{t('queueOf', { n: h.queue, all: h.size })}{h.crew.length > 0 && <span class="team-faces">{h.crew.map((c) => <CatFace key={c} cat={c} size={22} />)}</span>}</small>
        </button></li>
      ))}</ul>
    </Section>
  );
}

// ---------------------------------------------------------------- tour
function Tour() {
  const open = useSignal<CustomId | null>(null);
  const v = useView(() => {
    const { s } = game();
    const { run } = s;
    return {
      list: views().tour(), here: run.kind === 'country' && !run.complete, title: runTitle(run.kind, run.index), packed: run.packed, repacks: run.repacks, stamps: Object.keys(s.stamps).length,
      dark: Object.entries(s.stamps).filter(([, x]) => !x!.lit).map(([id]) => id), stops: run.slots.filter((x) => x.state === 'done').length, busy: s.households.some((h) => h.house && h.order?.kind !== 'tower'),
    };
  });
  useLook(['sy_world', 'sy_stampuse', 'sy_luggage', 'sy_ticket']);
  return (
    <>
      {v.here && v.packed && (
        <Section title={v.title} note={t('tour.packed')} testid="trip">
          <p class="team-faces">{v.packed.cats.map((c) => <CatFace key={c} cat={c} size={36} />)}</p>
          <p class="note">{t('tour.bag', { keys: v.packed.tree.length, list: [...v.packed.souvenirs, ...v.packed.instincts].map(name).join(', ') || t('nothing') })}</p>
          <p class="note">{t('tour.landmarks')}</p>
          <p class="note">{t(v.repacks > 0 ? 'tour.repackNow' : v.stops < BALANCE.repackAtStop - 1 ? 'tour.repackLater' : 'tour.repackNone')}</p>
          <Sure ask={t('goHome.ask')} yes={t('goHome.yes')} why={v.busy ? 'notNow' : null} onYes={() => go({ type: 'goHome' })}>{t('goHome')}</Sure>
          {v.busy && <p class="note">{t('goHome.busy')}</p>}
        </Section>
      )}
      <Section title={t('passport')} note={t('passport.note')} testid="passport" end={<span class="chip num">{t('ofAll', { n: v.stamps, all: Object.keys(CUSTOMS).length })}</span>}>
        <ul class="passport">
          {v.list.map((c) => (
            <li key={c.id}><button class={`country country-${c.state}`} onClick={() => { open.value = c.id; }} data-testid={c.id}>
              <Emblem id={c.id} size={56} /><b class="story">{name(c.id)}</b><small>{t(`country.${c.state}`)}{v.dark.includes(c.stamp) && `, ${t('dark')}`}</small>
              <Beads done={c.postcards} need={BALANCE.postcardsPerPage} label={t('jobs.country')} /><New id={c.id} />
            </button></li>
          ))}
        </ul>
      </Section>
      {open.value && <CountrySheet id={open.value} dark={v.dark.includes(CUSTOMS[open.value]!.stamp)} onClose={() => { open.value = null; }} />}
    </>
  );
}
function CountrySheet({ id, dark, onClose }: { id: CustomId; dark: boolean; onClose: () => void }) {
  const c = useView(() => views().tour().find((x) => x.id === id)!);
  const line = (label: string, what: string) => <div class="country-line"><h3>{label}</h3><b class="story">{name(what)}</b><p>{rule(what)}</p></div>;
  return (
    <Sheet title={name(id)} onClose={onClose} testid="country-sheet">
      <p class="story flavour">{entry(id).text}</p>
      {line(t('country.custom'), id)}
      {line(t('country.capital'), c.capital)}
      {line(t('country.stamp'), c.stamp)}
      {dark && <p class="note">{t('landmark.dark')}</p>}
      {line(t('country.habit'), c.habit)}
      <p class="note">{t('country.postcards', { n: c.postcards, all: BALANCE.postcardsPerPage })}</p>
    </Sheet>
  );
}
