// The kit: Keys, souvenirs, Instincts, and whole kits in Packed Bags.
import { signal, useSignal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { isAway, type KeyId, type Kit, type SouvenirId } from '../../engine/index.ts';
import { BALANCE, KEYS } from '../../content/index.ts';
import { name, rule, t } from '../../text/index.ts';
import { game } from '../bridge.ts';
import { Sheet } from '../shell/Sheet.tsx';
import { Icon } from '../shell/Icon.tsx';
import { toast } from '../toasts.ts';
import { Node, TreeCards } from './KeyTree.tsx';
import { Do, Fold, New, Parts, Pick, Pic, Section, Sure, Thing, useLook } from './parts.tsx';
import { go, isNew, useView, views } from './read.ts';
import { Luggage } from './RunStart.tsx';
import { nextStreetNear } from './street.ts';
import { spendable } from './suggest.ts';

export const keysPart = signal('tree');

export function Keys() {
  const v = useView(() => {
    const { seen, autos } = game().s;
    const bag = views().souvenirs();
    return { souvenirs: 'sy_souvenirs' in seen, bags: autos.includes('au_kits'), pages: bag.list.some((x) => x.canLighten) ? 1 : 0, news: bag.list.some((x) => isNew(x.id)), repack: views().pending().some((p) => p.what === 'repack') };
  });
  const parts = [
    { id: 'tree', label: t('tab.keys'), icon: 'key' as const },
    ...(v.souvenirs ? [{ id: 'souvenirs', label: t('part.souvenirs'), icon: 'tour' as const, count: v.pages, news: v.news }] : []),
    ...(v.bags ? [{ id: 'bags', label: t('part.bags'), icon: 'box' as const }] : []),
  ];
  const here = parts.some((p) => p.id === keysPart.value) ? keysPart.value : 'tree';
  return (
    <main class="meta">
      <Parts parts={parts} at={keysPart} label={t('tab.keys')} />
      {v.repack && <Repack />}
      {here === 'tree' ? <Tree /> : here === 'souvenirs' ? <Souvenirs /> : <Bags />}
    </main>
  );
}

function Tree() {
  const v = useView(() => ({ instincts: nextStreetNear() ? game().s.run.instincts : [], first: game().s.run.kind === 'litter' && game().s.run.index === 1 }));
  return (
    <KeyRing>
      {v.instincts.length > 0 && <Section title={t('instincts')} note={t(v.first ? 'instincts.first' : 'instincts.note')} testid="instincts"><div class="things">{v.instincts.map((id) => <Thing key={id} id={id} />)}</div></Section>}
    </KeyRing>
  );
}

/** What a Key is, the ones that help most now, how to earn more, and all of them. On the Keys tab, and as a step after a house. */
export function KeyRing({ children }: { children?: ComponentChildren }) {
  const v = useView(() => {
    const k = views().keys();
    const { run, permanentKeys } = game().s;
    return { ...k, good: spendable(), away: isAway(game().s, 'key_'), tree: run.tree, kept: permanentKeys, street: run.kind === 'litter' };
  });
  const why = Object.fromEntries(v.nodes.map((n) => [n.id, n.why]));
  const spent = v.tree.some((id) => !v.kept.includes(id));
  const folded = useSignal(v.good.length > 0); // decided when the page opens: it does not jump open after the last purchase
  const taken = useSignal<KeyId[]>([]); // on this page, since it was opened
  const buy = (id: KeyId): boolean => { const { ok } = go({ type: 'buyKey', id }); if (ok) taken.value = [...taken.value, id]; return ok; };
  const flip = (id: KeyId) => {
    if (v.tree.includes(id)) { toast({ kind: 'news', text: `${name(id)}: ${rule(id)}`, key: 'node' }); return; }
    const no = why[id];
    if (no === 'order' || no === 'exclusive') toast({ kind: 'refused', text: t(`keys.${no}`), key: 'refused' });
    else if (no === 'cost') toast({ kind: 'refused', text: t('keys.cost', { n: KEYS[id]!.cost - v.left }), key: 'refused' });
    else buy(id);
  };
  const yours = taken.value.filter((id) => v.tree.includes(id));
  const { house, slowest, star3 } = BALANCE.keys;
  const list = (ids: readonly KeyId[], on: boolean) => <ul class="tree tree-good">{ids.map((id) => <Node key={id} id={id} on={on} why={null} kept={false} onFlip={flip} />)}</ul>;
  useLook(['sy_houses']);
  return (
    <>
      <section class="panel meta-panel purse" data-testid="purse">
        <p class="purse-left"><Pic name="keys" size={30} /><b class="num">{v.left}</b> {t('keys.left')}</p>
        {v.away || v.why ? <p class="note">{t(v.away ? 'keys.away' : 'keys.packed')}</p> : <p class="keys-what">{t(v.street ? 'keys.what' : 'keys.note')}</p>}
        {v.spare > 0 && <p class="note">{t('keys.spare', { n: v.spare })}</p>}
        {!v.why && spent && <Sure ask={t('respec.ask')} yes={t('respec.yes')} onYes={() => { if (go({ type: 'respec' }).ok) { taken.value = []; toast({ kind: 'good', text: t('respec.done') }); } }}>{t('respec')}</Sure>}
      </section>
      {yours.length > 0 && <Section title={t('keys.taken')} note={t('keys.taken.note')} testid="keys-taken">{list(yours, true)}</Section>}
      {v.good.length > 0 && (
        <Section title={t(v.good.includes('key_t2') ? 'keys.first' : 'keys.good')} note={t(v.good.includes('key_t2') ? 'keys.first.note' : 'keys.good.note', { n: v.nodes.length })} testid="keys-good">
          {list(v.good, false)}
          <button class="btn btn-main" onClick={() => { v.good.every(buy); }} data-testid="keys-take">{t(v.good.length > 1 ? 'keys.take' : 'keys.takeOne', { n: v.good.reduce((n, id) => n + KEYS[id]!.cost, 0) })}<Icon id="key" size={18} /></button>
        </Section>
      )}
      {!v.away && !v.why && v.street && <p class="keys-earn" data-testid="keys-earn"><Icon id="plus" size={18} /><span><b>{t('keys.earn')}</b> {t('keys.earn.how', { n: house, slow: slowest, star: star3 })}</span></p>}
      {children}
      <Fold title={t('keys.all', { n: v.nodes.length })} count={t('keys.have', { n: v.tree.length })} open={!folded.value} testid="keys-all">
        {() => <TreeCards owned={v.tree} kept={v.kept} why={(id) => v.why ?? why[id] ?? null} onFlip={flip} />}
      </Fold>
    </>
  );
}

function Souvenirs() {
  const v = useView(() => ({ ...views().souvenirs(), open: 'sy_luggage' in game().s.seen, total: 12 }));
  useLook(['sy_souvenirs', 'sy_luggage', ...v.list.map((x) => x.id)]);
  const worn = v.list.filter((x) => x.worn).map((x) => x.id);
  const flip = (id: SouvenirId) => go({ type: 'wear', souvenirs: worn.includes(id) ? worn.filter((x) => x !== id) : [...worn, id] });
  return (
    <>
      <section class="panel meta-panel purse">
        <p class="purse-left"><Icon id="tour" size={26} /><b class="num">{v.used}/{v.capacity}</b> {t('bag.used')}</p>
        <p class="note">{t(v.why ? 'keys.packed' : 'bag.note')}</p>
        {v.open && <p class="note">{t(v.pages > 0 ? 'bag.pages' : 'bag.noPages', { n: v.pages })}</p>}
      </section>
      {!v.list.length && <p class="empty">{t('bag.empty')}</p>}
      <ul class="shelf-list">
        {v.list.map((x) => (
          <li key={x.id} class={`souvenir${x.worn ? ' on' : ''}`} data-testid={x.id}>
            <span class="weight" role="img" aria-label={t('bag.weight', { n: x.weight })}>{Array.from({ length: x.weight }, (_, i) => <i key={i} />)}</span>
            <div><b class="story">{name(x.id)}</b> <New id={x.id} /><p>{rule(x.id)}</p></div>
            <span class="btn-row">
              <Do a={() => { flip(x.id); }} why={v.why ?? (!x.worn && x.weight > v.capacity - v.used ? 'full' : null)} reason={v.why ? t('keys.packed') : t('bag.full')}>{t(x.worn ? 'bag.off' : 'bag.on')}</Do>
              {x.canLighten && <Do a={{ type: 'lighten', souvenir: x.id }} testid="lighten">{t('bag.lighten')}</Do>}
            </span>
          </li>
        ))}
      </ul>
      <p class="note">{t('bag.how', { n: v.list.length, all: v.total })}</p>
    </>
  );
}

// ---------------------------------------------------------------- Packed Bags
const MOST = 6;
function Bags() {
  const v = useView(() => ({ kits: game().s.auto.kits.map((k) => ({ name: k.name, tree: k.kit.tree.length, worn: k.kit.souvenirs.map(name), instincts: k.kit.instincts.map(name) })), locked: !!game().s.run.packed && game().s.run.repacks < 1 }));
  useLook(['au_kits']);
  const kits = () => game().s.auto.kits;
  const save = (list: { name: string; kit: Kit }[]) => go({ type: 'auto', patch: { kits: list } });
  return (
    <Section title={name('au_kits')} note={t('bags.note')} testid="bags">
      <ul class="shelf-list">
        {v.kits.map((k, i) => (
          <li key={i} class="souvenir"><Icon id="box" /><div>
            <input class="field" aria-label={t('bags.name')} maxLength={20} value={k.name} onChange={(e) => { save(kits().map((x, j) => (j === i ? { ...x, name: e.currentTarget.value.trim() || x.name } : x))); }} />
            <p>{t('bags.holds', { keys: k.tree, list: [...k.worn, ...k.instincts].join(', ') || t('nothing') })}</p></div>
            <span class="btn-row">
              <Do a={() => { if (go({ type: 'kit', kit: kits()[i]!.kit }).ok) toast({ kind: 'good', text: t('bags.on', { name: k.name }) }); }} why={v.locked ? 'limit' : null} reason={t('keys.packed')}>{t('plans.use')}</Do>
              <button class="btn" aria-label={t('plans.remove', { name: k.name })} onClick={() => save(kits().filter((_, j) => j !== i))}><Icon id="close" /></button>
            </span>
          </li>
        ))}
      </ul>
      {v.kits.length < MOST && <button class="btn btn-wide" onClick={() => save([...kits(), { name: t('bags.new', { n: v.kits.length + 1 }), kit: views().kit() }])}><Icon id="plus" />{t('bags.save')}</button>}
    </Section>
  );
}

// ---------------------------------------------------------------- the free repack on the way
function Repack() {
  const open = useSignal(false);
  return (
    <section class="panel meta-panel run-call"><h2>{t('repack')}</h2><p class="note">{t('repack.note')}</p>
      <button class="btn btn-main" onClick={() => { open.value = true; }} data-testid="repack">{t('repack.open')}</button>
      {open.value && <RepackSheet onClose={() => { open.value = false; }} />}
    </section>
  );
}
function RepackSheet({ onClose }: { onClose: () => void }) {
  const kit = views().kit();
  const tree = useSignal(kit.tree), souvenirs = useSignal(kit.souvenirs), cats = useSignal(kit.cats), instincts = useSignal(kit.instincts);
  const cards = useView(() => ({ ring: game().s.run.keys }));
  const now = (): Kit => ({ tree: tree.value, souvenirs: souvenirs.value, cats: cats.value, instincts: instincts.value, plan: kit.plan ?? [] });
  const why = useView(() => views().whyKit(now(), null));
  return (
    <Sheet title={t('repack')} onClose={onClose} wide testid="repack-sheet">
      <Luggage form={{ tree, souvenirs, cats }} ring={cards.ring} why={(k) => views().whyKit({ ...now(), ...k, instincts: instincts.peek() }, null)} />
      <Pick from={kit.instincts} at={instincts} max={kit.instincts.length} legend={t('instincts')} />
      <Do a={{ type: 'kit', kit: now() }} why={why} main wide onDone={onClose}>{t('repack.go')}</Do>
    </Sheet>
  );
}
