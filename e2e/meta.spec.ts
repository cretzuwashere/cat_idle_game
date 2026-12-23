// The main path of every outer layer, pressed by hand on the screen: Street, Keys, small jobs, cats, helpers, town, tour, Eclipse, New Moon, the end.
import { expect, test, type Page } from '@playwright/test';
import { RUNS } from '../src/content/index.ts';
import { type CustomId, defaultRun, finishHouseNow, Game, LOOKAHEAD, MANUAL, metaViews } from '../src/engine/index.ts';
import { decode } from '../src/save/envelope.ts';
import { name } from '../src/text/index.ts';
import { played } from './house/saves.ts';
import { agreement, clear, district, ended, fine, firstKeys, helpers, isRun, milestone, need, nextRun, onlyMoney, part, pickInstincts, pushing, roomy, stand, start, tab, tooSmall } from './meta/open.ts';

test.afterEach(async ({ page }) => { await fine(page); });

test('a finished house says what it brought; the next one is chosen from three cards', async ({ page }) => {
  await start(page, firstKeys((g) => {
    const card = metaViews(g).offers().find((o) => o.offer.majors.length);
    need(card && g.dispatch({ type: 'build', hh: 0, order: { kind: 'lot', offer: card.offer } }).ok, 'the first house with a trait does not start');
    const last = g.houses[0]!.spec.loops.length - 1;
    g.dispatch({ type: 'policy', hh: 0, policy: { stock: true, stockEvery: 0, saveForTop: 0, top: true, topple: true, sweep: true, sweepGain: 1.4, keepZoom: 0, onlyFree: false, stopAtLoop: last - 1 } as never });
    for (let i = 0; i < 4000 && (g.houses[0]!.s.loop < last || g.view(0)!.toppleWhy); i++) {
      g.advance(60);
      while (g.houses[0]!.s.drafts.length) if (!g.dispatch({ type: 'habit', hh: 0, card: 0 }).ok) g.dispatch({ type: 'skipDraft', hh: 0 });
    }
    need(g.houses[0]!.s.loop === last && !g.view(0)!.toppleWhy, 'house 2 does not get ready for its last Topple');
  }));
  await page.getByRole('button', { name: /Topple/ }).last().click();
  const done = page.getByTestId('house-end');
  await expect(done).toContainText('★');
  await expect(done.locator('.end-stars li')).toHaveCount(3);
  const offers = page.getByTestId('next-house').getByTestId('offer');
  await expect(offers).toHaveCount(0); // one step at a time: the result, the Keys, the doors
  await page.getByTestId('step-go').click();
  await expect(done).toBeHidden();
  await expect(page.getByTestId('keys-good')).toBeVisible();
  await expect(offers).toHaveCount(0);
  await page.getByTestId('step-go').click();
  await expect(page.getByTestId('keys-good')).toHaveCount(0);
  await expect(page.getByTestId('what-next').first()).toContainText('needs a house');
  await expect(offers).toHaveCount(3);
  await expect(offers.first()).toContainText('Try:');
  await expect(page.getByText('slowest: +1')).toHaveCount(1);
  const house = await offers.nth(1).getByRole('heading').textContent();
  await offers.nth(1).getByTestId('move-in').click();
  await expect(page.locator('.room')).toContainText(house!.slice(0, 12));
});

test('Keys: buying one closes the other branch, taking them back opens it again', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => { isRun(g, 'litter'); clear(g); need(g.dispatch({ type: 'respec' }).ok, 'the Keys cannot be taken back'); g.s.run.keys = 30; }));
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
  await start(page, await milestone('litter-1', (g) => {
    clear(g);
    const open = () => metaViews(g).dares().some((d) => !d.done && !d.why);
    if (!open()) g.s.dares.pop(); // all are won: the last one is still to do
    need(open(), 'no Dare is open');
  }));
  await part(page, 'Street', 'extras');
  await page.getByTestId('dare-go').first().click();
  await expect(page.locator('.room')).toBeVisible();
  await expect(page.getByTestId('shelf-0')).toBeVisible();
});

