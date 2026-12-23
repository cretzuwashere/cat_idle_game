// The main path of every outer layer, pressed by hand on the screen: Street, Keys, small jobs, cats, helpers, town, tour, Eclipse, New Moon, the end.
import { expect, test, type Page } from '@playwright/test';
import { finishHouseNow, Game, LOOKAHEAD, MANUAL, metaViews } from '../src/engine/index.ts';
import { decode } from '../src/save/envelope.ts';
import { name } from '../src/text/index.ts';
import { clear, fine, helpers, milestone, part, runOver, start, tab, tooSmall } from './meta/open.ts';

test.afterEach(async ({ page }) => { await fine(page); });

test('a finished house says what it brought; the next one is chosen from three cards', async ({ page }) => {
  await start(page, await milestone('first-trait', (g) => {
    const last = g.houses[0]!.spec.loops.length - 1;
    g.dispatch({ type: 'policy', hh: 0, policy: { stock: true, stockEvery: 0, saveForTop: 0, top: true, topple: true, sweep: true, sweepGain: 1.4, keepZoom: 0, onlyFree: false, stopAtLoop: last - 1 } as never });
    for (let i = 0; i < 4000 && (g.houses[0]!.s.loop < last || g.view(0)!.toppleWhy); i++) {
      g.advance(60);
      while (g.houses[0]!.s.drafts.length) if (!g.dispatch({ type: 'habit', hh: 0, card: 0 }).ok) g.dispatch({ type: 'skipDraft', hh: 0 });
    }
  }));
  await page.getByRole('button', { name: /Topple/ }).last().click();
  const done = page.getByTestId('house-end');
  await expect(done).toContainText('★');
  await expect(done.locator('.end-stars li')).toHaveCount(3);
  await expect(page.getByTestId('what-next').first()).toContainText('needs a house');
  const offers = page.getByTestId('next-house').getByTestId('offer');
  await expect(offers).toHaveCount(3);
  await expect(offers.first()).toContainText('Try:');
  await expect(page.getByText('slowest: +1')).toHaveCount(1);
  const house = await offers.nth(1).getByRole('heading').textContent();
  await offers.nth(1).getByTestId('move-in').click();
  await expect(page.locator('.room')).toContainText(house!.slice(0, 12));
});

test('Keys: buying one closes the other branch, taking them back opens it again', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => { clear(g); g.dispatch({ type: 'respec' }); g.s.run.keys = 30; }));
  await tab(page, 'Keys');
  const left = page.getByTestId('purse').locator('b').first();
  const before = Number(await left.textContent());
  await page.getByTestId('keys-all').locator('.fold-head').click();
  const pair = [page.getByTestId('branch-hoarder'), page.getByTestId('branch-hooligan')] as const;
  await pair[0].locator('.node').nth(0).click();
  await pair[0].locator('.node').nth(1).click();
  await expect.poll(async () => Number(await left.textContent())).toBeLessThan(before);
  await expect(pair[1]).toContainText('closed');
  await page.getByRole('button', { name: 'Take all Keys back' }).click();
  await page.locator('.ask .btn-risk').click();
  await expect(left).toHaveText(String(before));
  await expect(pair[1]).not.toContainText('closed');
});

test('a Dare starts from its card', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => clear(g)));
  await part(page, 'Street', 'extras');
  await page.getByTestId('dare-go').first().click();
  await expect(page.locator('.room')).toBeVisible();
  await expect(page.getByTestId('shelf-0')).toBeVisible();
});

test('New Litter: gains, keeps and losses stand before the button; the Instinct is chosen first', async ({ page }) => {
  await start(page, await milestone('litter-1', runOver));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  for (const word of ['You gain', 'You keep', 'Starts again']) await expect(sheet).toContainText(word);
  const go = sheet.getByTestId('run-start');
  await expect(go).toHaveAttribute('aria-disabled', 'true');
  await sheet.locator('.pick-card').first().click();
  await expect(go).toHaveAttribute('aria-disabled', 'false');
  await go.click();
  await tab(page, 'Street');
  await expect(page.getByTestId('street')).toContainText('Street 3');
});

