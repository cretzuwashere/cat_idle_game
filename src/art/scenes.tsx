import { useEffect, useMemo, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { SceneId } from '../engine/types.ts';
import { chunk, tries, type Chunk } from '../chunk.ts';
import { EARLY } from './scenes-early.tsx';

type Draw = () => JSX.Element;
/** scenes 7 to 16 */
export const lateScenes = chunk(() => import('./scenes-late.tsx'));

/** What lives in another chunk; null (the plain colour) until it is there. Asks again when the connection is back. */
export function useLazy<T extends object>(get: Chunk<T>): T | null {
  const [got, set] = useState<T | null>(get.have);
  useEffect(() => {
    if (got) return;
    let on = true;
    get().then((x) => { if (on) set(x); }, () => { /* chunk() has said so */ });
    return () => { on = false; };
  }, [tries.value]);
  return got;
}

export interface SceneProps { id: SceneId; label?: string }
/** Fills its parent like a cover picture. Give the parent a size. */
export function Scene({ id, label }: SceneProps) {
  const n = Math.min(16, Math.max(1, Number(id.slice(3)) || 1));
  return (
    <div class="art-scene" style={{ background: 'var(--art-dusk)' }} role={label ? 'img' : undefined} aria-label={label}>
      {n <= 6 ? <Drawn key={n} draw={EARLY[n - 1]!} /> : <LateScene key={n} n={n} />}
    </div>
  );
}
function Drawn({ draw: Draw }: { draw: Draw }) {
  return useMemo(() => <Draw />, [Draw]);
}
function LateScene({ n }: { n: number }) {
  const late = useLazy(lateScenes);
  return late && <Drawn draw={late.LATE[n - 7]!} />;
}
