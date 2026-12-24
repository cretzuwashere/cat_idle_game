// Late saves for the browser tests: the milestones the admin page ships, brought into the state a test needs with the real engine.
// The milestones are recorded again whenever the balance changes, and then stand somewhere else: another loop, a finished house, a
// later street. So a test never takes the moment for granted. It asks for what it needs (clear, stand, roomy, nextRun, agreement...),
// takes numbers from the state, and need() stops it with a sentence when the engine cannot get there. The state part is in state.ts,
// without Playwright, so the unit tests use it too.
import { expect, type Locator, type Page } from '@playwright/test';
import type { GameState } from '../../src/engine/index.ts';
import { openWith } from '../house/saves.ts';

export * from './state.ts';

/** Exactly as many Instincts as fit: the button is locked until the last one is chosen. */
export async function pickInstincts(sheet: Locator, n: number): Promise<void> {
  const go = sheet.getByTestId('run-start');
  for (let i = 0; i < n; i++) {
    await expect(go).toHaveAttribute('aria-disabled', 'true');
    await sheet.locator('[data-testid^="pick-in_"][aria-pressed="false"]').first().click();
  }
  await expect(go).toHaveAttribute('aria-disabled', 'false');
}

export const complaints = new WeakMap<Page, string[]>();
export async function start(page: Page, state: GameState, awaySec = 0, { greet = true } = {}): Promise<void> {
  const list: string[] = [];
  complaints.set(page, list);
  page.on('pageerror', (e) => list.push(e.stack ?? String(e)));
  page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
  // a new street or house may bring a cat, and her card covers the page when it comes, sooner or later. greet false = the test is about the card
  if (greet) await page.addLocatorHandler(page.getByTestId('arrival'), () => page.keyboard.press('Escape'));
  await openWith(page, state, { hints: false }, awaySec);
  await expect(page.locator('.head')).toBeVisible();
}
export const tab = (page: Page, name: string) => page.locator('.tab').filter({ hasText: name }).click();
export async function part(page: Page, name: string, id: string): Promise<void> { await tab(page, name); await page.getByTestId(`part-${id}`).click(); }

/** The game as it lies in the storage of the browser after a moment. */
export async function fine(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'scrolls sideways').toBeLessThanOrEqual(0);
  expect(complaints.get(page)).toEqual([]);
}
/** Everything that can be pressed and is smaller than 44 px; an invisible rim counts. */
export const tooSmall = (page: Page): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, summary, select, input:not([type=range])')].flatMap((b) => {
  const r = b.getBoundingClientRect();
  if (!r.width) return [];
  const more = getComputedStyle(b, '::before');
  const rim = more.content !== 'none' && more.position === 'absolute' ? parseFloat(more.height) : 0;
  return Math.max(r.height, rim) < 43.5 || r.width < 43.5 ? [`${b.className} "${(b.textContent || b.getAttribute('aria-label') || '').slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`] : [];
}));
