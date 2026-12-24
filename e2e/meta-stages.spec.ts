// What the walk through all stages found on the outer screens (ai-memory/reports/T3-stages.md): offers, idle households, small houses,
// names, landmarks on a trip, tools that were put away, the stars.
import { expect, test, type Page } from '@playwright/test';
import { DARES, STARS } from '../src/content/index.ts';
import { finishHouseNow, type Game, type HouseOrder, metaViews, type StarId } from '../src/engine/index.ts';
import { decode } from '../src/save/envelope.ts';
import { name, t } from '../src/text/index.ts';
import { agreement, clear, fine, firstKeys, milestone, need, nextRun, oldAddress, part, pushing, roomy, stand, start, tab, tooSmall } from './meta/open.ts';

test.afterEach(async ({ page }) => { await fine(page); });

const build = (g: Game, hh: 0 | 1 | 2, order: HouseOrder) => need(g.dispatch({ type: 'build', hh, order }).ok, `household ${hh} may not build ${order.kind}: ${metaViews(g).whyBuild(hh, order)}`);
const next = (page: Page) => page.getByTestId('what-next').filter({ visible: true }).first();
/** the saved seats of the front household now */
const seats = async (page: Page) => decode(await page.evaluate(() => { dispatchEvent(new Event('pagehide')); return localStorage.getItem('cat_idle_game:save')!; })).state.households[0]!.plan;

// ---------------------------------------------------------------- 4
test('landmarks: the town and the trip say that they stay at home', async ({ page }) => {
  await start(page, await milestone('tour-3', (g) => { roomy(g, 'country'); need(g.s.town.plots.some((p) => p.landmark), 'there is no landmark'); }));
  await part(page, 'Map', 'town');
  await expect(page.getByTestId('town')).toContainText('except the one that travels');
  await expect(page.getByTestId('landmarks-home')).toContainText('Landmarks do not travel');
  await page.getByTestId('part-tour').click();
  await expect(page.getByTestId('trip')).toContainText('Landmarks do not travel');
});
test('the sheet of a trip does not promise the landmarks', async ({ page }) => {
  await start(page, await milestone('tour-3', (g) => { nextRun(g, 'country'); }));
  await tab(page, 'Street');
  await page.getByTestId('run-open').first().click();
  await expect(page.locator('.trade-stays')).toContainText('landmarks stay at home');
  await expect(page.locator('.trade-stays')).not.toContainText('The whole town');
});

// ---------------------------------------------------------------- 5
test('the page of an idle side household has no strength line of the front house', async ({ page }) => {
  await start(page, await milestone('town-4', (g) => { roomy(g, 'district', { lots: 2, jobs: 2 }); stand(g, 0); }));
  await tab(page, 'House');
  await page.locator('.household').nth(1).click();
  await expect(page.getByTestId('side-idle')).toBeVisible();
  await page.waitForTimeout(3000); // the line of the front house needed less
  await expect(page.getByTestId('strength')).toHaveCount(0);
});

// ---------------------------------------------------------------- 6
test('while the Old Address stands a Dare and a Quick Call are locked and say why; afterwards they start', async ({ page }) => {
  await start(page, await milestone('litter-3', (g) => {
    oldAddress(g);
    if (!metaViews(g).dares().some((d) => !d.done)) g.s.dares.pop();
    need(metaViews(g).dares().some((d) => !d.done), 'no Dare is open');
    g.s.calls = { ...g.s.calls, stored: ['qc_short'], lost: [], nextAt: 0 };
  }));
  await part(page, 'Street', 'extras');
  const says = 'First finish or leave this one: Old Address.';
  for (const id of ['dare-go', 'call-go']) {
    const button = page.getByTestId(id).first();
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).not.toContainText('Queue it');
    await button.click({ force: true });
    await expect(page.locator('.toast-refused').first()).toContainText(says);
  }
  await expect(page.getByTestId('small-busy')).toHaveCount(2);
  await expect(page.getByTestId('small-busy').first()).toHaveText(`One small house at a time. ${says}`);
});

