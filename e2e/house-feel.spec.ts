// What the house screen answers to a tap, and what it says before one. Same rules as house.spec.ts: no error, no sideways scrolling.
import { expect, test as base, type Page } from '@playwright/test';
import type { Game } from '../src/engine/index.ts';
import { openWith, played } from './house/saves.ts';
import { clear, milestone, part, start, tab } from './meta/open.ts';

let allowed = false; // one test breaks a panel on purpose
const test = base.extend<{ clean: void }>({
  clean: [async ({ page }, use) => {
    allowed = false;
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await use();
    if (!allowed) expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }, { auto: true }],
});
const HINTS = ['push', 'stock', 'seat', 'product', 'goal', 'why', 'sweep', 'max', 'full', 'nap', 'second', 'packing', 'posture-knead', 'posture-stare', 'posture-nap'];
const READ = { hints: HINTS };
const fillTop = (g: Game) => { const top = g.view(0)!.shelves.find((x) => x.need !== null)!; g.s.households[0]!.house!.items[top.goods] = top.need!; };
const inLoop = (loop: number, edit?: (g: Game) => void) => played(90, { until: (g) => g.view(0)?.loop === loop && g.view(0)!.loopTime > 60, edit });
const phone = (page: Page) => page.viewportSize()!.width < 740;
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

test('one saucer is drawn at the start, and a push throws it down', async ({ page }) => {
  await openWith(page, null, READ);
  await expect(page.getByTestId('shelf-0').locator('.good')).toHaveCount(1);
  await expect(page.getByTestId('items')).toHaveText('0'); // a picture, not an item
  await button(page, 'Push').click();
  await expect.poll(() => page.locator('.drop').evaluateAll((all) => all.filter((x) => x.childElementCount > 0).length)).toBe(1);
  await expect(page.locator('.plus').first()).toHaveText('+1');
  for (let i = 0; i < 12; i++) await button(page, 'Push').click();
  await expect(page.locator('.drop')).toHaveCount(6); // the pool never grows
});

test('with reduced motion a push only says +1', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openWith(page, null, READ);
  await button(page, 'Push').click();
  await expect(page.locator('.plus').first()).toHaveText('+1');
  expect(await page.locator('.drop').evaluateAll((all) => all.filter((x) => x.childElementCount > 0).length)).toBe(0);
});

test('a Topple shows its factor before anything else speaks, and a tap ends it', async ({ page }) => {
  await openWith(page, inLoop(2, fillTop), READ);
  await button(page, 'Topple').click();
  await expect(page.getByTestId('stamp')).toContainText('×');
  await expect(page.getByTestId('draft')).toHaveCount(0);
  await page.waitForTimeout(300);
  await page.mouse.click(5, 300);
  await expect(page.getByTestId('stamp')).toHaveCount(0, { timeout: 400 });
  await expect(page.getByTestId('draft')).toBeVisible();
});