test('small jobs: a Quick Call is answered, a house is played again', async ({ page }) => {
  await start(page, await milestone('town-1', (g) => { clear(g); g.advance(6 * 3600); }));
  await part(page, 'Street', 'extras');
  await expect(page.getByTestId('calls')).toBeVisible();
  await page.getByTestId('call-go').first().click();
  await expect(page.locator('.room')).toBeVisible();
  await part(page, 'Street', 'extras');
  await page.getByTestId('stroll').first().click();
  await expect(page.locator('.toast, .room').first()).toBeVisible();
});

test('a Treat makes a house faster and is gone afterwards', async ({ page }) => {
  await start(page, await milestone('town-4', (g) => { g.s.treats = 2; }));
  await tab(page, 'Cats');
  await page.locator('.team').first().click();
  const treat = page.getByTestId('household').getByTestId('treat');
  await expect(treat).toContainText('(2)');
  await treat.click();
  await expect(treat).toContainText('Treat:');
  await expect(treat).toHaveAttribute('aria-disabled', 'true');
});

test('cats: a quirk is chosen, a cat goes to the sill, a crew changes', async ({ page }) => {
  await start(page, await milestone('town-4', (g) => { clear(g, [1]); g.s.cats.cat_pudding!.quirkChoices = [['qk_lap', 'qk_loud']]; }));
  await tab(page, 'Cats');
  await page.getByTestId('quirk-choice').locator('.card').first().click();
  await expect(page.getByTestId('quirk-choice')).toHaveCount(0);
  await expect(page.getByTestId('cat-cat_pudding').locator('.quirk')).toHaveCount(1);
  const card = page.locator('.cat-card').filter({ has: page.getByRole('button', { name: /sill/ }) }).first();
  const id = await card.getAttribute('data-testid');
  await card.getByRole('button').click();
  await expect(page.getByTestId(id!)).toContainText('window sill');
  await page.locator('.team').first().click();
  const crew = page.getByTestId('household');
  await expect(crew).toBeVisible();
  await expect(crew.locator('[aria-pressed]').first()).toBeVisible();
});

test('helpers: switches, ranked list and orders stay after a reload', async ({ page }) => {
  await start(page, await milestone('tour-3', helpers));
  await part(page, 'Street', 'helpers');
  const topple = page.getByRole('switch', { name: 'Auto-Topple', exact: true });
  await expect(topple).toHaveAttribute('aria-checked', 'true');
  await topple.click();
  await expect(topple).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('adjust-au_sweep').click();
  await page.getByRole('slider').first().fill('3');
  await expect(page.getByTestId('auto-house')).toContainText('×3.0');
  await page.getByTestId('order-add').click();
  await expect(page.getByTestId('order')).toHaveCount(1);
  await page.reload();
  await part(page, 'Street', 'helpers');
  await expect(topple).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('order')).toHaveCount(1);
});

test('town: a landmark is chosen, a job is queued, a Tower is built', async ({ page }) => {
  await start(page, await milestone('town-4', (g) => { runOver(g); const { plot } = g.s.run as unknown as { plot: number }; Object.assign(g.s.town.plots[plot]!, { landmark: null, level: 0 }); }));
  await tab(page, 'Map');
  const choice = page.getByTestId('landmark-choice');
  await expect(choice.locator('.card')).toHaveCount(3);
  const name = await choice.locator('.card b').first().textContent();
  await choice.locator('.card').first().click();
  await expect(page.getByTestId('plot-card')).toContainText(name!);
  await page.getByTestId('homes').locator('button').nth(1).click();
  await page.getByTestId('household').getByTestId('tower').click();
  await expect(page.getByTestId('household')).toContainText('Loop 1');
});

test('town: a Tower raises a landmark', async ({ page }) => {
  await start(page, await milestone('town-8', (g) => { g.s.town.raises = 1; }));
  await tab(page, 'Map');
  await expect(page.getByTestId('town')).toBeVisible();
  for (const plot of await page.locator('[data-testid^="plot-"]:not([data-testid="plot-card"])').all()) {
    await plot.click();
    if (await page.getByTestId('raise').count()) break;
  }
  await page.getByTestId('raise').click();
  await expect(page.getByTestId('raise')).toHaveCount(0);
});

