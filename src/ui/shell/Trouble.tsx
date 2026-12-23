// What stands in place of the game when it cannot run, and the notice when it runs but cannot be saved.
import { useComputed, useSignal } from '@preact/signals';
import { download } from '../../app/browser.ts';
import { t } from '../../text/index.ts';
import { frame, playState, saveProblem, session } from '../bridge.ts';
import { toast } from '../toasts.ts';
import { Icon } from './Icon.tsx';
import { Copies, ResetBox } from './Settings.tsx';

/** null while the game is fine */
export function Trouble() {
  if (playState.value === 'elsewhere') {
    return (
      <main class="trouble panel">
        <h1>{t('trouble.elsewhere')}</h1>
        <p>{t('trouble.elsewhereText')}</p>
        <button class="btn btn-main" onClick={() => void session().takeOver()}>{t('trouble.here')}</button>
      </main>
    );
  }
  return <Damaged />;
}

function Damaged() {
  const open = useSignal<'' | 'copies' | 'reset'>('');
  const why = saveProblem.value ?? 'crashed';
  const keep = () => {
    const file = session().exportStored();
    if (file) download(file);
    else toast({ kind: 'alert', text: t('trouble.nothing') });
  };
  return (
    <main class="trouble panel" data-testid="trouble">
      <h1>{t(why === 'newer' ? 'trouble.newer' : 'trouble.title')}</h1>
      <p>{t(`problem.${why}`)}</p>
      <p>{t('trouble.safe')}</p>
      <div class="btn-row">
        <button class="btn btn-main" onClick={() => location.reload()}>{t('trouble.reload')}</button>
        {why !== 'newer' && <button class="btn" onClick={() => session().reopen()}>{t('trouble.reopen')}</button>}
        <button class="btn" onClick={keep}><Icon id="box" />{t('trouble.keep')}</button>
        <button class="btn" aria-expanded={open.value === 'copies'} onClick={() => { open.value = open.value === 'copies' ? '' : 'copies'; }}>{t('save.copies')}</button>
        <button class="btn btn-risk" aria-expanded={open.value === 'reset'} onClick={() => { open.value = open.value === 'reset' ? '' : 'reset'; }}>{t('save.reset')}</button>
      </div>
      {open.value === 'copies' && <Copies done={() => { open.value = ''; }} />}
      {open.value === 'reset' && <ResetBox done={() => { open.value = ''; }} />}
      {session().detail && <details><summary>{t('trouble.detail')}</summary><pre>{session().detail}</pre></details>}
    </main>
  );
}

/** One line under the head while the game goes on but nothing is kept, and one-time news about the save. */
export function SaveNotice() {
  const notice = useComputed(() => {
    frame.value;
    const n = session().notice;
    if (!n) return '';
    return n.kind === 'restored' ? t('notice.restored', { date: new Date(n.at).toLocaleString() })
      : n.kind === 'clock' ? t('notice.clock') : n.kind === 'repaired' ? t('notice.repaired', { count: n.count }) : t('notice.lost');
  });
  if (!saveProblem.value && !notice.value) return null;
  return (
    <div class="notice" role="alert">
      <Icon id="box" />
      <span>{saveProblem.value ? t(`problem.${saveProblem.value}`) : notice}</span>
      {saveProblem.value
        ? <button class="btn" onClick={() => download(session().exportFile())}>{t('save.export')}</button>
        : <button class="btn" onClick={() => { session().notice = null; }}>{t('ok')}</button>}
    </div>
  );
}