test('the last Topple: the house comes down, then the report', async ({ page }) => {
  await openWith(page, inLoop(5, fillTop), READ);
  await button(page, 'Topple').click();
  await expect(page.getByTestId('house-fall')).toBeVisible();
  await expect(page.getByTestId('house-done')).toHaveCount(0);
  await expect(page.getByTestId('house-done')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.toast')).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('a refused Stock flashes what is missing, without a message', async ({ page }) => {
  await openWith(page, inLoop(5, (g) => { g.s.households[0]!.house!.cash = 0; }), READ);
  const id = await page.locator('.shelf:has(.tag[data-why="cash"])').first().getAttribute('data-testid'); // the dearest one, or the income pays it meanwhile
  const stock = page.getByTestId(id!).locator('.tag');
  await stock.click({ force: true });
  await expect(stock).toContainText('short');
  await expect(page.locator('.toast')).toHaveCount(0);
});

test('Max is remembered after a reload', async ({ page }) => {
  await openWith(page, played(20), READ);
  await button(page, 'Max').click();
  await page.reload();
  await expect(button(page, 'Max')).toHaveAttribute('aria-pressed', 'true');
});

for (const [width, height] of [[390, 844], [360, 740], [390, 664]] as const) test(`all seven buy buttons are in reach at ${width}×${height}`, async ({ page }) => {
  test.skip(!phone(page), 'phones only');
  await page.setViewportSize({ width, height });
  await openWith(page, inLoop(5), READ);
  await expect(page.locator('.tag')).toHaveCount(7);
  const bar = (await page.locator('.action-bar').boundingBox())!.y;
  for (const tag of await page.locator('.tag').all()) {
    const box = (await tag.boundingBox())!;
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThanOrEqual(bar);
    expect(await tag.evaluate((x: HTMLElement) => x.offsetHeight)).toBeGreaterThanOrEqual(44); // the box is still growing in
  }
});

test('the Cats sheet says what each posture brings and marks the best', async ({ page }) => {
  await openWith(page, inLoop(3), READ);
  if (phone(page)) await button(page, /Cats/).first().click();
  const best = page.locator('.seg-postures .best').first();
  await expect(best).toBeVisible();
  await expect(best).toContainText(/[+−×]\d/);
  for (const text of await page.locator('.seg-postures small').allTextContents()) expect(text).not.toBe('');
});

test('a Habit card says what it does right now', async ({ page }) => {
  await openWith(page, inLoop(2, fillTop), READ);
  await button(page, 'Topple').click();
  const now = page.getByTestId('draft').getByTestId('habit-now');
  await expect(now).toHaveCount(3);
  for (const line of await now.allTextContents()) expect(line).toMatch(/\d|next Sweep|As soon as|over time/); // a number, or when it begins
});

test('one item before the end the buttons say what they do to the clock', async ({ page }) => {
  await openWith(page, inLoop(3, (g) => { fillTop(g); const h = g.s.households[0]!.house!; h.items[g.view(0)!.shelves.find((x) => x.need !== null)!.goods]!--; }), READ);
  await expect(page.locator('.tag, .sweep').filter({ hasText: /[+−]\d.*s|[+−]\d+:\d\d/ }).first()).toBeVisible();
});

test('the hint on the Zoomies bar wraps on every phone', async ({ page }) => {
  await openWith(page, played(90, { until: (g) => g.view(0)?.loop === 1 && g.view(0)!.zoom >= 1 && g.view(0)!.loopTime > 20 }), { hints: HINTS.filter((x) => x !== 'full') });
  await expect(page.locator('.hint-zoom')).toBeVisible();
  for (const width of phone(page) ? [412, 390, 360, 320] : [1280]) {
    await page.setViewportSize({ width, height: 800 });
    const box = (await page.locator('.hint-zoom').boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('a Dare left before its first Topple: the House tab goes on', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => clear(g)));
  await part(page, 'Street', 'extras');
  await page.getByTestId('dare-go').first().click();
  await expect(page.getByTestId('shelf-0')).toBeVisible();
  if (phone(page)) await button(page, /Next/).first().click();
  await button(page, 'Leave this house').first().click();
  await button(page, 'Leave it standing').click();
  await expect(page.getByTestId('house-done')).toContainText('Left standing');
  await expect(page.getByTestId('broken')).toHaveCount(0);
  await tab(page, 'Street');
  await tab(page, 'House');
  await expect(page.getByTestId('next-house').first()).toBeVisible();
});

test('a broken panel says so, and only that panel', async ({ page }) => {
  allowed = true;
  await page.addInitScript(() => {
    const repeat = String.prototype.repeat;
    String.prototype.repeat = function (n) { if (sessionStorage.getItem('break') && String(this) === '★') throw new Error('on purpose'); return repeat.call(this, n); };
  });
  await openWith(page, inLoop(5, fillTop), READ);
  await expect(page.getByTestId('shelf-0')).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('break', '1'));
  await button(page, 'Topple').click();
  const broken = page.getByTestId('broken');
  await expect(broken).toBeVisible({ timeout: 6000 });
  await expect(broken.getByRole('button', { name: /^Reload/ })).toBeVisible();
  await expect(page.locator('.head')).toBeVisible();
  await broken.getByRole('button', { name: 'Try again' }).click();
  await expect(broken).toBeVisible(); // still broken: it says so again
  await page.evaluate(() => sessionStorage.removeItem('break'));
  await broken.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('house-done')).toBeVisible();
});

test('replaced games are kept, said before one must go, and can be deleted', async ({ page }) => {
  await openWith(page, played(20), READ);
  await button(page, 'Settings').click();
  await button(page, 'Start over').click();
  const drops = page.getByTestId('drops');
  for (let i = 0; i < 3; i++) {
    await expect(drops).toHaveCount(0);
    await button(page, 'Yes, start over').click();
    await expect(button(page, 'Yes, start over')).toHaveCount(0);
    await page.waitForTimeout(1200); // an own time for each of them
    await button(page, 'Start over').click();
  }
  await expect(drops).toContainText('This one goes for good');
  await button(page, 'Older copies').click();
  const rows = page.getByTestId('copies').locator('.copy').filter({ hasText: 'An earlier game' });
  await expect(rows).toHaveCount(3);
  await rows.first().getByRole('button', { name: 'Delete' }).click();
  await expect(rows).toHaveCount(3); // not before the yes
  await button(page, 'Yes, delete it').click();
  await expect(rows).toHaveCount(2);
  const old = rows.last(); // the one that was played for 20 minutes
  await old.getByRole('button', { name: 'Open' }).click();
  await old.getByRole('button', { name: 'Play this one' }).click();
  await expect(page.getByTestId('shelf-1')).toBeVisible();
});
