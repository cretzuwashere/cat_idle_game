// Tabs appear with their system. One tab = no bar. The next system shows as a single silhouette.
import { useComputed } from '@preact/signals';
import { t } from '../../text/index.ts';
import { beat, frame, game } from '../bridge.ts';
import { goTo, NEWS, tab, tabs } from '../registry.ts';
import { toast } from '../toasts.ts';
import { Icon, type IconId } from './Icon.tsx';
import { useOnBody } from './onBody.ts';

/** ids of the open tabs, joined: changes only when a tab appears */
export function useOpenTabs() {
  return useComputed(() => { frame.value; return tabs.value.filter((x) => x.shown(game())).map((x) => x.id).join(' '); });
}

export function Tabs() {
  const open = useOpenTabs();
  const next = useComputed(() => {
    frame.value;
    for (const x of tabs.value) {
      const line = !x.shown(game()) && x.soon?.(game());
      if (line) return `${x.id}|${line}`;
    }
    return '';
  });
  const ids = open.value.split(' ');
  const none = ids.length < 2 && !next.value;
  useOnBody('has-tabs', !none);
  if (none) return null;
  const [, soon] = next.value.split('|');
  return (
    <nav class="tabs" aria-label={t('tabs')}>
      {ids.map((id) => <TabButton key={id} id={id} />)}
      {soon && (
        <button class="tab tab-soon" onClick={() => toast({ kind: 'news', text: soon, key: 'soon' })}>
          <Icon id="lock" size={22} /><span>{t('tabSoon')}</span>
        </button>
      )}
    </nav>
  );
}

function TabButton({ id }: { id: string }) {
  const def = tabs.value.find((x) => x.id === id)!;
  const badge = useComputed(() => { beat.value; return def.badge?.(game()) ?? null; });
  const Art = def.icon;
  return (
    <button class="tab" aria-current={tab.value === id ? 'page' : undefined} onClick={() => goTo(id)}>
      {typeof Art === 'string' ? <Icon id={Art as IconId} size={22} /> : <Art />}
      <span>{t(def.label)}</span>
      {badge.value === NEWS ? <span class="badge badge-dot"><span class="sr">{t('isNew')}</span></span> : badge.value !== null && <b class="badge">{badge}<span class="sr"> {t('waiting')}</span></b>}
    </button>
  );
}
