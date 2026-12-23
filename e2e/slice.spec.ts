import { expect, test } from '@playwright/test';

test('push, stock, seat a cat, reload: nothing is lost and nothing complains', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./');
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Push', exact: true }).click();
  const shelf = page.getByTestId('shelf-0');
  await shelf.getByRole('button', { name: /^Stock/ }).click();
  await expect(shelf.getByTestId('items')).toHaveText('1');
  const seat = page.getByTestId('cat_pudding-shove').first();
  await shelf.locator('.shelf-art').click(); // who sits here?
  await seat.click();
  await expect(seat).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(shelf.getByTestId('items')).toHaveText('1');
  await shelf.locator('.shelf-art').click();
  await expect(seat).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
