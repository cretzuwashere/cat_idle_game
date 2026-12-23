// A simple player who acts through the same actions as the buttons. Not clever and no measure of balance (that is sim/bots.ts):
// it only keeps every layer moving, so that a skip arrives somewhere.
import { BALANCE, STARS } from '../content/index.ts';
import {
  candidatePlans, defaultRun, estimateLoop, fit, LOOKAHEAD, MANUAL, metaViews, type Action, type CardId, type Game, type HouseholdId, type HouseOrder,
  type KeyId, type LandmarkId, type MetaViews, type Policy, type StarId, type TraitId,
} from '../engine/index.ts';

const POLICY: Policy = { ...LOOKAHEAD, stockEvery: 3, sweepGain: 1.4 };
const PLANS = 6; // compared per loop
const LADDER = (Object.keys(STARS) as StarId[]).find((id) => STARS[id]!.opens === 'moon')!;

export class Autoplay {
  private planned: string[] = [];
  private game: Game | null = null;
  private v!: MetaViews;

  /** Everything it wants to do at this moment. */
  play(g: Game): void {
    if (this.game !== g) { this.game = g; this.v = metaViews(g); this.planned = []; }
    const { s } = g;
    if (s.run.kind === 'finale' && s.lastPush >= 0) { g.dispatch({ type: 'pushMoon' }); return; }
    if (s.run.kind !== 'first') {
      this.choices();
      this.spend();
      for (const { id } of [...s.households]) if (id !== 3 && !g.houses[id]) this.work(id);
      this.dare();
    }
    for (const { id } of [...s.households]) if (g.houses[id]) this.house(id);
  }

  /** Hands the houses back to the owned automations. */
  release(g: Game): void {
    for (const h of g.s.households) if (h.policy) g.dispatch({ type: 'policy', hh: h.id, policy: null });
    for (const h of g.s.households) if (g.houses[h.id] && h.order?.kind === 'finale') g.dispatch({ type: 'policy', hh: h.id, policy: MANUAL });
    this.planned = [];
  }

  private do(a: Action): boolean { return this.game!.dispatch(a).ok; }

  private house(hh: HouseholdId): void {
    const g = this.game!;
    const h = g.houses[hh]!;
    if (g.s.households[hh]!.policy !== POLICY && JSON.stringify(g.s.households[hh]!.policy) !== JSON.stringify(POLICY)) this.do({ type: 'policy', hh, policy: { ...POLICY } });
    while (g.houses[hh] === h && h.s.drafts.length) {
      if (!this.do({ type: 'habit', hh, card: 0, ...(h.dropNeeded ? { drop: h.s.habits[0]! } : {}) }) && !this.do({ type: 'skipDraft', hh })) break;
    }
    const key = `${h.spec.kind} ${h.spec.seed} ${h.s.loop}`;
    if (this.planned[hh] === key || g.houses[hh] !== h || h.s.done || h.spec.fixedPlan) return;
    this.planned[hh] = key;
    const legal = this.v.legalCats(hh);
    const now = g.houseNow(hh);
    let best: { plan: ReturnType<typeof fit>; sec: number } | null = null;
    for (const shape of candidatePlans(h, PLANS)) {
      const plan = fit(h, g.s.run.kind === 'first' || h.spec.kind === 'free' ? shape : shape.filter((p) => legal.includes(p.cat)));
      if (!plan.length) continue;
      const { sec } = estimateLoop(h, plan, now, POLICY);
      if (!best || sec < best.sec) best = { plan, sec };
    }
    if (best) this.do({ type: 'plan', hh, plan: best.plan });
  }

  private choices(): void {
    const { v } = this;
    const { s } = this.game!;
    for (const p of v.pending()) {
      switch (p.what) {
        case 'quirk': { const quirk = s.cats[p.id as never]?.quirkChoices[0]?.[0]; if (quirk) this.do({ type: 'quirk', cat: p.id as never, quirk }); break; }
        case 'landmark': { const id: LandmarkId | undefined = v.town()[Number(p.id)]?.choices[0]; if (id) this.do({ type: 'landmark', plot: Number(p.id), id }); break; }
        case 'raise': { const plot = v.town().find((x) => !x.raise); if (plot) this.do({ type: 'raise', plot: plot.plot }); break; }
        case 'relight': { const [id] = v.sky().dark; if (id) this.do({ type: 'relight', id }); break; }
        case 'lighten': { const x = v.souvenirs().list.find((y) => y.canLighten); if (x) this.do({ type: 'lighten', souvenir: x.id }); break; }
        case 'contract': this.sign(); break;
        case 'run': if (s.run.complete) this.do({ type: 'startRun', order: defaultRun(this.game!) }); break;
        default:
      }
    }
  }

  private spend(): void {
    const { v } = this;
    const { s } = this.game!;
    const { left, nodes, why } = v.keys();
    if (!why && left > 0) for (const n of nodes) if (!n.why) this.do({ type: 'buyKey', id: n.id as KeyId });
    if (!s.moon.light) return;
    const save = s.moon.stars.includes(LADDER) ? 0 : STARS[LADDER]!.cost;
    for (const n of v.stars().nodes) if (!n.why && (n.id === LADDER || s.moon.light - n.cost >= save)) this.do({ type: 'buyStar', id: n.id as StarId });
  }

  private work(hh: HouseholdId): void {
    const { v } = this;
    const { run } = this.game!.s;
    const jobs = run.jobs.flatMap((x, job): HouseOrder[] => (x.state === 'open' ? [{ kind: 'commission', job }] : []));
    const lots = v.offers().map(({ offer }): HouseOrder => ({ kind: 'lot', offer }));
    const moonlit = run.kind === 'eclipse' && run.moonlight >= BALANCE.moonlight.goal;
    const list: HouseOrder[] = [];
    if (hh === 0) list.push({ kind: 'phase' });
    if (!run.complete) list.push(...(hh !== 0 || moonlit ? [...jobs, ...lots] : [...lots, ...jobs]));
    if (hh !== 0) list.push({ kind: 'tower' });
    const order = list.find((o) => !v.whyBuild(hh, o));
    if (order) this.do({ type: 'build', hh, order });
  }

  /** Each Dare once: they pay with automations. */
  private dare(): void {
    const g = this.game!;
    if (!g.houses[0] || g.s.households[0]!.parked) return;
    const dare = this.v.dares().find((d) => !d.done && !d.why);
    if (dare) this.do({ type: 'build', hh: 0, order: { kind: 'dare', id: dare.id } });
  }

  /** The first legal contract. */
  private sign(): void {
    const { v } = this;
    const m = v.moon();
    const phase = m.phases.find((p) => !p.done);
    const tool = m.tools.find((x) => !x.away);
    if (!phase || !tool || m.contract) return;
    for (const law of phase.lawChoice ? v.sky().laws.map((x) => x.id) : [undefined]) {
      if (this.pick(m.cards, phase.cards, [], (cards) => this.do({ type: 'contract', id: phase.id, tool: tool.id, cards: cards as TraitId[], ...(law ? { law } : {}) }))) return;
    }
  }
  private pick(pool: readonly CardId[], n: number, have: CardId[], ok: (cards: CardId[]) => boolean): boolean {
    if (have.length === n) return ok(have);
    for (let i = 0; i < pool.length; i++) if (this.pick(pool.slice(i + 1), n, [...have, pool[i]!], ok)) return true;
    return false;
  }
}
