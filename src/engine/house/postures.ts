// GDD 3.5. A posture gives the raw effect e of its cat and, for Nap, its share of the Zoomies rate.
// The house adds temperament, neighbours and rules around it.
import type { CatSheet, PostState, PostureId } from '../types.ts';
import type { House } from './house.ts';

export interface PostureDef {
  effect(h: House, p: PostState, cat: CatSheet): number;
  charge?(h: House, p: PostState, cat: CatSheet): number;
  /** does its effect or charge change with the number of items on its shelf? */
  usesItems: boolean;
}

export const POSTURES: Record<PostureId, PostureDef> = {
  shove: {
    usesItems: true,
    effect(h, p, cat) {
      const { s, st } = h;
      const g = h.goodsAt[p.pos]!;
      let n = s.items[g]! + st.catItems + cat.items + st.shoveMemory * s.swept[g]!;
      if (st.shoveUp && p.pos + 1 < h.shelves) n += st.shoveUp * s.items[h.goodsAt[p.pos + 1]!]!;
      let e = 1 + st.shove * cat.shove * (p.pos + 1 + st.shoveShelf + cat.shoveShelf) * Math.min(st.shoveCap, n);
      if (st.shoveTeam) e *= 1 + st.shoveTeam * (h.countPosture('shove') - 1);
      return e;
    },
  },
  knead: {
    usesItems: true,
    effect(h, p, cat) {
      const { s, st } = h;
      const g = h.goodsAt[p.pos]!;
      const n = (st.kneadKeep >= 1 ? s.highest[g]! : s.items[g]!) + st.catItems + cat.items;
      return 1 + st.kneadStep * cat.kneadStep * (st.kneadFree ? p.step : Math.min(p.step, n));
    },
    charge: (h, p) => (h.st.kneadPurr && p.step >= 10 ? h.st.kneadPurr * h.st.napRate : 0),
  },
  stare: {
    usesItems: false,
    effect(h, p) {
      return h.st.stareSelf ? 1 + h.st.stareSelf * h.neighbours(p).length : 1;
    },
  },
  nap: {
    usesItems: true,
    effect: (h) => (h.st.napPush ? 1 + h.st.napPush * Math.floor(h.s.zoom) : 1),
    charge(h, p, cat) {
      const { s, st } = h;
      const share = st.napFull ? 1 : st.napHalf / (st.napHalf + s.items[h.goodsAt[p.pos]!]!);
      const pile = st.napPile && h.neighbours(p).some((q) => q.posture === 'nap') ? 1 + st.napPile : 1;
      return st.napRate * cat.nap * share * pile * h.look(p);
    },
  },
};
