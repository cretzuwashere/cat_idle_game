import { t } from '../../text/index.ts';
import { closeToast, message } from '../toasts.ts';
import { Icon, type IconId } from './Icon.tsx';

const ICONS: Record<string, IconId> = { refused: 'close', news: 'plus', good: 'check', alert: 'bolt' };

/** The list is always in the page, so screen readers notice what is added to it. Above the bottom bar, over the floor. */
export function Toasts() {
  const m = message.value;
  return (
    <ol class="toasts" aria-live="polite" aria-label={t('messages')}>
      {m && (
        <li key={m.id} class={`toast toast-${m.kind}`}>
          <Icon id={ICONS[m.kind]!} size={18} />
          <span>{m.title && <b class="story">{m.title}: </b>}{m.text}</span>
          <button aria-label={t('close')} onClick={() => closeToast(m.id)}><Icon id="close" size={16} /></button>
        </li>
      )}
    </ol>
  );
}
