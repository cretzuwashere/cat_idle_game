// A household without a house is never left without something to do, at any milestone, and what is advised can be done.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Session } from '../../src/app/session.ts';
import { type Checkpoint, listCheckpoints, openCheckpoint } from '../../src/admin/checkpoints.ts';
import { canQueue, finishHouseNow, Game, type HouseholdId, type HouseOrder, metaViews } from '../../src/engine/index.ts';
import { sanitize } from '../../src/save/sanitize.ts';
import { connect } from '../../src/ui/bridge.ts';
import { wayFor } from '../../src/ui/meta/build.tsx';
import { idleAdvice } from '../../src/ui/meta/Idle.tsx';
import { lotName, orderName, standing } from '../../src/ui/meta/read.ts';
import { decisions } from '../../src/ui/meta/WhatNext.tsx';

// the page modules look at the browser while they load; nothing is drawn here
vi.hoisted(() => {
  const nothing = () => undefined;
  Object.assign(globalThis, {
    addEventListener: nothing, matchMedia: () => ({ matches: false, addEventListener: nothing }),
    document: { hidden: false, addEventListener: nothing, documentElement: { dataset: {}, style: { setProperty: nothing }, getAnimations: () => [] } },
  });
});

let all: Checkpoint[] = [];
beforeAll(async () => { all = await listCheckpoints(); });
const load = async (id: string): Promise<Game> => {
  const g = Game.load(sanitize(await openCheckpoint(all.find((c) => c.id === id)!)).state);
  g.hurry = true;
  g.s.nextRuns = [];
  g.s.auto.on = { au_house: false, au_move: false };
  g.s.auto.autopilot.on = false;
  for (const h of g.s.households) { h.repeatTower = false; if (h.id !== 3) g.dispatch({ type: 'queue', hh: h.id, orders: [] }); }
  connect({ game: g } as unknown as Session);
  return g;
};
function empty(g: Game, hh: HouseholdId): void {
  for (let i = 0; i < 4 && g.houses[hh]; i++) if (!g.dispatch({ type: 'leave', hh }).ok) finishHouseNow(g, hh);
}
/** What waits for this very household, as the pages and "What next" show it. */
const asked = (g: Game, hh: HouseholdId) => metaViews(g).pending().some((p) => (hh === 0 && (p.what === 'run' || p.what === 'contract')) || (p.what === 'house' && p.hh === hh));

describe('advice for an idle household', () => {
  it('exists at every milestone, for every household, alone or with others at work, and can be followed', async () => {
    let seen = 0;
    for (const { id } of all) {
      for (const idle of [[0], [1], [2], [0, 1, 2]] as HouseholdId[][]) {
        const g = await load(id);
        if (g.s.run.kind === 'first' || g.s.lastPush >= 0) continue;
        for (const hh of idle) if (g.s.households[hh]) empty(g, hh);
        for (const hh of idle) {
          if (!g.s.households[hh] || g.houses[hh] || g.s.lastPush >= 0) continue;
          seen++;
          const a = idleAdvice(hh);
          expect(a || asked(g, hh), `${id}, household ${hh} of ${idle} idle`).toBeTruthy();
          expect(decisions().length, `${id}: What next is silent`).toBeGreaterThan(0);
          if (!a) continue;
          expect(a.text + a.why + a.button, id).not.toMatch(/undefined|\{|idle\./);
          if (a.order) expect(wayFor(a.order, hh), `${id}: ${a.text}`).toMatchObject({ hh, why: null });
        }
      }
    }
    expect(seen).toBeGreaterThan(40);
  }, 300_000);

  it('a second Tower is queued by an idle household and starts when the first one falls', async () => {
    const g = await load('town-8');
    for (const hh of [1, 2] as const) empty(g, hh);
    for (const j of g.s.run.jobs) if (j.state === 'open') j.state = 'queued'; // nothing better to build
    for (const x of g.s.run.slots) if (x.state === 'open') x.state = 'queued';
    g.s.run.total = g.s.run.slots.length;
    const tower: HouseOrder = { kind: 'tower' };
    expect(g.dispatch({ type: 'build', hh: 1, order: tower }).ok).toBe(true);
    expect(idleAdvice(2)!.order).toEqual(tower);
    expect(wayFor(tower, 2)).toEqual({ hh: 2, how: 'queue', why: null });
    expect(g.dispatch({ type: 'queue', hh: 2, orders: [tower] }).ok).toBe(true);
    expect(g.houses[2]).toBeFalsy();
    expect(idleAdvice(2)!.text).toContain('Starts here by itself');
    finishHouseNow(g, 1);
    expect(g.s.households[2]!.order?.kind).toBe('tower');
  });
});

describe('small houses by hand', () => {
  it('are never offered for a queue: the button is locked and says what stands', async () => {
    const g = await load('town-4');
    empty(g, 0);
    const dare = metaViews(g).dares().find((d) => !d.done) ?? (g.s.dares.pop(), metaViews(g).dares().find((d) => !d.done)!);
    const order: HouseOrder = { kind: 'dare', id: dare.id };
    expect(canQueue(order)).toBe(false);
    expect(wayFor(order).how).toBe('now');
    const lot = g.s.history.findLast((x) => x.kind !== 'phase')!;
    expect(g.dispatch({ type: 'build', hh: 0, order: { kind: 'again', mode: 'stroll', lot: lot.id } }).ok).toBe(true);
    expect(wayFor(order)).toEqual({ hh: 0, how: 'no', why: 'notNow' });
    expect(g.dispatch({ type: 'queue', hh: 0, orders: [order] }).ok).toBe(false);
  });
});

describe('one name per house', () => {
  it('a job without a wish has its number, a corner house of your own the same name before and after', async () => {
    const g = await load('eclipse-1');
    g.s.run.jobs = g.s.run.jobs.map((j) => ({ ...j, major: null }));
    expect(orderName({ kind: 'commission', job: 1 })).toBe('Lamp 2');
    expect(orderName({ kind: 'designed', use: 'commission', cards: [], job: 1 })).toBe('Lamp 2');
    const last = g.s.history.at(-1)!;
    expect(lotName({ ...last, kind: 'corner', name: null })).toBe(orderName({ kind: 'designed', use: 'corner', cards: [] }));
    expect(lotName({ ...last, kind: 'exam', name: null })).toBe(orderName({ kind: 'designed', use: 'exam', cards: [] }));
    connect({ game: Game.create(1) } as unknown as Session);
    expect(standing(0)).toBe('The First House');
  });
});
