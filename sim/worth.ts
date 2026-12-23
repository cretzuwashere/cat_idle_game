// node sim/worth.ts --from <saved states, see tune.ts --keep> [--bot active] [--most 7] [--draws 1] [--what instincts,souvenirs,stars,landmarks] [--only in_heavy,...] [--time] [--lit]
// What is each single Instinct, souvenir, star or landmark worth? The next lots of whole games are built with everything the player owns, once
// with the part and once without it (Instincts and souvenirs: this one alone against none; stars and landmarks: all of them against all but
// this one). The worth is the weight (decades of push, by halving) that the part carries at the nominal time of the house.
// --time: how long the houses take with the part against without it instead, everything as dealt (all houses together; median house): seven
// times quicker, and it says what the part does to the hours.
// --lit: every landmark shines, as late in an Eclipse (at its beginning they are dark, and abroad they do not act at all).
// A choice is fair when no part is worth much more than the others on the same card (ECONOMY E-14.11).
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BALANCE, INSTINCTS, LANDMARKS, SOUVENIRS, STARS } from '../src/content/index.ts';
import type { Game, InstinctId, LandmarkId, SouvenirId, StarId } from '../src/engine/index.ts';
import { playHouse, STYLES, type Style } from './house-player.ts';
import { lot, type Era } from './lots.ts';
import { isMain, median, parallel, quantile } from './pool.ts';