test('New Litter: gains, keeps and losses stand before the button; the Instinct is chosen first', async ({ page }) => {
  let slots = 0, street = 0;
  await start(page, await milestone('litter-1', (g) => {
    isRun(g, 'litter');
    street = g.s.run.index;
    slots = nextRun(g, 'litter').instincts.slots;
    need(slots > 0, 'the next street has no place for an Instinct');
  }));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  for (const word of ['You gain', 'You keep', 'Starts again']) await expect(sheet).toContainText(word);
  await pickInstincts(sheet, slots);
  await sheet.getByTestId('run-start').click();
  await tab(page, 'Street');
  await expect(page.getByTestId('street')).toContainText(`Street ${street + 1}`);
});

test('small jobs: a Quick Call is answered, a house is played again', async ({ page }) => {
  await start(page, await milestone('town-1', (g) => {
    clear(g);
    for (let h = 0; h < 48 && !metaViews(g).calls().stored.length; h++) g.advance(3600);
    need(metaViews(g).calls().stored.length && !metaViews(g).calls().why, 'nobody calls');
    need(metaViews(g).replays().some((x) => !x.stroll), 'no finished house can be played again');
  }));
  await part(page, 'Street', 'extras');
  await expect(page.getByTestId('calls')).toBeVisible();
  await page.getByTestId('call-go').first().click();
  await expect(page.locator('.room')).toBeVisible();
  await part(page, 'Street', 'extras');
  await page.getByTestId('stroll').first().click();
  await expect(page.locator('.toast, .room').first()).toBeVisible();
});

test('a Treat makes a house faster and is gone afterwards', async ({ page }) => {
  await start(page, await milestone('town-4', (g) => { stand(g, 1); g.s.treats = 2; need(!metaViews(g).households()[1]!.treat, 'household 1 takes no Treat'); }));
  await tab(page, 'Cats');
  await page.locator('.team').first().click();
  const treat = page.getByTestId('household').getByTestId('treat');
  await expect(treat).toContainText('(2)');
  await treat.click();
  await expect(treat).toContainText('Treat:');
  await expect(treat).toHaveAttribute('aria-disabled', 'true');
});

test('cats: a quirk is chosen, a cat goes to the sill, a crew changes', async ({ page }) => {
  await start(page, await milestone('town-4', (g) => {
    clear(g, [1]);
    Object.assign(g.s.cats.cat_pudding!, { quirks: [], quirkChoices: [['qk_lap', 'qk_loud']] });
    need(metaViews(g).cats().some((c) => c.where !== 'sill'), 'every cat is on the sill');
  }));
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
  await start(page, await milestone('town-4', (g) => {
    nextRun(g, 'district');
    const { plot } = g.s.run as unknown as { plot: number };
    Object.assign(g.s.town.plots[plot]!, { landmark: null, level: 0 });
    need(metaViews(g).town()[plot]!.choices.length === 3, `plot ${plot} should offer 3 landmarks`);
    need(!metaViews(g).whyBuild(1, { kind: 'tower' }), 'household 1 may not build a Tower');
  }));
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
  await start(page, await milestone('town-8', (g) => { g.s.town.raises = 1; need(metaViews(g).town().some((p) => p.raise === null), 'no landmark can be raised'); }));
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
  let slots = 0, index = 0;
  await start(page, await milestone('town-4', (g) => { isRun(g, 'district'); index = g.s.run.index; slots = nextRun(g, 'district').instincts.slots; }));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  await expect(sheet.getByTestId('run-start')).toHaveAttribute('aria-disabled', 'true');
  await sheet.locator('[data-testid^="plot-"]:not([aria-disabled="true"]):not(:disabled)').last().click();
  await expect(sheet.locator('.picked')).toBeVisible();
  const uniform = sheet.locator('[data-testid^="pick-tr_"]'); // a Uniform Street asks for its trait too
  if (await uniform.count()) await uniform.first().click();
  await pickInstincts(sheet, slots);
  await sheet.getByTestId('run-start').click();
  await tab(page, 'Street');
  await expect(page.getByTestId('street')).toContainText(`District ${index + 1}`);
});

test('the Tour: choose a country, pack, travel, read the passport', async ({ page }) => {
  let slots = 0, custom: CustomId = 'cu_echo';
  await start(page, await milestone('tour-3', (g) => {
    const next = nextRun(g, 'country');
    slots = next.instincts.slots;
    const open = next.customs!.filter((c) => !c.why && !c.resume).map((c) => c.id);
    need(open.length, 'no new country is open');
    if (!open.includes(custom)) custom = open[0]!;
  }));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  await sheet.getByTestId(`pick-${custom}`).click();
  await expect(sheet.locator('.trade-gains')).toContainText(name(custom).split(' ')[0]!);
  await pickInstincts(sheet, slots);
  await sheet.getByTestId('run-start').click();
  await part(page, 'Map', 'tour');
  await expect(page.getByTestId('trip')).toBeVisible();
  await page.getByTestId(custom).click();
  await expect(page.getByTestId('country-sheet')).toContainText(name(custom));
});

