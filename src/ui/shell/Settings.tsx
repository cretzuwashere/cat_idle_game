// Sound, motion, numbers, and everything about the save. The save functions themselves belong to src/app/session.ts.
import { signal, useComputed, useSignal } from '@preact/signals';
import { useMemo } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { download } from '../../app/browser.ts';
import type { Summary } from '../../app/session.ts';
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
  const ahead = useComputed(() => { frame.value; return session().clockAhead > 60_000 ? t('save.clock', { time: fmtTime(session().clockAhead / 1000) }) : ''; });
  const pick = (x: Step) => { step.value = step.value === x ? 'idle' : x; };
  return (
    <section class="save-box" aria-label={t('save')}>
      <h2>{t('save')}</h2>
      <p class="muted num">{saved}</p>
      {ahead.value && <p class="chip-alert">{ahead}</p>}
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
      <Confirm label={t('save.resetYes')} risk run={(o) => ask.confirm(o)} done={() => { change({ hints: [] }); done(); }} />
    </div>
  );
}

export function Copies({ done }: { done: () => void }) {
  const list = useMemo(() => session().copies(), []);
  if (!list.length) return <p class="save-step">{t('save.noCopies')}</p>;
  return (
    <ul class="save-step">
      {list.map((c) => (
        <li key={c.id} class="row">
          <div><span>{t(`copy.${c.id}`)}</span><p class="num">{c.summary ? summaryText(c.summary) : t('copy.unreadable')}</p></div>
          <button class="btn" disabled={!c.summary} onClick={() => {
            const r = session().restore(c.id);
            toast(r.ok ? { kind: 'good', text: t('save.restored') } : { kind: 'alert', text: t(`problem.${r.why}`) });
            if (r.ok) done();
          }}>{t('save.open')}</button>
        </li>
      ))}
    </ul>
  );
}

type Done = { ok: true } | { ok: false; why: string };
/** Second try without a way back only after the player has read that sentence. */
function Confirm({ label, risk, run, done }: { label: string; risk?: boolean; run: (o?: { withoutCopy: true }) => Done; done: () => void }) {
  const stuck = useSignal('');
  const go = (o?: { withoutCopy: true }) => {
    const r = run(o);
    if (r.ok) { toast({ kind: 'good', text: t('save.changed') }); done(); } else stuck.value = r.why;
  };
  return (
    <>
      {stuck.value && <p role="alert" class="chip-alert">{t(`problem.${stuck.value}`)} {t('save.noWayBack')}</p>}
      <button class={`btn ${risk ? 'btn-risk' : 'btn-main'}`} onClick={() => go(stuck.value ? { withoutCopy: true } : undefined)}>
        <Icon id="check" />{label}
      </button>
    </>
  );
}
