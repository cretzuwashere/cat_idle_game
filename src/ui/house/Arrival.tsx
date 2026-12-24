// A cat arrives: her shadow one loop before, and one card when she is there. The card opens once per cat, when nothing else is going on; the
// house runs on behind it. Which cats were introduced is in the save (catsMet), so a reload brings an open card back.
import { useComputed, useSignal } from '@preact/signals';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { CatId } from '../../engine/index.ts';
import { NAME_MAX } from '../../engine/meta/names.ts';
import { fmtGain, fmtMul } from '../../format.ts';
import { entry, name, rule, t } from '../../text/index.ts';
import { wordsFor } from '../../text/ui-cats.ts';
import { act, frame, game, house, live, progress, session, shown } from '../bridge.ts';
import { fillSlot, tab } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { Toasts } from '../shell/Toasts.tsx';
import { dialogs, quiet } from '../toasts.ts';
import { CatPic } from './art.tsx';
import { falling } from './effects.ts';
import { BARE_ITEMS, sheet } from './model.ts';
import { firstJobs, goodAt, newcomer, nextCat, rename, watching, type Job } from './newcomer.ts';
import { byHand } from './seating.ts';
import { shelfName } from './Shelf.tsx';
import '../styles/arrival.css';

// ---------------------------------------------------------------- the shadow
export const Shadow = ({ cat, size }: { cat: CatId; size: number }) => <span class="shadow-cat" aria-hidden="true"><CatPic cat={cat} posture="stare" size={size} /></span>;

/** On the goal card: somebody comes with this Topple. `alone` = a strip of its own, where the goal card is folded away (a phone with many shelves).
 *  Not in the last loop: with seven shelves a phone has no room for it, and the goal sheet says it. */
export function WatchLine({ alone }: { alone?: boolean }) {
  const w = watching.value;
  if (!w || (alone && w.until === 'house')) return null;
  return <p class={`goal-cat${alone ? ' goal-cat-alone' : ''}`} data-testid="goal-cat"><Shadow cat={w.cat} size={34} /><span>{t(`watch.${w.until}`, wordsFor(w.cat))}</span></p>;
}

/** After a house: "Noodle: 3 houses to go". */
export function NextCatLine() {
  const text = useComputed(() => {
    frame.value;
    const next = nextCat();
    if (!next) return '';
    const { cat, counter, at, left } = next;
    const who = { cat: name(cat) };
    if (counter === 'H') return `${cat}|${t(left === 1 ? 'nextCat.house' : 'nextCat.houses', { ...who, n: left })}`;
    if (counter === 'M') return `${cat}|${t('nextCat.light', { ...who, n: left })}`;
    return `${cat}|${t('nextCat.run', { ...who, run: t(counter === 'V' ? 'run.district' : 'run.litter', { n: at }) })}`;
  });
  if (!text.value) return null;
  const [cat, line] = text.value.split('|') as [CatId, string];
  return <p class="end-cat" data-testid="next-cat"><Shadow cat={cat} size={44} /><span><small>{t('nextCat')}</small><b>{line}</b></span></p>;
}

// ---------------------------------------------------------------- when the card opens
/** Nothing else wants to be looked at: no Topple, no fall, no dialog, no report of an absence. */
const calmNow = live(() => tab.value === 'house' && shown.value === 0 && progress.value === null && !quiet.value && !falling.value && !sheet.value && dialogs.value === 0 && !session().report);

function Arrival() {
  const on = useSignal<CatId | ''>('');
  const cat = newcomer.value;
  const free = calmNow.value;
  useEffect(() => {
    if (!cat || !free || on.peek() === cat) return;
    const timer = setTimeout(() => { on.value = cat; }, house.peek() ? 200 : 900); // the report of a house is seen first
    return () => clearTimeout(timer);
  }, [cat, free]);
  return cat && on.value === cat ? <Card key={cat} cat={cat} /> : null;
}
fillSlot('overlay', Arrival);

// ---------------------------------------------------------------- the card
const EARLY = 350; // ms: a finger that was still pushing or buying must not choose a job

