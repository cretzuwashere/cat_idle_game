// The tree of Keys as cards: a trunk that everybody can have, and two pairs of branches that exclude each other.
import type { KeyId } from '../../engine/index.ts';
import { BRANCH_PAIRS, KEYS } from '../../content/index.ts';
import { name, rule, t } from '../../text/index.ts';
import { Icon } from '../shell/Icon.tsx';
import { New, whyText } from './parts.tsx';

const ids = Object.keys(KEYS) as KeyId[];
const nodesOf = (branch: string): KeyId[] => ids.filter((id) => KEYS[id]!.branch === branch);

interface Props { owned: readonly KeyId[]; why: (id: KeyId) => string | null; onFlip: (id: KeyId) => void; kept?: readonly KeyId[] }
export function TreeCards({ owned, why, onFlip, kept = [] }: Props) {
  const spent = (b: string) => nodesOf(b).filter((id) => owned.includes(id)).length;
  const branch = (b: string, closed: boolean) => (
    <section class={`branch${closed ? ' branch-closed' : ''}`} data-testid={`branch-${b}`}>
      <h3>{t(`branch.${b}`)}<small>{closed ? t('branch.closed') : t(`branch.${b}.note`)}</small></h3>
      <ul>{nodesOf(b).map((id) => <Node key={id} id={id} on={owned.includes(id)} why={owned.includes(id) ? null : why(id)} kept={kept.includes(id)} onFlip={onFlip} />)}</ul>
    </section>
  );
  return (
    <div class="tree">
      {branch('trunk', false)}
      {BRANCH_PAIRS.map(([a, b]) => (
        <div key={a} class="pair" role="group" aria-label={t('branch.pair', { a: t(`branch.${a}`), b: t(`branch.${b}`) })}>
          {branch(a, spent(b) > 1 && !spent(a))}<span class="pair-or">{t('or')}</span>{branch(b, spent(a) > 1 && !spent(b))}
        </div>
      ))}
    </div>
  );
}

export function Node({ id, on, why, kept, onFlip }: { id: KeyId; on: boolean; why: string | null; kept: boolean; onFlip: (id: KeyId) => void }) {
  const { cost, permanent } = KEYS[id]!;
  return (
    <li><button class={`node${on ? ' node-on' : why ? ' node-off' : ''}`} aria-pressed={on} aria-disabled={!on && !!why} onClick={() => onFlip(id)} data-testid={id}>
      <span class="node-cost num">{on ? <Icon id="check" size={16} /> : <>{cost}<Icon id="key" size={14} /></>}</span>
      <span class="node-text"><b class="story">{name(id)}</b> <New id={id} />{(kept || (permanent && !on)) && <em>{t('forGood')}</em>}<small>{rule(id)}</small></span>
      <span class="sr">{on ? t('owned') : why ? whyText(why) : ''}</span>
    </button></li>
  );
}