test('a district: the plot and its bylaw come before the button', async ({ page }) => {
  await start(page, await milestone('town-4', runOver));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  await expect(sheet.getByTestId('run-start')).toHaveAttribute('aria-disabled', 'true');
  await sheet.locator('[data-testid^="plot-"]:not([aria-disabled="true"]):not(:disabled)').last().click();
  await expect(sheet.locator('.picked')).toBeVisible();
  for (let i = 0; i < 5; i++) if (await sheet.getByTestId('run-start').getAttribute('aria-disabled') === 'true') await sheet.locator('.pick-card[aria-pressed="false"]').nth(i).click();
  await sheet.getByTestId('run-start').click();
  await tab(page, 'Street');
  await expect(page.getByTestId('street')).toContainText('District 5');
});

test('the Tour: choose a country, pack, travel, read the passport', async ({ page }) => {
  await start(page, await milestone('tour-3', runOver));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  await sheet.getByTestId('pick-cu_echo').click();
  await expect(sheet.locator('.trade-gains')).toContainText('Echo');
  for (let i = 0; i < 3; i++) await sheet.locator('[data-testid^="pick-in_"][aria-pressed="false"]').first().click();
  await expect(sheet.getByTestId('run-start')).toHaveAttribute('aria-disabled', 'false');
  await sheet.getByTestId('run-start').click();
  await part(page, 'Map', 'tour');
  await expect(page.getByTestId('trip')).toBeVisible();
  await page.getByTestId('cu_echo').click();
  await expect(page.getByTestId('country-sheet')).toContainText('Echo Valley');
});

test('Keys and luggage are locked on the Tour, until the free repack', async ({ page }) => {
  await start(page, await milestone('tour-3', (g) => { g.s.run.repacks = 1; }));
  await tab(page, 'Keys');
  await page.getByTestId('repack').click();
  const sheet = page.getByTestId('repack-sheet');
  await expect(sheet).toBeVisible();
  await sheet.locator('.btn-wide').last().click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('repack')).toHaveCount(0);
});

test('Eclipse: a law, a lamp that relights, a star, the Drafting Table', async ({ page }) => {
  await start(page, await milestone('eclipse-3', (g) => { clear(g); g.s.run.lamps.won = g.s.run.lamps.lit + 1; g.s.moon.light = 500; }));
  await part(page, 'Map', 'sky');
  await expect(page.getByTestId('laws').locator('.law')).toHaveCount(4);
  const dark = page.getByTestId('relight');
  if (await dark.count()) { await dark.locator('.btn').first().click(); await expect(dark).toHaveCount(0); }
  const buy = page.getByTestId('buy-star');
  const owned = page.locator('.sky-star.on');
  const had = await owned.count();
  await buy.click();
  await expect(owned).toHaveCount(had + 1);
  await tab(page, 'Street');
  await page.getByTestId('job-design').first().click();
  const table = page.getByTestId('table');
  await expect(table.getByTestId('table-build')).toHaveAttribute('aria-disabled', 'true');
  for (const card of await table.locator('.pick-card').all()) {
    if (await table.getByTestId('table-build').getAttribute('aria-disabled') === 'false') break;
    await card.click();
  }
  await table.getByTestId('table-build').click();
  await expect(table).toHaveCount(0);
});

test('Eclipse: the next one asks for its law', async ({ page }) => {
  await start(page, await milestone('eclipse-2', runOver));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  await sheet.locator('[data-testid^="pick-law_"]').first().click();
  await expect(sheet.locator('.trade-gains')).toContainText('Boon');
  while (await sheet.getByTestId('run-start').getAttribute('aria-disabled') === 'true') await sheet.locator('[data-testid^="pick-in_"][aria-pressed="false"]').first().click();
  await sheet.getByTestId('run-start').click();
  await tab(page, 'Street');
  await expect(page.getByTestId('street')).toContainText('Eclipse 3');
});

test('Eclipse: an exam of two cards is laid and begins', async ({ page }) => {
  await start(page, await milestone('first-exam', (g) => clear(g, [0])));
  await part(page, 'Map', 'sky');
  await page.getByTestId('exam-open').click();
  const table = page.getByTestId('table');
  for (const card of await table.locator('.pick-card').all()) {
    if (await table.getByTestId('table-build').getAttribute('aria-disabled') === 'false') break;
    await card.click();
  }
  await expect(table).toContainText('Moonlight');
  await table.getByTestId('table-build').click();
  await expect(page.locator('.room')).toBeVisible();
});

