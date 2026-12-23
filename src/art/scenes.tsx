import { useEffect, useMemo, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { SceneId } from '../engine/types.ts';
import { EARLY } from './scenes-early.tsx';

type Draw = () => JSX.Element;
let late: Draw[] | null = null;

/** Shows a picture that lives in another chunk; the dusk colour until it is there. */
export function useLazy<T>(have: T | null, load: () => Promise<T>): T | null {
  const [got, set] = useState<T | null>(have);
  useEffect(() => {
    if (got) return;
    let on = true;
    load().then((x) => { if (on) set(() => x); }, () => { /* offline: the plain colour stays */ });
    return () => { on = false; };
  }, []);
  return got;
}
const loadLate = async (): Promise<Draw[]> => (late ??= (await import('./scenes-late.tsx')).LATE);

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
  const list = useLazy(late, loadLate);
  return list && <Drawn draw={list[n - 7]!} />;
}
