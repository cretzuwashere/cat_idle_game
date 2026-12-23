// Small pieces the outer screens share.
import { useSignal, type Signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Action } from '../../engine/index.ts';
import { Emblem, Icon as Pic, type IconName } from '../../art/index.tsx';
import { entry, name, rule, t, WORDS } from '../../text/index.ts';
import { ruleAt } from '../../text/content.ts';
import { Icon, type IconId } from '../shell/Icon.tsx';
import { toast } from '../toasts.ts';
import { go, isNew, look } from './read.ts';

/** Why not, in words that fit outside a house. */
export const whyText = (why: string): string => t(`no.${why}` in WORDS ? `no.${why}` : `why.${why}`);

export { Emblem, Pic };
const DRAWN = /^(tr|mi|cu|law|by|st|cp)_/;

/** The marker of something that was not here before. It goes when the place is left. */
export function New({ id }: { id: string }) {
  return isNew(id) ? <span class="new-dot"><span class="sr">{t('isNew')}</span></span> : null;
}
/** A place with these things was visited: their markers go when it closes. */
export function useLook(ids: string[]) {
  useEffect(() => () => look(ids), [ids.join()]);
}

export const Stars = ({ n, of = 3 }: { n: number; of?: number }) => (
  <span class="stars" role="img" aria-label={t('done.starsOf', { n })}><i aria-hidden="true">{'★'.repeat(n)}</i><i aria-hidden="true" class="off">{'☆'.repeat(Math.max(0, of - n))}</i></span>
);
export const Pips = ({ n }: { n: number }) => <span class="pips" role="img" aria-label={t('pips', { n })}>{Array.from({ length: Math.max(n, 5) }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>;

export function Bar({ have, need, label }: { have: number; need: number; label?: string }) {
  const part = need > 0 ? Math.min(1, have / need) : 0;
  return <span class="meter bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={need} aria-valuenow={Math.min(need, Math.floor(have * 10) / 10)}><i style={`transform:scaleX(${part.toFixed(3)})`} /></span>;
}
/** Done or not, one bead each: better than a bar for up to a dozen things. */
export const Beads = ({ done, need, label }: { done: number; need: number; label: string }) => (
  <span class="beads" role="img" aria-label={`${label}: ${t('ofAll', { n: done, all: need })}`}>{Array.from({ length: need }, (_, i) => <i key={i} class={i < done ? 'on' : ''} />)}</span>
);

interface DoProps { a: Action | (() => void); why?: string | null; reason?: string; main?: boolean; wide?: boolean; risk?: boolean; label?: string; testid?: string; onDone?: () => void; children: ComponentChildren }
/** A button that changes the game. Not possible now: it stays, says why, and answers. */
export function Do({ a, why = null, reason, main, wide, risk, label, testid, onDone, children }: DoProps) {
  const press = () => {
    if (why) { toast({ kind: 'refused', text: reason ?? whyText(why), key: 'refused' }); return; }
    if (typeof a === 'function') { a(); onDone?.(); } else if (go(a).ok) onDone?.();
  };
  return (
    <button class={`btn${main && !why ? ' btn-main' : ''}${wide ? ' btn-wide' : ''}${risk ? ' btn-risk' : ''}`} aria-disabled={!!why} aria-label={label} data-testid={testid} onClick={press}>
      {children}
    </button>
  );
}

/** Asks once more, on the same spot. */
export function Sure({ children, ask, yes, onYes, why, reason }: { children: ComponentChildren; ask: string; yes: string; onYes: () => void; why?: string | null; reason?: string }) {
  const open = useSignal(false);
  if (!open.value) return <Do a={() => { open.value = true; }} why={why ?? null} {...(reason ? { reason } : {})}>{children}</Do>;
  return (
    <div class="ask" role="group" aria-label={ask}>
      <p>{ask}</p>
      <div class="btn-row"><button class="btn btn-risk" onClick={() => { open.value = false; onYes(); }}>{yes}</button><button class="btn" onClick={() => { open.value = false; }}>{t('back')}</button></div>
    </div>
  );
}

export function Section({ title, note, id, end, children, testid }: { title: ComponentChildren; note?: ComponentChildren; id?: string; end?: ComponentChildren; children: ComponentChildren; testid?: string }) {
  return (
    <section class={`panel meta-panel${id ? ` panel-${id}` : ''}`} data-testid={testid}>
      <header class="meta-head"><h2>{title}</h2>{end}</header>
      {note && <p class="note">{note}</p>}
      {children}
    </section>
  );
}
/** Closed until somebody wants to know. */
export function Fold({ title, count, open, children, testid }: { title: ComponentChildren; count?: ComponentChildren; open?: boolean; children: () => ComponentChildren; testid?: string }) {
  const on = useSignal(!!open);
  return (
    <section class="fold" data-testid={testid}>
      <button class="fold-head" aria-expanded={on.value} onClick={() => { on.value = !on.value; }}><b class="story">{title}</b>{count !== undefined && <span class="muted num">{count}</span>}<Icon id={on.value ? 'up' : 'down'} /></button>
      {on.value && <div class="fold-body">{children()}</div>}
    </section>
  );
}

/** Name and sentence of any piece of content, with its emblem if it has one. */
export function Thing({ id, pace, hint, end, children }: { id: string; pace?: number; hint?: boolean; end?: ComponentChildren; children?: ComponentChildren }) {
  const e = entry(id);
  return (
    <div class="thing">
      {DRAWN.test(id) && <span class="thing-pic"><Emblem id={id} size={36} /></span>}
      <div class="thing-text"><b class="story">{e.name}</b> <New id={id} /><p>{pace ? ruleAt(id, pace) : rule(id)}</p>{hint && e.hint && <p class="rule-hint-2">{t('hintLine', { hint: e.hint })}</p>}{children}</div>
      {end}
    </div>
  );
}
export const Tag = ({ id }: { id: string }) => <span class="trait-tag">{DRAWN.test(id) && <Emblem id={id} size={22} />}{name(id)}</span>;

export interface Part { id: string; label: string; icon?: IconId; count?: number; news?: boolean }
/** Places inside a tab. One place = no bar. */
export function Parts({ parts, at, label }: { parts: Part[]; at: Signal<string>; label: string }) {
  if (parts.length < 2) return null;
  return (
    <nav class="parts" aria-label={label}>
      {parts.map((p) => (
        <button key={p.id} aria-current={at.value === p.id ? 'page' : undefined} onClick={() => { at.value = p.id; }} data-testid={`part-${p.id}`}>
          {p.icon && <Icon id={p.icon} size={18} />}<span>{p.label}</span>
          {p.count ? <b class="badge">{p.count}<span class="sr"> {t('waiting')}</span></b> : p.news ? <span class="new-dot"><span class="sr">{t('isNew')}</span></span> : null}
        </button>
      ))}
    </nav>
  );
}

/** Choose up to `max` of a few cards. */
export function Pick<T extends string>({ from, at, max, legend, why, small }: { from: readonly T[]; at: Signal<T[]>; max: number; legend: string; why?: (list: T[]) => string | null; small?: boolean }) {
  const flip = (id: T) => {
    const now = at.value;
    const next = now.includes(id) ? now.filter((x) => x !== id) : max === 1 ? [id] : [...now, id];
    if (next.length > max) { toast({ kind: 'refused', text: t('pick.full', { n: max }), key: 'refused' }); return; }
    const no = next.length > now.length && why?.(next);
    if (no) { toast({ kind: 'refused', text: whyText(no), key: 'refused' }); return; }
    at.value = next;
  };
  return (
    <fieldset class={`pick${small ? ' pick-small' : ''}`}><legend>{legend} <span class="chip num">{t('ofAll', { n: at.value.length, all: Math.min(max, from.length) })}</span></legend>
      {from.map((id) => (
        <button key={id} class="pick-card" aria-pressed={at.value.includes(id)} onClick={() => flip(id)} data-testid={`pick-${id}`}>
          {DRAWN.test(id) ? <Emblem id={id} size={small ? 28 : 36} /> : <span class="pick-mark"><Icon id={at.value.includes(id) ? 'check' : 'plus'} size={18} /></span>}
          <span><b class="story">{name(id)}</b>{!small && <small>{rule(id)}</small>}</span>
        </button>
      ))}
    </fieldset>
  );
}

export type { IconName };
