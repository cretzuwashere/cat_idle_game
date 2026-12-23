// Marks on the tabs: a number for things that wait, a dot for things that are new. Counted twice a second, read by the tab bar.
import { computed } from '@preact/signals';
import { DARES } from '../../content/index.ts';
import { isAway } from '../../engine/index.ts';
import { game } from '../bridge.ts';
import { NEWS } from '../registry.ts';
import { beat, isNew, views } from './read.ts';

const many = computed(() => {
  beat.value;
  const waits = views().pending().map((p) => p.what);
  const n = (...what: string[]) => waits.filter((w) => what.includes(w)).length;
  const { s } = game();
  const fresh = (...ids: string[]) => ids.some(isNew);
  const mark = (count: number, news: boolean) => (count || (news ? NEWS : null));
  const calls = s.calls.stored.length;
  return {
    street: mark(n('run', 'house'), fresh('sy_dares', 'sy_calls', 'sy_replays', 'sy_litter', 'sy_corner', ...Object.keys(DARES), ...s.autos) || (calls > 0 && fresh(...s.calls.stored))),
    keys: mark(n('lighten', 'repack'), fresh('sy_souvenirs', 'sy_luggage', ...s.souvenirs.owned) || (!s.run.packed && s.run.kind !== 'first' && views().keys().nodes.some((k) => !k.owned && !k.why && !isAway(s, k.id)))),
    cats: mark(n('quirk'), fresh('sy_sill')),
    map: mark(n('landmark', 'raise', 'relight', 'contract'), fresh('sy_town', 'sy_towers', 'sy_levels', 'sy_world', 'sy_eclipse', 'sy_exams', 'sy_stars2', 'sy_moon', 'sy_luggage', 'sy_ticket')),
  };
});
export const TICK = { street: () => many.value.street, keys: () => many.value.keys, cats: () => many.value.cats, map: () => many.value.map };