type What = 'instincts' | 'souvenirs' | 'stars' | 'landmarks';
const LISTS: Record<What, string[]> = {
  instincts: Object.keys(INSTINCTS), souvenirs: Object.keys(SOUVENIRS),
  stars: Object.keys(STARS).filter((id) => STARS[id as StarId]!.mods), landmarks: Object.keys(LANDMARKS).filter((id) => LANDMARKS[id as LandmarkId]!.mods),
};
/** Changes the saved game: the part is in the kit or it is not. false = this game cannot answer the question. */
const PUT: Record<What, (g: Game, id: string, there: boolean) => boolean> = {
  instincts: (g, id, there) => { g.s.run.instincts = there ? [id as InstinctId] : []; return true; },
  souvenirs: (g, id, there) => { g.s.souvenirs.worn = there ? [id as SouvenirId] : []; return true; },
  stars: (g, id, there) => { g.s.moon.stars = [...g.s.moon.stars.filter((x) => x !== id), ...(there ? [id as StarId] : [])]; return true; },
  landmarks: (g, id, there) => {
    const plot = g.s.town.plots.find((p) => p.landmark === id);
    if (plot && !there) plot.landmark = null;
    return !!plot;
  },
};
interface Job { state: string; era: Era; draw: number; style: Style['id']; what: What; id: string; there: boolean; time?: boolean; lit?: boolean }
const run = parallel('worth', import.meta.url, (j: Job): number | null => {
  let can = true;
  const spec = lot({ state: j.state, era: j.era, trait: null, draw: j.draw, style: j.style, more: {} }, (g) => {
    if (j.lit) for (const p of g.s.town.plots) p.lit = true;
    can = PUT[j.what](g, j.id, j.there);
  });
  if (!spec || !can) return null;
  if (j.time) { const p = playHouse(spec, STYLES[j.style], 1e5); return p.finished ? p.sec : null; }
  const nominal = spec.loops.length * BALANCE.loopSec;
  let [low, high] = [-6, 6];
  while (high - low > 0.1) {
    const mid = (low + high) / 2;
    const p = playHouse({ ...spec, push: spec.push * 10 ** -mid }, { ...STYLES[j.style], react: 0 }, nominal);
    if (p.finished && p.sec <= nominal) low = mid; else high = mid;
  }
  return (low + high) / 2;
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: {
    from: { type: 'string', default: 'final' }, bot: { type: 'string', default: 'active' }, most: { type: 'string', default: '7' }, draws: { type: 'string', default: '1' },
    what: { type: 'string', default: 'instincts,souvenirs,stars,landmarks' }, only: { type: 'string', default: '' }, eras: { type: 'string', default: 'district,country,eclipse' }, time: { type: 'boolean' }, lit: { type: 'boolean' },
  } });
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  const games = (JSON.parse(readFileSync(new URL(`states-${values.from}.json`, cache), 'utf8')) as { bot: string; states: Record<string, string> }[])
    .filter((x) => x.bot === values.bot).slice(0, Number(values.most));
  const eras = values.eras.split(',') as Era[];
  const only = values.only.split(',').filter(Boolean);
  const houses = eras.flatMap((era) => games.filter((g) => g.states[era]).flatMap((g) => Array.from({ length: Number(values.draws) }, (_, draw) => ({ state: g.states[era]!, era, draw }))));
  const style = values.bot as Style['id'];
  for (const what of values.what.split(',') as What[]) {
    const ids = LISTS[what].filter((id) => !only.length || only.includes(id));
    // alone against none: "none" is the same for all of them
    const one = what === 'instincts' || what === 'souvenirs';
    const jobs = houses.flatMap((h): Job[] => [...(one ? [{ ...h, style, what, id: '', there: false }] : []), ...ids.flatMap((id) => [...(one ? [] : [{ ...h, style, what, id, there: false }]), { ...h, style, what, id, there: true }])]);
    const out = await run(jobs.map((j) => ({ ...j, time: values.time, lit: values.lit })));
    const per = jobs.length / houses.length;
    const worth = (h: number, i: number): number => (one ? (out[h * per + 1 + i] ?? NaN) - (out[h * per] ?? NaN) : (out[h * per + 2 * i + 1] ?? NaN) - (out[h * per + 2 * i] ?? NaN));
    if (values.time) {
      const pair = (h: number, i: number) => (one ? [out[h * per + 1 + i], out[h * per]] : [out[h * per + 2 * i + 1], out[h * per + 2 * i]]);
      const rows = ids.map((id, i) => ({ id, by: eras.map((era) => houses.flatMap((h, n) => (h.era === era ? [pair(n, i)] : [])).filter((x): x is [number, number] => !!x[0] && !!x[1])) }));
      const all = (l: [number, number][]) => l.reduce((s, x) => s + x[0], 0) / l.reduce((s, x) => s + x[1], 0);
      const mean = (r: (typeof rows)[number]) => { const l = r.by.filter((x) => x.length).map(all); return l.reduce((a, b) => a + b, 0) / l.length; };
      console.log(`\n${what}, ${values.bot}: time with it against without it, all houses together (median house), ${houses.length / eras.length} houses an era`);
      for (const r of rows.filter((x) => x.by.some((l) => l.length)).sort((a, b) => mean(a) - mean(b))) {
        console.log(r.id.padEnd(16), r.by.map((l, i) => `${eras[i]} ${l.length ? `${all(l).toFixed(3)} (${median(l.map(([x, y]) => x / y)).toFixed(3)})` : '-'}`.padEnd(28)).join(' '));
      }
      continue;
    }
    console.log(`\n${what}, ${values.bot}: decades of push, median (10% to 90% of ${houses.length / eras.length} houses)`);
    const rows = ids.map((id, i) => ({ id, by: eras.map((era) => houses.flatMap((h, n) => (h.era === era ? [worth(n, i)] : [])).filter((x) => !Number.isNaN(x))) }));
    const mean = (r: (typeof rows)[number]) => r.by.reduce((s, l) => s + (l.length ? median(l) : 0), 0);
    for (const r of rows.sort((a, b) => mean(b) - mean(a))) {
      console.log(r.id.padEnd(16), r.by.map((l, i) => `${eras[i]} ${l.length ? `${median(l).toFixed(2)} (${quantile(l, 0.1).toFixed(2)} to ${quantile(l, 0.9).toFixed(2)})` : '-'}`.padEnd(34)).join(' '));
    }
  }
}