// ---------------------------------------------------------------- 7
test('all houses done, the last job runs next door: the front house gets advice, here and in "What next"', async ({ page }) => {
  await start(page, await milestone('town-1', (g) => {
    roomy(g, 'district', { jobs: 1 });
    g.hurry = true;
    while (g.s.run.slots.filter((x) => x.state === 'done').length < g.s.run.total!) { stand(g, 0); finishHouseNow(g, 0); }
    g.hurry = false;
    if (!g.s.run.jobs.some((j) => j.state === 'open')) g.s.run.jobs[0]!.state = 'open';
    g.s.run.jobs.forEach((j, i) => { if (j.state === 'open' && i !== g.s.run.jobs.findIndex((x) => x.state === 'open')) j.state = 'done'; });
    build(g, 1, { kind: 'commission', job: g.s.run.jobs.findIndex((j) => j.state === 'open') });
    g.s.treats = 1;
    need(!g.s.run.complete && !g.houses[0] && g.houses[1], 'only household 1 should be at work');
  }));
  await tab(page, 'House');
  const advice = page.getByTestId('idle-advice');
  await expect(advice).toContainText('A Treat makes this one faster: Household 1');
  await expect(advice).toContainText(/Household 1 still builds: Commission/);
  await tab(page, 'Street');
  await expect(next(page).getByTestId('next-idle')).toContainText('A Treat makes this one faster');
  await tab(page, 'House');
  await advice.getByTestId('idle-go').click();
  await expect(advice).not.toContainText('Treat makes'); // done: now something else
  await expect(advice.getByTestId('idle-go')).toBeVisible();
  expect(await tooSmall(page)).toEqual([]);
});
test('the page of an idle side household builds here, not next door', async ({ page }) => {
  await start(page, await milestone('town-4', (g) => { roomy(g, 'district', { lots: 2, jobs: 2 }); stand(g, 0); }));
  await tab(page, 'House');
  await page.locator('.household').nth(2).click();
  const idle = page.getByTestId('side-idle');
  await expect(idle).toContainText('Household 2');
  const said = (await idle.getByTestId('idle-advice').locator('p').first().textContent())!;
  expect(said).toMatch(/^Build this here: Commission/);
  await idle.getByTestId('idle-go').click();
  await expect(idle).toHaveCount(0);
  await expect(page.locator('.household').nth(2)).toContainText('1/');
  await expect(page.locator('.household').nth(1)).toContainText(t('idle'));
});

// ---------------------------------------------------------------- 8
test('a lamp and a phase have the same name in every list', async ({ page }) => {
  let house = '';
  await start(page, await milestone('moon-4', (g) => { agreement(g, true); build(g, 0, { kind: 'phase' }); house = name(g.s.moon.contract!.id); }));
  await tab(page, 'Street');
  await expect(next(page).getByTestId('running-0')).toContainText(house);
  await part(page, 'Map', 'town');
  await expect(page.getByTestId('homes').locator('button').first()).toContainText(house);
});

// ---------------------------------------------------------------- 9
test('an offer card: one time and one button, with the faster seats; the own seats lie in the fold', async ({ page }) => {
  await start(page, firstKeys((g) => {
    g.s.households[0]!.plan = [{ cat: 'cat_pudding', pos: 0, posture: 'shove' }]; // good, except where cats have to nap
  }));
  await tab(page, 'Street');
  const cards = page.getByTestId('street').getByTestId('offer');
  await expect(cards).toHaveCount(3);
  await expect(page.getByTestId('street').getByTestId('seats-known')).toHaveCount(0); // the cats seat themselves: nothing to say about own seats
  await page.getByTestId('play-own').click();
  await expect(page.getByTestId('street').getByTestId('seats-known')).toHaveCount(3, { timeout: 60_000 });
  const minutes = (x: string) => { const [, h, m] = /(?:(\d+) h )?(\d+)(?: min)?/.exec(x)!; return Number(h ?? 0) * 60 + Number(m); };
  let slower = 0;
  for (const card of await cards.all()) {
    await expect(card.getByTestId('offer-time')).toHaveCount(1);
    await expect(card.getByTestId('offer-time')).toContainText(/About \d+/);
    await expect(card.locator('button').filter({ visible: true })).toHaveCount(1); // the fold is closed
    await expect(card.getByTestId('move-in')).toHaveClass(/btn-main/);
    await expect(card.locator('.offer-trait em')).toContainText('Try:');
    const own = card.getByTestId('move-in-own');
    if (!await own.count()) { await expect(card.getByTestId('seats-known')).not.toContainText('With your own seats'); continue; }
    slower++;
    await expect(own).toBeHidden();
    await card.getByTestId('offer-more').locator('summary').click();
    await expect(own).toBeVisible();
    await expect(own).toContainText('your seats');
    await expect(card.getByTestId('offer-more')).toContainText('Finish the house.'); // the stars are here too
    const time = await card.getByTestId('seats-known').locator('p').textContent();
    expect(minutes(time!.split('about ')[1]!)).toBeGreaterThanOrEqual(minutes((await card.getByTestId('offer-time').locator('b').textContent())!));
  }
  expect(slower).toBeGreaterThan(0);
  expect(await tooSmall(page)).toEqual([]);
  expect(await seats(page)).toEqual([{ cat: 'cat_pudding', pos: 0, posture: 'shove' }]);
  await page.getByTestId('street').getByTestId('move-in-own').first().locator('xpath=ancestor::article').getByTestId('move-in').click();
  await expect(page.locator('.room')).toBeVisible();
  expect(await seats(page)).not.toEqual([{ cat: 'cat_pudding', pos: 0, posture: 'shove' }]); // the suggested ones
});

