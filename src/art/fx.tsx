// Falling and smashing: one canvas, a fixed pool of pieces, no work at all while nothing falls.
import { useEffect, useRef } from 'preact/hooks';
import { GOODS } from './goods.tsx';

const POOL = 220;
const GRAVITY = 1500; // px per s2
const K = { x: 0, y: 1, vx: 2, vy: 3, turn: 4, spin: 5, size: 6, age: 7, life: 8, wait: 9, kind: 10, COUNT: 11 } as const;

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

function create(canvas: HTMLCanvasElement): Fx & { stop(): void } {
  const ctx = canvas.getContext('2d')!;
  const p = new Float32Array(POOL * K.COUNT), color = new Array<string>(POOL).fill('#fff');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let next = 0, raf = 0, last = 0, w = 0, h = 0;

  const size = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const watch = new ResizeObserver(size);
  watch.observe(canvas);
  size();

  // Looks only, so Math.random is fine here: nothing of it reaches the game.
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  function add(kind: 0 | 1, x: number, y: number, c: string, wait = 0) {
    const i = next * K.COUNT; // the oldest piece gives way
    color[next] = c;
    next = (next + 1) % POOL;
    p[i + K.x] = x; p[i + K.y] = y; p[i + K.kind] = kind; p[i + K.age] = 0; p[i + K.wait] = wait;
    p[i + K.turn] = rand(0, 6.3);
    if (kind === 0) {
      p[i + K.vx] = rand(-40, 190); p[i + K.vy] = rand(-330, -60); p[i + K.spin] = rand(-9, 9); p[i + K.size] = rand(3, 8.5); p[i + K.life] = 1.6;
    } else {
      p[i + K.vx] = rand(-45, 45); p[i + K.vy] = rand(-40, -8); p[i + K.spin] = 0; p[i + K.size] = rand(5, 12); p[i + K.life] = .55;
    }
    return i;
  }
  /** pieces for so many items: 7 -> 8, 30 -> 15, 100 -> 26 */
  const pieces = (items: number) => (items > 0 ? Math.min(30, 2 + Math.round(Math.sqrt(items) * 2.4)) : 0);
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };

  function step(now: number) {
    const dt = Math.min(.04, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);
    let live = 0;
    for (let n = 0; n < POOL; n++) {
      const i = n * K.COUNT;
      if (p[i + K.life]! <= 0) continue;
      live++;
      if (p[i + K.wait]! > 0) { p[i + K.wait]! -= dt; continue; }
      const age = (p[i + K.age]! += dt), dust = p[i + K.kind] === 1;
      if (age >= p[i + K.life]! || p[i + K.y]! > h + 20) { p[i + K.life] = 0; continue; }
      if (!dust) p[i + K.vy]! += GRAVITY * dt;
      const x = (p[i + K.x]! += p[i + K.vx]! * dt), y = (p[i + K.y]! += p[i + K.vy]! * dt), s = p[i + K.size]!;
      ctx.fillStyle = color[n]!;
      if (dust) {
        ctx.globalAlpha = .3 * (1 - age / p[i + K.life]!);
        ctx.beginPath(); ctx.arc(x, y, s * (1 + age * 1.6), 0, 6.3); ctx.fill();
      } else {
        const a = (p[i + K.turn]! += p[i + K.spin]! * dt), c = Math.cos(a) * s, d = Math.sin(a) * s;
        ctx.globalAlpha = Math.min(1, (p[i + K.life]! - age) * 4);
        ctx.beginPath(); ctx.moveTo(x + c, y + d); ctx.lineTo(x - d * .8 - c * .5, y + c * .8 - d * .5); ctx.lineTo(x + d * .7 - c * .6, y - c * .7 - d * .6); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    raf = live ? requestAnimationFrame(step) : 0;
  }
  const colors = (shelf: number) => GOODS[Math.min(12, Math.max(1, shelf)) - 1]!.colors;

  return {
    smash(x, y, shelf, count = 10) {
      if (still.matches || document.hidden) return;
      const c = colors(shelf), n = Math.min(26, 8 + Math.round(Math.sqrt(count) * 2.2));
      for (let i = 0; i < n; i++) add(0, x + rand(-34, 34), y + rand(-14, 0), c[i % c.length]!, rand(0, .07));
      for (let i = 0; i < 4; i++) add(1, x + rand(-34, 34), y, c[0]!);
      start();
    },
    crack(x, y, shelf) {
      if (still.matches || document.hidden) return;
      const c = colors(shelf), n = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const k = add(0, x + rand(-5, 5), y - 2, c[i % c.length]!);
        p[k + K.vx] = rand(-110, 130); p[k + K.vy] = rand(-250, -110); p[k + K.size] = rand(3.4, 6.8); p[k + K.life] = .45;
      }
      add(1, x, y, c[0]!);
      start();
    },
    topple(items) {
      if (still.matches || document.hidden) return;
      const row = h / Math.max(1, items.length);
      items.forEach((n, s) => {
        const c = colors(s + 1);
        for (let i = pieces(n); i > 0; i--) add(0, w * rand(.3, .98), h - row * (s + .4), c[i % c.length]!, s * .05 + rand(0, .1));
      });
      start();
    },
    puff(x, y) {
      if (still.matches || document.hidden) return;
      for (let i = 0; i < 4; i++) add(1, x + rand(-9, 9), y, '#fff0c4');
      start();
    },
    clear() { p.fill(0); },
    stop() { cancelAnimationFrame(raf); raf = 0; watch.disconnect(); },
  };
}

/** Lies over its (positioned) parent and lets clicks through. `onReady` hands out the effects once. */
export function FxLayer({ onReady }: { onReady: (fx: Fx | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const fx = create(ref.current!);
    onReady(fx);
    return () => { fx.stop(); onReady(null); };
  }, []);
  return <canvas ref={ref} class="art-fx" aria-hidden="true" />;
}