test('Keys and luggage are locked on the Tour, until the free repack', async ({ page }) => {
  await start(page, await milestone('tour-3', (g) => { isRun(g, 'country'); need(!g.s.run.complete && g.s.run.packed, 'nobody is travelling'); g.s.run.repacks = 1; }));
  await tab(page, 'Keys');
  await page.getByTestId('repack').click();
  const sheet = page.getByTestId('repack-sheet');
  await expect(sheet).toBeVisible();
  await sheet.locator('.btn-wide').last().click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('repack')).toHaveCount(0);
});

test('Eclipse: a law, a lamp that relights, a star, the Drafting Table', async ({ page }) => {
  await start(page, await milestone('eclipse-3', (g) => {
    roomy(g, 'eclipse', { jobs: 1 });
    g.s.run.lamps.won = g.s.run.lamps.lit + 1;
    g.s.moon.light = 500;
    need(metaViews(g).sky().dark.length, 'nothing is dark that a lamp could light');
    need(metaViews(g).stars().nodes.some((n) => !n.owned && !n.why), 'no star can be bought');
  }));
  await part(page, 'Map', 'sky');
  await expect(page.getByTestId('laws').locator('.law')).toHaveCount(4);
  const dark = page.getByTestId('relight');
  await dark.locator('.btn').first().click();
  await expect(dark).toHaveCount(0);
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
  let slots = 0, eclipse = 0;
  await start(page, await milestone('eclipse-2', (g) => { eclipse = g.s.run.index; slots = nextRun(g, 'eclipse').instincts.slots; }));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  const sheet = page.getByTestId('run-sheet');
  await sheet.locator('[data-testid^="pick-law_"]').first().click();
  await expect(sheet.locator('.trade-gains')).toContainText('Boon');
  await pickInstincts(sheet, slots);
  await sheet.getByTestId('run-start').click();
  await tab(page, 'Street');
  await expect(page.getByTestId('street')).toContainText(`Eclipse ${eclipse + 1}`);
});

test('Eclipse: an exam of two cards is laid and begins', async ({ page }) => {
  await start(page, await milestone('first-exam', (g) => {
    roomy(g, 'eclipse');
    const v = metaViews(g);
    g.hurry = true; // the times on the cards of these lots are not looked at
    for (let i = 0; i < 30 && v.sky().exam.why === 'order' && v.offers().length; i++) { stand(g, 0); finishHouseNow(g, 0); } // exams come after the lots
    g.hurry = false;
    need(!v.sky().exam.why, `no exam can be taken: ${v.sky().exam.why}`);
  }));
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
  await start(page, await milestone('tour-3', (g) => { roomy(g, 'country', { jobs: 1 }); need(!metaViews(g).whyBuild(1, { kind: 'tower' }), 'household 1 may not build a Tower'); }));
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
  await start(page, await milestone('moon-4', (g) => agreement(g, true)));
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
  await start(page, await milestone('moon-4', pushing));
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
  await start(page, await milestone('moon-4', ended));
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
  await start(page, await milestone('litter-3', (g) => { clear(g); need(g.dispatch({ type: 'respec' }).ok && metaViews(g).keys().nodes.some((n) => !n.owned && !n.why), 'no Key can be bought'); }));
  await tab(page, 'Street');
  const next = page.getByTestId('what-next').first();
  await expect(next).toContainText('Running now');
  await expect(next).toContainText('Coming up');
  await next.getByTestId('next-keys').click();
  await expect(page.getByTestId('purse')).toBeVisible();
});

