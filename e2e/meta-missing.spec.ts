// Every push publishes new files and deletes the old ones, so a page that stayed open asks for files that are gone.
// These tests take the files away: the ending must always have a way out, and everything else must say what helps.
import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { complaints, milestone, pushing, start, tab } from './meta/open.ts';

/** what the browser itself writes about a file that is gone, and nothing else */
const EXPECTED = /Failed to load resource|dynamically imported module|Unable to preload CSS|No style:/;
test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'scrolls sideways').toBeLessThanOrEqual(0);
  expect((complaints.get(page) ?? []).filter((x) => !EXPECTED.test(x))).toEqual([]);
});

/** The first `times` requests for this file fail as they do after a new version. Returns the addresses asked for. */
async function gone(page: Page, file: string, times = Infinity): Promise<string[]> {
  const asked: string[] = [];
  await page.route(new RegExp(`/assets/${file}-[^/]*\\.(js|css)`), (r) => {
    asked.push(r.request().url());
    return asked.length <= times ? r.fulfill({ status: 404, contentType: 'text/html', body: 'gone' }) : r.continue();
  });
  return asked;
}
/** second tries: they have an address of their own */
const second = (asked: string[]) => asked.filter((x) => x.includes('?again='));
async function pushAll(page: Page): Promise<void> {
  for (let i = 0; i < 15; i++) await page.getByTestId('push-moon').click();
}
// the admin password would be in the trace
test.use({ trace: 'off' });
const finale = (page: Page) => page.getByTestId('finale');
const offer = (page: Page) => page.locator('.not-here:not(.not-here-inside)');

test('the ending without its picture: a plain Moon, the text, a button', async ({ page }) => {
  await gone(page, 'finale');
  await start(page, await milestone('moon-4', pushing));
  await expect(finale(page).getByTestId('finale-plain')).toBeVisible();
  await expect(finale(page).getByTestId('missing-reload')).toBeVisible(); // before the last push a reload still brings the picture
  await pushAll(page);
  await expect(finale(page)).toContainText('The Moon is on the floor', { timeout: 6000 });
  await page.getByTestId('finale-end').click();
  await expect(finale(page)).toHaveCount(0);
  await expect(page.getByTestId('street')).toBeVisible();
});

test('the ending while its picture never answers: the button comes all the same', async ({ page }) => {
  await page.route(/\/assets\/finale-/, () => { /* no answer */ });
  await start(page, await milestone('moon-4', pushing));
  await pushAll(page);
  await page.getByTestId('finale-end').click({ timeout: 6000 });
  await expect(finale(page)).toHaveCount(0);
});

test('the picture of the ending fails once, the second try brings it', async ({ page }) => {
  const asked = await gone(page, 'finale', 1);
  await start(page, await milestone('moon-4', pushing));
  await expect(finale(page).locator('.mf')).toBeVisible();
  expect(second(asked)).toHaveLength(1);
  await expect(page.getByTestId('missing')).toHaveCount(0);
});

test('the picture of the ending is there long before the ending', async ({ page }) => {
  const asked = await gone(page, 'finale', 0);
  await start(page, await milestone('town-1'));
  await expect.poll(() => asked.length, { timeout: 8000 }).toBeGreaterThan(0);
});

test('a reload while the Moon falls: the ending comes again until it was seen, then from the Book', async ({ page }) => {
  test.setTimeout(90_000);
  await start(page, await milestone('moon-4', pushing));
  await pushAll(page);
  await expect(finale(page)).toContainText('It takes its time.');
  for (let i = 0; i < 2; i++) {
    await page.reload();
    await expect(finale(page)).toContainText('It takes its time.');
  }
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape'); // browsers let the second one through
  await expect(page.getByTestId('finale-end')).toBeVisible({ timeout: 20_000 });
  await page.reload(); // on the last page of it, still not closed
  await page.getByTestId('finale-end').click({ timeout: 20_000 });
  await page.reload();
  await expect(page.locator('.head')).toBeVisible();
  await expect(finale(page)).toHaveCount(0);

  await tab(page, 'Book');
  await page.getByTestId('finale-again').click();
  await expect(finale(page).locator('.mf')).toBeVisible();
  await finale(page).getByRole('button', { name: 'Close' }).click();
  await expect(finale(page)).toHaveCount(0);
  await expect(page.getByTestId('book')).toBeVisible();
  await page.getByTestId('finale-again').click();
  await expect(finale(page).getByRole('button', { name: 'Close' })).toBeFocused(); // the dialog is open: before that Escape belongs to the page
  await page.keyboard.press('Escape');
  await expect(finale(page)).toHaveCount(0);
});

