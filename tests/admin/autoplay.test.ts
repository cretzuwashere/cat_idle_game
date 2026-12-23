// The player of the test panel in every kind of run: chooses a house, seats the cats, topples. Skips go through the driver, as in the panel.
import { expect, test } from 'vitest';
import { Autoplay } from '../../src/admin/autoplay.ts';
import { Driver } from '../../src/admin/driver.ts';
import { goTo } from '../../src/admin/tools.ts';
import { Game } from '../../src/engine/index.ts';
import { encode } from '../../src/save/envelope.ts';
import { LONG } from '../long.ts';
import { world } from '../save/harness.ts';

/** Litter, moon and endless begin without a house: one Topple says that a house was chosen, built and played. The others begin in one (house 1, an old address, the Moon). */
const HOURS = LONG ? 2 : 0.5;

test.each([['first', 0], ['litter', 1], ['district', 1], ['country', 1], ['eclipse', 1], ['moon', 1], ['finale', 1], ['endless', 1]] as const)('autoplay moves %s along', async (kind, index) => {
  const w = world();
  const s = w.open({ slot: 'admin' });
  const g = Game.create(1);
  if (kind !== 'first') expect(goTo(g, kind, index)).toEqual({ ok: true });
  const o = s.openImport(encode(g.s, w.clock.ms));
  expect(o.ok && o.confirm().ok).toBe(true);
  const d = new Driver(s, { pause: async () => {} });
  d.setAutoplay(new Autoplay());
  const r = await d.skip(HOURS * 3600);
  expect(d.error).toBe('');
  expect(r!.topples, JSON.stringify(r)).toBeGreaterThan(0);
  d.setAutoplay(null);
  for (const h of s.game.s.households) if (s.game.houses[h.id]) expect(h.policy === null || h.order?.kind === 'finale').toBe(true);
}, LONG ? 600_000 : 60_000);
