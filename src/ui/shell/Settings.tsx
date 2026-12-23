// Sound, motion, numbers, and everything about the save. The save functions themselves belong to src/app/session.ts.
import { signal, useComputed, useSignal } from '@preact/signals';
import { useMemo } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { download } from '../../app/browser.ts';
import type { Copy, Summary } from '../../app/session.ts';
import { fmtTime } from '../../format.ts';
import { t } from '../../text/index.ts';
import { frame, session } from '../bridge.ts';
import { change, settings, type Settings as Prefs } from '../settings.ts';
import { toast } from '../toasts.ts';
import { Icon } from './Icon.tsx';
import { Sheet } from './Sheet.tsx';
import { Slot } from './Slot.tsx';

export const settingsOpen = signal(false);

export function Settings() {
  if (!settingsOpen.value) return null;
  const s = settings.value;
  return (
    <Sheet title={t('settings')} onClose={() => { settingsOpen.value = false; }} testid="settings">
      <Row label={t('set.sound')}><Switch label={t('set.sound')} on={s.sound} onChange={(sound) => change({ sound })} /></Row>
      <Row label={t('set.room')}><Switch label={t('set.room')} on={s.room && s.sound} onChange={(room) => change(room ? { room, sound: true } : { room })} /></Row>
      <Row label={t('set.volume')}>
        <input type="range" min="0" max="100" step="5" aria-label={t('set.volume')} value={Math.round(s.volume * 100)} disabled={!s.sound}
          onInput={(e) => change({ volume: Number(e.currentTarget.value) / 100 })} />
      </Row>
      <Row label={t('set.motion')} note={t('set.motionNote')}>
        <Choice label={t('set.motion')} value={s.motion} options={['system', 'reduced', 'full']} text={(x) => t(`motion.${x}`)}
          onChange={(motion) => change({ motion: motion as Prefs['motion'] })} />
      </Row>
      <Row label={t('set.notation')}>
        <Choice label={t('set.notation')} value={s.notation} options={['short', 'scientific', 'engineering']} text={(x) => t(`notation.${x}`)}
          onChange={(notation) => change({ notation: notation as Prefs['notation'] })} />
      </Row>
      <Row label={t('set.hints')}><button class="btn" onClick={() => { change({ hints: [] }); toast({ kind: 'good', text: t('set.hintsDone') }); }}>{t('set.hintsAgain')}</button></Row>
      <SaveBox />
      <Slot name="settings" />
    </Sheet>
  );
}

const Row = ({ label, note, children }: { label: string; note?: string; children: ComponentChildren }) => (
  <div class="row"><div><span>{label}</span>{note && <p>{note}</p>}</div><div class="row-end">{children}</div></div>
);

export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return <button class="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

interface ChoiceProps { label: string; value: string; options: string[]; text: (x: string) => string; onChange: (x: string) => void }
export function Choice({ label, value, options, text, onChange }: ChoiceProps) {
  return (
    <div class="seg" role="group" aria-label={label}>
      {options.map((x) => <button key={x} aria-pressed={x === value} onClick={() => onChange(x)}>{text(x)}</button>)}
    </div>
  );
}

// ---------------------------------------------------------------- the save
type Step = 'idle' | 'export' | 'import' | 'reset' | 'copies';

export const summaryText = (s: Summary): string =>
  t('save.summary', { houses: s.houses, address: s.address, time: fmtTime(s.tOnline), date: new Date(s.at).toLocaleString() });

function SaveBox() {
  const step = useSignal<Step>('idle');
  const saved = useComputed(() => {
    frame.value;
    const { savedAt } = session();
    return savedAt === null ? t('save.notYet') : t('save.last', { time: fmtTime(Math.max(0, Math.floor((Date.now() - savedAt) / 5000) * 5)) });
  });
  const pick = (x: Step) => { step.value = step.value === x ? 'idle' : x; };
  return (
    <section class="save-box" aria-label={t('save')}>
      <h2>{t('save')}</h2>
      <p class="muted num">{saved}</p>
      <div class="btn-row">
        <button class="btn" onClick={() => { if (session().save()) toast({ kind: 'good', text: t('save.done') }); }}>{t('save.now')}</button>
        {(['export', 'import', 'copies', 'reset'] as const).map((x) => (
          <button key={x} class={`btn${x === 'reset' ? ' btn-risk' : ''}`} aria-expanded={step.value === x} onClick={() => pick(x)}>{t(`save.${x}`)}</button>
        ))}
      </div>
      {step.value === 'export' && <ExportBox />}
      {step.value === 'import' && <ImportBox done={() => { step.value = 'idle'; }} />}
      {step.value === 'copies' && <Copies done={() => { step.value = 'idle'; }} />}
      {step.value === 'reset' && <ResetBox done={() => { step.value = 'idle'; }} />}
    </section>
  );
}

/** The text is frozen when the box opens, so it does not change under the cursor. */
function ExportBox() {
  const file = useMemo(() => session().exportFile(), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(file.text); toast({ kind: 'good', text: t('save.copied') }); } catch { toast({ kind: 'alert', text: t('save.copyFailed') }); }
  };
  return (
    <div class="save-step">
      <p>{t('save.exportNote')}</p>
      <textarea readOnly aria-label={t('save.text')} value={file.text} onFocus={(e) => e.currentTarget.select()} />
      <div class="btn-row">
        <button class="btn btn-main" onClick={() => download(file)}>{t('save.file')}</button>
        <button class="btn" onClick={() => void copy()}>{t('save.copy')}</button>
      </div>
    </div>
  );
}

