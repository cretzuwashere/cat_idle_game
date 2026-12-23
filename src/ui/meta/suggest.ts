// Which Keys to take first. Not only what can be paid: what helps the next house.
import { isAway, type KeyId } from '../../engine/index.ts';
import { BRANCH_PAIRS, KEYS } from '../../content/index.ts';
import { game } from '../bridge.ts';
import { views } from './read.ts';

export interface Ring {
  left: number;
  owned: readonly KeyId[];
  why: (id: KeyId) => string | null;
  autos: readonly string[];
  /** a souvenir lies at home only because the bag is full */
  bagFull: boolean;
}
const ids = Object.keys(KEYS) as KeyId[];

/**
 * Best first: the two that take tapping away, then what makes the next house faster. The order was measured with the engine
 * (next house of four milestones, one node added, good plans): one more shelf at the start ×1.25 to ×1.74, Momentum ×1.03 to ×1.14,
 * most others under ×1.05. A branch somebody has begun is followed; the other one of its pair is never suggested.
 */
function wishes({ owned, autos, bagFull }: Ring): KeyId[] {
  const [first, second] = BRANCH_PAIRS.map((pair, i) => {
    const mine = pair.find((b) => ids.some((id) => KEYS[id]!.branch === b && owned.includes(id))) ?? pair[i === 0 ? 1 : 0]!;
    return ids.filter((id) => KEYS[id]!.branch === mine);
  }) as [KeyId[], KeyId[]];
  return [
    ...(autos.includes('au_stock') ? [] : ['key_t2']), ...(autos.includes('au_sweep') ? [] : ['key_t3']),
    'key_t1', 'key_t4', 'key_t9', ...(bagFull ? ['key_t10'] : []), first[0]!, 'key_t11', ...first.slice(1), ...second, 'key_t5',
  ] as KeyId[];
}

/** Up to three that can all be bought together with the Keys in hand. */
export function suggest(ring: Ring): KeyId[] {
  const out: KeyId[] = [];
  let { left } = ring;
  for (const id of wishes(ring)) {
    const { cost } = KEYS[id]!;
    if (out.length === 3 || ring.owned.includes(id) || cost > left || ring.why(id)) continue;
    out.push(id);
    left -= cost;
  }
  return out;
}

/** The same for the game as it is now. */
export function spendable(): KeyId[] {
  const { s } = game();
  const k = views().keys();
  if (k.why || isAway(s, 'key_') || s.run.kind === 'first') return [];
  const bag = views().souvenirs();
  const bagFull = bag.list.some((x) => !x.worn && x.weight > bag.capacity - bag.used);
  return suggest({ left: k.left, owned: s.run.tree, why: (id) => k.nodes.find((n) => n.id === id)?.why ?? null, autos: s.autos, bagFull });
}