const STAGES = {
  'first Keys': () => firstKeys(),
  'a street': () => milestone('litter-3', (g) => { isRun(g, 'litter'); stand(g, 0, 1); }),
  'a district': () => milestone('town-4', (g) => { roomy(g, 'district', { lots: 2, jobs: 1 }); stand(g, 0, 1); stand(g, 1); }),
  'a country': () => milestone('tour-3', (g) => { roomy(g, 'country', { jobs: 1 }); stand(g, 0, 1); stand(g, 1); }),
  'an Eclipse': () => milestone('eclipse-3', (g) => { roomy(g, 'eclipse'); stand(g, 0, 1); }),
  'New Moon, no agreement': () => milestone('moon-4', (g) => agreement(g, false)),
  'New Moon, agreement signed': () => milestone('moon-4', (g) => agreement(g, true)),
  'the end': () => milestone('moon-4', ended),
};
for (const [id, state] of Object.entries(STAGES)) {
  test(`every page at ${id}: no complaint, nothing wider than the screen, targets of 44 px`, async ({ page }) => {
    await start(page, await state());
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
    test.setTimeout(120_000);
    await start(page, await milestone(id, (g) => {
      const alone = id === 'litter-3';
      roomy(g, alone ? 'litter' : id === 'town-4' ? 'district' : 'country', alone ? {} : { lots: 2, jobs: 2 });
      onlyMoney(g);
      if (!alone) { stand(g, 1); stand(g, 2); }
      need(g.s.households.length === (alone ? 1 : 3) && g.s.households.every((h) => h.house), 'every household should have a house');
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
    for (const eta of await page.locator('[data-testid^=running-] .next-eta').all()) await expect(eta).toHaveText(/\d/, { timeout: 45_000 }); // counted beside the running page: 4 s on a desktop, 16 s at a quarter of its speed
    for (const time of await page.locator('.household').filter({ visible: true }).all()) await expect(time).toHaveText(/\u00b7.*\d/);
    const all = await read();
    same([all.head[0]!, all.topple[0]!.replace(/^Topple \d+ of \d+/, '')]);
    all.tabs.forEach((text, i) => same([text.split('\u00b7')[1]!, all.next[i]!]));
    expect(all.tabs.length).toBe(id === 'litter-3' ? 0 : 3);
    expect([...all.tabs, ...all.head, ...all.topple].join()).not.toContain('99 d');
  });
}

// ---------------------------------------------------------------- what the critic of the first 30 minutes missed (reports/T2-feel.md)
test('the first house ends at the top of its page: from 1 to a big number, news as rows, no bubbles', async ({ page }) => {
  // a bot has played it to its last loop
  await start(page, played(600, { until: (g) => { const h = g.houses[0]; return !!h && h.s.loop === h.spec.loops.length - 1; }, edit: (g) => {
    need(g.houses[0]?.spec.kind === 'first', 'house 1 should stand');
    g.dispatch({ type: 'policy', hh: 0, policy: { ...LOOKAHEAD, topple: false } });
    for (let i = 0; i < 4000 && g.view(0)!.toppleWhy; i++) {
      g.advance(30);
      while (g.houses[0]!.s.drafts.length) if (!g.dispatch({ type: 'habit', hh: 0, card: 0 }).ok) g.dispatch({ type: 'skipDraft', hh: 0 });
    }
    need(!g.view(0)!.toppleWhy, 'house 1 does not get ready for its last Topple');
    g.dispatch({ type: 'policy', hh: 0, policy: MANUAL });
  } }));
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

  // the stars: won ones first, an open one says what was missing, the present is called one
  const stars = end.locator('.end-stars');
  await expect(stars.locator('li')).toHaveCount(3);
  await expect(stars).toContainText(/[23] of 3 stars/);
  await expect(stars).toContainText('A present. This house has no rule, so its star is free.');
  const marks = await stars.locator('li').allTextContents();
  expect(marks.map((x) => x.includes('Missed'))).toEqual([false, false, marks.length === 3 && marks[2]!.includes('Missed')]);

  // three steps, and a reload stays in each of them
  const step = (id: string) => expect(page.getByTestId(`step-${id}`)).toHaveAttribute('aria-current', 'step');
  await step('result');
  await expect(page.getByTestId('step-go')).toBeInViewport();
  await expect(page.getByTestId('offers')).toHaveCount(0);
  await page.getByTestId('step-go').click();
  await step('keys');
  await expect(end).toBeHidden();
  await expect(page.getByTestId('purse')).toContainText('A Key buys a lasting help.');
  await expect(page.getByTestId('keys-earn')).toContainText('every house pays 2 Keys');
  await page.reload();
  await step('keys');
  await page.getByTestId('keys-take').click();
  await expect(page.getByTestId('keys-good')).toHaveCount(0);
  await expect(page.getByTestId('keys-taken').locator('.node')).toHaveCount(2);
  await expect(page.getByTestId('step-go')).toHaveText('Next: choose house 2');
  await expect(page.getByTestId('step-go')).toBeInViewport();
  await page.getByTestId('step-go').click();
  await step('next');
  await expect(page.getByTestId('offers')).toContainText('Choose house 2');
  await expect(page.getByTestId('offers-away')).toHaveText('The cats keep working while you are away.');
  await page.reload();
  await step('next');
  await expect(page.getByTestId('steps').locator('li')).toHaveCount(3); // the numbers do not change under way
  await expect(page.getByTestId('next-house').getByTestId('offer')).toHaveCount(3);
  expect(await tooSmall(page)).toEqual([]);
});

test('three Keys: Helpful Human and Reflex lie on top, the tree is folded', async ({ page }) => {
  await start(page, firstKeys());
  await tab(page, 'Keys');
  const good = page.getByTestId('keys-good');
  await expect(good.locator('.node')).toHaveCount(2);
  await expect(page.getByTestId('branch-trunk')).toHaveCount(0);
  await good.getByTestId('key_t2').click();
  await good.getByTestId('key_t3').click();
  await expect(good).toHaveCount(0);
  await page.getByTestId('keys-all').locator('.fold-head').click();
  for (const id of ['key_t2', 'key_t3']) await expect(page.getByTestId('keys-all').getByTestId(id)).toHaveAttribute('aria-pressed', 'true');
});
test('one button takes the suggested Keys together', async ({ page }) => {
  await start(page, firstKeys());
  await tab(page, 'Keys');
  await page.getByTestId('keys-take').click();
  await expect(page.getByTestId('keys-good')).toHaveCount(0);
  await expect(page.getByTestId('keys-taken').locator('.node')).toHaveCount(2);
  await expect(page.getByTestId('purse').locator('b').first()).toHaveText('0');
});

test('the Street: every house has its state in words, on a narrow phone too; the queue comes with the second Topple', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const words = () => page.getByTestId('street').locator('.lot').evaluateAll((list) => list.map((x) => (x as HTMLElement).innerText.replace(/[★☆]/g, '').split('\n').map((w) => w.trim()).filter((w) => w && w !== 'House').join(' ')));
  await start(page, firstKeys((g) => stand(g, 0, 1))); // one Topple so far
  await tab(page, 'Street');
  await expect(page.getByTestId('street-what')).toContainText('A street is a row of houses');
  await expect(page.getByTestId('offers-soon')).toContainText('after 2 Topples of the house you are in. So far: 1.');
  await expect(page.getByTestId('offer')).toHaveCount(0);
  await expect(page.getByTestId('queue')).toHaveCount(0);
  await expect(page.getByTestId('next-queue')).toHaveCount(0);
  expect((await words()).slice(0, 4)).toEqual(['1 done', '2 you are here', '3 later', '4 later']);

  const more = await later(page, 0, (g) => stand(g, 0, 2));
  await tab(more, 'Street');
  await expect(more.getByTestId('offers')).toContainText('Choose house 3');
  await expect(more.getByTestId('queue')).toHaveCount(1);
  for (let i = 1; i <= 3; i++) {
    await more.getByTestId('street').getByTestId('move-in').first().click();
    await expect(more.getByTestId('queue').locator('li')).toHaveCount(i);
  }
  await expect(more.getByTestId('offer')).toHaveCount(0);
  await expect(more.getByTestId('queue-full')).toContainText('3 houses wait.');
  expect((await more.getByTestId('street').locator('.lot').evaluateAll((l) => l.map((x) => (x as HTMLElement).dataset.state))).slice(0, 6)).toEqual(['done', 'here', 'queued', 'queued', 'queued', 'later']);
  await expect(more.locator('.lot-queued').nth(2)).toContainText('queued 3');
  await expect(more.getByTestId('queue').locator('li').first()).toContainText(/3.*about \d+/s);
  for (const box of await more.locator('.lot').evaluateAll((l) => l.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.right, x.scrollWidth - x.clientWidth]; }))) {
    expect(box[0]).toBeGreaterThanOrEqual(0);
    expect(box[1]).toBeLessThanOrEqual(360);
    expect(box[2]).toBeLessThanOrEqual(0); // no word is cut
  }
  await fine(more);
  await more.context().close();
});

