// Base values of the outer game. Keys, landmarks, boons and stars change them through EffectDef.meta.
import type { MetaStats } from '../types.ts';

/** GDD 5.1, 6, 8, 9.1, 10.2, 18. */
export const BASE_META: MetaStats = {
  push: 1, startShelves: 2, draftCards: 3, firstDraftCards: 0, extraDrafts: 0, habitRerolls: 0, offerCards: 3, offerRerolls: 0,
  souvenirCap: 2, souvenirCapPerMastery: 0, instinctSlots: 1, posts: 4, queue: 3, runsAhead: 0, sidePush: 1, offlineCredit: 0.5, treatMinutes: 12,
  callStore: 4, sillSpeed: 1, albumEach: 0.004, quirkPower: 1, harmfulMinors: 1, towerPace: 16, examCards: 3,
};
