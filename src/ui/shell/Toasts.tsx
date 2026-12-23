import { t } from '../../text/index.ts';
import { closeToast, toasts } from '../toasts.ts';
import { Icon, type IconId } from './Icon.tsx';

const ICONS: Record<string, IconId> = { refused: 'close', news: 'plus', good: 'check', alert: 'bolt' };

/** The list is always in the page, so screen readers notice what is added to it. */
export function Toasts() {
  return (
    <ol class="toasts" aria-live="polite" aria-label={t('messages')}>
      {toasts.value.map((x) => (
        <li key={x.id} class={`toast toast-${x.kind}`}>
          <Icon id={ICONS[x.kind]!} />
          <span>{x.title && <b class="story">{x.title}</b>}{x.text}</span>
          <button aria-label={t('close')} onClick={() => closeToast(x.id)}><Icon id="close" size={16} /></button>
        </li>
      ))}
    </ol>
  );
}
