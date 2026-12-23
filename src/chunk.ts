// Parts of the game that live in files of their own: late pictures, the ending, the admin tools.
// Every published version deletes the files of the one before, so a page that stayed open asks for files that are gone.
// chunk() is the only way to load such a part: one more try, then `missing` offers to reload (ui/meta/Missing.tsx).
import { signal } from '@preact/signals';

/** something the player looked for did not arrive, twice */
export const missing = signal(false);
/** goes up when the connection is back: pictures that are still missing ask again */
export const tries = signal(0);

export interface Chunk<T> {
  /** quiet = nobody waits for it, so a failure is not worth a word */
  (quiet?: boolean): Promise<T>;
  /** what is here already */
  have: T | null;
}
const PAUSE = 1000; // ms before the second try

/** `asked` = somebody pressed a button for it: every failure is told, not only the first. */
export function chunk<T extends object>(load: () => Promise<T>, asked = false, pause = PAUSE): Chunk<T> {
  let running: Promise<T> | null = null;
  let told = false;
  const get: Chunk<T> = Object.assign(async (quiet = false) => {
    if (get.have) return get.have;
    running ??= load().catch((err: unknown) => new Promise((go) => setTimeout(go, pause)).then(() => again(err, load))).finally(() => { running = null; });
    try {
      return (get.have = await running);
    } catch (err) {
      if (!quiet && (asked || !told)) { told = true; missing.value = true; }
      throw err;
    }
  }, { have: null });
  return get;
}

/** Some browsers remember a failed file for as long as the page lives, so the second try has another address. */
async function again<T>(err: unknown, load: () => Promise<T>): Promise<T> {
  if (typeof document === 'undefined') return load();
  const home = `${location.origin}${import.meta.env.BASE_URL}`;
  const css = /unable to preload css for (\S+\.css)/i.exec(String(err))?.[1];
  if (css) await style(new URL(css, home).href);
  const js = /https?:\/\/\S+?\.js\b/.exec(String(err))?.[0];
  return js?.startsWith(home) ? import(/* @vite-ignore */ `${js}?again=${Date.now()}`) as Promise<T> : load();
}
const style = (href: string) => new Promise((ok, fail) => {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: ok, onerror: () => { link.remove(); fail(new Error(`No style: ${href}`)); } });
  document.head.append(link);
});

/** Loads parts before anybody needs them, a moment after the start. What does not arrive is tried again in peace. */
export function ahead(parts: Chunk<object>[]): void {
  const go = () => { for (const get of parts) if (!get.have) get(true).catch(() => { /* the screen that needs it will say so */ }); };
  setTimeout(go, 3000);
  setInterval(go, 5 * 60_000);
  addEventListener('online', go);
}
if (typeof document !== 'undefined') addEventListener('online', () => { missing.value = false; tries.value++; });
