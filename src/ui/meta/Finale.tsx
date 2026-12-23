// The Last Push: every cat once, then you. Then the Moon is on the table, and the street goes on for ever.
import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { CatId } from '../../engine/index.ts';
import { Moon, MoonFall, useMoonFall } from '../../art/index.tsx';
import { fmt, fmtTime } from '../../format.ts';
import { name, t } from '../../text/index.ts';
import { game, onGame, session } from '../bridge.ts';
import { goTo } from '../registry.ts';
import { Icon } from '../shell/Icon.tsx';
import { Missing } from './Missing.tsx';
import { go, useView } from './read.ts';

/** The Moon has been pushed by everybody; the picture still needs a moment. */
const at = signal<'no' | 'falling' | 'done'>('no');
/** from the Book: seen before, so it may be closed at any time */
const again = signal(false);
export const replay = (): void => { again.value = true; at.value = 'falling'; };

const ALL = 15;
const FILM = 14_000; // ms: the picture needs 9.3 s and then says so itself; this is for the day it does not
const PLAIN = 4000; // ms the plain Moon falls, and the longest wait for the picture

/** The fall is owed until the player has closed the ending: a reload in the middle shows it again. */
const key = () => `cat_idle_game:${session().slot === 'admin' ? 'admin:' : ''}ending`;
const owe = (yes: boolean) => { try { if (yes) localStorage.setItem(key(), '1'); else localStorage.removeItem(key()); } catch { /* blocked storage: it can be seen again in the Book */ } };
const owed = () => { try { return localStorage.getItem(key()) === '1' && game().s.finished > 0; } catch { return false; } };

export function Finale() {
  useEffect(() => {
    if (at.peek() === 'no' && owed()) at.value = 'falling';
    return onGame((e) => { if (e.type === 'moonFalls') { owe(true); at.value = 'falling'; } });
  }, []);
  const v = useView(() => {
    const { s } = game();
    return { push: s.lastPush, cats: (Object.keys(s.cats) as CatId[]).sort((a, b) => (s.seen[a] ?? 0) - (s.seen[b] ?? 0)), t: s.t, houses: s.counters.H ?? 0, topples: s.tally.topples ?? 0, items: s.tally.items ?? 0 };
  });
  if (v.push < 0 && at.value === 'no') return null;
  return <Stage v={v} />;
}
interface View { push: number; cats: CatId[]; t: number; houses: number; topples: number; items: number }
function Stage({ v }: { v: View }) {
  const box = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const film = !!useMoonFall();
  const plain = useRef(false); // the plain Moon has fallen: a picture that comes later stays away
  const now = at.value;
  useLayoutEffect(() => { box.current?.showModal(); return () => box.current?.close(); }, []);
  useEffect(() => { button.current?.focus(); }, [now]);
  // The way out never depends on the picture.
  useEffect(() => {
    if (now !== 'falling') return;
    const wait = setTimeout(() => { plain.current = !film; at.value = 'done'; }, film ? FILM : PLAIN);
    return () => clearTimeout(wait);
  }, [now, film]);
  const down = now !== 'no';
  const next = v.cats[v.push];
  const end = () => {
    const seen = again.value;
    again.value = false;
    at.value = 'no';
    if (seen) return;
    owe(false);
    goTo('street');
    scrollTo({ top: 0 });
  };
  const label = t(down ? 'finale.falls' : 'finale.top');
  return (
    <dialog ref={box} class="finale" aria-label={t('house.finale')} data-testid="finale" onCancel={(e) => { e.preventDefault(); if (again.value) end(); }} onClose={() => { if (box.current?.isConnected) box.current.showModal(); /* a second Escape closes in spite of the first line */ }}>
      <div class="finale-pic">{film && !plain.current
        ? <MoonFall pushes={down ? ALL : Math.min(v.push, ALL - 1)} cats={v.cats} onDone={() => { at.value = 'done'; }} label={label} />
        : <div class={`finale-plain${down ? ' down' : ''}`} data-testid="finale-plain"><Moon size={150} face={down ? 'oops' : 'worried'} label={label} /></div>}</div>
      <div class="finale-text">
        {now === 'no' && (
          <>
            <p class="story finale-line" aria-live="polite">{v.push === 0 ? t('finale.start') : next ? t('finale.pushed', { cat: name(v.cats[v.push - 1]!), line: t(`finale.line.${(v.push - 1) % 6}`) }) : t('finale.you')}</p>
            <button ref={button} class="btn btn-main btn-wide finale-push" onClick={() => go({ type: 'pushMoon' })} data-testid="push-moon"><Icon id="paw" />{next ? t('finale.cat', { cat: name(next) }) : t('push')}</button>
            <p class="muted num">{t('ofAll', { n: v.push, all: v.cats.length })}</p>
          </>
        )}
        {now === 'no' && <Missing inside />}
        {now === 'falling' && <p class="story finale-line" aria-live="polite">{t('finale.falling')}</p>}
        {now === 'falling' && again.value && <button class="btn" onClick={end}>{t('close')}</button>}
        {now === 'done' && (
          <>
            <h2 class="story">{t('finale.title')}</h2>
            <p class="story finale-line">{t('finale.end')}</p>
            {!again.value && <dl class="facts"><div><dt>{t('done.time')}</dt><dd class="num">{fmtTime(v.t)}</dd></div><div><dt>{t('welcome.houses')}</dt><dd class="num">{fmt(v.houses)}</dd></div><div><dt>{t('topples')}</dt><dd class="num">{fmt(v.topples)}</dd></div><div><dt>{t('done.items')}</dt><dd class="num">{fmt(v.items)}</dd></div></dl>}
            <button ref={button} class="btn btn-main btn-wide" onClick={end} data-testid="finale-end">{t(again.value ? 'close' : 'finale.on')}</button>
          </>
        )}
      </div>
    </dialog>
  );
}