test('a queue is filled and emptied; a house is left only after its first Topple; the way home from a country', async ({ page }) => {
  await start(page, await milestone('tour-3', (g) => { clear(g); }));
  await part(page, 'Map', 'town');
  await page.getByTestId('homes').locator('button').nth(1).click();
  const home = page.getByTestId('household');
  await home.getByTestId('tower').click();
  await expect(home).toContainText('Loop 1');
  await home.getByRole('button', { name: 'Leave this house' }).click({ force: true }); // aria-disabled, but it answers
  await expect(home.locator('.toast-refused')).toContainText('after its first Topple');
  await home.locator('.job .btn').first().click();
  await expect(home.getByTestId('queue').locator('li')).toHaveCount(1);
  await home.getByTestId('queue').getByRole('button', { name: /^(Remove|Take)/ }).click();
  await expect(home.getByTestId('queue').locator('li')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(home).toHaveCount(0);
  await page.getByTestId('part-tour').click();
  await page.getByRole('button', { name: 'Travel home' }).click();
  await page.locator('.ask .btn-risk').click();
  await expect(page.getByTestId('trip')).toHaveCount(0);
});

test('New Moon: an agreement with a farewell that is asked twice, then ropes, then the phase', async ({ page }) => {
  await start(page, await milestone('moon-4', (g) => { clear(g); for (const j of g.s.run.jobs) j.state = 'done'; for (let i = 0; i < 3 && g.houses[0]; i++) g.dispatch({ type: 'leave', hh: 0 }); }));
  await part(page, 'Map', 'moon');
  await expect(page.locator('.phases li')).toHaveCount(8);
  await page.getByTestId('contract').getByRole('button').click();
  const sign = page.getByTestId('sign');
  for (let i = 0; i < 6 && await sign.getByTestId('sign-go').count(); i++) await sign.locator('fieldset').filter({ hasNot: page.locator('[aria-pressed="true"]') }).first().locator('.pick-card').first().click();
  await sign.getByRole('button').last().click();
  await page.locator('.ask .btn-risk').click();
  await expect(sign).toHaveCount(0);
  await page.getByTestId('phase-go').click();
  await expect(page.locator('.room')).toBeVisible();
});

test('the Last Push: every cat once, then you, then the Moon is on the table and the street goes on', async ({ page }) => {
  test.setTimeout(90_000);
  await start(page, await milestone('push'));
  const push = page.getByTestId('push-moon');
  await expect(push).toBeFocused();
  for (let i = 0; i < 14; i++) { await expect(page.getByTestId('finale')).toContainText(`${i} of 14`); await push.click(); }
  await expect(push).toHaveText('Push');
  await push.click();
  await page.getByTestId('finale-end').click({ timeout: 40_000 });
  await expect(page.getByTestId('finale')).toHaveCount(0);
  await page.getByTestId('run-open').first().click();
  await expect(page.getByTestId('run-sheet')).toContainText('You keep');
});

test('after the end: endless streets, the house of the week, a seed', async ({ page }) => {
  await start(page, await milestone('after', (g) => clear(g, [0])));
  await part(page, 'Street', 'extras');
  await page.getByTestId('seed').fill('77');
  await page.getByTestId('seed-go').click();
  await expect(page.locator('.room')).toBeVisible();
  await part(page, 'Street', 'street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  while (await sheet.getByTestId('run-start').getAttribute('aria-disabled') === 'true') await sheet.locator('[data-testid^="pick-in_"][aria-pressed="false"]').first().click();
  await sheet.getByTestId('run-start').click();
  await tab(page, 'Street');
  await expect(page.getByTestId('run-call')).toHaveCount(0);
});

test('"What next" leads to the thing that waits', async ({ page }) => {
  await start(page, await milestone('litter-3', (g) => { clear(g); g.dispatch({ type: 'respec' }); }));
  await tab(page, 'Street');
  const next = page.getByTestId('what-next').first();
  await expect(next).toContainText('Running now');
  await expect(next).toContainText('Coming up');
  await next.getByTestId('next-keys').click();
  await expect(page.getByTestId('purse')).toBeVisible();
});

for (const id of ['first-keys', 'litter-3', 'town-4', 'tour-3', 'eclipse-3', 'moon-4', 'after']) {
  test(`every page at ${id}: no complaint, nothing wider than the screen, targets of 44 px`, async ({ page }) => {
    await start(page, await milestone(id));
    const names = await page.locator('.tab:not(.tab-soon)').allTextContents() /* "Later" only says what comes */;
    for (const name of names) {
      const at = page.locator('.tab').filter({ hasText: name.replace(/\d+$/, '').trim() || name }).first();
      await at.click();
      const parts = await page.locator('[data-testid^="part-"]').all();
      for (const p of parts.length ? parts : [at]) {
        await p.click();
        await page.waitForTimeout(150);
        expect(await tooSmall(page), name).toEqual([]);
        await fine(page);
      }
    }
  });
}

/** 45 s / 3:20 / 2 h 05 / 3 d 4 h, as seconds; the second number is how much the text leaves out */
function seconds(text: string): [number, number] {
  const [, d, dh] = /(\d+) d (\d+) h/.exec(text) ?? [];
  if (d) return [+d * 86400 + +dh! * 3600, 3600];
  const [, h, hm] = /(\d+) h (\d+)/.exec(text) ?? [];
  if (h) return [+h * 3600 + +hm! * 60, 60];
  const [, m, ms] = /(\d+):(\d\d)/.exec(text) ?? [];
  if (m) return [+m * 60 + +ms!, 1];
  const [, s] = /(\d+) s\b/.exec(text) ?? [];
  if (s) return [+s, 1];
  throw new Error(`no time in "${text}"`);
}
function same(texts: string[]): void {
  const times = texts.map(seconds);
  for (const [sec, coarse] of times) expect(Math.abs(sec - times[0]![0]), texts.join(' | ')).toBeLessThanOrEqual(Math.max(coarse, times[0]![1]) + 2);
}

for (const id of ['litter-3', 'town-4', 'tour-3']) {
  test(`${id}: head, goal note, household tabs and "What next" name the same times`, async ({ page }, info) => {
    await start(page, await milestone(id, (g) => {
      g.advance(5);
      if (id === 'town-4') { finishHouseNow(g, 0); }
      g.dispatch({ type: 'policy', hh: 0, policy: null });
    }));
    const phone = info.project.name === 'phone';
    // all of it from one moment: the clocks run
    const read = () => page.evaluate(() => {
      const text = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].filter((x) => x.getBoundingClientRect().width).map((x) => x.innerText.replace(/\s+/g, ' '));
      return { head: text('[data-testid=goal-eta]'), note: text('[data-testid=goal] .goal-state'), tabs: text('.household'), next: text('[data-testid^=running-] .next-eta'), topple: text('.what-next .goals div:first-child dd').filter((x) => /^Topple|^The whole/.test(x)) };
    });
    await expect(page.getByTestId('goal-eta')).toHaveText(/\d (s|h|d)|:\d\d/);
    if (phone) await page.locator('.tools-slim .tool').filter({ hasText: 'Goal' }).click();
    await expect(page.locator('.goal-state')).toHaveText(/to go/);
    const goal = await read();
    same([goal.head[0]!, goal.note[0]!]);
    if (phone) { await page.keyboard.press('Escape'); await page.locator('.tools-slim .tool').filter({ hasText: 'Next' }).click(); }
    for (const eta of await page.locator('[data-testid^=running-] .next-eta').all()) await expect(eta).toHaveText(/\d/); // one house is counted per frame
    const all = await read();
    same([all.head[0]!, all.topple[0]!.replace(/^Topple \d+ of \d+/, '')]);
    all.tabs.forEach((text, i) => same([text.split('\u00b7')[1]!, all.next[i]!]));
    expect(all.tabs.length).toBe(id === 'litter-3' ? 0 : 3);
    expect([...all.tabs, ...all.head, ...all.topple].join()).not.toContain('99 d');
  });
}

// ---------------------------------------------------------------- what the critic of the first 30 minutes missed (reports/T2-feel.md)
test('the first house ends at the top of its page: from 1 to a big number, news as rows, no bubbles', async ({ page }) => {
  await start(page, await milestone('house1-topple-5', (g) => {
    g.dispatch({ type: 'policy', hh: 0, policy: { ...LOOKAHEAD, topple: false } });
    for (let i = 0; i < 4000 && g.view(0)!.toppleWhy; i++) {
      g.advance(30);
      while (g.houses[0]!.s.drafts.length) if (!g.dispatch({ type: 'habit', hh: 0, card: 0 }).ok) g.dispatch({ type: 'skipDraft', hh: 0 });
    }
    g.dispatch({ type: 'policy', hh: 0, policy: MANUAL });
  }));
  await page.evaluate(() => scrollTo({ top: 9999 }));
  await page.getByRole('button', { name: /Topple/ }).last().click();
  const end = page.getByTestId('house-end');
  await expect(page.getByTestId('end-rise')).toContainText(/From 1 to [\d.]+(e\d+| \w+) per second/, { timeout: 8000 });
  await expect(page.getByTestId('end-rise')).toContainText(/Most on one shelf: \d+ items/);
  await expect(page.getByTestId('end-news').locator('li').first()).toBeVisible();
  await expect(page.getByTestId('end-news')).toContainText('Move House');
  await expect(end).not.toContainText('condition of the trait');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator('.done-art')).toBeInViewport();
  await expect(page.locator('.toast')).toHaveCount(0);
  await expect(page.getByTestId('offers-away')).toHaveText('The cats keep working while you are away.');
});

