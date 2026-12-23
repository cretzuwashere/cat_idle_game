// Public API of the art package. Everything takes plain props. Late scenes, town and finale are own chunks.
import type { ComponentType } from 'preact';
import iconUrl from './icon.svg';
import type { MoonFallProps } from './finale.tsx';
import type { LandmarkProps, PlotTileProps } from './town.tsx';
import { useLazy } from './scenes.tsx';

export { CatArt, CatPortrait, type CatArtProps, type CatPortraitProps } from './cats.tsx';
export { ShelfArt, GoodArt, type ShelfArtProps, type ShelfMark } from './goods.tsx';
export { Moon, type MoonFace } from './moon.tsx';
export { Scene, type SceneProps } from './scenes.tsx';
export { Emblem, type EmblemProps } from './emblems.tsx';
export { Icon, type IconName } from './icons.tsx';
export { FxLayer, type Fx } from './fx.tsx';
export type { LandmarkProps, PlotTileProps, MoonFallProps };

/** A component from another chunk; keeps its place free until it is there. */
function lazy<P extends { size?: number }>(load: () => Promise<ComponentType<P>>): (props: P) => preact.JSX.Element {
  let have: ComponentType<P> | null = null;
  const get = async () => (have ??= await load());
  return (props) => {
    const Got = useLazy(have, get);
    if (Got) return <Got {...props} />;
    return <span style={{ display: 'block', width: props.size ? `${props.size}px` : '100%', aspectRatio: '1' }} />;
  };
}
export const Landmark = lazy<LandmarkProps>(async () => (await import('./town.tsx')).LandmarkDraw);
export const PlotTile = lazy<PlotTileProps>(async () => (await import('./town.tsx')).PlotTileDraw);
export const MoonFall = lazy<MoonFallProps & { size?: number }>(async () => (await import('./finale.tsx')).MoonFallDraw);

export function AppIcon({ size = 48 }: { size?: number }) {
  return <img src={iconUrl} width={size} height={size} alt="" />;
}
