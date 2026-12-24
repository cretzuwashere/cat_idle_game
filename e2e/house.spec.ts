// The house screen and the shell, in a real browser against the production build. Saves come from a bot (house/saves.ts).
import { expect, test as base, type Page } from '@playwright/test';
import { FIRST_HOUSE_NEED } from '../src/content/index.ts';
import type { Game } from '../src/engine/index.ts';
import { openWith, played } from './house/saves.ts';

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
const ALL_READ = { hints: ['push', 'stock', 'seat', 'product', 'goal', 'why', 'paws', 'max', 'full', 'second', 'packing', 'learn-jobs', 'learn-van', 'learn-zoom', 'learn-nap', 'learn-lean', 'learn-knead'] };
/** the last item of the top shelf has just arrived */
const fillTop = (g: Game) => { const top = g.view(0)!.shelves.find((x) => x.need !== null)!; g.s.households[0]!.house!.items[top.goods] = top.need!; };
const phone = (page: Page) => page.viewportSize()!.width < 740;
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

test('the first minutes: one table, then things appear when they mean something', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T20:00:00Z') }); // the clock is the seed of a new game
  await openWith(page, null);
  await expect(page.getByTestId('hint')).toContainText('Push the saucer');
  await expect(page.getByTestId('shelf-1')).toHaveCount(0);
  await expect(page.getByTestId('goal')).toHaveCount(0);
  for (let i = 0; i < 6; i++) await page.locator('.push').click();
  await page.clock.runFor(500);
  await expect(page.getByTestId('hint')).toContainText('Four pieces buy the next saucer');
  const stock = page.getByTestId('shelf-0').getByRole('button', { name: /^Stock/ });
  await stock.click();
  await expect(page.getByTestId('shelf-0').getByTestId('items')).toHaveText('1');
  await page.clock.runFor(15_000);
  await stock.click();
  await page.clock.runFor(500);
  await expect(page.getByTestId('shelf-1')).toBeVisible();
  await page.clock.runFor(60_000);
  await page.getByTestId('shelf-1').getByRole('button', { name: /^Order/ }).click();
  await page.clock.runFor(500);
  await expect(page.getByTestId('goal')).toContainText(`1 of ${FIRST_HOUSE_NEED[0]} on the Side Table`);
  await expect(page.getByTestId('goal')).toContainText('Then:');
});

test('the whole first house, played with the buttons on the screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'once is enough, it takes a minute');
  test.setTimeout(300_000);
  await page.clock.install({ time: new Date('2027-01-01T20:00:00Z') }); // the clock is the seed of a new game
  await page.clock.pauseAt(new Date('2027-01-01T20:01:00Z')); // from here only runFor moves time; runs still differ by a minute or two
  await openWith(page, null, ALL_READ);
  let minutes = 0;
  for (let step = 0; step < 14_400; step++) { // two taps a second, at most two hours: how long a house takes is the business of the simulator
    const over = await page.evaluate(() => {
      const can = (b: Element | null | undefined): b is HTMLElement => !!b && b.getAttribute('aria-disabled') !== 'true';
      if (document.querySelector('[data-testid="house-done"]')) return true;
      const card = document.querySelector<HTMLElement>('[data-testid="draft"] .card');
      if (card) { card.click(); return false; }
      const topple = document.querySelector('.topple');
      if (can(topple)) { topple.click(); return false; }
      for (const row of document.querySelectorAll('[data-testid^="row-"]')) { // everybody works: the first free Shove button
        const rest = row.querySelector('[data-testid$="-rest"][aria-pressed="true"], button[aria-pressed="true"]:last-child');
        if (rest) row.querySelector<HTMLElement>('.seg-postures button')?.click();
      }
      // a Sweep that at least doubles the rubble of its shelf, early in the loop
      const sweep = [...document.querySelectorAll<HTMLElement>('.sweep')].find((b) => can(b) && parseFloat((b.querySelector('b')?.textContent ?? '').slice(1)) >= 2.2);
      const early = document.querySelectorAll('.goal-goods .got').length < 2;
      if (sweep && early) { sweep.click(); return false; }
      const tags = [...document.querySelectorAll<HTMLElement>('.tag')];
      if (can(tags[0])) tags[0].click();
      else for (const tag of tags.slice(1)) if (can(tag)) { tag.click(); break; }
      return false;
    });
    if (over) { minutes = step / 120; break; }
    await page.clock.runFor(500);
  }
  await expect(page.getByTestId('house-done')).toBeVisible();
  await expect(page.getByTestId('house-done')).toContainText('Everything is on the floor');
  await expect(page.getByTestId('house-done')).toContainText('Time');
  info.annotations.push({ type: 'minutes', description: minutes.toFixed(0) });
  expect(minutes).toBeGreaterThan(20);
});

