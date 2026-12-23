// The admin panel in a real browser. Needs the owner's password: ADMIN_PASSWORD or .private/admin-password.txt; skipped without it.
import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openWith, played } from './house/saves.ts';

const file = new URL('../.private/admin-password.txt', import.meta.url);
const secret = (process.env.ADMIN_PASSWORD ?? (existsSync(file) ? readFileSync(file, 'utf8') : '')).trim();
test.skip(!secret, 'no admin password on this machine');
// the password would be in the trace
test.use({ trace: 'off' });

const realSlot = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('cat_idle_game:save')).sort()));
const banner = (page: Page) => page.getByTestId('admin-banner');
const note = (page: Page) => page.getByTestId('admin-note');
const part = (page: Page, title: string) => page.locator('#admin summary', { hasText: title }).click();

let problems: string[] = [];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
});
test.afterEach(() => { expect(problems).toEqual([]); });

async function unlock(page: Page): Promise<void> {
  const login = page.getByTestId('admin-login');
  await expect(login).toBeVisible();
  await page.evaluate((p) => { (document.querySelector('[data-testid=admin-login] input[name=password]') as HTMLInputElement).value = p; }, secret);
  await login.getByRole('button', { name: 'Unlock' }).click();
  await expect(login.getByRole('button', { name: 'Copy of my game' })).toBeVisible({ timeout: 15_000 });
}
async function enter(page: Page, minutes = 3): Promise<void> {
  await openWith(page, played(minutes));
  await page.goto('./?admin');
  await unlock(page);
  await page.getByRole('button', { name: 'Copy of my game' }).click();
  await expect(banner(page)).toBeVisible();
}

test('without the password there is no panel, and players do not download it', async ({ page }) => {
  const files: string[] = [];
  page.on('request', (r) => files.push(r.url()));
  await openWith(page, null);
  await expect(page.locator('.head-moon')).toBeVisible();
  expect(files.filter((f) => /panel|login|checkpoints/.test(f))).toEqual([]);
  await page.keyboard.press('Control+Alt+KeyM');
  const login = page.getByTestId('admin-login');
  await login.locator('input').fill('wrong');
  await login.getByRole('button', { name: 'Unlock' }).click();
  await expect(login.getByRole('alert')).toHaveText('Wrong password.', { timeout: 15_000 });
  await login.getByRole('button', { name: 'Close' }).click();
  await expect(login).toHaveCount(0);
  // the mode alone, set by hand, does nothing
  await page.evaluate(() => sessionStorage.setItem('cat_idle_game:admin-mode', '1'));
  await page.reload();
  await expect(page.locator('.head-moon')).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

test('a long press on the Moon asks for the password, a tap does not', async ({ page }) => {
  await openWith(page, null);
  const box = (await page.locator('.head-moon').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await page.mouse.up();
  await page.waitForTimeout(3000);
  await expect(page.getByTestId('admin-login')).toHaveCount(0);
  await page.mouse.down();
  await expect(page.getByTestId('admin-login')).toBeVisible({ timeout: 6000 });
  await page.mouse.up();
});

test('a visit: every layer in seconds, skips, absence, and the real game untouched', async ({ page }) => {
  test.setTimeout(120_000);
  await enter(page);
  const before = await realSlot(page);

  await part(page, 'Go to a run');
  for (const [kind, seen] of [['litter', 'Street'], ['district', 'District'], ['country', 'Country'], ['eclipse', 'Eclipse'], ['moon', 'New Moon'], ['finale', 'Finale'], ['endless', 'Endless']] as const) {
    await page.getByLabel('Run', { exact: true }).selectOption({ label: seen });
    await page.getByRole('button', { name: 'Go', exact: true }).click();
    await expect.poll(() => page.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem('cat_idle_game:admin:save')!).data ?? '{}')).then((s) => s.run?.kind).catch(() => null), { timeout: 20_000 }).toBe(kind);
  }

  await part(page, 'Checkpoints');
  const jumps = page.getByTestId('admin-checkpoints').locator('.adm-chips button');
  for (let i = 0, n = await jumps.count(); i < n; i += 4) {
    const button = jumps.nth(i);
    await button.click();
    await expect(note(page)).toHaveText(`${await button.innerText()}: Loaded.`);
  }
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await expect(note(page)).toContainText('Loaded');
  await page.getByRole('checkbox', { name: 'Autoplay' }).check();
  await page.getByRole('button', { name: '1 h', exact: true }).first().click();
  await expect(note(page)).toContainText(/Skipped .*: [1-9]\d* Topples/, { timeout: 40_000 });
  await page.getByRole('button', { name: 'x100', exact: true }).click();
  await expect(banner(page)).toContainText('x100');

  await page.getByRole('button', { name: '8 h', exact: true }).last().click(); // come back after
  await expect(banner(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 30_000 }); // the welcome of the real absence code
  expect(await realSlot(page)).toBe(before);

  await page.keyboard.press('Escape');
  await page.locator('#admin').getByRole('button', { name: 'Leave' }).click();
  await expect(banner(page)).toHaveCount(0);
  await expect(page.locator('.head-moon')).toBeVisible();
  // the real game goes on where it was: same game, same run, moments later
  const state = (raw: string) => JSON.parse(JSON.parse(raw).data) as { seed: number; t: number; run: { kind: string } };
  const was = state((JSON.parse(before) as [string, string][]).find(([k]) => k === 'cat_idle_game:save')![1]);
  const is = state((await page.evaluate(() => localStorage.getItem('cat_idle_game:save')))!);
  expect([is.seed, is.run.kind]).toEqual([was.seed, was.run.kind]);
  expect(is.t - was.t).toBeLessThan(120);
});

