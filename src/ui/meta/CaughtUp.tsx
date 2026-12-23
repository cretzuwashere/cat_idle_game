// After an update of the game: what it has put behind the player is his while loading. One quiet line says so, once.
import { signal, useComputed } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { Game } from '../../engine/index.ts';
import { name, rule, t } from '../../text/index.ts';
import { frame, game } from '../bridge.ts';
import { Icon } from '../shell/Icon.tsx';
import { Sheet } from '../shell/Sheet.tsx';

/** the game whose line has been read, or was in the report after an absence */
const told = signal<Game | null>(null);
const open = signal(false);
/** What has a name: the first hints of the house screen have none. */
const useThings = (): string[] => useComputed(() => { frame.value; return game().caughtUp.filter((id) => name(id) !== id).join(); }).value.split(',').filter(Boolean);
const line = (n: number): string => t(n === 1 ? 'caught.one' : 'caught.line', { n });

const Things = ({ ids }: { ids: string[] }) => (
  <>
    <p class="note">{t('caught.why')}</p>
    <ul class="end-news">{ids.map((id) => <li key={id}><span><b class="story">{name(id)}</b> {rule(id) !== id && rule(id)}</span></li>)}</ul>
  </>
);

/** On the House tab, above everything else that is new. */
export function CaughtUpLine() {
  const ids = useThings();
  if (!ids.length || told.value === game()) return null;
  return (
    <div class="caught" data-testid="caught-up">
      <button class="btn" onClick={() => { open.value = true; }}><Icon id="card" size={18} />{line(ids.length)}</button>
      <button class="btn btn-bare" aria-label={t('close')} onClick={() => { told.value = game(); }}><Icon id="close" size={18} /></button>
    </div>
  );
}
export function CaughtUpSheet() {
  const ids = useThings();
  if (!open.value || !ids.length) return null;
  return <Sheet title={t('caught.title')} onClose={() => { open.value = false; told.value = game(); }} testid="caught-list"><Things ids={ids} /></Sheet>;
}
/** In the report after an absence: there it needs no second line on the House tab. */
export function CaughtUpReport() {
  const ids = useThings();
  useEffect(() => { if (ids.length) told.value = game(); }, [ids.length]);
  if (!ids.length) return null;
  return <details class="caught-report" data-testid="caught-up"><summary>{line(ids.length)}</summary><Things ids={ids} /></details>;
}
