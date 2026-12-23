// Says that a lazy part of the game did not arrive, and offers the one thing that helps after a new version: a reload.
import { useSignal } from '@preact/signals';
import { missing } from '../../chunk.ts';
import { t } from '../../text/index.ts';
import { saveProblem, session } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';

/** Reloads only when the game is saved and the page can be had, or there would be less than before. */
async function reload(): Promise<string> {
  if (!session().save()) return t(`problem.${saveProblem.peek() ?? 'blocked'}`);
  try {
    if (!(await fetch(location.href, { method: 'HEAD', cache: 'no-store' })).ok) return t('missing.offline');
  } catch { return t('missing.offline'); }
  location.reload();
  return '';
}

/** In the page above the tab bar; `inside` = as a line of a dialog, which would cover it. */
export function Missing({ inside = false }: { inside?: boolean }) {
  const why = useSignal('');
  if (!missing.value) return null;
  return (
    <div class={`notice not-here${inside ? ' not-here-inside' : ''}`} role="status" data-testid="missing">
      <Icon id="bolt" />
      <span>{why.value || t('missing.text')}</span>
      <div class="btn-row">
        <button class="btn" onClick={async () => { why.value = await reload(); }} data-testid="missing-reload">{t('missing.reload')}</button>
        <button class="btn btn-bare" onClick={() => { missing.value = false; }}>{t('missing.later')}</button>
      </div>
    </div>
  );
}
