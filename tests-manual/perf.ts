// Main thread cost of the real page, measured with Chrome tracing on production builds. Several builds can run in turns, so that a
// busy computer hits all of them alike:
//   node tests-manual/perf.ts new=http://localhost:5195/cat_idle_game/ old=http://localhost:5195/base/ --scenes=start,wall --runs=3
// Options: --cpu=4 (slowdown), --sec=6 (length of one window), --top=12 (rows of the cost list), --head (visible window), --why (also record who dirtied style and layout: slow), --save=file (raw trace), --cache=folder (keep the saves), --settle=14 (seconds before late, watch and hidden)
// --silent takes the sound away: its first use costs a long task, which hides the ones of the page.
// --css=name:rules adds rules to the page of one build: the quickest way to learn what a rule or an animation costs.
// Scenes: start, wall (Push 8 times a second), idle, late (three households, all by hand), watch (the same, all automatic), hidden, topple, fall, cats, tabs (longest task), long (leaks; --sec=240 --clock=20, --from=eclipse-3 starts late).
// Busy = sum of all tasks of the main thread, without any probe in the page. Cpu = the same as processor time: other programs and the
// slowdown do not count in it, so it is the number to compare on a busy computer. Gaps = a second window with a requestAnimationFrame probe.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices, type Browser, type CDPSession, type Page } from '@playwright/test';
import { listCheckpoints, openCheckpoint } from '../src/admin/checkpoints.ts';
import { Game, type GameState } from '../src/engine/index.ts';
import { sanitize } from '../src/save/sanitize.ts';
import { played } from '../e2e/house/saves.ts';
import { milestone } from '../e2e/meta/open.ts';
import { encode } from '../src/save/envelope.ts';

