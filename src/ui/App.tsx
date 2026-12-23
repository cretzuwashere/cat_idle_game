// The shell: what is always on screen, whatever tab is open.
import { useEffect } from 'preact/hooks';
import { name, t } from '../text/index.ts';
import { counter, house, live, onGame, playState, progress, shown } from './bridge.ts';
import { SceneBack } from './house/art.tsx';
import { wakeMoon } from './house/effects.ts';
import { Head } from './house/Head.tsx';
import { lastEnd } from './house/HouseDone.tsx';
import { HouseScreen } from './house/HouseScreen.tsx';
import { POSTURES } from './house/model.ts';
import './house/numbers.ts';
import { registerTab, tab, tabs } from './registry.ts';
import { change, settings } from './settings.ts';
import { Guard } from './shell/Guard.tsx';
import { Settings } from './shell/Settings.tsx';
import { Slot } from './shell/Slot.tsx';
import { Tabs, useOpenTabs } from './shell/Tabs.tsx';
import { Toasts } from './shell/Toasts.tsx';
import { SaveNotice, Trouble } from './shell/Trouble.tsx';
import { Counting, Welcome } from './shell/Welcome.tsx';
import { dropNews, tell as say, type Toast } from './toasts.ts';

registerTab({
  id: 'house', order: 10, label: 'tab.house', icon: 'house', shown: () => true, screen: HouseScreen,
  badge: () => (house.value?.draft ? '!' : null),
});

// The first silhouette. The Street screen replaces it by registering a tab with the same id.
if (!tabs.peek().some((x) => x.id === 'street')) {
  registerTab({ id: 'street', order: 20, label: 'tab.street', icon: 'street', shown: () => false, soon: () => (counter('T') >= 5 ? t('soonStreet') : null), screen: () => null });
}

const counting = live(() => progress.value !== null);

export function App() {
  useEffect(listen, []);
  const open = useOpenTabs();
  const state = playState.value;
  if (state === 'starting') return <div class="backdrop" />;
  if (state !== 'running') return <><SceneBack /><Trouble /><Toasts /></>;
  if (counting.value) return <><SceneBack /><Counting /></>;
  const here = open.value.split(' ').includes(tab.value) ? tab.value : 'house';
  const Screen = tabs.value.find((x) => x.id === here)!.screen;
  return (
    <>
      <SceneBack />
      <div class="app">
        <Head />
        <Tabs />
        <SaveNotice />
        <Guard key={here}><Screen /></Guard>
      </div>
      <Toasts />
      <Settings />
      <Welcome />
      <Slot name="overlay" />
    </>
  );
}

/** News of the game as messages. Many things may appear at one moment: one message for all of them. */
function listen(): () => void {
  /** The report of a finished house shows the same facts as rows: nothing floats over it. */
  const toast = (m: Toast) => { if (!lastEnd.peek() || tab.peek() !== 'house') say(m); };
  let news: string[] = [];
  let done: string[] = [];
  const praise = () => {
    toast({ kind: 'good', title: t('news.achievement'), text: done.map(name).join(', '), key: 'achievement' });
    done = [];
  };
  const tell = () => {
    const things = news.filter((id) => /^(sh|cat|sy)_/.test(id) && name(id) !== id).map(name);
    const habits = news.filter((id) => id.startsWith('hb_')).length;
    news = [];
    if (habits) things.push(t('news.habits', { n: habits }));
    if (things.length) toast({ kind: 'news', title: t('news.new'), text: things.join(', '), key: 'news' });
  };
  return onGame((e) => {
    if (e.type === 'seen') {
      if (!news.length) queueMicrotask(tell);
      news.push(e.id);
    } else if (e.type === 'houseEnd') {
      if (e.hh === 0) { lastEnd.value = e; if (tab.peek() === 'house') dropNews(); }
      else toast({ kind: 'good', text: t('news.sideDone') });
    } else if (e.type === 'houseStart') {
      if (e.hh === 0) lastEnd.value = null;
      if (e.hh === shown.peek()) { wakeMoon(); scrollTo({ top: 0 }); }
    } else if (e.type === 'topple') { // one line for a posture that opens with this Topple, once ever
      if (e.hh !== shown.peek()) return;
      const gates = house.peek()?.spec.gates ?? {};
      for (const p of POSTURES) {
        const id = `posture-${p}`;
        if (gates[p] !== e.loop + 1 || settings.peek().hints.includes(id)) continue;
        change({ hints: [...settings.peek().hints, id] });
        toast({ kind: 'news', text: t(`posture.${p}`), ms: 5000 });
      }
    } else if (e.type === 'level') {
      toast({ kind: 'good', title: name(e.cat), text: t('news.level', { n: e.level }) });
    } else if (e.type === 'achievement') {
      if (!done.length) queueMicrotask(praise);
      done.push(e.id);
    }
  });
}