test('"Finish the run" answers from late checkpoints, can be stopped, and says what to do when there is nothing to finish', async ({ page }) => {
  test.setTimeout(120_000);
  await enter(page);
  await part(page, 'Checkpoints');
  await part(page, 'Go to a run');
  const finish = page.getByRole('button', { name: 'Finish the run' });
  const jumps = page.getByTestId('admin-checkpoints').locator('.adm-chips button');
  await expect(jumps.first()).toBeVisible(); // the list is a chunk of its own
  const names = await jumps.allInnerTexts();
  const eclipse = names.filter((x) => /Eclipse/.test(x));
  expect(eclipse.length).toBeGreaterThan(1);
  for (const name of [eclipse[0]!, eclipse.at(-1)!]) {
    await jumps.getByText(name, { exact: true }).click();
    await expect(note(page)).toHaveText(`${name}: Loaded.`, { timeout: 30_000 });
    await finish.click();
    await expect(note(page)).toContainText(/is finished\. [\d.]+ s\./, { timeout: 60_000 });
  }
  await finish.click();
  await expect(note(page)).toContainText('is finished already. "Go" starts a later run');
  await jumps.getByText(eclipse.at(-1)!, { exact: true }).click();
  await expect(note(page)).toContainText('Loaded.', { timeout: 30_000 });
  await finish.click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(note(page)).toContainText('Nothing changed.');
});

test('fits 360 px, scrolls nothing sideways and leaves the game in reach', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await enter(page);
  for (const title of ['Checkpoints', 'Go to a run', 'Give', 'Unlock', 'Habits', 'Any house', 'Statistics', 'State']) await part(page, title);
  const size = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, body: document.querySelector('.adm-body')!.scrollWidth - document.querySelector('.adm-body')!.clientWidth }));
  expect(size.page).toBeLessThanOrEqual(360);
  expect(size.body).toBeLessThanOrEqual(0);
  const strip = (await page.locator('#admin').boundingBox())!;
  const head = (await page.locator('.head').boundingBox())!;
  expect(head.y).toBeGreaterThanOrEqual(strip.y + strip.height - 1);
  expect(strip.height).toBeLessThan(640 * 0.55);
  await page.locator('#admin').getByRole('button', { name: 'Hide' }).click();
  expect((await page.locator('#admin').boundingBox())!.height).toBeLessThanOrEqual(44);
});

test('the settings have a way in, and a page older than the published version renews itself and asks', async ({ page }) => {
  await openWith(page, played(3));
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByTestId('admin-open').click();
  await expect(page.getByTestId('admin-login')).toBeVisible();
  await page.reload();
  await expect(page.locator('.head-moon')).toBeVisible();
  let lost = 0;
  await page.route(/\/assets\/(login|admin)-/, (r) => { lost++; return r.fulfill({ status: 404, contentType: 'text/html', body: 'gone' }); });
  page.once('framenavigated', () => { void page.unrouteAll(); }); // the new page has its files
  await page.keyboard.press('Control+Alt+KeyM');
  await unlock(page);
  expect(lost).toBeGreaterThan(0);
  problems = problems.filter((x) => !/Failed to load resource|dynamically imported module|Unable to preload CSS|No style:/.test(x));
});