function Card({ cat }: { cat: CatId }) {
  const box = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const born = useMemo(() => performance.now(), []);
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const dialog = box.current!;
    // in a test game the admin panel has to stay in reach, and that is outside
    if (session().slot === 'admin') dialog.show(); else dialog.showModal();
    dialogs.value++;
    return () => { dialogs.value--; dialog.close(); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  const words = wordsFor(cat);
  const loop = useComputed(() => { const v = house.value; return v ? `${v.spec.seed} ${v.loop} ${v.cats.length}` : ''; });
  const { jobs, bare } = useMemo(() => firstJobs(cat), [loop.value]); // the buttons stay as they are while somebody reads them
  const keep = () => { if (field.current) rename(cat, field.current.value); };
  const leave = () => { keep(); act({ type: 'meetCats', cats: [cat] }); };
  const take = (j: Job) => { if (act({ type: 'place', hh: 0, cat, pos: j.pos, posture: j.posture }).ok) { byHand(); leave(); } };
  const tapped = (then: () => void) => () => { if (performance.now() - born >= EARLY) then(); };
  const best = goodAt(cat);
  const seat = useComputed(() => { // from the second house on the cats seat themselves, maybe while this is read
    const v = house.value;
    const c = v?.cats.find((x) => x.cat === cat);
    return v && c ? t('job.at', { posture: t(c.posture), shelf: shelfName(v.shelves[c.pos]!.goods) }) : '';
  });
  const [first, second] = t(`who.${cat}`).split('|');
  return (
    <dialog ref={box} class="sheet arrival" data-testid="arrival" aria-label={t('arrive.label', { cat: name(cat) })}
      onCancel={(e) => { e.preventDefault(); leave(); }} onKeyDown={(e) => { if (e.key === 'Escape' && !box.current?.matches(':modal')) leave(); }}>
      <div class="sheet-body arrival-body">
        <div class="arrival-pic"><CatPic cat={cat} posture={best ?? 'stare'} size={168} /></div>
        <div class="arrival-who">
          <p class="arrival-kicker" tabIndex={-1} autofocus>{t('arrive.kicker')}</p>
          <label class="arrival-name">
            <span class="sr">{t('name.label')}</span>
            <input ref={field} class="story" defaultValue={name(cat)} maxLength={NAME_MAX} placeholder={entry(cat).name} autocomplete="off" spellcheck={false} enterkeyhint="done"
              onBlur={keep} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} data-testid="arrival-name" />
            <Pencil />
          </label>
          <p class="note">{t('name.note')}</p>
          <p class="story">{first}</p>
          <p class="story">{second}</p>
        </div>
        <p class="arrival-good" data-testid="arrival-good">
          {best && <Icon id={best} size={22} />}
          <span><b>{t('arrive.good')} {best ? t(best) : t(`good.${cat}`)}.</b> {best && t(`good.${best}`, words)} <span class="muted">{rule(cat)}</span></span>
        </p>
        {seat.value && <p class="note" data-testid="arrival-seat">{t('arrive.sits', { ...words, job: seat.value })}</p>}
        {jobs.length > 0 ? (
          <section class="arrival-jobs" data-testid="arrival-jobs">
            <h2>{t('arrive.job', words)}</h2>
            <div>{jobs.map((j) => (
              <button key={j.posture} class="btn" onClick={tapped(() => take(j))} data-testid={`job-${j.posture}`}>
                <Icon id={j.posture} size={24} /><span><b>{t('job.at', { posture: t(j.posture), shelf: shelfName(j.goods) })}</b><small class={`num${j.posture !== 'nap' && j.income < 0.995 ? ' slow' : ''}`}>{effect(j)}</small></span>
              </button>
            ))}</div>
            <p class="note">{bare && t('arrive.bare', { n: BARE_ITEMS })} {t('arrive.laterNote')}</p>
            <button class="btn btn-bare btn-wide" onClick={tapped(leave)} data-testid="arrival-close">{t('arrive.later')}</button>
          </section>
        ) : <button class="btn btn-main btn-wide" onClick={tapped(leave)} data-testid="arrival-close">{t('arrive.hello', words)}</button>}
      </div>
      <Toasts />
    </dialog>
  );
}
function effect(j: Job): string {
  if (j.posture === 'nap') return Math.abs(j.income - 1) > 0.05 ? t('job.napPush', { push: fmtGain(j.income), x: fmtMul(j.charge) }) : t('job.nap', { x: fmtMul(j.charge) });
  if (j.posture === 'knead' && j.grown > j.income * 1.005) return t('job.knead', { now: fmtGain(j.income), x: fmtGain(j.grown) });
  return j.beside ? t('job.beside', { cat: name(j.beside), x: fmtGain(j.income) }) : t('job.push', { x: fmtGain(j.income) });
}

// ---------------------------------------------------------------- another name, later
const Pencil = () => <svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19l1-4L16.5 4.5l3 3L9 18Z" /><path d="m14.5 6.5 3 3" /></svg>;

/** The name of a cat with a small pencil, in place of the plain name. */
export function CatName({ cat }: { cat: CatId }) {
  const open = useSignal(false);
  const field = useRef<HTMLInputElement>(null);
  const pencil = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open.value) field.current?.select(); }, [open.value]);
  if (!game().s.cats[cat]) return <b class="story">{name(cat)}</b>;
  if (!open.value) {
    return (
      <span class="cat-name"><b class="story">{name(cat)}</b>
        <button ref={pencil} class="btn btn-bare" aria-label={t('name.change', { cat: name(cat) })} onClick={() => { open.value = true; }} data-testid={`rename-${cat}`}><Pencil /></button></span>
    );
  }
  const done = (keep: boolean) => { if (!open.peek()) return; if (keep) rename(cat, field.current!.value); open.value = false; };
  return (
    <span class="cat-name cat-name-open">
      <input ref={field} class="story" aria-label={t('name.label')} defaultValue={name(cat)} maxLength={NAME_MAX} placeholder={entry(cat).name} autocomplete="off" spellcheck={false} enterkeyhint="done"
        onBlur={() => done(true)} onKeyDown={(e) => {
          if (e.key === 'Enter') done(true);
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } // the sheet around it stays open
        }} data-testid="rename-field" />
      <button class="btn btn-bare" aria-label={t('name.save')} onClick={() => done(true)}><Icon id="check" /></button>
    </span>
  );
}
