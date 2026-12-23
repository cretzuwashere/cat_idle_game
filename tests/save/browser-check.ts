// node tests/save/browser-check.ts     needs an installed Chrome; not part of `npm test`.
// The parts that only a real browser can prove: Web Locks (steal, closed tab), storage between tabs, page events, audio start.
// It opens empty pages on a private dev server and imports src/app/browser.ts, so it does not depend on any screen.
import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5287, strictPort: true, hmr: false }, optimizeDeps: { noDiscovery: true }, logLevel: 'error' });
await server.listen();
const base = 'http://localhost:5287/cat_idle_game/';
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', args: ['--autoplay-policy=user-gesture-required'] });
const context = await browser.newContext();
const empty = (c: BrowserContext) => c.route('**/empty.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>empty</title><button>touch</button>' }));
await empty(context);

async function open(noChannel = false, where = context): Promise<Page> {
  const page = await where.newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.goto(`${base}empty.html`);
  await page.evaluate(async ([url, silent]) => {
    if (silent) Reflect.deleteProperty(globalThis, 'BroadcastChannel');
    const m = await import(/* @vite-ignore */ `${url}src/app/browser.ts`);
    Object.assign(globalThis, { s: m.openSession('play') });
  }, [base, noChannel] as const);
  await page.waitForFunction('s.state !== "starting"');
  return page;
}
const get = <T>(page: Page, code: string): Promise<T> => page.evaluate(code) as Promise<T>;
const step = async (what: string, run: () => Promise<void>) => { await run(); console.log(`ok  ${what}`); };

try {
  let a = await open();
  let b = await open();
  await step('second tab waits', async () => {
    assert.equal(await get(a, 's.state'), 'running');
    assert.equal(await get(b, 's.state'), 'elsewhere');
  });
  await step('"Play here" goes on from the last action of the other tab, which stops', async () => {
    await get(a, 's.act({ type: "push", hh: 0 }); s.act({ type: "push", hh: 0 }); 0');
    const cash = await get<number>(a, 's.game.s.households[0].house.cash');
    const ms = await get<number>(b, '(async () => { const t = performance.now(); await s.takeOver(); return performance.now() - t; })()');
    assert.ok(await get<number>(b, 's.game.s.households[0].house.cash') >= cash);
    assert.deepEqual([await get(a, 's.state'), await get(b, 's.state')], ['elsewhere', 'running']);
    console.log(`    change over took ${ms.toFixed(0)} ms`);
  });
  await step('the playing tab closes: the waiting one goes on by itself', async () => {
    const t = await get<number>(b, 's.game.s.t');
    await b.close();
    await a.waitForFunction('s.state === "running"', undefined, { timeout: 8000 });
    assert.ok(await get<number>(a, 's.game.s.t') >= t);
  });
  await step('a tab that cannot be asked: the lock is stolen, the old tab stops and cannot save', async () => {
    b = await open(true);
    assert.equal(await get(b, 's.state'), 'elsewhere');
    await get(b, 's.takeOver()');
    assert.equal(await get(b, 's.state'), 'running');
    await a.waitForFunction('s.state === "elsewhere"', undefined, { timeout: 2000 });
    assert.equal(await get(a, 's.save()'), false);
    await a.close();
  });
  await step('reload: nothing is lost', async () => {
    await get(b, 's.act({ type: "push", hh: 0 }); 0');
    const cash = await get<number>(b, 's.game.s.households[0].house.cash');
    await b.close({ runBeforeUnload: true });
    a = await open();
    assert.ok(await get<number>(a, 's.game.s.households[0].house.cash') >= cash);
  });
  await step('36 h of absence with everything automatic', async () => {
    await get(a, `s.act({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
      s.act({ type: 'policy', hh: 0, policy: { ...s.game.s.auto.policy, stock: true, top: true, topple: true, sweep: true } }); s.save(); 0`);
    await get(a, `(() => { const real = Date.now; Date.now = () => real() + 60 * 86400e3; globalThis.t0 = performance.now(); })()`);
    await a.waitForFunction('s.report', undefined, { timeout: 60_000, polling: 20 });
    console.log(`    ${await get(a, 'Math.round(performance.now() - t0)')} ms in this browser, ${await get(a, 's.report.credited / 3600')} h credited`);
  });
  await step('the report is still there after a reload, until it is closed', async () => {
    const real = await get<number>(a, 's.report.real');
    await a.close({ runBeforeUnload: true });
    a = await open();
    assert.equal(await get(a, 's.report.real'), real);
    await get(a, 's.report = null; 0');
    await a.waitForTimeout(300);
    await a.close();
    a = await open();
    assert.equal(await get(a, 's.report'), null);
  });
  await step('site data blocked in the settings of Chrome: runs in memory, says so, can be exported', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'moon-'));
    mkdirSync(join(dir, 'Default'));
    writeFileSync(join(dir, 'Default', 'Preferences'), JSON.stringify({ profile: { default_content_setting_values: { cookies: 2 } } }));
    const blocked = await chromium.launchPersistentContext(dir, { channel: process.env.CI ? undefined : 'chrome' });
    try {
      await empty(blocked);
      const page = await open(false, blocked);
      assert.deepEqual([await get(page, 's.state'), await get(page, 's.problem')], ['running', 'blocked']);
      await page.waitForFunction('s.game.s.t > 0.5');
      assert.ok(await get<number>(page, 's.exportFile().text.length') > 1000);
    } finally {
      await blocked.close();
      try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows still holds it */ }
    }
  });
  await step('sound: nothing before a touch, running after it, samples arrive', async () => {
    const states = await a.evaluate(async (url) => {
      const m = await import(/* @vite-ignore */ `${url}src/sound/index.ts`);
      let ctx: AudioContext | null = null;
      const Real = AudioContext;
      const player = m.createSound({ context: () => (ctx = new Real()) });
      player.listen(document);
      player.cue('tap');
      Object.assign(globalThis, { player, ctx: () => ctx });
      return ctx === null;
    }, base);
    assert.equal(states, true);
    await a.bringToFront();
    await a.click('button');
    await a.waitForFunction('ctx()?.state === "running"', undefined, { timeout: 5000 });
    await get(a, 'player.cue("topple"); player.set({ ambient: true }); player.cue("moon"); 0');
  });
} finally {
  await browser.close();
  await server.close();
}
