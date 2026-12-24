// The cats choose their seats from the second house on, until somebody moves one by hand.
import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../src/engine/index.ts';
import { openWith, played } from './house/saves.ts';
import { firstKeys } from './meta/state.ts';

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
  await expect(page.getByTestId('play-sweep')).toHaveAttribute('aria-pressed', 'true');
  // no second opinion while they choose: neither a marked posture nor the dot on the Cats button
  await expect(page.locator('.seg-postures .best')).toHaveCount(0);
  await expect(page.getByTestId('better-seat')).toHaveCount(0);
});

test('a cat moved by hand stays: the player decides in this house, also after a Topple and a reload', async ({ page }) => {
  await openWith(page, house2(), { ...READ, autoSeats: false }); // as version 0.7 stored it
  await cats(page);
  const own = page.getByTestId('play-own');
  await expect(own).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1500);
  expect((await seats(page)).every((x) => x.includes('Nap'))).toBe(true);
  await page.getByTestId('play-sweep').click();
  await expect.poll(async () => (await seats(page)).filter((x) => !x.includes('Nap')).length, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.locator('.cat-row').first().getByRole('button', { name: /^(Nap|Shove)/ }).last().click();
  await expect(own).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await cats(page);
  await expect(own).toHaveAttribute('aria-pressed', 'true');
});

test('in the first house nobody seats them', async ({ page }) => {
  await openWith(page, played(90, { until: (g) => g.view(0)?.loop === 4 && g.view(0)!.loopTime > 5 }), { hints: ['learn-nap', 'learn-jobs', 'learn-van', 'learn-zoom'] });
  await cats(page);
  await expect(page.locator('.cat-row').first()).toBeVisible();
  await expect(page.getByTestId('play-style')).toHaveCount(0);
});

test('at the door: how will you play it? The times follow, and the house keeps the answer', async ({ page }) => {
  await openWith(page, firstKeys(), READ);
  await page.locator('.tab').filter({ hasText: 'Street' }).click();
  const times = async () => {
    const all = page.getByTestId('offer-time').locator('b');
    await expect(all.filter({ hasText: '…' })).toHaveCount(0, { timeout: 20_000 });
    return (await all.allTextContents()).map((x) => parseInt(x, 10));
  };
  await expect(page.getByTestId('play-sweep')).toHaveAttribute('aria-pressed', 'true');
  const quick = await times();
  await page.getByTestId('play-alone').click();
  const calm = await times();
  expect(quick).toHaveLength(3);
  calm.forEach((min, i) => expect(min).toBeGreaterThan(quick[i]!));
  await page.getByTestId('move-in').first().click();
  await expect(page.getByTestId('shelf-0')).toBeVisible();
  await cats(page);
  await expect(page.getByTestId('play-alone')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cat-row')).not.toHaveCount(0);
});

test('where a Key Sweeps by itself there is no question at the door, and in the house one between the cats and you', async ({ page }) => {
  await openWith(page, firstKeys((g) => { g.s.permanentKeys = ['key_t3']; }), { ...READ, play: 'alone' });
  await page.locator('.tab').filter({ hasText: 'Street' }).click();
  await expect(page.getByTestId('offer-time').first()).toBeVisible();
  await expect(page.getByTestId('play-style')).toHaveCount(0);
  await page.getByTestId('move-in').first().click();
  await expect(page.getByTestId('shelf-0')).toBeVisible();
  await cats(page);
  await expect(page.getByTestId('play-style').getByRole('button')).toHaveText(['The cats choose', 'My seats']);
  await expect(page.getByTestId('play-sweep')).toHaveAttribute('aria-pressed', 'true'); // "without" is no longer true
});