// ---------------------------------------------------------------- 21
test('the last push on a phone: all fourteen cats of the row are on the screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page, await milestone('moon-4', pushing));
  const cats = page.locator('.finale-pic .mf-cam > g[transform="translate(0 196)"] > g');
  await expect(cats).toHaveCount(14);
  for (const cat of await cats.all()) { const box = (await cat.boundingBox())!; expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(390); }
});

// ---------------------------------------------------------------- 13, 15, 19, 23
test('put away on purpose: no Keys and no Moonlight to spend; before that there are', async ({ page }) => {
  await start(page, await milestone('moon-4', (g) => {
    agreement(g, false);
    g.s.run.keys = 40; g.s.moon.light = 200;
    g.s.moon.toolsAway = ['tl_keys', 'tl_stars'];
  }));
  await tab(page, 'Street');
  await expect(next(page)).toContainText('Coming up');
  await expect(next(page).getByTestId('next-keys')).toHaveCount(0);
  await expect(next(page).getByTestId('next-stars')).toHaveCount(0);
  await tab(page, 'Keys');
  await expect(page.getByTestId('purse')).toContainText('Put away for the climb');
  await expect(page.getByTestId('keys-good')).toHaveCount(0);
});
test('the stars have names; "What next" and the call lead to Ladder', async ({ page }) => {
  const ladder = Object.keys(STARS).find((id) => STARS[id as StarId]!.opens === 'moon') as StarId;
  await start(page, await milestone('moon-1', (g) => {
    need(g.s.boons.length >= 4, 'four Eclipses should be over');
    g.s.moon.stars = g.s.moon.stars.filter((id) => id !== ladder);
    g.s.moon.light = 200;
    need(metaViews(g).stars().nodes.some((n) => n.id === ladder && !n.why), 'Ladder is not for sale');
  }));
  await tab(page, 'Street');
  await next(page).getByTestId('next-stars').click();
  const shop = page.getByTestId('stars2');
  await expect(shop).toBeInViewport();
  await expect(shop.getByTestId(ladder)).toHaveAttribute('aria-pressed', 'true');
  await expect(shop.locator('.star-card').first()).toContainText(name(ladder));
  for (const id of Object.keys(STARS)) await expect(shop.getByTestId(id).locator('.sky-name')).toHaveText(name(id));
  expect(await tooSmall(page)).toEqual([]);
});
test('helpers nobody can know yet are one line with their number', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => clear(g)));
  await part(page, 'Street', 'helpers');
  const line = page.getByTestId('helpers-unknown');
  await expect(line).toHaveCount(1);
  const n = Number(/\d+/.exec((await line.textContent())!)![0]);
  expect(n).toBeGreaterThan(1);
  expect(n).toBeLessThan(Object.keys(DARES).length);
});
test('the first street: Instincts, planned runs and helpers wait until it is nearly over; then the first Instinct says where it came from', async ({ page }) => {
  const early = firstKeys((g) => { need(g.s.run.instincts.length, 'the first street has no Instinct'); need(g.dispatch({ type: 'buyKey', id: 'key_t2' }).ok, 'Helpful Human is not for sale'); });
  await start(page, early);
  await tab(page, 'Keys');
  await expect(page.getByTestId('purse')).toBeVisible();
  await expect(page.getByTestId('instincts')).toHaveCount(0);
  await tab(page, 'Street');
  await expect(page.getByTestId('run')).toBeVisible();
  await expect(page.getByTestId('ahead')).toHaveCount(0);
  await expect(page.getByTestId('part-helpers')).toHaveCount(0);
});
test('the first street, its last house chosen: the first Instinct and the planned runs are there', async ({ page }) => {
  await start(page, firstKeys((g) => {
    need(g.s.run.instincts.length, 'the first street has no Instinct');
    g.hurry = true;
    while (g.s.run.slots.filter((x) => x.state === 'done').length < g.s.run.total! - 1) { stand(g, 0); finishHouseNow(g, 0); }
    g.hurry = false;
    stand(g, 0);
    need(g.s.run.index === 1 && !g.s.run.complete, 'the first street should still be running');
  }));
  await tab(page, 'Keys');
  await expect(page.getByTestId('instincts')).toContainText('came with your first street');
  await tab(page, 'Street');
  await expect(page.getByTestId('ahead')).toHaveCount(1);
});
test('an Instinct of a later run says that it was chosen', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => { clear(g); need(g.s.run.index > 1 && g.s.run.instincts.length, 'the second street should have an Instinct'); }));
  await tab(page, 'Keys');
  await expect(page.locator('.meta')).toContainText('You chose this at the start of the run');
});
