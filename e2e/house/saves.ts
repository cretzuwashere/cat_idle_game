// Saves for the browser tests, played by a bot with the real engine. No clock, no files: a seed and some minutes give the same save.
import type { Page } from '@playwright/test';
import { BOTS } from '../../sim/bots.ts';
import { simulate } from '../../sim/simulate.ts';
import { Game, MANUAL, type GameState } from '../../src/engine/index.ts';
import { encode } from '../../src/save/envelope.ts';

export interface SaveOptions {
  seed?: number;
  /** stop earlier when this is true */
  until?: (g: Game) => boolean;
  /** last touches; the automation of the bot is already off */
  edit?: (g: Game) => void;
}

export function played(minutes: number, { seed = 5, until, edit }: SaveOptions = {}): GameState {
  const from = Game.create(seed);
  if (minutes > 0) simulate(BOTS.casual!(seed), { seed, maxHours: minutes / 60, from, stop: until });
  for (const { id } of from.s.households) from.dispatch({ type: 'policy', hh: id, policy: MANUAL });
  edit?.(from);
  return from.s;
}

/** Opens the game with this save as if it had been stored a moment ago, or `awaySec` seconds ago. */
export async function openWith(page: Page, state: GameState | null, prefs: object = {}, awaySec = 0): Promise<void> {
  const raw = state && encode(state, Date.now() - awaySec * 1000, null);
  await page.addInitScript(([save, ui]) => {
    if (sessionStorage.getItem('prepared')) return; // not again after a reload
    sessionStorage.setItem('prepared', '1');
    if (save) localStorage.setItem('cat_idle_game:save', save);
    localStorage.setItem('cat_idle_game:ui', ui!);
  }, [raw, JSON.stringify(prefs)] as const);
  await page.goto('./');
}
