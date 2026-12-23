// The falling pieces themselves: a fixed pool, drawn on any canvas. Runs in a worker (fx-worker.ts) or, without one, in the page.
const POOL = 220;
const GRAVITY = 1500; // px per s2
const K = { x: 0, y: 1, vx: 2, vy: 3, turn: 4, spin: 5, size: 6, age: 7, life: 8, wait: 9, kind: 10, COUNT: 11 } as const;

/** What the page asks for. Colours come along, so that nobody here has to know the goods. */
export type Job =
  | { do: 'size'; w: number; h: number; dpr: number }
  | { do: 'smash'; x: number; y: number; colors: string[]; count: number }
  | { do: 'crack'; x: number; y: number; colors: string[] }
  | { do: 'topple'; rows: { items: number; colors: string[] }[] }
  | { do: 'puff'; x: number; y: number }
  | { do: 'clear' } | { do: 'stop' };

export function painter(canvas: HTMLCanvasElement | OffscreenCanvas): (job: Job) => void {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const p = new Float32Array(POOL * K.COUNT), color = new Array<string>(POOL).fill('#fff');
  let next = 0, raf = 0, last = 0, w = 0, h = 0;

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
    const dt = Math.max(0, Math.min(.04, (now - last) / 1000));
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

  return (job) => {
    switch (job.do) {
      case 'size':
        w = job.w; h = job.h;
        canvas.width = Math.round(w * job.dpr); canvas.height = Math.round(h * job.dpr);
        ctx.setTransform(job.dpr, 0, 0, job.dpr, 0, 0);
        return;
      case 'smash': {
        const { x, y, colors: c } = job, n = Math.min(26, 8 + Math.round(Math.sqrt(job.count) * 2.2));
        for (let i = 0; i < n; i++) add(0, x + rand(-34, 34), y + rand(-14, 0), c[i % c.length]!, rand(0, .07));
        for (let i = 0; i < 4; i++) add(1, x + rand(-34, 34), y, c[0]!);
        return start();
      }
      case 'crack': {
        const { x, y, colors: c } = job, n = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const k = add(0, x + rand(-5, 5), y - 2, c[i % c.length]!);
          p[k + K.vx] = rand(-110, 130); p[k + K.vy] = rand(-250, -110); p[k + K.size] = rand(3.4, 6.8); p[k + K.life] = .45;
        }
        add(1, x, y, c[0]!);
        return start();
      }
      case 'topple': {
        const row = h / Math.max(1, job.rows.length);
        job.rows.forEach(({ items, colors: c }, s) => {
          for (let i = pieces(items); i > 0; i--) add(0, w * rand(.3, .98), h - row * (s + .4), c[i % c.length]!, s * .05 + rand(0, .1));
        });
        return start();
      }
      case 'puff':
        for (let i = 0; i < 4; i++) add(1, job.x + rand(-9, 9), job.y, '#fff0c4');
        return start();
      case 'clear': p.fill(0); return;
      case 'stop': cancelAnimationFrame(raf); raf = 0; p.fill(0);
    }
  };
}
