// node tests/sound/browser-check.ts     needs an installed Chrome; not part of `npm test`.
// How long do sounds hold up the page on a CPU slowed down 4x? And does the browser get the same samples as the tests?
import { strict as assert } from 'node:assert';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const SLOW = 4;
const server = await createServer({ server: { port: 5288, strictPort: true, hmr: false }, optimizeDeps: { noDiscovery: true }, logLevel: 'error' });
await server.listen();
const base = 'http://localhost:5288/cat_idle_game/';
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', args: ['--autoplay-policy=user-gesture-required'] });
try {
  const page = await browser.newPage();
  const said: string[] = [];
  page.on('console', (m) => { if (m.type() !== 'debug') said.push(m.text()); });
  page.on('pageerror', (e) => said.push(String(e)));
  await page.route('**/empty.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>empty</title><button>touch</button>' }));
  await page.goto(`${base}empty.html`);
  await page.evaluate(async (url) => {
    const { createSound } = await import(/* @vite-ignore */ `${url}src/sound/index.ts`);
    const player = createSound();
    player.listen(document);
    const long: number[] = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] });
    const drawn: Float32Array[] = [];
    const copy = AudioBuffer.prototype.copyToChannel;
    AudioBuffer.prototype.copyToChannel = function (x, ...a) { drawn.push(x.slice()); copy.call(this, x, ...a); };
    let started = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a: []) { started++; start.apply(this, a); };
    Object.assign(globalThis, { player, long, drawn, started: () => started });
  }, base);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });

  /** ms that one call holds up the page, and whether anything was heard */
  const cue = (name: string) => page.evaluate((n) => new Promise<readonly [string, number, boolean]>((done) => setTimeout(() => {
    const g = globalThis as unknown as { player: { cue(x: string): void }; started(): number };
    const before = g.started();
    const t = performance.now();
    g.player.cue(n);
    done([n, Math.round((performance.now() - t) * 10) / 10, g.started() > before]);
  })), name);
  const taken = () => page.evaluate(() => { const g = globalThis as unknown as { long: number[] }; return g.long.splice(0); });

  await page.waitForTimeout(500);
  await taken();
  await page.click('button');
  const first = [];
  for (const name of ['tap', 'topple', 'chime']) first.push(await cue(name));
  await page.waitForTimeout(3000);
  console.log('at the first touch', JSON.stringify(first), 'long tasks', JSON.stringify(await taken()));
  const later = [];
  for (const name of ['stock', 'smash3', 'house', 'topple', 'reward', 'purr', 'nudge', 'moon']) { later.push(await cue(name)); await page.waitForTimeout(1200); }
  const blocks = await taken();
  console.log('3 s later         ', JSON.stringify(later), 'long tasks', JSON.stringify(blocks));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const same = await page.evaluate(async (url) => {
    const { TAKES, drawn } = await import(/* @vite-ignore */ `${url}src/sound/sounds.ts`);
    const got = (globalThis as unknown as { drawn: Float32Array[] }).drawn.splice(0);
    const bits = (x: Float32Array) => new Uint32Array(x.buffer, x.byteOffset, x.length);
    const equal = (a: Uint32Array, b: Uint32Array) => a.length === b.length && a.every((v, i) => v === b[i]);
    return [TAKES.length, got.length, (TAKES as string[]).filter((take) => { const here = bits(drawn(take)); return got.some((x) => equal(bits(x), here)); }).length];
  }, base);
  console.log('takes, drawn beside the page, bit-identical to drawing in the page:', same.join(', '));
  assert.ok(same.every((n) => n === same[0]));
  const worst = Math.max(...blocks, ...[...first, ...later].map((x) => x[1]));
  assert.ok(worst < 50, `${worst} ms`);
  assert.ok(later.every((x) => x[2]));
  assert.deepEqual(said, []);
} finally {
  await browser.close();
  await server.close();
}
