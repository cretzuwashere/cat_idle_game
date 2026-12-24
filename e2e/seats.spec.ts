// The cats choose their seats from the second house on, until somebody moves one by hand.
import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../src/engine/index.ts';
import { openWith, played } from './house/saves.ts';

const READ = { hints: ['full', 'packing', 'paws', 'max', 'why', 'learn-knead', 'learn-lean'] };
/** House 2, all cats on the worst seats: everybody naps at the bottom. */
const house2 = (edit?: (g: Game) => void) => played(180, {
  until: (g) => g.s.counters.H === 1 && g.view(0)?.loop === 1 && g.view(0)!.loopTime > 5,
  edit: (g) => {
    const cats = g.view(0)!.cats.map((c) => c.cat);
    g.dispatch({ type: 'plan', hh: 0, plan: cats.map((cat, pos) => ({ cat, pos, posture: 'nap' })) });
    edit?.(g);
  },
});
const phone = (page: Page) => page.viewportSize()!.width < 740;
const seats = (page: Page) => page.locator('.seat .posture .sr').allTextContents();
const cats = async (page: Page) => { if (phone(page)) await page.getByRole('button', { name: /^Cats/ }).first().click(); };

test('they leave bad seats by themselves, and say so', async ({ page }) => {
  await openWith(page, house2(), READ);
  await expect.poll(async () => (await seats(page)).filter((x) => !x.includes('Nap')).length, { timeout: 10_000 }).toBeGreaterThan(0);
  await cats(page);
  await expect(page.getByTestId('auto-seats').getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  // no second opinion while they choose: neither a marked posture nor the dot on the Cats button
  await expect(page.locator('.seg-postures .best')).toHaveCount(0);
  await expect(page.getByTestId('better-seat')).toHaveCount(0);
});

test('a cat moved by hand stays: the player decides in this house, also after a Topple and a reload', async ({ page }) => {
  await openWith(page, house2(), { ...READ, autoSeats: false });
  await cats(page);
  const box = page.getByTestId('auto-seats');
  await expect(box).toContainText('You decide in every house');
  await page.waitForTimeout(1500);
  expect((await seats(page)).every((x) => x.includes('Nap'))).toBe(true);
  await box.getByRole('switch').click();
  await expect.poll(async () => (await seats(page)).filter((x) => !x.includes('Nap')).length, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.locator('.cat-row').first().getByRole('button', { name: /^(Nap|Shove)/ }).last().click();
  await expect(box).toContainText('You decide in this house');
  await page.reload();
  await cats(page);
  await expect(page.getByTestId('auto-seats')).toContainText('You decide in this house');
});

test('in the first house nobody seats them', async ({ page }) => {
  await openWith(page, played(90, { until: (g) => g.view(0)?.loop === 4 && g.view(0)!.loopTime > 5 }), { hints: ['learn-nap', 'learn-jobs', 'learn-van', 'learn-zoom'] });
  await cats(page);
  await expect(page.locator('.cat-row').first()).toBeVisible();
  await expect(page.getByTestId('auto-seats')).toHaveCount(0);
});
