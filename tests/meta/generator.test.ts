// Which cards are drawn: checked in every street of a whole game. A file of its own because it plays that game.
import { describe, expect, it } from 'vitest';
import { MINORS, TRAITS } from '../../src/content/index.ts';
import { metaStats } from '../../src/engine/index.ts';
import { clashes, fresh, offers } from './common.ts';
import { play, shortHouses, WHOLE_GAME } from './player.ts';

shortHouses();

describe('generator', () => {
  it('draws only legal, unlocked, different houses in every run of a whole game', () => {
    const seen = new Set<string>();
    const wrong: string[] = [];
    const firstTime = new Set<string>();
    let twoMajors = 0;
    const p = play(11, {
      watch(g) {
        const { run } = g.s;
        run.slots.forEach((slot, lot) => {
          const key = `${run.no}/${lot}/${slot.rerolls}`;
          if (seen.has(key)) return;
          seen.add(key);
          const address = run.firstAddress + lot;
          const say = (what: string) => wrong.push(`${run.kind} ${run.index} lot ${lot}: ${what}`);
          if (slot.offers.length !== metaStats(g).offerCards) say(`${slot.offers.length} cards`);
          for (const o of slot.offers) {
            const world = [...(run.law ? [run.law] : []), ...run.customs];
            const mixes = o.turns ? o.majors.map((id) => [id]) : [o.majors];
            for (const mix of mixes) { const bad = clashes([...mix, ...o.minors, ...world]); if (bad.length) say(bad.join()); }
            if (![...o.majors, ...o.minors].every((id) => id in g.s.seen)) say(`locked trait ${[...o.majors, ...o.minors].join()}`);
            if (!o.majors.length || new Set([...o.majors, ...o.minors]).size < o.majors.length + o.minors.length) say('no major, or one twice');
            if (o.majors.length > 1) twoMajors++;
            if (o.majors.length === 1 && o.minors.length && !run.uniform && o.kind !== 'capital') {
              const most = address <= 3 ? 2 : address <= 8 ? 3 : address <= 20 ? 4 : 6;
              if (o.pips > most) say(`${o.pips} pips at address ${address}`);
              if (address <= 3) say('minor on the first three addresses');
            }
            if (o.pips !== o.majors.reduce((n, id) => n + TRAITS[id]!.pips, 0) + o.minors.reduce((n, id) => n + MINORS[id]!.pips, 0)) say('pips do not add up');
            for (const id of o.majors) {
              if (firstTime.has(id)) continue;
              firstTime.add(id);
              if (o.majors.length > 1 || o.minors.some((m) => MINORS[m]!.pips > 0)) say(`${id} comes for the first time with company`);
            }
          }
          const majors = slot.offers.map((o) => [...o.majors].sort().join());
          if (!run.uniform && new Set(majors).size < majors.length && run.kind !== 'eclipse') say(`equal cards ${majors.join(' | ')}`);
        });
      },
    });
    p.until((g) => g.s.run.kind === 'endless' && g.s.run.complete);
    expect(wrong).toEqual([]);
    expect(firstTime.size).toBe(Object.keys(TRAITS).length);
    expect(twoMajors).toBeGreaterThan(20);
  }, WHOLE_GAME);

  it('the same save draws the same cards, another save others', () => {
    const cards = (seed: number) => offers(fresh('litter', seed)).map((o) => ({ ...o, estimate: 0 }));
    expect(cards(1)).toEqual(cards(1));
    expect(cards(1)).not.toEqual(cards(2));
  });
});