test('stock one by one and Max, and the price is the one that is paid', async ({ page }) => {
  await page.clock.install(); // the game stands still between the steps, so amounts can be compared
  // rich enough for the next ten: the test is about the buttons, not about waiting for money
  await openWith(page, played(20, { edit: (g) => { g.houses[0]!.s.cash += g.houses[0]!.income * 36_000; } }), ALL_READ);
  await page.clock.runFor(1000);
  const table = page.getByTestId('shelf-0');
  const items = async () => Number(await table.getByTestId('items').textContent());
  const amount = (text: string | null) => { // "31.4 M"
    const [, n, unit = ''] = /([\d.,]+)\s*([A-Z][a-z]*)?/.exec(text ?? '')!;
    return Number(n!.replace(/,/g, '')) * 1000 ** ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx'].indexOf(unit);
  };
  const cash = async () => amount(await page.getByTestId('cash').textContent());
  const buy = async (mode: string) => {
    await button(page, mode).click();
    await expect(button(page, mode)).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(200);
    const before = { items: await items(), cash: await cash(), price: amount(await table.locator('.tag-price').textContent()) };
    await table.getByRole('button', { name: /^Stock/ }).click();
    await page.clock.runFor(200);
    return { more: await items() - before.items, paid: before.cash - await cash(), ...before };
  };
  const one = await buy('×1');
  expect(one.more).toBe(1);
  expect(Math.abs(one.paid - one.price)).toBeLessThan(one.cash * 0.01); // both amounts are shown with three digits
  const max = await buy('Max');
  expect(max.more).toBeGreaterThan(0);
  expect(max.price).toBeLessThanOrEqual(max.cash * 1.01);
  expect(Math.abs(max.paid - max.price)).toBeLessThan(max.cash * 0.01);
});

test('Buy all: one tap for the whole wall, and the income grows by what the button said', async ({ page }) => {
  await page.clock.install();
  await openWith(page, played(20, { edit: (g) => { g.houses[0]!.s.cash += g.houses[0]!.income * 600; } }), ALL_READ);
  const all = page.getByTestId('buy-all');
  await expect(all).toBeVisible();
  await page.clock.pauseAt(new Date(Date.now() + 60_000)); // a running clock buys again before a slow machine has looked
  await page.clock.runFor(300);
  const said = (await all.locator('small').textContent())!;
  const n = Number(/Buy all: (\d+) items/.exec((await all.getAttribute('aria-label'))!)![1]);
  expect(n).toBeGreaterThan(3);
  expect(said).toMatch(/^[+×]/);
  const items = async () => (await page.getByTestId('items').allTextContents()).reduce((a, x) => a + parseInt(x, 10), 0);
  const before = await items();
  await all.click(); // time stands still: the new income has bought nothing yet
  await expect(page.locator('.tag:not([aria-disabled="true"])')).toHaveCount(0); // nothing is left that could be paid
  expect(await items()).toBe(before + n);
});

test('a Sweep: before and after are shown first, then the rubble is what was promised', async ({ page }) => {
  await openWith(page, played(20), ALL_READ);
  await page.getByTestId('shelf-0').locator('.shelf-art').click();
  const card = phone(page) ? page.getByTestId('shelf-sheet') : page.getByTestId('shelf-card').first();
  const promised = (await card.locator('.better').first().textContent())!;
  await card.getByRole('button', { name: /^Sweep/ }).click();
  await expect(card.getByText('Rubble').first()).toBeVisible();
  await expect(card.locator('.facts dd').nth(0)).toHaveText('0');
  await expect(card.locator('.facts dd').nth(2)).toHaveText(promised);
});

test('a refused action says why and changes nothing', async ({ page }) => {
  await openWith(page, played(20), ALL_READ);
  await button(page, 'Topple').click({ force: true }); // aria-disabled, but it answers
  await expect(page.locator('.toast')).toBeVisible();
  await expect(page.getByTestId('goal').or(button(page, /^Goal/))).toBeVisible(); // a phone with four shelves has it as a button
});

test('Topple, then a Habit is chosen', async ({ page }) => {
  const chosen = (g: Game) => { while (g.houses[0]!.s.drafts.length) g.dispatch({ type: 'habit', hh: 0, card: 0 }); }; // the bot stops right after a Topple, with its cards still on the table
  await openWith(page, played(60, { until: (g) => g.view(0)?.loop === 2, edit: (g) => { chosen(g); fillTop(g); } }), ALL_READ);
  await expect(page.getByRole('button', { name: /Choose a Habit/ })).toHaveCount(0); // the reward comes after the Topple
  await button(page, 'Topple').click();
  const draft = page.getByTestId('draft');
  await expect(draft).toBeVisible();
  await expect(draft.locator('.card')).toHaveCount(3);
  const habit = (await draft.locator('.card b').first().textContent())!;
  await draft.locator('.card').first().click();
  await expect(draft).toHaveCount(0);
  await expect(page.locator('.loops')).toHaveAttribute('aria-label', /4/);
  if (phone(page)) await button(page, /^Habits/).click();
  await expect(page.locator('.habits')).toContainText(habit);
});

