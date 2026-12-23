// The only door from the house screen to the drawings of src/art (plain props; API in ai-memory/reports/W7.md).
import { signal, useComputed } from '@preact/signals';
import type { CatId, PostureId, SceneId } from '../../engine/index.ts';
import { CatArt, CatPortrait, GoodArt, Moon, Scene, ShelfArt, type ShelfMark } from '../../art/index.tsx';
import { game, live } from '../bridge.ts';
import { calm } from '../settings.ts';

export const CatPic = ({ cat, posture, size }: { cat: CatId; posture: PostureId; size?: number }) => <CatArt cat={cat} posture={posture} size={size} still={calm.value} />;
export const CatFace = ({ cat, size = 40 }: { cat: CatId; size?: number }) => <CatPortrait cat={cat} size={size} />;

const DRAWN: string[] = ['flooded', 'closed', 'wet', 'packed', 'next'] satisfies ShelfMark[];
export const ShelfPic = ({ goods, items, rubble, marks }: { goods: number; items: number; rubble: number; marks: string[] }) => (
  <ShelfArt shelf={goods + 1} items={items} rubble={rubble} marks={marks.filter((m) => DRAWN.includes(m)) as ShelfMark[]} />
);
export const GoodPic = ({ goods, size = 28 }: { goods: number; size?: number }) => <GoodArt shelf={goods + 1} size={size} />;

/** 1..16: the newest scene that has appeared (GDD 23). The Moon grows with it. */
const stage = live(() => {
  let best = 1;
  for (const id in game().s.seen) if (id.startsWith('sc_')) best = Math.max(best, Number(id.slice(3)));
  return best;
});
/** from the fall of a house until the next one stands: it does not want to see this */
export const moonSleeps = signal(false);
export const MoonPic = () => <Moon stage={stage.value} face={moonSleeps.value ? 'asleep' : undefined} />;
export function SceneBack() {
  const id = useComputed(() => `sc_${stage.value}` as SceneId);
  return <div class="backdrop" aria-hidden="true"><Scene id={id.value} /></div>;
}