test('back to no house: the button leads to the doors', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => roomy(g, 'litter')), 36_000);
  const sheet = page.getByTestId('welcome');
  await sheet.getByRole('button', { name: 'Choose a house' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('next-house').getByTestId('offer')).toHaveCount(3);
});

test('as soon as there is a queue, the game says so; queuing ends it', async ({ page }) => {
  await start(page, await milestone('litter-3', (g) => roomy(g, 'litter', { lots: 3 })));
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
async function later(page: Page, sec: number, edit?: (g: Game) => void): Promise<Page> {
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  const raw = (await page.evaluate(() => localStorage.getItem('cat_idle_game:save')))!;
  const { state } = decode(raw);
  const g = Game.load(state);
  edit?.(g);
  const context = await page.context().browser()!.newContext({ viewport: page.viewportSize(), baseURL: new URL('./', page.url()).href });
  const next = await context.newPage();
  await start(next, edit ? g.s : state, sec);
  return next;
}

test('after house 1 two houses are queued; the cats work on both while nobody is there, and when both are over the page says so', async ({ page }) => {
  await start(page, firstKeys((g) => stand(g, 0, 2))); // house 2 is in its third loop: from here on there is a queue
  await tab(page, 'Street');
  await expect(page.getByTestId('next-queue').first()).toContainText('Queue houses, and the cats go on while you are away.');
  await queueTwo(page);
  const read = (p: Page) => p.evaluate(() => { dispatchEvent(new Event('pagehide')); return localStorage.getItem('cat_idle_game:save')!; }).then((raw) => decode(raw).state);
  const before = await read(page);
  expect([before.counters.H, before.households[0]!.queue.length, before.autos]).toEqual([1, 2, []]); // no helper yet
  // how long a house takes is a matter of balance: the engine says when the second one of the queue is being filled
  const ahead = Game.load(structuredClone(before));
  const credit = metaViews(ahead).offlineCredit();
  ahead.dispatch({ type: 'presence', away: true });
  while (!(ahead.s.counters.H === 3 && (ahead.houses[0]?.s.loop ?? 0) > 0) && ahead.s.t - before.t < 100_000) ahead.advance(5);
  need(ahead.s.counters.H === 3 && ahead.houses[0], 'the second house of the queue is never filled');
  const back = await later(page, (ahead.s.t - before.t) / credit);
  await expect(back.getByTestId('welcome')).toBeVisible();
  const after = await read(back);
  const houses = after.households[0]!;
  expect(houses.queue).toEqual([]);
  expect(after.counters.H).toBe(3); // house 2 and the first of the queue are finished
  expect(houses.house!.at).toBeGreaterThan(0); // the second one stands and is being filled
  await fine(back);
  await back.context().close();

  // away for much longer: all three are over, and nobody has to guess what is next
  const late = await later(page, 24 * 3600);
  const sheet = late.getByTestId('welcome');
  await expect(sheet.locator('.rows, dl, ul').filter({ hasText: 'Houses finished' }).first()).toContainText(/Houses finished\s*3/);
  const end = await read(late);
  expect([end.counters.H, end.households[0]!.queue.length, end.households[0]!.house]).toEqual([4, 0, null]);
  await sheet.getByRole('button', { name: 'Choose a house' }).click();
  await expect(late.getByTestId('next-house').getByTestId('offer')).not.toHaveCount(0);
  await tab(late, 'Street');
  await expect(late.getByTestId('street')).toContainText('needs a house');
  await fine(late);
  await late.context().close();
});

const LOST = 'qc_short'; // Before Lunch: the only call with a time limit
const board = (g: Game) => { roomy(g, 'litter'); need('sy_calls' in g.s.seen, 'nobody can call yet'); g.s.autos = []; g.s.calls = { ...g.s.calls, stored: [LOST], lost: [], nextAt: 0 }; };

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
  await start(page, await milestone('litter-3', (g) => {
    district(g, 'by_union');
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

// ---------------------------------------------------------------- an update of the game
test('after an update one quiet line says what is new; the list opens with a tap, the tabs are marked, and it comes only once', async ({ page }) => {
  const gone = ['sy_dares', 'sy_sill', 'hb_sh4'];
  await start(page, await milestone('litter-3', (g) => {
    stand(g, 0);
    for (const id of gone) { need(id in g.s.seen, `${id} should have come already`); delete g.s.seen[id]; }
  }));
  const line = page.getByTestId('caught-up');
  await expect(line).toContainText('New in the house: 3 things');
  await expect(page.locator('.toast')).toHaveCount(0); // one line, not one message each
  for (const label of ['Street', 'Cats']) await expect(page.locator('.tab').filter({ hasText: label })).toContainText('new');
  for (const b of await line.getByRole('button').all()) { const box = (await b.boundingBox())!; expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43.5); }
  await fine(page);
  await line.getByRole('button').first().click();
  const list = page.getByTestId('caught-list');
  await expect(list.locator('li')).toHaveCount(3);
  for (const id of gone) await expect(list).toContainText(name(id));
  await page.keyboard.press('Escape');
  await expect(line).toHaveCount(0);
  await page.reload(); // it is saved with the game
  await expect(page.locator('.head')).toBeVisible();
  await expect(line).toHaveCount(0);
});

test('after an update and an absence the line is in the report, and there is none without news', async ({ page }) => {
  await start(page, await milestone('litter-3', (g) => { clear(g); need('sy_dares' in g.s.seen, 'Dares should be open'); delete g.s.seen.sy_dares; }), 7200);
  const line = page.getByTestId('caught-up');
  await expect(page.getByTestId('welcome').locator(line)).toContainText('New in the house: 1 thing');
  await line.locator('summary').click();
  await expect(line).toContainText(name('sy_dares'));
  await page.getByTestId('welcome').getByRole('button').last().click();
  await expect(line).toHaveCount(0);
});

test('a save of this version has no such line', async ({ page }) => {
  await start(page, await milestone('litter-3', (g) => clear(g)));
  await expect(page.locator('.tab').first()).toBeVisible();
  await expect(page.getByTestId('caught-up')).toHaveCount(0);
});

// ---------------------------------------------------------------- the longest runs on the narrowest phone
const MOST = { district: RUNS.district!.length, stops: Math.max(...RUNS.country!.map((r) => r.lots)), lamps: Math.max(...RUNS.eclipse!.map((r) => r.commissions)) };
const LONGEST: { what: string; from: string; kind: 'district' | 'country' | 'eclipse'; there: (g: Game) => boolean; street: string; map: string }[] = [
  { what: 'the last district', from: 'town-8', kind: 'district', there: (g) => g.s.run.index === MOST.district, street: `District ${MOST.district}`, map: `${MOST.district - 1} of ${MOST.district}` },
  { what: 'a trip with all its stops', from: 'tour-1', kind: 'country', there: (g) => g.s.run.total === MOST.stops, street: 'Trip', map: 'Passport' },
  { what: 'an Eclipse with all its lamps', from: 'eclipse-1', kind: 'eclipse', there: (g) => g.s.run.jobs.length === MOST.lamps, street: `light ${MOST.lamps} lamps`, map: `light ${MOST.lamps} lamps` },
];
for (const { what, from, kind, there, street, map } of LONGEST) {
  test(`360 px: ${what} fits, and the numbers come from the content`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await start(page, await milestone(from, (g) => {
      for (let i = 0; i < 12 && !(g.s.run.kind === kind && !g.s.run.complete && there(g)); i++) {
        nextRun(g, kind);
        need(g.dispatch({ type: 'startRun', order: defaultRun(g) }).ok, `no ${kind} starts`);
      }
      need(g.s.run.kind === kind && there(g), `there is no such ${kind}`);
      clear(g);
    }));
    const look = async (id: string) => {
      await fine(page);
      expect(await tooSmall(page), id).toEqual([]);
      const out = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.meta *')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && !x.closest('svg, .sr') && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map((x) => `${x.tagName} ${x.className}`));
      expect(out, `${id}: beyond the edge`).toEqual([]);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${id}.png`, fullPage: true });
    };
    await tab(page, 'Street');
    await expect(page.locator('.meta')).toContainText(street);
    if (kind === 'country') await expect(page.locator('.lots .lot')).toHaveCount(MOST.stops);
    if (kind === 'eclipse') await expect(page.getByRole('img', { name: new RegExp(`Lamps: \\d of ${MOST.lamps}$`) }).first()).toBeVisible();
    await look(`${kind}-street`);
    await tab(page, 'Map');
    await expect(page.locator('.meta')).toContainText(map);
    await look(`${kind}-map`);
  });
}