test('income explains itself in four groups', async ({ page }) => {
  await openWith(page, played(28), ALL_READ);
  await page.locator('.income').click();
  const why = page.getByTestId('why').first();
  for (const word of ['House', 'Cats', 'Habits', 'You']) await expect(why.getByRole('heading', { name: new RegExp(`^${word}`) })).toBeVisible();
});

test('settings are kept, export and import give the same game back', async ({ page }) => {
  await openWith(page, played(20), ALL_READ);
  const items = page.getByTestId('shelf-0').getByTestId('items');
  const had = await items.textContent();
  await button(page, 'Settings').click();
  await page.getByRole('switch', { name: 'Sound' }).click();
  await button(page, 'Export').click();
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, /^Download/).click()]);
  const text = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
  await button(page, /^Start over/).click();
  await button(page, /^Yes/).click();
  await expect(items).toHaveText('0'); // the dialog stays open
  await expect(page.getByRole('switch', { name: 'Sound' })).toHaveAttribute('aria-checked', 'false');
  await button(page, /^Import/).click();
  await page.getByLabel('Save as text').fill(text);
  await button(page, 'Play this one').click();
  await expect(items).toHaveText(had!);
});

test('a damaged save is kept as a copy, and the player is told', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.length) localStorage.setItem('cat_idle_game:save', '{"v":1,"broken'); });
  await page.goto('./');
  await expect(page.locator('.notice')).toContainText('could not be read');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('cat_idle_game:save.corrupt'))).toBe('{"v":1,"broken');
  await button(page, 'All right').click();
  await expect(page.locator('.notice')).toHaveCount(0);
});

test('a save of a newer version is never played over, and there is a way on', async ({ page }) => {
  const raw = '{"v":99,"at":1,"sum":"0","data":"{}"}';
  await page.addInitScript((x) => { if (!localStorage.length) localStorage.setItem('cat_idle_game:save', x); }, raw);
  await page.goto('./');
  await expect(page.getByTestId('trouble')).toBeVisible();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => localStorage.getItem('cat_idle_game:save'))).toBe(raw);
  await button(page, /^Start over/).click();
  await button(page, /^Yes/).click();
  await expect(page.getByTestId('shelf-0')).toBeVisible();
});

test('after an absence there is a report', async ({ page }) => {
  await openWith(page, played(20), ALL_READ, 10 * 60);
  const report = page.getByTestId('welcome');
  await expect(report).toBeVisible({ timeout: 20_000 });
  await expect(report).toContainText('10:');
  await report.getByRole('button', { name: 'Back to the shelves' }).click();
  await expect(report).toHaveCount(0);
});

test('after a long absence the first house is finished, and the report leads to the next one', async ({ page }) => {
  await openWith(page, played(20), ALL_READ, 8 * 3600);
  const report = page.getByTestId('welcome');
  await expect(report).toBeVisible({ timeout: 20_000 });
  await expect(report).toContainText('8 h');
  await report.getByRole('button', { name: 'Choose a house' }).click();
  await expect(report).toHaveCount(0);
  await expect(page.getByTestId('house-done')).toBeVisible();
});

test('with the keyboard alone', async ({ page }) => {
  await openWith(page, played(20), ALL_READ);
  await page.getByTestId('shelf-0').locator('.shelf-art').focus();
  await page.keyboard.press('Enter');
  if (phone(page)) {
    await expect(page.getByTestId('shelf-sheet')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('shelf-sheet')).toHaveCount(0);
    await expect(page.getByTestId('shelf-0').locator('.shelf-art')).toBeFocused();
  }
  await page.getByTestId('shelf-0').getByRole('button', { name: /^Stock/ }).focus();
  const width = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth);
  expect(parseFloat(width)).toBeGreaterThanOrEqual(2);
});

test('nothing on the wall moves while the numbers run', async ({ page }) => {
  await openWith(page, played(28), ALL_READ);
  const places = () => page.evaluate(() => [...document.querySelectorAll('.head, .money-line > *, .goal, .shelf, .tag, .sweep, .action-bar, .action-bar > *')].map((e) => {
    const r = e.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map(Math.round).join();
  }).join(' '));
  // The shelves arrive once, growing. On a busy computer the first frame comes a second after `load`, so no fixed time will do.
  await expect(page.locator('.shelf').first()).toBeVisible();
  await page.waitForFunction(() => document.getAnimations().every((a) => (a as CSSAnimation).animationName !== 'arrive'));
  const first = await places();
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(250); expect(await places()).toBe(first); }
});

test('touch targets are at least 44 px', async ({ page }) => {
  await openWith(page, played(28), ALL_READ);
  await page.waitForTimeout(700);
  const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button')].flatMap((b) => {
    const r = b.getBoundingClientRect();
    if (!r.width || b.closest('.hint')) return [];
    const more = getComputedStyle(b, '::before'); // an invisible rim counts
    const rim = more.content !== 'none' && more.position === 'absolute' ? parseFloat(more.height) : 0;
    return Math.max(r.height, rim) < 43.5 || r.width < 43.5 ? [`${b.className} ${Math.round(r.width)}x${Math.round(r.height)}`] : [];
  }));
  expect(small).toEqual([]);
});