const args = process.argv.slice(2);
const opt = (name: string, or: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? or;
const builds = args.filter((a) => !a.startsWith('--')).map((a) => a.split(/=(.*)/).slice(0, 2) as [string, string]);
const scenes = opt('scenes', 'start,wall,late').split(',');
const [runs, cpu, sec, top] = [Number(opt('runs', '3')), Number(opt('cpu', '4')), Number(opt('sec', '6')), Number(opt('top', '12'))];
const settle = Number(opt('settle', '14'));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const HINTS = ['push', 'stock', 'seat', 'product', 'goal', 'why', 'sweep', 'max', 'full', 'nap', 'second', 'packing', 'posture-knead', 'posture-stare', 'posture-nap'];

// ---------------------------------------------------------------- saves
const fillTop = (g: Game) => { const x = g.view(0)!.shelves.find((s) => s.need !== null)!; g.s.households[0]!.house!.items[x.goods] = x.need!; };
const inLoop = (loop: number, edit?: (g: Game) => void) => played(90, { until: (g) => g.view(0)?.loop === loop && g.view(0)!.loopTime > 60, edit });
const SAVES: Record<string, () => GameState | null | Promise<GameState>> = {
  start: () => null, wall: () => inLoop(5), idle: () => inLoop(5), late: () => milestone('eclipse-3'), hidden: () => milestone('eclipse-3'), watch: () => automated('eclipse-3'),
  topple: () => inLoop(3, fillTop), fall: () => inLoop(5, fillTop), cats: () => inLoop(5), tabs: () => milestone('eclipse-3'), long: () => (opt('from', '') ? automated(opt('from', '')) : null),
};

/** The milestone as it was played: everything that can run by itself does. What an idle phone shows for hours. */
async function automated(id: string): Promise<GameState> {
  const c = (await listCheckpoints()).find((x) => x.id === id);
  if (!c) throw new Error(`There is no milestone ${id}`);
  return Game.load(sanitize(await openCheckpoint(c)).state).s;
}

/** Playing a save takes the bot some seconds; --cache=folder keeps it. */
async function save(scene: string): Promise<GameState | null> {
  const dir = opt('cache', '');
  const file = `${dir}/perf-${scene}${scene === 'long' ? opt('from', '') : ''}.json`;
  if (dir && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const state = await SAVES[scene]!();
  if (dir) writeFileSync(file, JSON.stringify(state));
  return state;
}

// ---------------------------------------------------------------- the trace
interface Ev { name: string; ph: string; pid: number; tid: number; ts: number; dur?: number; tdur?: number; cat: string; args: Record<string, any> }
const CATS = ['devtools.timeline', 'disabled-by-default-devtools.timeline']; // more of them, and tracing itself takes a third of the time
interface Cost { busy: number; cpu: number; longest: number; raster: number; frames: number; self: Map<string, number> }
function read(raw: Buffer, seconds: number): Cost {
  const all = (JSON.parse(raw.toString()) as { traceEvents: Ev[] }).traceEvents;
  const mains = new Set(all.filter((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain').map((e) => `${e.pid} ${e.tid}`));
  const sums = new Map<string, number>();
  const tasks = all.filter((e) => e.ph === 'X' && /RunTask$/.test(e.name) && mains.has(`${e.pid} ${e.tid}`));
  for (const e of tasks) sums.set(`${e.pid} ${e.tid}`, (sums.get(`${e.pid} ${e.tid}`) ?? 0) + e.dur!);
  const main = [...sums].sort((a, b) => b[1] - a[1])[0]![0];
  const mine = all.filter((e) => e.ph === 'X' && `${e.pid} ${e.tid}` === main).sort((a, b) => a.ts - b.ts || b.dur! - a.dur!);
  const self = new Map<string, number>();
  const stack: { e: Ev; end: number; inner: number; name: string }[] = [];
  const close = () => { const x = stack.pop()!; self.set(x.name, (self.get(x.name) ?? 0) + (x.e.dur! - x.inner) / 1000 / seconds); };
  let busy = 0, cpu = 0, longest = 0, frames = 0;
  for (const e of mine) {
    while (stack.length && stack.at(-1)!.end <= e.ts) close();
    if (stack.length) stack.at(-1)!.inner += e.dur!; else { busy += e.dur!; cpu += e.tdur ?? 0; longest = Math.max(longest, e.dur!); }
    if (e.name === 'Commit') frames++;
    stack.push({ e, end: e.ts + e.dur!, inner: 0, name: e.name === 'EventDispatch' ? `event ${e.args.data?.type}` : e.name });
  }
  while (stack.length) close();
  const raster = all.filter((e) => e.ph === 'X' && e.name === 'RasterTask').reduce((s, e) => s + e.dur!, 0);
  return { busy: busy / 1000 / seconds, cpu: cpu / 1000 / seconds, longest: longest / 1000, raster: raster / 1000 / seconds, frames: frames / seconds, self };
}
async function traced(browser: Browser, page: Page, act: () => Promise<unknown>): Promise<Cost> {
  await browser.startTracing(page, { categories: args.includes('--why') ? [...CATS, 'toplevel', 'cc', 'v8', 'blink.animations', 'disabled-by-default-devtools.timeline.invalidationTracking'] : CATS });
  const from = performance.now();
  await act();
  const seconds = (performance.now() - from) / 1000;
  const raw = await browser.stopTracing();
  if (opt('save', '')) writeFileSync(opt('save', ''), raw);
  return read(raw, seconds);
}

// ---------------------------------------------------------------- hands
/** Real touches, eight a second, never waiting for the page. */
async function push(cdp: CDPSession, at: { x: number; y: number }, ms: number): Promise<void> {
  const end = performance.now() + ms;
  for (let next = performance.now(); next < end; next += 125) {
    await sleep(Math.max(0, next - performance.now()));
    void cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }).catch(() => {});
    await sleep(45);
    void cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {});
  }
}
async function gaps(page: Page, act: () => Promise<unknown>): Promise<number[]> {
  await page.evaluate(() => {
    const w = window as any;
    w.gaps = []; w.probe = true;
    let last = performance.now();
    const step = (now: number) => { w.gaps.push(now - last); last = now; if (w.probe) requestAnimationFrame(step); };
    requestAnimationFrame((now) => { last = now; requestAnimationFrame(step); });
  });
  await act();
  return page.evaluate(() => { const w = window as any; w.probe = false; return w.gaps; });
}

// ---------------------------------------------------------------- one run
interface Row { busy?: number; cpu?: number; longest?: number; raster?: number; frames?: number; gap?: number; gap99?: number; note?: string; self?: Map<string, number> }
async function run(browser: Browser, name: string, url: string, scene: string, state: GameState | null): Promise<Row> {
  const context = await browser.newContext({ ...devices['Pixel 7'], baseURL: url });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (args.includes('--silent')) await page.addInitScript(() => { Object.assign(window, { AudioContext: undefined }); });
  await page.addInitScript(([save, hints]) => {
    localStorage.setItem('cat_idle_game:ui', JSON.stringify({ hints }));
    if (save) localStorage.setItem('cat_idle_game:save', save);
  }, [state && encode(state, Date.now(), null), HINTS] as const);
  if (scene === 'long') await page.addInitScript((x) => { const now = Date.now.bind(Date), from = now(); Date.now = () => from + (now() - from) * x; }, Number(opt('clock', '20')));
  await page.goto(url);
  await page.locator('.head').waitFor();
  for (const a of args) if (a.startsWith(`--css=${name}:`)) await page.addStyleTag({ content: a.slice(name.length + 7) });
  const cdp = await context.newCDPSession(page);
  await sleep(['late', 'watch', 'hidden'].includes(scene) ? settle * 1000 : 1500); // the first seconds after loading go to estimates (engine)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await sleep(1000);
  try {
    if (scene === 'start' || scene === 'wall') {
      const b = (await page.getByRole('button', { name: 'Push', exact: true }).boundingBox())!;
      const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      await push(cdp, at, 1000);
      const cost = await traced(browser, page, () => push(cdp, at, sec * 1000));
      const g = (await gaps(page, () => push(cdp, at, sec * 1000))).sort((a, b) => a - b);
      return { ...cost, gap: g.at(-1), gap99: g[Math.floor(g.length * 0.99)], note: errors.join(' ') };
    }
    if (scene === 'idle' || scene === 'late' || scene === 'watch') return { ...(await traced(browser, page, () => sleep(sec * 1000))), note: errors.join(' ') };
    if (scene === 'hidden') {
      // Playwright keeps every page visible, so the page is only told that it is hidden. Its timers stay ten times faster than those of a
      // page that really is, so the truth is better than this number.
      await page.evaluate(() => {
        for (const [k, v] of [['hidden', true], ['visibilityState', 'hidden']] as const) Object.defineProperty(document, k, { get: () => v });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await sleep(1500);
      const cost = await traced(browser, page, () => sleep(sec * 1000));
      return { ...cost, note: `hidden: ${await page.evaluate(() => document.hidden)} ${errors.join(' ')}` };
    }
    if (scene === 'topple' || scene === 'fall') return { ...(await traced(browser, page, async () => { void page.getByRole('button', { name: 'Topple' }).click(); await sleep(4000); })), note: errors.join(' ') };
    if (scene === 'cats') return { ...(await traced(browser, page, async () => { void page.getByRole('button', { name: /Cats/ }).first().click(); await sleep(2000); })), note: errors.join(' ') };
    if (scene === 'tabs') return { ...(await traced(browser, page, async () => { for (const x of await page.locator('.tab').all()) { await x.click(); await sleep(700); } await page.locator('.tab').first().click(); await sleep(700); })), note: errors.join(' ') };
    return await long(page, cdp, errors);
  } finally { await context.close(); }
}

/** Plays by itself, quickly, and counts what stays behind. */
async function long(page: Page, cdp: CDPSession, errors: string[]): Promise<Row> {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await cdp.send('Performance.enable');
  await page.evaluate(() => {
    let n = 0;
    setInterval(() => {
      n++;
      const all = [...document.querySelectorAll<HTMLButtonElement>('button')].filter((b) => b.getAttribute('aria-disabled') !== 'true' && !b.disabled && b.offsetParent);
      const say = (re: RegExp) => all.find((b) => re.test(b.textContent ?? ''));
      const next = document.querySelector<HTMLElement>('[data-testid="next-house"], .card') ?? say(/^Topple/);
      if (next && next.getAttribute('aria-disabled') !== 'true') { if (n % 8 === 0) next.click(); return; }
      if (n % 80 === 0) { say(/Cats/)?.click(); return; }
      if (n % 80 === 6) { document.querySelector<HTMLElement>('dialog[open] .sheet-head button')?.click(); return; }
      if (n % 160 === 20) { document.querySelectorAll<HTMLElement>('.tab')[1]?.click(); return; }
      if (n % 160 === 28) { document.querySelectorAll<HTMLElement>('.tab')[0]?.click(); return; }
      if (n % 4 === 0) { const tags = all.filter((b) => b.matches('.tag, .sweep')); tags[Math.floor(Math.random() * tags.length)]?.click(); return; }
      say(/^Push/)?.click();
    }, 125);
  });
  const count = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const more = await page.evaluate(() => ({ dom: (() => { let n = 1; const w = document.createTreeWalker(document, NodeFilter.SHOW_ALL); while (w.nextNode()) n++; return n; })(), moving: document.getAnimations().length, shelves: document.querySelectorAll('.shelf').length }));
    return `nodes ${m.Nodes} (${more.dom} in the page) listeners ${m.JSEventListeners} heap ${(m.JSHeapUsedSize! / 1e6).toFixed(1)} MB animations ${more.moving} audio ${m.AudioHandlers ?? '-'} shelves ${more.shelves}`;
  };
  const end = Date.now() + sec * 1000;
  while (Date.now() < end) {
    for (let i = 0; i < 12; i++) { await page.touchscreen.tap(20, 500); await sleep(120); } // a real touch, or there is no sound
    console.log(`   ${Math.round((end - Date.now()) / 1000)} s left: ${await count()}`);
    await sleep(Math.max(5000, sec * 100));
  }
  return { note: `${await count()} ${errors.join(' ')}` };
}

// ---------------------------------------------------------------- report
const num = (x: number | undefined) => (x === undefined ? '-' : x.toFixed(0)).padStart(6);
const mid = (list: (number | undefined)[]) => { const l = list.filter((x) => x !== undefined).sort((a, b) => a - b); return l[Math.floor(l.length / 2)]; };
const browser = await chromium.launch({ channel: 'chrome', headless: !args.includes('--head') });
for (const scene of scenes) {
  const state = await save(scene);
  const rows = new Map<string, Row[]>(builds.map(([name]) => [name, []]));
  for (let i = 0; i < runs; i++) for (const [name, url] of builds) rows.get(name)!.push(await run(browser, name, url, scene, state));
  for (const [name, list] of rows) {
    const show = (key: 'busy' | 'cpu' | 'longest' | 'raster' | 'frames' | 'gap' | 'gap99') => `${num(mid(list.map((r) => r[key])))} (${list.map((r) => num(r[key]).trim()).join(' ')})`;
    console.log(`${scene.padEnd(7)} ${name.padEnd(5)} busy ms/s ${show('busy')}  cpu ms/s ${show('cpu')}  longest task ${show('longest')}  max gap ${show('gap')}  gap 99% ${show('gap99')}  frames/s ${show('frames')}  raster ms/s ${show('raster')} ${list.map((r) => r.note).filter(Boolean).join(' | ')}`);
    const self = list.find((r) => r.busy === mid(list.map((x) => x.busy)))?.self;
    if (self && top) console.log(`        ${[...self].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
  }
}
await browser.close();