test('three Keys: Helpful Human and Reflex lie on top, the tree is folded', async ({ page }) => {
  await start(page, await milestone('first-keys'));
  await tab(page, 'Keys');
  const good = page.getByTestId('keys-good');
  await expect(good.locator('.node')).toHaveCount(2);
  await expect(page.getByTestId('branch-trunk')).toHaveCount(0);
  await good.getByTestId('key_t2').click();
  await good.getByTestId('key_t3').click();
  await expect(good).toHaveCount(0);
  await page.getByTestId('keys-all').locator('.fold-head').click();
  for (const id of ['key_t2', 'key_t3']) await expect(page.getByTestId(id)).toHaveAttribute('aria-pressed', 'true');
});

test('back to no house: the button leads to the doors', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => clear(g)), 36_000);
  const sheet = page.getByTestId('welcome');
  await sheet.getByRole('button', { name: 'Choose a house' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('next-house').getByTestId('offer')).toHaveCount(3);
});

test('as soon as there is a queue, the game says so; queuing ends it', async ({ page }) => {
  await start(page, await milestone('litter-3', (g) => { g.dispatch({ type: 'queue', hh: 0, orders: [] }); }));
  await tab(page, 'Street');
  await page.getByTestId('move-in').first().click(); // the first house of the street; the page goes to it
  await tab(page, 'Street');
  await expect(page.getByTestId('offers-away')).toContainText('Queue the next houses');
  await expect(page.getByTestId('next-queue')).toContainText('the cats go on while you are away');
  await page.getByTestId('move-in').first().click();
  await expect(page.getByTestId('next-queue')).toHaveCount(0);
});

