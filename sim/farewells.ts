// node sim/farewells.ts --from <name of saved states, see tune.ts --keep>[:bot] [--phase ph_1,ph_3] [--style active] [--most 5]
// What is every tool of New Moon worth? For games that stand at its beginning, the kit's worth is the weight (in decades of push) at
// which the phase lasts its nominal time, found by halving. "first" = what is lost when this tool goes first, "last" = what it adds
// when it is the last one left. RUNS.moon.allow = the kit without any tool; BALANCE.toolWeight for each tool in use should follow the
// measured worth, so that no order of farewells is hopeless or trivial (ECONOMY E-6).
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BALANCE, TOOLS } from '../src/content/index.ts';
import { Game, specOf, type GameState, type HouseSpec, type PhaseId, type ToolId } from '../src/engine/index.ts';
import { playHouse, STYLES, type Style } from './house-player.ts';
import { isMain, median, parallel, quantile } from './pool.ts';

const ALL = Object.keys(TOOLS) as ToolId[];
const LOW = -3;
const HIGH = 17;
interface Job { state: string; away: ToolId[]; phase: PhaseId; style: Style['id'] }

/** The phase as it would be if these tools were away, `decades` heavier than a house at hardness 1 without any allowance. */
export function phaseWithout(j: Pick<Job, 'state' | 'away' | 'phase'>, decades: number): HouseSpec {
  const g = Game.load(JSON.parse(j.state) as GameState);
  const [last = ALL[0]!, ...before] = j.away;
  g.s.moon.toolsAway = before;
  g.s.moon.contract = { id: j.phase, cards: [], tool: last } as never;
  return { ...specOf(g, 0, { kind: 'phase' })!, push: 10 ** -decades };
}
/** decades of push that this kit is worth */
const run = parallel('farewells', import.meta.url, (j: Job): number => {
  let [low, high] = [LOW, HIGH];
  while (high - low > 0.35) {
    const mid = (low + high) / 2;
    const spec = phaseWithout(j, mid);
    const nominal = spec.loops.length * BALANCE.loopSec;
    const p = playHouse(spec, { ...STYLES[j.style], react: 0 }, nominal); // longer than nominal: too heavy, no need to know more
    if (p.finished && p.sec <= nominal) low = mid; else high = mid;
  }
  return (low + high) / 2;
});

if (isMain(import.meta.url)) {
  const { values } = parseArgs({ options: { from: { type: 'string', default: 'moon' }, phase: { type: 'string', default: 'ph_1' }, style: { type: 'string', default: 'active' }, most: { type: 'string', default: '5' } } });
  const cache = new URL(process.env.PTM_CACHE ?? '../node_modules/.cache/push-the-moon/', import.meta.url);
  const [name, bot] = values.from.split(':');
  const states = (JSON.parse(readFileSync(new URL(`states-${name}.json`, cache), 'utf8')) as { bot: string; seed: number; states: Record<string, string> }[])
    .filter((x) => x.states.moon && (!bot || x.bot === bot)).slice(0, Number(values.most)).map((x) => x.states.moon!);
  const style = values.style as Style['id'];
  const tools = ALL.filter((t) => t !== 'tl_autos'); // the automations change nothing inside a house
  const kits: ToolId[][] = [['tl_autos'], ...tools.map((t): ToolId[] => ['tl_autos', t]), ...tools.map((t) => ALL.filter((x) => x !== t)), ALL];
  const f = (l: number[]) => `${median(l).toFixed(1)} (${quantile(l, 0.1).toFixed(1)}-${quantile(l, 0.9).toFixed(1)})`;
  for (const phase of values.phase.split(',') as PhaseId[]) {
    const out = await run(states.flatMap((state) => kits.map((away): Job => ({ state, away, phase, style }))));
    const worth = (s: number, k: number): number => out[s * kits.length + k]!;
    const whole = states.map((_, s) => worth(s, 0));
    const bare = states.map((_, s) => worth(s, kits.length - 1));
    console.log(`${phase} ${style}: whole kit ${f(whole)}, without any tool ${f(bare)}, all tools ${f(whole.map((x, s) => x - bare[s]!))}`);
    let sum = 0;
    tools.forEach((t, i) => {
      const first = states.map((_, s) => whole[s]! - worth(s, 1 + i));
      const last = states.map((_, s) => worth(s, 1 + tools.length + i) - bare[s]!);
      const both = (median(first) + median(last)) / 2;
      sum += both;
      console.log(`   ${t.padEnd(14)} first ${f(first)}   last ${f(last)}   between ${both.toFixed(2)}`);
    });
    console.log(`   sum of "between" ${sum.toFixed(1)}`);
  }
}
