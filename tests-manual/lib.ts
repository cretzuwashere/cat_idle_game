import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { listCheckpoints, openCheckpoint } from '../src/admin/checkpoints.ts';
import { encode, decode } from '../src/save/envelope.ts';
import type { GameState } from '../src/engine/index.ts';
/** a served production build: BASE=http://localhost:5201/cat_idle_game/ */
export const URL0 = process.env.BASE ?? 'http://localhost:4173/cat_idle_game/';
export const K = 'cat_idle_game:save';
export { encode, decode };
export async function cp(id: string): Promise<GameState> { const c = (await listCheckpoints()).find((x) => x.id === id); if (!c) throw new Error('no ' + id); return openCheckpoint(c); }
export const errs: string[] = [];
export function watch(p: Page, tag = ''): void { p.on('pageerror', (e) => errs.push(tag + 'PAGEERR ' + e.message.slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error') errs.push(tag + 'CONSOLE ' + m.text().slice(0, 200)); }); }
/** put keys into storage from an empty page of the same origin */
export async function seed(c: BrowserContext, kv: Record<string, string>, clear = true): Promise<void> {
  await c.route('**/empty.html', (r) => r.fulfill({ contentType: 'text/html', body: '<title>e</title>' }));
  const p = await c.newPage(); await p.goto(URL0 + 'empty.html');
  await p.evaluate(([kv, clear]) => { if (clear) localStorage.clear(); for (const [k, v] of Object.entries(kv as object)) localStorage.setItem(k, v as string); }, [kv, clear] as const);
  await p.close();
}
export async function peek(c: BrowserContext): Promise<Record<string, string>> {
  await c.route('**/empty.html', (r) => r.fulfill({ contentType: 'text/html', body: '<title>e</title>' }));
  const p = await c.newPage(); await p.goto(URL0 + 'empty.html');
  const x = await p.evaluate(() => ({ ...localStorage })); await p.close(); return x as Record<string, string>;
}
export const st = (raw: string | null | undefined): GameState => decode(raw!).state;
export const launch = (args: string[] = []) => chromium.launch({ channel: 'chrome', args });
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const text = async (p: Page, n = 400) => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, n);
export const log = (...a: unknown[]) => console.log(...a);