const queueTwo = async (page: Page) => {
  await tab(page, 'Street');
  const list = page.getByTestId('queue');
  await expect(list.locator('li')).toHaveCount(0);
  for (let i = 1; i <= 2; i++) {
    await page.getByTestId('street').getByTestId('offer').first().getByRole('button', { name: 'Queue it' }).click();
    await expect(list.locator('li')).toHaveCount(i);
  }
};
/** The same game in a new tab, `sec` later. */
async function later(page: Page, sec: number): Promise<Page> {
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  const raw = (await page.evaluate(() => localStorage.getItem('cat_idle_game:save')))!;
  const context = await page.context().browser()!.newContext({ viewport: page.viewportSize(), baseURL: new URL('./', page.url()).href });
  const next = await context.newPage();
  await start(next, decode(raw).state, sec);
  return next;
}

test('after house 1 two houses are queued; after 8 hours away the cats have worked on both', async ({ page }) => {
  await start(page, await milestone('first-keys', (g) => {
    g.dispatch({ type: 'build', hh: 0, order: { kind: 'lot', offer: metaViews(g).offers()[0]!.offer } });
    g.dispatch({ type: 'presence', away: true }); // house 2 has been played for two hours, by the hand that plays an absence
    g.advance(7200);
    g.dispatch({ type: 'presence', away: false });
  }));
  await tab(page, 'Street');
  await expect(page.getByTestId('next-queue').first()).toContainText('Queue houses, and the cats go on while you are away.');
  await queueTwo(page);
  const read = (p: Page) => p.evaluate(() => { dispatchEvent(new Event('pagehide')); return localStorage.getItem('cat_idle_game:save')!; }).then((raw) => decode(raw).state);
  const before = await read(page);
  expect([before.counters.H, before.households[0]!.queue.length, before.autos]).toEqual([1, 2, []]); // no helper yet
  const back = await later(page, 8 * 3600); // 4 hours of play
  await expect(back.getByTestId('welcome')).toBeVisible();
  const after = await read(back);
  const houses = after.households[0]!;
  expect(houses.queue).toEqual([]);
  expect(after.counters.H).toBe(3); // house 2 and the first of the queue are finished
  expect(houses.house!.at).toBeGreaterThan(0); // the second one stands and is being filled
  await fine(back);
  await back.context().close();
});