type Offer = Extract<ReturnType<ReturnType<typeof session>['openImport']>, { ok: true }>;

export function ImportBox({ done }: { done: () => void }) {
  const text = useSignal('');
  const problem = useSignal('');
  const offer = useSignal<Offer | null>(null);
  const read = (raw: string) => {
    text.value = raw;
    const r = raw.trim() ? session().openImport(raw) : null;
    offer.value = r?.ok ? r : null;
    problem.value = r && !r.ok ? t(`import.${r.why}`) : '';
  };
  return (
    <div class="save-step">
      <p>{t('save.importNote')}</p>
      <label class="btn file"><input type="file" accept=".txt,.save,text/plain" onChange={async (e) => { const f = e.currentTarget.files?.[0]; if (f) read(await f.text()); }} />{t('save.pickFile')}</label>
      <textarea aria-label={t('save.text')} value={text.value} placeholder={t('save.paste')} onInput={(e) => read(e.currentTarget.value)} />
      <p role="alert" class="chip-alert">{problem}</p>
      {offer.value && (
        <div class="ask">
          <p>{t('save.found')}<br /><b>{summaryText(offer.value.summary)}</b></p>
          <Drops list={offer.value.drops} />
          <Confirm label={t('save.useThis')} run={(o) => offer.value!.confirm(o)} done={done} />
        </div>
      )}
    </div>
  );
}

export function ResetBox({ done }: { done: () => void }) {
  const ask = useMemo(() => session().askReset(), []);
  return (
    <div class="save-step ask">
      <p>{t('save.resetNote')}<br /><b>{summaryText(ask.summary)}</b></p>
      <Drops list={ask.drops} />
      <Confirm label={t('save.resetYes')} risk run={(o) => ask.confirm(o)} done={() => { change({ hints: [] }); done(); }} />
    </div>
  );
}

/** Kept games that have to go for this step: said before the yes. */
const Drops = ({ list }: { list: Summary[] }) => (list.length ? <p class="chip-alert" data-testid="drops">{t('save.drops')} {list.map((s) => <b key={s.at}>{summaryText(s)}</b>)}</p> : null);

export function Copies({ done }: { done: () => void }) {
  const list = useSignal(session().copies());
  if (!list.value.length) return <p class="save-step">{t('save.noCopies')}</p>;
  return (
    <ul class="save-step" data-testid="copies">
      {list.value.map((c) => <CopyRow key={`${c.id} ${c.summary?.at}`} copy={c} done={done} changed={() => { list.value = session().copies(); }} />)}
    </ul>
  );
}

function CopyRow({ copy: c, done, changed }: { copy: Copy; done: () => void; changed: () => void }) {
  const ask = useSignal<'' | 'open' | 'forget'>('');
  const pick = (x: 'open' | 'forget') => { ask.value = ask.value === x ? '' : x; };
  return (
    <li class="copy">
      <div class="row">
        <div><span>{c.old ? t('copy.old') : t(`copy.${c.id}`)}</span><p class="num">{c.summary ? summaryText(c.summary) : t('copy.unreadable')}</p></div>
        <div class="row-end">
          {c.old && <button class="btn btn-risk" aria-expanded={ask.value === 'forget'} onClick={() => pick('forget')}>{t('save.forget')}</button>}
          <button class="btn" disabled={!c.summary} aria-expanded={ask.value === 'open'} onClick={() => pick('open')}>{t('save.open')}</button>
        </div>
      </div>
      {ask.value === 'open' && (
        <div class="ask">
          <p>{t('save.importNote')}</p>
          <Drops list={c.drops} />
          <Confirm label={t('save.useThis')} said={t('save.restored')} run={(o) => session().restore(c.id, o)} done={done} />
        </div>
      )}
      {ask.value === 'forget' && (
        <div class="ask">
          <p>{t('save.forgetNote')}</p>
          <Confirm label={t('save.forgetYes')} said={t('save.forgotten')} risk run={() => session().forget(c.id)} done={changed} />
        </div>
      )}
    </li>
  );
}

type Done = { ok: true } | { ok: false; why: string };
/** Second try without a way back only after the player has read that sentence, and only where that sentence is true. */
const HOPELESS = ['full', 'blocked'];
function Confirm({ label, said, risk, run, done }: { label: string; said?: string; risk?: boolean; run: (o?: { withoutCopy: true }) => Done; done: () => void }) {
  const stuck = useSignal('');
  const go = (o?: { withoutCopy: true }) => {
    const r = run(o);
    if (r.ok) { toast({ kind: 'good', text: said ?? t('save.changed') }); done(); } else stuck.value = r.why;
  };
  return (
    <>
      {stuck.value && <p role="alert" class="chip-alert">{t(`problem.${stuck.value}`)} {HOPELESS.includes(stuck.value) && t('save.noWayBack')}</p>}
      <button class={`btn ${risk ? 'btn-risk' : 'btn-main'}`} onClick={() => go(HOPELESS.includes(stuck.value) ? { withoutCopy: true } : undefined)}>
        <Icon id="check" />{label}
      </button>
    </>
  );
}
