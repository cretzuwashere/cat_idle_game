// A cat arrives, in a real browser: the shadow on the goal card, one card per cat, her name, her first job, who comes next.
import { expect, test as base, type Page } from '@playwright/test';
import { type CatId, finishHouseNow, type Game, metaViews } from '../src/engine/index.ts';
import { openWith, played } from './house/saves.ts';
import { firstKeys, need, start, tooSmall } from './meta/open.ts';

/** Every test here also fails on any console error and on sideways scrolling. */
const test = base.extend<{ clean: void }>({
  clean: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await use();
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }, { auto: true }],
});
const READ = { hints: ['push', 'stock', 'seat', 'product', 'goal', 'why', 'paws', 'max', 'full', 'second', 'packing', ...['jobs', 'van', 'zoom', 'habits', 'nap', 'lean', 'knead'].map((x) => `learn-${x}`)] };
/** House 1 with a full top shelf: the next tap Topples. Pudding works. */
const ready = (loop: number, edit?: (g: Game) => void) => played(90, { until: (g) => g.view(0)?.loop === loop && g.view(0)!.loopTime > 30, edit: (g) => {
  const top = g.view(0)!.shelves.find((x) => x.need !== null)!;
  g.s.households[0]!.house!.items[top.goods] = top.need!;
  if (!g.view(0)!.cats.length) g.dispatch({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
  edit?.(g);
} });
const card = (page: Page) => page.getByTestId('arrival');
const close = async (page: Page) => { await page.waitForTimeout(400); await page.getByTestId('arrival-close').click(); }; // the first moment belongs to a finger that was still pushing
const never = async (page: Page) => { await page.waitForTimeout(1600); await expect(card(page)).toHaveCount(0); };

test('Professor: a shadow before, then his card; he gets a name and a job, and both are there after a reload', async ({ page }) => {
  await openWith(page, ready(0), READ);
  await expect(page.getByTestId('goal-cat')).toHaveText('Somebody is watching. Topple to let him in.');
  await expect(page.getByTestId('goal')).not.toContainText('Professor');
  await page.locator('.topple').click();
  await expect(page.getByTestId('stamp')).toBeVisible();
  await expect(card(page)).toHaveCount(0); // one after the other
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId('arrival-good')).toContainText('Good at: Stare. Makes the cats beside him stronger.');
  await expect(page.getByTestId('job-stare')).toContainText(/Beside Pudding, push \+\d+%/);
  expect(await tooSmall(page)).toEqual([]);
  const cash = await page.getByTestId('cash').textContent();
  await expect(page.getByTestId('cash')).not.toHaveText(cash!); // the house runs on behind it
  await page.getByTestId('arrival-name').fill('<b>Al</b> the Great');
  await page.waitForTimeout(400);
  await page.getByTestId('job-stare').click();
  await expect(card(page)).toHaveCount(0);
  const saved = () => page.evaluate(() => { const s = JSON.parse(JSON.parse(localStorage.getItem('cat_idle_game:save')!).data); return { names: s.catNames, met: s.catsMet, seats: s.households[0].house.posts.map((p: { cat: string; posture: string }) => `${p.cat} ${p.posture}`) }; });
  await page.reload();
  await expect(page.locator('.head')).toBeVisible();
  expect(await saved()).toEqual({ names: { cat_professor: '<b>Al</b> the' }, met: ['cat_pudding', 'cat_professor'], seats: ['cat_pudding shove', 'cat_professor stare'] });
  if (page.viewportSize()!.width < 740) await page.getByRole('button', { name: /^Cats/ }).first().click();
  await expect(page.getByTestId('row-cat_professor')).toContainText('<b>Al</b> the');
  await never(page);
});

test('a reload brings an open card back; Escape closes it for good and changes nothing', async ({ page }) => {
  await openWith(page, ready(0), READ);
  await page.locator('.topple').click();
  await expect(card(page)).toBeVisible();
  await page.reload();
  await expect(card(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByTestId('resting-cat_professor')).toBeAttached(); // later: he waits on the rug
  await page.reload();
  await expect(page.locator('.head')).toBeVisible();
  await never(page);
});

test('Dumpling waits until the Habit is chosen', async ({ page }) => {
  await openWith(page, ready(3), READ);
  await page.locator('.topple').click();
  await expect(page.getByTestId('draft')).toBeVisible();
  await page.waitForTimeout(700);
  await expect(card(page)).toHaveCount(0);
  await page.getByTestId('draft').locator('.card').first().click();
  await expect(card(page)).toContainText('Good at: Nap.');
  await expect(page.getByTestId('job-nap')).toContainText('Zoomies charge ×');
  await close(page);
  await expect(card(page)).toHaveCount(0);
});

test('Biscuit comes on the result of house 1, without a job; the result names the next cat', async ({ page }) => {
  await openWith(page, ready(5), READ);
  await page.locator('.topple').click();
  await expect(page.getByTestId('house-end')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('next-cat')).toContainText('Noodle: 3 houses to go');
  await expect(card(page)).toContainText('Good at: Knead.');
  await expect(page.getByTestId('arrival-jobs')).toHaveCount(0);
  await expect(page.getByTestId('arrival-close')).toHaveText('Make room for him');
  await close(page);
  await page.getByTestId('step-go').click();
  await expect(page.getByTestId('step-keys')).toHaveAttribute('aria-current', 'step');
  await never(page);
});

test('an old save: nobody who lives there is introduced again', async ({ page }) => {
  const s = played(40);
  expect(s.catsMet).toBeUndefined();
  expect(Object.keys(s.cats).length).toBeGreaterThan(1);
  await openWith(page, s, READ);
  await expect(page.locator('.head')).toBeVisible();
  await never(page);
});

test('two cats at once: one card after the other, still ones without motion, and on 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openWith(page, played(90, { until: (g) => g.view(0)?.loop === 4, edit: (g) => { g.s.catsMet = ['cat_pudding']; } }), { ...READ, motion: 'reduced' });
  await expect(page.getByTestId('arrival-name')).toHaveValue('Professor');
  await expect(card(page)).toHaveCount(1);
  await expect(page.getByTestId('arrival-close')).toBeInViewport({ ratio: 0.99 });
  await close(page);
  await expect(page.getByTestId('arrival-name')).toHaveValue('Dumpling');
  await close(page);
  await never(page);
});

test('house 4 falls and house 5 is queued: Noodle has seated herself, so her card names the seat and offers no job', async ({ page }) => {
  await start(page, firstKeys((g) => {
    const lot = () => ({ kind: 'lot' as const, offer: metaViews(g).offers()[0]!.offer });
    for (let i = 0; i < 3; i++) { need(g.dispatch({ type: 'build', hh: 0, order: lot() }).ok, 'the house can be built'); if (i < 2) finishHouseNow(g, 0); }
    need(g.dispatch({ type: 'queue', hh: 0, orders: [lot()] }).ok, 'house 5 can be queued');
    const h = g.houses[0]!;
    while (h.s.loop < h.spec.loops.length - 1) {
      h.s.items[h.top] = h.spec.loops[h.s.loop]!.need;
      h.refresh();
      need(g.dispatch({ type: 'topple', hh: 0 }).ok, 'the loop can be Toppled');
      while (h.s.drafts.length) h.skipDraft();
    }
    h.s.items[h.top] = h.spec.loops[h.s.loop]!.need;
    h.refresh();
    g.s.catsMet = Object.keys(g.s.cats) as CatId[];
  }), 0, { greet: false });
  await page.locator('.topple').click();
  await expect(page.getByTestId('arrival-name')).toHaveValue('Noodle', { timeout: 9000 });
  await expect(page.getByTestId('arrival-seat')).toHaveText(/^She has chosen a place already: \w+ on the .+\.$/);
  await expect(page.getByTestId('arrival-jobs')).toHaveCount(0);
  await close(page);
  await never(page);
});
