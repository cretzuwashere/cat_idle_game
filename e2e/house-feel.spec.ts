// What the house screen answers to a tap, and what it says before one. Same rules as house.spec.ts: no error, no sideways scrolling.
import { expect, test as base, type Page } from '@playwright/test';
import { FIRST_HOUSE_LEAN } from '../src/content/index.ts';
import { metaViews, type Game } from '../src/engine/index.ts';
import { houseName } from '../src/text/content.ts';
import { openWith, played } from './house/saves.ts';
import { clear, milestone, part, start, tab } from './meta/open.ts';

let allowed = false; // one test breaks a panel on purpose
const test = base.extend<{ clean: void }>({
  clean: [async ({ page }, use) => {
    allowed = false;
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await use();
    if (!allowed) expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }, { auto: true }],
});
const HINTS = ['push', 'stock', 'seat', 'product', 'goal', 'why', 'paws', 'max', 'full', 'second', 'packing', 'learn-jobs', 'learn-van', 'learn-zoom', 'learn-nap', 'learn-lean', 'learn-knead'];
const READ = { hints: HINTS };
const fillTop = (g: Game) => { const top = g.view(0)!.shelves.find((x) => x.need !== null)!; g.s.households[0]!.house!.items[top.goods] = top.need!; };
const inLoop = (loop: number, edit?: (g: Game) => void) => played(90, { until: (g) => g.view(0)?.loop === loop && g.view(0)!.loopTime > 60, edit });
const phone = (page: Page) => page.viewportSize()!.width < 740;
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

test('one saucer is drawn at the start, and a push throws it down', async ({ page }) => {
  await openWith(page, null, READ);
  await expect(page.getByTestId('shelf-0').locator('.good')).toHaveCount(1);
  await expect(page.getByTestId('items')).toHaveText('0'); // a picture, not an item
  await page.locator('.push').click();
  await expect.poll(() => page.locator('.drop').evaluateAll((all) => all.filter((x) => x.childElementCount > 0).length)).toBe(1);
  await expect(page.locator('.plus').first()).toHaveText('+1');
  for (let i = 0; i < 12; i++) await page.locator('.push').click();
  await expect(page.locator('.drop')).toHaveCount(6); // the pool never grows
});

test('with reduced motion a push only says +1', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openWith(page, null, READ);
  await page.locator('.push').click();
  await expect(page.locator('.plus').first()).toHaveText('+1');
  expect(await page.locator('.drop').evaluateAll((all) => all.filter((x) => x.childElementCount > 0).length)).toBe(0);
});

test('a Topple shows its factor before anything else speaks, and a tap ends it', async ({ page }) => {
  await openWith(page, inLoop(2, fillTop), READ);
  await button(page, 'Topple').click();
  await expect(page.getByTestId('stamp')).toContainText('×');
  await expect(page.getByTestId('draft')).toHaveCount(0);
  await page.waitForTimeout(300);
  await page.mouse.click(5, 300);
  await expect(page.getByTestId('stamp')).toHaveCount(0, { timeout: 400 });
  await expect(page.getByTestId('draft')).toBeVisible();
});

