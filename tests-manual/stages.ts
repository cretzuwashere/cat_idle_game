// Walks through every recorded checkpoint: all tabs and their pages, the sheets of the house, on three screens. Changes nothing in the game.
// Fails (exit 1) on console errors, failed requests, placeholders, broken pictures, sideways scrolling and buttons under 44 px.
//   npm run build ; node .private/serve.mjs dist 5198
//   BASE=http://127.0.0.1:5198/cat_idle_game/ node tests-manual/stages.ts [desk,p390,p360] [checkpoint ids, comma] [folder for screenshots]
// The save goes straight into the storage, so no admin password is needed. Three screens run side by side: 5 to 9 minutes for all.
import type { Page } from '@playwright/test';
import { listCheckpoints } from '../src/admin/checkpoints.ts';
import { K, URL0, cp, encode, launch, log, seed, sleep } from './lib.ts';

const SCREENS: Record<string, [number, number]> = { desk: [1440, 900], p390: [390, 844], p360: [360, 740] };
const [screens = 'desk,p390,p360', only = '', shots = ''] = process.argv.slice(2);
const ids = (await listCheckpoints()).map((c) => c.id).filter((id) => !only || only.split(',').includes(id));

/** what is wrong with the page as it stands */
const look = (p: Page): Promise<string[]> => p.evaluate(() => {
  const bad: string[] = [];
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) bad.push(`scrolls sideways by ${wide} px`);
  const raw = document.body.innerText.match(/\{[\w.|]+\}|\bNaN\b|\bundefined\b|\bInfinity\b|\[object|\b(?:tr|hb|key|sv|cat|lm|st|ml|in|qk|cu|bn|da|qc|by|law|tl|ph)_[a-z0-9]+/g);
  if (raw) bad.push(`placeholder ${[...new Set(raw)].join(' ')}`);
  for (const i of document.images) if (i.complete && !i.naturalWidth) bad.push(`broken picture ${i.src.slice(-40)}`);
  for (const b of document.querySelectorAll<HTMLElement>('button, summary, select, input:not([type=range])')) {
    const r = b.getBoundingClientRect();
    if (!r.width) continue;
    const more = getComputedStyle(b, '::before');
    const rim = more.content !== 'none' && more.position === 'absolute' ? parseFloat(more.height) : 0; // an invisible rim counts
    if (Math.max(r.height, rim) < 43.5 || r.width < 43.5) bad.push(`small button "${(b.textContent || b.getAttribute('aria-label') || '').slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return bad;
});

let wrong = 0, views = 0;
const browser = await launch();
await Promise.all(screens.split(',').map(async (screen) => {
  const [width, height] = SCREENS[screen]!;
  const phone = width < 800;
  for (const id of ids) {
    const c = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone });
    const found = new Set<string>();
    let at = '';
    try {
      await seed(c, { [K]: encode(await cp(id), Date.now()) });
      const p = await c.newPage();
      p.on('pageerror', (e) => found.add(`page error ${e.message.slice(0, 160)}`));
      p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') found.add(`console ${m.text().slice(0, 160)}`); });
      p.on('response', (r) => { if (r.status() >= 400) found.add(`HTTP ${r.status()} ${r.url().slice(-60)}`); });
      const view = async (name: string) => {
        await sleep(300); views++; at = name;
        for (const x of await look(p)) found.add(`${name}: ${x}`);
        if (shots) await p.screenshot({ path: `${shots}/${id}.${screen}.${name}.png` });
      };
      const shut = async () => { for (let i = 0; i < 3 && await p.locator('dialog[open]').count(); i++) { await p.keyboard.press('Escape'); await sleep(150); }
        for (let i = 0; i < 4 && await p.getByTestId('hint').count(); i++) { await p.getByTestId('hint').getByRole('button').click({ timeout: 1000 }).catch(() => undefined); await sleep(200); } }; // a hint lies over the head of the house
      await p.goto(URL0); await p.locator('.head').waitFor(); await sleep(700);
      await view('start');
      if (!(await p.getByTestId('finale').count())) { // the last scene lies over everything
        await shut(); await view('house');
        for (const [name, what] of [['why', '.income'], ['shelf', '[data-testid=shelf-1] .shelf-art'], ['rules', 'button.rules-slim, button.rules'], ['settings', '.head-gear']] as const) {
          const b = p.locator(what).filter({ visible: true }).first();
          if (!(await b.count())) continue;
          await b.click({ timeout: 3000 }); await view(name); await shut();
        }
        for (let t = 1; t < await p.locator('.tab').count(); t++) {
          const tab = p.locator('.tab').nth(t);
          if (await tab.isDisabled()) continue;
          await tab.click({ timeout: 3000 }); await view(`tab${t}`); await shut();
          const parts = await p.locator('[data-testid^="part-"]').evaluateAll((l) => l.map((x) => (x as HTMLElement).dataset.testid!));
          for (const part of parts) { await p.getByTestId(part).click({ timeout: 3000 }); await view(part); }
        }
      }
    } catch (e) { const m = String((e as Error).message); found.add(`the walk stopped after "${at}": ${m.split('\n')[0]} ${/<.*intercepts pointer events/.exec(m)?.[0].slice(0, 160) ?? ''}`); }
    await c.close();
    wrong += found.size;
    log(`${found.size ? 'BAD' : 'ok '} ${screen} ${id}${[...found].map((x) => `\n      ${x}`).join('')}`);
  }
}));
await browser.close();
log(`${ids.length} checkpoints, ${views} views, ${wrong} problems`);
process.exit(wrong ? 1 : 0);
