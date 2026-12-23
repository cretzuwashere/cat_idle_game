// Public API of the art package. Everything takes plain props. Late scenes, town and finale are own chunks.
import type { ComponentType } from 'preact';
import iconUrl from './icon.svg';
import type { MoonFallProps } from './finale.tsx';
import type { LandmarkProps, PlotTileProps } from './town.tsx';
import { chunk, type Chunk } from '../chunk.ts';
import { lateScenes, useLazy } from './scenes.tsx';

export { CatArt, CatPortrait, type CatArtProps, type CatPortraitProps } from './cats.tsx';
export { ShelfArt, GoodArt, type ShelfArtProps, type ShelfMark } from './goods.tsx';
export { Moon, type MoonFace } from './moon.tsx';
export { Scene, type SceneProps } from './scenes.tsx';
export { Emblem, type EmblemProps } from './emblems.tsx';
export { Icon, type IconName } from './icons.tsx';
export { FxLayer, type Fx } from './fx.tsx';
export type { LandmarkProps, PlotTileProps, MoonFallProps };

const town = chunk(() => import('./town.tsx'));
const finale = chunk(() => import('./finale.tsx'));
/** every picture that is not in the main file */
export const LATE_PICTURES: Chunk<object>[] = [finale, town, lateScenes];

/** A component from another chunk; keeps its place free until it is there. */
function lazy<M extends object, P extends { size?: number }>(get: Chunk<M>, pick: (m: M) => ComponentType<P>): (props: P) => preact.JSX.Element {
  return (props) => {
    const m = useLazy(get);
    if (!m) return <span style={{ display: 'block', width: props.size ? `${props.size}px` : '100%', aspectRatio: '1' }} />;
    const Got = pick(m);
    return <Got {...props} />;
  };
}
export const Landmark = lazy(town, (m): ComponentType<LandmarkProps> => m.LandmarkDraw);
export const PlotTile = lazy(town, (m): ComponentType<PlotTileProps> => m.PlotTileDraw);
export const MoonFall = lazy(finale, (m): ComponentType<MoonFallProps & { size?: number }> => m.MoonFallDraw);
/** Is the picture of the ending here? Null = not yet, or never: the ending must do without. */
export const useMoonFall = () => useLazy(finale)?.MoonFallDraw ?? null;

export function AppIcon({ size = 48 }: { size?: number }) {
  return <img src={iconUrl} width={size} height={size} alt="" />;
}