test('the last Topple: the house comes down, then the report', async ({ page }) => {
  await openWith(page, inLoop(5, fillTop), READ);
  await button(page, 'Topple').click();
  await expect(page.getByTestId('house-fall')).toBeVisible();
  await expect(page.getByTestId('house-done')).toHaveCount(0);
  await expect(page.getByTestId('house-done')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.toast')).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('a refused Stock flashes what is missing, without a message', async ({ page }) => {
  await openWith(page, inLoop(5, (g) => { g.s.households[0]!.house!.cash = 0; }), READ);
  const id = await page.locator('.shelf:has(.tag[data-why="cash"])').first().getAttribute('data-testid'); // the dearest one, or the income pays it meanwhile
  const stock = page.getByTestId(id!).locator('.tag');
  await stock.click({ force: true });
  await expect(stock).toContainText('short');
  await expect(page.locator('.toast')).toHaveCount(0);
});

test('Max is remembered after a reload', async ({ page }) => {
  await openWith(page, played(20), READ);
  await button(page, 'Max').click();
  await page.reload();
  await expect(button(page, 'Max')).toHaveAttribute('aria-pressed', 'true');
});

for (const [width, height] of [[390, 844], [360, 740], [390, 664]] as const) test(`all seven buy buttons are in reach at ${width}×${height}`, async ({ page }) => {
  test.skip(!phone(page), 'phones only');
  await page.setViewportSize({ width, height });
  await openWith(page, inLoop(5), READ);
  await expect(page.locator('.tag')).toHaveCount(7);
  const bar = (await page.locator('.action-bar').boundingBox())!.y;
  for (const tag of await page.locator('.tag').all()) {
    const box = (await tag.boundingBox())!;
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThanOrEqual(bar);
    expect(await tag.evaluate((x: HTMLElement) => x.offsetHeight)).toBeGreaterThanOrEqual(44); // the box is still growing in
  }
});

test('the Cats sheet says what each posture brings and marks the best', async ({ page }) => {
  await openWith(page, inLoop(3), READ);
  if (phone(page)) await button(page, /Cats/).first().click();
  const row = page.locator('.cat-row').filter({ has: page.locator('.seg-postures .best') }).first();
  await expect(row).toBeVisible();
  const cat = page.getByTestId((await row.getAttribute('data-testid'))!);
  const best = cat.locator('.best');
  for (const text of await page.locator('.seg-postures small').allTextContents()) expect(text).toMatch(/^now|\d/);
  // In a worse posture than the best one, the mark promises a gain...
  await cat.locator('.seg-postures button:not(.best)').filter({ hasText: /−\d/ }).first().click();
  await expect(best).toContainText(/\+(?!0%)\d/);
  await expect(best).toHaveAttribute('aria-pressed', 'false');
  // ...and once she sits like that, it stays there: advice that changes its mind would send her to and fro. A Knead begins small, so
  // something else may bring more at this moment; then it says what it grows to.
  const name = (await best.locator('span').textContent())!;
  await best.click();
  await expect(cat.locator('[aria-pressed="true"]')).toContainText(`${name}now`);
  await page.waitForTimeout(1200); // the numbers are made twice a second
  await expect(best).toContainText(name);
  const others = await cat.locator('.seg-postures button:not(.best) small').allTextContents();
  if (others.some((text) => /\+(?!0%)\d/.test(text))) await expect(best).toContainText(/now … \+\d/);
});

test('a Habit card says what it does right now', async ({ page }) => {
  await openWith(page, inLoop(2, fillTop), READ);
  await button(page, 'Topple').click();
  const now = page.getByTestId('draft').getByTestId('habit-now');
  await expect(now).toHaveCount(3);
  for (const line of await now.allTextContents()) expect(line).toMatch(/\d|next Sweep|As soon as|over time/); // a number, or when it begins
});

test('one item before the end the buttons say what they do to the clock', async ({ page }) => {
  await openWith(page, inLoop(3, (g) => { fillTop(g); const h = g.s.households[0]!.house!; h.items[g.view(0)!.shelves.find((x) => x.need !== null)!.goods]!--; }), READ);
  await expect(page.locator('.tag, .sweep').filter({ hasText: /[+−]\d.*s|[+−]\d+:\d\d/ }).first()).toBeVisible();
});

test('the hint on the Zoomies bar wraps on every phone', async ({ page }) => {
  await openWith(page, played(90, { until: (g) => g.view(0)?.loop === 2 && g.view(0)!.zoom >= 1 && g.view(0)!.shelves.some((x) => x.items >= 8), edit: (g) => { g.s.households[0]!.house!.zoom = 2; } }), { hints: HINTS.filter((x) => x !== 'full') });
  await expect(page.locator('.hint-zoom')).toBeVisible();
  for (const width of phone(page) ? [412, 390, 360, 320] : [1280]) {
    await page.setViewportSize({ width, height: 800 });
    const box = (await page.locator('.hint-zoom').boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('a Dare left before its first Topple: the House tab goes on', async ({ page }) => {
  await start(page, await milestone('litter-1', (g) => clear(g)));
  await part(page, 'Street', 'extras');
  await page.getByTestId('dare-go').first().click();
  await expect(page.getByTestId('shelf-0')).toBeVisible();
  if (phone(page)) await button(page, /Next/).first().click();
  await button(page, 'Leave this house').first().click();
  await button(page, 'Leave it standing').click();
  await expect(page.getByTestId('house-done')).toContainText('Left standing');
  await expect(page.getByTestId('broken')).toHaveCount(0);
  await tab(page, 'Street');
  await tab(page, 'House');
  await expect(page.getByTestId('next-house').first()).toBeVisible();
});

test('a broken panel says so, and only that panel', async ({ page }) => {
  allowed = true;
  await page.addInitScript(() => {
    const repeat = String.prototype.repeat;
    String.prototype.repeat = function (n) { if (sessionStorage.getItem('break') && String(this) === '★') throw new Error('on purpose'); return repeat.call(this, n); };
  });
  await openWith(page, inLoop(5, fillTop), READ);
  await expect(page.getByTestId('shelf-0')).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('break', '1'));
  await button(page, 'Topple').click();
  const broken = page.getByTestId('broken');
  await expect(broken).toBeVisible({ timeout: 6000 });
  await expect(broken.getByRole('button', { name: /^Reload/ })).toBeVisible();
  await expect(page.locator('.head')).toBeVisible();
  await broken.getByRole('button', { name: 'Try again' }).click();
  await expect(broken).toBeVisible(); // still broken: it says so again
  await page.evaluate(() => sessionStorage.removeItem('break'));
  await broken.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('house-done')).toBeVisible();
});

test('replaced games are kept, said before one must go, and can be deleted', async ({ page }) => {
  await openWith(page, played(20), READ);
  await button(page, 'Settings').click();
  await button(page, 'Start over').click();
  const drops = page.getByTestId('drops');
  for (let i = 0; i < 3; i++) {
    await expect(drops).toHaveCount(0);
    await button(page, 'Yes, start over').click();
    await expect(button(page, 'Yes, start over')).toHaveCount(0);
    await page.waitForTimeout(1200); // an own time for each of them
    await button(page, 'Start over').click();
  }
  await expect(drops).toContainText('This one goes for good');
  await button(page, 'Older copies').click();
  const rows = page.getByTestId('copies').locator('.copy').filter({ hasText: 'An earlier game' });
  await expect(rows).toHaveCount(3);
  await rows.first().getByRole('button', { name: 'Delete' }).click();
  await expect(rows).toHaveCount(3); // not before the yes
  await button(page, 'Yes, delete it').click();
  await expect(rows).toHaveCount(2);
  const old = rows.last(); // the one that was played for 20 minutes
  await old.getByRole('button', { name: 'Open' }).click();
  await old.getByRole('button', { name: 'Play this one' }).click();
  await expect(page.getByTestId('shelf-1')).toBeVisible();
});

test('One Trick: the sheet says that all cats follow, and a tap does what it promised', async ({ page }) => {
  await openWith(page, inLoop(4, (g) => {
    const h = g.s.households[0]!.house!;
    h.spec.sources.push({ id: 'da_trick', power: 1, kit: false });
    for (const p of [...h.posts, ...h.plan]) p.posture = 'stare';
  }), READ);
  const income = async () => {
    const [, n, unit] = /([\d.,]+)\s*(M|B|T|Qa)?\s*per second/.exec((await page.locator('.head').textContent())!)!;
    return Number(n!.replaceAll(',', '')) * ({ M: 1e6, B: 1e9, T: 1e12, Qa: 1e15 }[unit ?? ''] ?? 1);
  };
  await page.waitForTimeout(1000);
  const before = await income();
  if (phone(page)) await button(page, /Cats/).first().click();
  await expect(page.getByTestId('one-posture').last()).toBeVisible();
  const rows = page.locator('.cat-row').filter({ has: page.locator('[aria-pressed="true"]', { hasText: 'Stare' }) });
  const cats = await rows.count();
  expect(cats).toBeGreaterThan(1);
  for (const text of await page.locator('.seg-postures small').allTextContents()) expect(text).not.toContain('allow');
  const shove = rows.first().locator('.seg-postures button').filter({ hasText: 'Shove' });
  const promise = /^all: ([+−×])([\d.,]+)%?$/.exec((await shove.locator('small').textContent())!);
  expect(promise).not.toBeNull();
  await shove.click();
  await expect(page.locator('.seg-postures [aria-pressed="true"]').filter({ hasText: 'Shove' })).toHaveCount(cats);
  await page.waitForTimeout(1000);
  const n = Number(promise![2]!.replaceAll(',', ''));
  const factor = promise![1] === '×' ? n : 1 + (promise![1] === '+' ? n : -n) / 100;
  expect(await income() / before / factor).toBeCloseTo(1, 1);
});

test.describe('The Lean', () => {
  /** a house twice as slow, 5 s before the Lean starts or the tower falls */
  const before = (what: 'leanAfter' | 'leanFalls') => inLoop(4, (g) => {
    const h = g.houses[0]!;
    h.spec.pace = 2;
    h.s.loopAt = h.s.at - (h.st[what] - 5 / 2);
    h.s.lean = 0;
    h.s.leanAt = h.s.loopAt + h.st.leanAfter;
  });
  const line = (page: Page) => (phone(page) ? page.locator('.lean-line') : page.getByTestId('lean'));
  const tilt = (page: Page) => page.locator('.wall').first().evaluate((x) => getComputedStyle(x).getPropertyValue('--lean').trim());
  const jolts = (page: Page) => page.evaluate(() => { // counts what the wall does
    const w = window as unknown as { jolts: number };
    w.jolts = 0;
    const real = Element.prototype.animate;
    Element.prototype.animate = function (frames, o) { if (JSON.stringify(frames).includes('"rotate"')) w.jolts++; return real.call(this, frames, o); };
  });
  const count = (page: Page) => page.evaluate(() => (window as unknown as { jolts: number }).jolts);

  test('it begins: the wall tilts with a jolt, the rule tells the times of this house', async ({ page }) => {
    await openWith(page, before('leanAfter'), READ);
    await jolts(page);
    await expect(line(page)).toContainText('The Lean in');
    expect(await tilt(page)).toBe('0');
    await expect(line(page)).toContainText(/The Lean ×[\d.,]+[A-Za-z]*, more in/, { timeout: 12_000 });
    expect(await tilt(page)).toBe('1');
    expect(await count(page)).toBe(1);
    if (phone(page)) await page.getByTestId('rules').click(); else await page.getByTestId('lean').click();
    const said = (await page.getByTestId('lean-rule').textContent())!;
    expect(said).toContain(`After ${FIRST_HOUSE_LEAN * 2 / 60} min in a loop the tower leans`); // Pace 2
    expect(said).toContain('after 24 min it falls, and push doubles every 4 s.');
  });

  test('it falls: said on the wall, and huge factors stay short', async ({ page }) => {
    await openWith(page, before('leanFalls'), READ);
    await jolts(page);
    expect(await tilt(page)).toBe('3');
    await expect(line(page)).toContainText(/The tower falls ×[\d.,]+ ?[A-Za-z]*/, { timeout: 12_000 });
    expect((await line(page).textContent())!.length).toBeLessThan(40);
    expect(await tilt(page)).toBe('5');
    expect(await count(page)).toBe(1);
  });
});

test('without motion the stamp stands there at once, with the weight, and fits', async ({ page }) => {
  if (phone(page)) await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openWith(page, inLoop(2, (g) => { fillTop(g); g.houses[0]!.spec.loops[3]!.weight = 0.0588; }), READ);
  await button(page, 'Topple').click();
  const stamp = page.getByTestId('stamp');
  await expect(stamp).toContainText('taller\u00a0house:\u00a017×\u00a0heavier');
  await expect(stamp).toHaveCSS('opacity', '1', { timeout: 500 });
  const box = (await stamp.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(stamp).toHaveCount(0);
});

test('on a wide screen the tabs scroll away behind the head', async ({ page }) => {
  test.skip(phone(page), 'on a phone they stand at the bottom');
  await openWith(page, await milestone('town-8'), READ);
  await expect(page.getByTestId('shelf-0')).toBeVisible();
  const top = await page.evaluate(() => {
    const tabs = document.querySelector('.tabs')!.getBoundingClientRect();
    scrollTo({ top: tabs.top + tabs.height / 2 - 30, behavior: 'instant' });
    const now = document.querySelector('.tab')!.getBoundingClientRect();
    return document.elementFromPoint(now.left + now.width / 2, 40)!.closest('.head, .tabs')?.className;
  });
  expect(top).toMatch(/^head/);
});

test('a heavier house is said next to the bonus, on the goal card and on the stamp', async ({ page }) => {
  if (phone(page)) await page.setViewportSize({ width: 360, height: 740 });
  await openWith(page, inLoop(2, (g) => { fillTop(g); g.houses[0]!.spec.loops[3]!.weight = 0.5; }), READ);
  if (phone(page) && !(await page.getByTestId('goal').isVisible())) await button(page, /^Goal/).click();
  const card = page.getByTestId('goal').first();
  await expect(card).toContainText(/a Habit, push ×6, taller\u00a0house:\u00a02×\u00a0heavier/);
  if (await page.locator('dialog').count()) await page.keyboard.press('Escape');
  await button(page, 'Topple').click();
  const line = page.getByTestId('stamp').locator('.stamp-weight');
  await expect(line).toHaveText('taller\u00a0house:\u00a02×\u00a0heavier');
  expect(await line.evaluate((x: HTMLElement) => x.offsetHeight)).toBeLessThan(30); // one line
  await expect.poll(async () => { // it lands from above, larger than it is: the place where it comes to rest counts
    const box = await page.getByTestId('stamp').boundingBox();
    return !!box && box.x >= 0 && box.x + box.width <= page.viewportSize()!.width;
  }).toBe(true);
  await expect(page.getByTestId('draft')).toBeVisible();
  await page.keyboard.press('Escape');
  if (phone(page)) await button(page, /^Goal/).click();
  await expect(page.getByTestId('goal').first()).toContainText('lighter'); // the loop after it has no weight
  if (await page.locator('dialog').count()) await page.keyboard.press('Escape');
  await page.locator('.income').click();
  const why = page.getByTestId('why').first();
  await expect(why.getByTestId('why-heavy')).toContainText('One more shelf makes all your bonuses stronger');
  const more = why.locator('.why-house .why-more');
  if (await more.count()) await more.click();
  await expect(why.locator('.why-house li').filter({ hasText: 'Taller, heavier house' })).toContainText('×0.5');
});

test('Union Rules are said in the Cats sheet', async ({ page }) => {
  await openWith(page, inLoop(3, (g) => { g.houses[0]!.spec.bylaw = 'by_union'; }), READ);
  if (phone(page)) await button(page, /Cats/).first().click();
  await expect(page.getByTestId('union-line').first()).toContainText('a cat that works in this loop rests in the next');
});

/** A run where everything is free, with this order in the front house. */
const built = (order: (g: Game) => object, edit?: (g: Game) => void) => milestone('litter-3', (g) => {
  clear(g);
  const r = g.dispatch({ type: 'build', hh: 0, order: order(g) as never });
  if (!r.ok) throw new Error(`cannot build: ${r.why}`);
  edit?.(g);
});

test('Heatwave: the button of the Nap says that it frees the push', async ({ page }) => {
  await openWith(page, inLoop(4, (g) => {
    const h = g.s.households[0]!.house!;
    h.spec.sources.push({ id: 'tr_heatwave', power: 1, kit: false });
    h.spec.gates.knead = 0; // houses with a trait have all four postures
    h.posts.splice(1);
    h.plan.splice(1);
    for (const p of [...h.posts, ...h.plan]) p.posture = 'shove';
    h.items[h.posts[0]!.pos] = 8;
  }), READ);
  if (phone(page)) await button(page, /Cats/).first().click();
  await expect(page.getByTestId('nap-gate').first()).toContainText('Push is ×0.01 unless 1 of 1 cats Nap. Napping now: 0.');
  const row = page.locator('.cat-row').filter({ has: page.locator('[aria-pressed="true"]', { hasText: 'Shove' }) }).first();
  const nap = row.locator('.seg-postures button').filter({ hasText: 'Nap' });
  await expect(nap.locator('small')).toHaveText(/^×[\d.]+, ×[\d.]+ Zoomies$/);
  await expect(nap).toHaveClass(/best/);
  await expect(row.locator('.seg-postures button').filter({ hasText: 'Knead' })).not.toContainText('×100');
});

test('a Dare says its name and its rule on the House tab and in the rules sheet', async ({ page }) => {
  await openWith(page, await built((g) => { g.s.dares = g.s.dares.filter((x) => x !== 'da_butter'); return { kind: 'dare', id: 'da_butter' }; }), READ);
  const head = page.locator('.house-head');
  await expect(head).toContainText('Dare: Butterfingers');
  await expect(head).toContainText('Each purchase stops pushing for');
  await page.getByTestId(phone(page) ? 'rules' : 'rules-wide').click();
  await expect(page.locator('.rule-list')).toContainText('Butterfingers');
  await expect(page.locator('.rule-list')).toContainText('Each purchase stops pushing for');
});

test('a Quick Call says its name and its rule too', async ({ page }) => {
  await openWith(page, await built((g) => { g.s.calls.stored = ['qc_short']; return { kind: 'call', id: 'qc_short' }; }), READ);
  await expect(page.locator('.house-head')).toContainText('Quick Call: Before Lunch');
  await expect(page.locator('.house-head')).toContainText('One loop in at most');
});

test('the next house from the queue brings its own name to the head', async ({ page }) => {
  let names: string[] = [];
  await openWith(page, await built((g) => ({ kind: 'lot', offer: metaViews(g).offers()[0]!.offer }), (g) => {
    const next = metaViews(g).offers()[0]!.offer;
    const r = g.dispatch({ type: 'queue', hh: 0, orders: [{ kind: 'lot', offer: next }] });
    if (!r.ok) throw new Error(`cannot queue: ${r.why}`);
    const h = g.s.households[0]!;
    names = [h.order?.kind === 'lot' ? houseName(h.order.offer.name) : '', houseName(next.name)];
    const s = h.house!;
    s.loop = s.spec.loops.length - 1;
    const last = s.spec.loops[s.loop]!;
    s.items[last.shelves - 1] = last.need;
    s.drafts = [];
  }), READ);
  expect(names[0]).not.toBe(names[1]);
  await expect(page.locator('.house-head')).toContainText(names[0]!);
  await button(page, 'Topple').click();
  await expect(page.locator('.house-head')).toContainText(names[1]!, { timeout: 6000 });
  await expect(page.locator('.house-head')).not.toContainText(names[0]!);
});

test('a lesson comes once, when it matters, and can be read again behind the ?', async ({ page }) => {
  await openWith(page, inLoop(2), { hints: HINTS.filter((x) => x !== 'learn-zoom') });
  const card = page.getByTestId('lesson');
  await expect(card).toContainText('Zoomies charge by themselves');
  await card.getByRole('button', { name: 'Got it' }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('shelf-0')).toBeVisible();
  await expect(card).toHaveCount(0);
  await button(page, 'How it works').click();
  const list = page.getByTestId('sheet-learn');
  await expect(list).toContainText('Zoomies and the Sweep');
  await expect(list).not.toContainText('Knead'); // nothing that has not been met
});

test('at the start of a loop the seats are judged with items on the shelves', async ({ page }) => {
  await openWith(page, played(90, { until: (g) => g.view(0)?.loop === 2 }), READ);
  if (phone(page)) await button(page, /Cats/).first().click();
  await expect(page.getByTestId('bare').first()).toContainText('count with 10 items');
  for (const text of await page.locator('.cat-row .seg-postures small').allTextContents()) expect(text).not.toMatch(/^\+0%$/);
});

test('on a small phone every word of the lower bar fits its button', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openWith(page, played(300, { until: (g) => g.s.counters.H === 1 && g.view(0)?.loop === 3 && g.view(0)!.loopTime > 20 }), { ...READ, notation: 'scientific' });
  await expect(button(page, /Buy all/)).toBeVisible();
  const wide = await page.locator('.action-bar button').evaluateAll((all) => all.map((b) => {
    const range = document.createRange();
    range.selectNodeContents(b);
    const [text, box] = [range.getBoundingClientRect(), b.getBoundingClientRect()];
    return { word: b.textContent, over: Math.round(Math.max(box.left - text.left, text.right - box.right)) };
  }).filter((x) => x.over > 0));
  expect(wide).toEqual([]);
});