const LOST = 'qc_short'; // Before Lunch: the only call with a time limit
const board = (g: Game) => { clear(g, [0]); g.s.autos = []; g.s.calls = { ...g.s.calls, stored: [LOST], lost: [], nextAt: 0 }; };

test('a Quick Call that ran out of time is told, lies beside the board, and can be tried again', async ({ page }) => {
  await start(page, await milestone('litter-3', (g) => {
    board(g);
    expect(g.dispatch({ type: 'build', hh: 0, order: { kind: 'call', id: LOST } }).ok).toBe(true);
    const ahead = Game.load(structuredClone(g.s));
    let left = 0; // seconds until the time is up when nobody does anything
    while (ahead.houses[0] && left < 40_000) { ahead.advance(1); left++; }
    expect(ahead.s.calls.lost).toEqual([LOST]);
    g.advance(left - 4);
  }));
  await tab(page, 'House');
  await expect(page.getByTestId('end-lost')).toContainText('Too late', { timeout: 15_000 });
  await part(page, 'Street', 'extras');
  const card = page.getByTestId('call-lost');
  await expect(card).toContainText('Before Lunch');
  await expect(card).toContainText('too late');
  await expect(page.getByTestId('call-go')).toHaveCount(0);
  await card.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.room')).toBeVisible();
});

test('a lost Quick Call can be sent away', async ({ page }) => {
  await start(page, await milestone('litter-3', (g) => { board(g); g.s.calls.lost = [LOST]; }));
  await part(page, 'Street', 'extras');
  await expect(page.getByTestId('call-go')).toHaveCount(1); // the same call waits on the board too
  await page.getByTestId('call-lost').getByRole('button', { name: 'Send away' }).click();
  await expect(page.getByTestId('call-lost')).toHaveCount(0);
  await expect(page.getByTestId('call-go')).toHaveCount(1);
  expect(await tooSmall(page)).toEqual([]);
});

test('Union Rules: where the crew is picked it says who works and who rests', async ({ page }) => {
  let tired: string[] = [];
  await start(page, await milestone('town-1', (g) => {
    expect(g.s.run.bylaw).toBe('by_union');
    clear(g, [1]);
    const v = metaViews(g);
    g.dispatch({ type: 'build', hh: 1, order: { kind: 'commission', job: g.s.run.jobs.findIndex((j) => j.state === 'open') } });
    g.dispatch({ type: 'presence', away: true });
    for (let i = 0; i < 40_000 && !v.households()[1]!.rest?.tired.length; i++) g.advance(1);
    g.dispatch({ type: 'presence', away: false });
    tired = v.households()[1]!.rest!.tired.map(name);
  }));
  expect(tired.length).toBeGreaterThan(0);
  await tab(page, 'Street');
  await page.getByTestId('running-1').first().click();
  const says = page.getByTestId('household').getByTestId('union');
  await expect(says).toContainText('Half the crew works, the other half rests.');
  for (const cat of tired) await expect(says.locator('p').filter({ hasText: 'Tired:' })).toContainText(cat);
  await expect(says.locator('p').filter({ hasText: 'Rested:' })).toHaveCount(1);
});

