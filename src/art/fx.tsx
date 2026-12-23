// Falling and smashing: one canvas over the house, no work at all while nothing falls. The drawing is in fx-draw.ts.
import { useEffect, useRef } from 'preact/hooks';
import { painter, type Job } from './fx-draw.ts';
import { GOODS } from './goods.tsx';
import type { Letter } from './fx-worker.ts';

export interface Fx {
  /** items of a shelf (1-12) burst at x, y and fall out of the picture */
  smash(x: number, y: number, shelf: number, count?: number): void;
  /** one thing breaks on the floor: 3 to 5 small pieces and a little dust. Made for eight times a second. */
  crack(x: number, y: number, shelf: number): void;
  /** the whole house comes down: one row per entry (items lost, lowest shelf first) over the whole layer. 100 plates are not 7. */
  topple(items: number[]): void;
  /** a little dust, for a landing item */
  puff(x: number, y: number): void;
  clear(): void;
}

/** One worker for all layers of the page. null until it has answered, and for good where it does not work: then the page draws. */
let worker: Worker | null = null;
let asked = false;
let ids = 0;
function hire(): void {
  if (asked) return;
  asked = true;
  if (typeof Worker === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return;
  try {
    const w = new Worker(new URL('./fx-worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = () => { worker = w; };
    w.onerror = (e) => { e.preventDefault(); worker = null; w.terminate(); };
  } catch { /* the page draws */ }
}

function create(canvas: HTMLCanvasElement): Fx & { stop(): void } {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let send: ((job: Job) => void) | null = null;
  const size = () => send?.({ do: 'size', w: canvas.clientWidth, h: canvas.clientHeight, dpr: Math.min(2, devicePixelRatio || 1) });
  /** Who draws is settled by the first thing that falls: a canvas can be given away only before anybody has drawn on it. */
  const job = (x: Job) => {
    if (still.matches || document.hidden) return;
    if (!send) {
      if (worker) {
        const to = worker, id = ids++, off = canvas.transferControlToOffscreen();
        to.postMessage({ id, canvas: off } satisfies Letter, [off]);
        send = (j) => to.postMessage({ id, job: j } satisfies Letter);
      } else send = painter(canvas);
      size();
    }
    send(x);
  };
  const watch = new ResizeObserver(size);
  watch.observe(canvas);
  const colors = (shelf: number) => GOODS[Math.min(12, Math.max(1, shelf)) - 1]!.colors;

  return {
    smash: (x, y, shelf, count = 10) => job({ do: 'smash', x, y, colors: colors(shelf), count }),
    crack: (x, y, shelf) => job({ do: 'crack', x, y, colors: colors(shelf) }),
    topple: (items) => job({ do: 'topple', rows: items.map((n, s) => ({ items: n, colors: colors(s + 1) })) }),
    puff: (x, y) => job({ do: 'puff', x, y }),
    clear() { send?.({ do: 'clear' }); },
    stop() { watch.disconnect(); send?.({ do: 'stop' }); send = null; },
  };
}

/** Lies over its (positioned) parent and lets clicks through. `onReady` hands out the effects once. */
export function FxLayer({ onReady }: { onReady: (fx: Fx | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    hire();
    const fx = create(ref.current!);
    onReady(fx);
    return () => { fx.stop(); onReady(null); };
  }, []);
  return <canvas ref={ref} class="art-fx" aria-hidden="true" />;
}
