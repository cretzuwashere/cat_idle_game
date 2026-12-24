// A cat arrives: who gets a card and how often, what her first job does, who comes next, and the names the player gives.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '../../src/app/session.ts';
import { CATS } from '../../src/content/index.ts';
import { finishHouseNow, Game, metaViews, type CatId, type GameState } from '../../src/engine/index.ts';
import { cleanName, NAME_MAX } from '../../src/engine/meta/names.ts';
import { decode, encode } from '../../src/save/envelope.ts';
import { sanitize } from '../../src/save/sanitize.ts';
import { entry, name, rule, t, WORDS } from '../../src/text/index.ts';
import { wordsFor } from '../../src/text/ui-cats.ts';
import { connect, frame, house } from '../../src/ui/bridge.ts';
import { firstJobs, goodAt, newcomer, nextCat, rename, watching } from '../../src/ui/house/newcomer.ts';
import { choosing, setChoosing } from '../../src/ui/house/seating.ts';

vi.hoisted(() => {
  const nothing = () => undefined;
  Object.assign(globalThis, {
    addEventListener: nothing, matchMedia: () => ({ matches: false, addEventListener: nothing }), localStorage: { getItem: () => null, setItem: nothing },
    document: { hidden: false, addEventListener: nothing, documentElement: { dataset: {}, style: { setProperty: nothing }, getAnimations: () => [] } },
  });
});
const ids = Object.keys(CATS) as CatId[];
/** The page with this game, after its first frame. */
function page(g: Game): Game {
  connect({ game: g, state: 'running', progress: null, report: null, act: (a: Parameters<Game['dispatch']>[0]) => g.dispatch(a) } as unknown as Session);
  frame.value++;
  vi.runAllTimers();
  frame.value++;
  return g;
}
const reload = (g: Game): Game => page(Game.load(sanitize(decode(encode(structuredClone(g.s), 1000)).state).state));
/** The top shelf is full, then the tap. */
function topple(g: Game): void {
  const top = g.view(0)!.shelves.find((x) => x.need !== null)!;
  g.houses[0]!.s.items[top.goods] = top.need!;
  expect(g.dispatch({ type: 'topple', hh: 0 }).ok).toBe(true);
  while (g.houses[0]?.s.drafts.length) g.dispatch({ type: 'skipDraft', hh: 0 });
  frame.value++;
}
beforeEach(() => { vi.useFakeTimers(); });

describe('one card per cat', () => {
  it('house 1: nobody at the start, Professor with the first Topple, Dumpling with the fourth, Biscuit after the house', () => {
    const g = page(Game.create(3));
    expect(newcomer.value).toBe(''); // Pudding was there before you
    const cards: string[] = [];
    for (let i = 1; i <= 6; i++) {
      topple(g);
      if (!newcomer.value) continue;
      cards.push(`${i} ${newcomer.value}`);
      g.dispatch({ type: 'meetCats', cats: [newcomer.value] });
      frame.value++;
      expect(newcomer.value).toBe('');
    }
    expect(cards).toEqual(['1 cat_professor', '4 cat_dumpling', '6 cat_biscuit']);
  });
  it('a reload brings back a card that is still open, and none that was closed', () => {
    const g = page(Game.create(3));
    topple(g);
    const again = reload(g);
    expect(newcomer.value).toBe('cat_professor');
    again.dispatch({ type: 'meetCats', cats: ['cat_professor'] });
    reload(again);
    expect(newcomer.value).toBe('');
  });
  it('a save from before the cards: nobody who is there gets one, the next cat does', () => {
    const old = Game.create(3);
    topple(old);
    finishHouseNow(old, 0);
    expect(old.s.catsMet).toBeUndefined();
    const g = reload(old);
    expect(newcomer.value).toBe('');
    expect(Object.keys(g.s.cats)).toHaveLength(4);
    g.s.cats.cat_noodle = { hours: 0, level: 0, quirks: [], quirkChoices: [] };
    g.s.seen.cat_noodle = g.s.t;
    frame.value++;
    expect(newcomer.value).toBe('cat_noodle');
  });
  it('several at once stand in line, the one who came first is first', () => {
    const g = page(Game.create(3));
    finishHouseNow(g, 0);
    const order: string[] = [];
    for (frame.value++; newcomer.value; frame.value++) { order.push(newcomer.value); g.dispatch({ type: 'meetCats', cats: [newcomer.value] }); }
    expect(order).toEqual(['cat_professor', 'cat_dumpling', 'cat_biscuit']);
  });
  it('only cats that are there can be introduced', () => {
    expect(Game.create(3).dispatch({ type: 'meetCats', cats: ['cat_boo'] }).ok).toBe(false);
  });
});