test('before the end the Book does not speak of it', async ({ page }) => {
  await start(page, await milestone('moon-4'));
  await tab(page, 'Book');
  await expect(page.getByTestId('book')).toBeVisible();
  await expect(page.getByTestId('finale-again')).toHaveCount(0);
});

test('town pictures are gone: one more try, then the offer; a reload saves first and brings them', async ({ page }) => {
  const asked = await gone(page, 'town');
  await start(page, await milestone('town-4'));
  await tab(page, 'Map');
  await expect(offer(page)).toContainText('did not arrive');
  expect(second(asked)).toHaveLength(1); // 25 plots, one more try
  await page.unrouteAll();
  const before = await page.evaluate(() => { (window as { old?: boolean }).old = true; return JSON.parse(localStorage.getItem('cat_idle_game:save')!).at as number; });
  await page.getByTestId('missing-reload').click();
  await expect.poll(() => page.evaluate(() => (window as { old?: boolean }).old ?? false).catch(() => true)).toBe(false);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cat_idle_game:save')!).at as number)).toBeGreaterThanOrEqual(before);
  await tab(page, 'Map');
  await expect(page.locator('.art-svg, svg').first()).toBeVisible();
  await expect(offer(page)).toHaveCount(0);
});

test('no connection: no reload into nothing, and the pictures come back with it', async ({ page, context }) => {
  await gone(page, 'town');
  await start(page, await milestone('town-4'));
  await tab(page, 'Map');
  await expect(offer(page)).toBeVisible();
  await context.setOffline(true);
  await page.getByTestId('missing-reload').click();
  await expect(offer(page)).toContainText('No connection');
  await expect(page.locator('.head')).toBeVisible();
  await page.unrouteAll();
  await context.setOffline(false);
  await expect(offer(page)).toHaveCount(0);
});

test('a late scene is gone: the house plays on, and the offer can be put away', async ({ page }) => {
  await gone(page, 'scenes-late');
  await start(page, await milestone('eclipse-3'));
  await expect(offer(page)).toBeVisible();
  await offer(page).getByRole('button', { name: 'Later' }).click();
  await expect(offer(page)).toHaveCount(0);
  await tab(page, 'Street');
  await tab(page, 'House');
  await expect(offer(page)).toHaveCount(0); // told once
});

test('the admin login is gone even after the page renewed itself: the offer, each time somebody asks', async ({ page }) => {
  const asked = await gone(page, 'login');
  await start(page, await milestone('litter-1'));
  const renewed = page.waitForEvent('framenavigated');
  await page.keyboard.press('Control+Alt+KeyM');
  await renewed;
  await expect(offer(page)).toBeVisible();
  await offer(page).getByRole('button', { name: 'Later' }).click();
  await page.keyboard.press('Control+Alt+KeyM');
  await expect(offer(page)).toBeVisible();
  expect(second(asked)).toHaveLength(3); // the old page, the new page, and again on request: it does not go round in circles
});

test('the admin style is gone once: the second try brings it', async ({ page }) => {
  await gone(page, 'admin', 1);
  await start(page, await milestone('litter-1'));
  await page.keyboard.press('Control+Alt+KeyM');
  await expect(page.getByTestId('admin-login')).toBeVisible();
  await expect(offer(page)).toHaveCount(0);
});

const file = new URL('../.private/admin-password.txt', import.meta.url);
const secret = (process.env.ADMIN_PASSWORD ?? (existsSync(file) ? readFileSync(file, 'utf8') : '')).trim();
test.describe('with the password', () => {
  test.skip(!secret, 'no admin password on this machine');
  async function enter(page: Page): Promise<void> {
    await start(page, await milestone('litter-1'));
    await page.keyboard.press('Control+Alt+KeyM');
    await expect(page.getByTestId('admin-login')).toBeVisible();
    await page.evaluate((p) => { (document.querySelector('[data-testid=admin-login] input[name=password]') as HTMLInputElement).value = p; }, secret);
    await page.getByTestId('admin-login').getByRole('button', { name: 'Unlock' }).click();
    await page.getByRole('button', { name: 'Copy of my game' }).click({ timeout: 15_000 });
  }
  test('the panel is gone: no test game without its banner, back to the real one', async ({ page }) => {
    const asked = await gone(page, 'panel');
    await enter(page);
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('cat_idle_game:admin-mode')).catch(() => '1'), { timeout: 10_000 }).toBeNull();
    await expect(page.locator('.head')).toBeVisible();
    expect(second(asked)).toHaveLength(1);
  });
  test('the recorded games are gone: the panel works, and the offer stands', async ({ page }) => {
    await gone(page, 'checkpoints.gen');
    await enter(page);
    await expect(page.getByTestId('admin-banner')).toBeVisible();
    await page.locator('#admin summary', { hasText: 'Checkpoints' }).click();
    await expect(offer(page)).toBeAttached({ timeout: 10_000 });
  });
});
