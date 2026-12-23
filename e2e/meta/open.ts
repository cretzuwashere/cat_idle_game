// Late saves for the browser tests: the milestones the admin page ships, made one step further with the real engine.
import { expect, type Page } from '@playwright/test';
import { listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { type AutoId, finishHouseNow, finishRunNow, Game, type GameState, type HouseholdId, MANUAL } from '../../src/engine/index.ts';
import { AUTOS } from '../../src/content/index.ts';
import { openWith } from '../house/saves.ts';

/** The milestone, with every bot and every choosing helper switched off: nothing moves on before the test does. */
export async function milestone(id: string, edit?: (g: Game) => void): Promise<GameState> {
  const c = (await listCheckpoints()).find((x) => x.id === id);
  if (!c) throw new Error(`no milestone ${id}`);
  const g = Game.load(await openCheckpoint(c));
  g.s.auto.on = { ...g.s.auto.on, au_house: false, au_move: false };
  g.s.auto.autopilot = { on: false, hh: 0, lots: [] };
  for (const h of g.s.households) { h.repeatTower = false; g.dispatch({ type: 'policy', hh: h.id, policy: MANUAL }); }
  edit?.(g);
  return g.s;
}
/** All queues empty, all households idle. Lots that were only queued are open again. */
export function clear(g: Game, also: HouseholdId[] = [0, 1, 2]): void {
  for (const h of g.s.households) if (h.id !== 3) g.dispatch({ type: 'queue', hh: h.id, orders: [] });
  for (const hh of also) for (let i = 0; i < 3 && g.houses[hh]; i++) if (!g.dispatch({ type: 'leave', hh }).ok) finishHouseNow(g, hh);
}
export const runOver = (g: Game): void => { finishRunNow(g); };
export const helpers = (g: Game): void => { g.s.autos = Object.keys(AUTOS) as AutoId[]; };

export const complaints = new WeakMap<Page, string[]>();
export async function start(page: Page, state: GameState, awaySec = 0): Promise<void> {
  const list: string[] = [];
  complaints.set(page, list);
  page.on('pageerror', (e) => list.push(e.stack ?? String(e)));
  page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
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