describe('before and after', () => {
  it('the shadow stands on the goal card exactly one loop before somebody comes', () => {
    const g = page(Game.create(3));
    const seen: string[] = [];
    for (let loop = 0; loop < 6; loop++) { if (watching.value) seen.push(`${loop} ${watching.value.cat} ${watching.value.until}`); topple(g); }
    expect(seen).toEqual(['0 cat_professor topple', '3 cat_dumpling topple', '5 cat_biscuit house']);
  });
  it('the next cat and the distance come from the content', () => {
    const g = page(Game.create(3));
    finishHouseNow(g, 0);
    expect(nextCat()).toEqual({ cat: 'cat_noodle', counter: 'H', at: 4, left: 3 });
    for (const id of ids) g.s.cats[id] ??= { hours: 0, level: 0, quirks: [], quirkChoices: [] };
    expect(nextCat()).toBeNull();
  });
  it('every cat who can be next has a sentence for her counter', () => {
    expect(ids.slice(3).filter((id) => !['H', 'L', 'V', 'M'].includes(CATS[id]!.from.split(':')[0]!))).toEqual([]);
  });
});

describe('the first job', () => {
  it('Professor: two jobs on free shelves, his own first, and a tap brings what the button says', () => {
    const g = page(Game.create(3));
    g.dispatch({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
    topple(g);
    const { jobs, bare } = firstJobs('cat_professor');
    expect(jobs.map((j) => j.posture)).toEqual(['stare', 'shove']);
    expect(jobs[0]).toMatchObject({ pos: 1, beside: 'cat_pudding' });
    expect(bare).toBe(true);
    const h = g.houses[0]!;
    for (const x of h.goodsAt) if (x !== h.top) h.s.items[x] = 10; // as the card says it was counted
    h.refresh();
    const before = h.gross;
    expect(g.dispatch({ type: 'place', hh: 0, cat: 'cat_professor', pos: jobs[0]!.pos, posture: 'stare' }).ok).toBe(true);
    expect(h.gross / before).toBeCloseTo(jobs[0]!.income, 6);
    expect(jobs[0]!.income).toBeGreaterThan(1.05);
    frame.value++;
    expect(firstJobs('cat_professor').jobs).toEqual([]); // he has one
  });
  it('no choice without a free post, for a cat of another house, or between houses', () => {
    const g = page(Game.create(3));
    g.dispatch({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
    frame.value++;
    expect(firstJobs('cat_professor').jobs).toEqual([]);
    topple(g);
    expect(firstJobs('cat_noodle').jobs).toEqual([]);
    finishHouseNow(g, 0);
    frame.value++;
    expect(firstJobs('cat_biscuit').jobs).toEqual([]);
  });
});

describe('from the second house on', () => {
  const second = () => { // Noodle comes while house 2 stands, with a free post
    const g = Game.create(3);
    finishHouseNow(g, 0);
    g.s.cats.cat_noodle = { hours: 0, level: 0, quirks: [], quirkChoices: [] };
    expect(g.dispatch({ type: 'build', hh: 0, order: { kind: 'lot', offer: metaViews(g).offers()[0]!.offer }, plan: [] }).ok).toBe(true);
    return page(g);
  };
  it('the cats seat themselves: the card offers no job that would end this for the house', () => {
    second();
    expect(choosing.value).toBe(true);
    expect(firstJobs('cat_noodle').jobs).toEqual([]);
  });
  it('a player who seats by hand gets the choice, on shelves that are free', () => {
    setChoosing(false);
    const g = second();
    expect(house.value!.cats).toEqual([]);
    g.dispatch({ type: 'place', hh: 0, cat: 'cat_pudding', pos: 0, posture: 'shove' });
    frame.value++;
    const { jobs } = firstJobs('cat_noodle');
    expect(jobs.map((j) => j.posture)[0]).toBe('stare');
    expect(jobs.map((j) => j.pos)).toEqual([1, 1]);
    setChoosing(true);
  });
});

describe('names', () => {
  it('are short, without invisible characters, and nothing else is changed', () => {
    expect(cleanName('  Old \n\t Tom  ')).toBe('Old Tom');
    expect(cleanName('a\u0000b\u202Ec\u200Bd\uD800')).toBe('abcd');
    expect(cleanName(' \u200B ')).toBe('');
    expect(cleanName('<b>&"\'{n}</b>')).toBe('<b>&"\'{n}</b>');
    expect([...cleanName('🐾'.repeat(40))]).toHaveLength(NAME_MAX);
    for (const x of ['x'.repeat(13) + ' y', '  🐾 a\u0301bc  def ghi jkl mno', 'a \u200B b']) expect(cleanName(cleanName(x))).toBe(cleanName(x));
  });
  it('are used wherever a cat is named, in sentences too; an empty one gives the old name back', () => {
    const g = page(Game.create(3));
    rename('cat_pudding', '  {n} <i>$& ');
    frame.value++;
    expect(name('cat_pudding')).toBe('{n} <i>$&');
    expect(t('job.beside', { cat: name('cat_pudding'), x: '+1%' })).toBe('Beside {n} <i>$&, push +1%');
    expect(entry('cat_pudding').name).toBe('Pudding');
    rename('cat_pudding', 'Pudding');
    frame.value++;
    expect(g.s.catNames).toBeUndefined();
    expect(name('cat_pudding')).toBe('Pudding');
    expect(g.dispatch({ type: 'nameCat', cat: 'cat_boo', name: 'x' }).ok).toBe(false); // not here yet
  });
  it('survive a save; from a damaged one only what makes sense', () => {
    const g = page(Game.create(3));
    rename('cat_pudding', 'Ünal 🐾');
    expect(reload(g).s.catNames).toEqual({ cat_pudding: 'Ünal 🐾' });
    frame.value++;
    expect(name('cat_pudding')).toBe('Ünal 🐾');
    const spoil = (over: object) => sanitize({ ...structuredClone(g.s), ...over } as unknown as GameState);
    const r = spoil({ catNames: { cat_pudding: `  ${'long '.repeat(90)}`, cat_gone: 'x', cat_boo: 7, cat_tank: '\u0007' }, catsMet: ['cat_pudding', 'cat_gone', 'cat_pudding', 3] });
    expect(r.state.catNames).toEqual({ cat_pudding: 'long long long' });
    expect(r.state.catsMet).toEqual(['cat_pudding']);
    expect(r.repairs.length).toBeGreaterThanOrEqual(6);
    const none = spoil({ catNames: 'x', catsMet: null });
    expect([none.state.catNames, none.state.catsMet]).toEqual([undefined, undefined]);
  });
});

describe('texts', () => {
  it('every cat with a card has two lines, and says what she is good at, with the right he or she', () => {
    for (const id of ids.slice(1)) {
      const lines = (WORDS[`who.${id}`] ?? '').split('|');
      expect(lines, id).toHaveLength(2);
      const other = wordsFor(id).he === 'he' ? /\b(she|her|hers)\b/i : /\b(he|him|his)\b/i;
      expect([...lines, rule(id)].join(' '), id).not.toMatch(other);
      expect(`good.${goodAt(id) ?? id}` in WORDS, id).toBe(true);
    }
    expect(['cat_pudding', 'cat_professor', 'cat_dumpling', 'cat_biscuit'].map((id) => goodAt(id as CatId))).toEqual(['shove', 'stare', 'nap', 'knead']);
  });
  it('no dash and nothing left to fill', () => {
    for (const [key, text] of Object.entries(WORDS).filter(([k]) => /^(who|good|watch|arrive|job|name|nextCat)\b/.test(k))) expect(text, key).not.toMatch(/—|–|!/);
    for (const id of ids) for (const key of ['good.shove', 'good.knead', 'good.stare', 'good.nap', 'watch.topple', 'watch.house', 'arrive.job', 'arrive.hello']) expect(t(key, wordsFor(id))).not.toMatch(/[{}]/);
  });
});
