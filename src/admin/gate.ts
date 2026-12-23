// The only admin code in the main bundle: which slot this tab plays, and the three ways to ask for the panel.
// Panel, password check and tools are lazy chunks. Test mode is a property of the page load: a page in test mode opens the
// admin slot and never the real one; going in and out reloads the page. That is what keeps the real save safe.
import { chunk } from '../chunk.ts';
import type { Slot } from '../save/storage.ts';

const panel = chunk(() => import('./panel.tsx'), true);
const login = chunk(() => import('./login.tsx'), true);

/** sessionStorage: this tab only, gone when it closes */
export const MODE = 'cat_idle_game:admin-mode';
export const UNLOCKED = 'cat_idle_game:admin-unlocked';
const HOLD = 3000; // ms on the Moon

const flag = (key: string): boolean => { try { return sessionStorage.getItem(key) === '1'; } catch { return false; } };
/** The slot of this page load. Without the password flag there is no test mode. */
export const slotNow = (): Slot => (flag(MODE) && flag(UNLOCKED) ? 'admin' : 'play');

export function startGate(): void {
  if (slotNow() === 'admin') {
    panel().then((m) => m.mount()).catch((err: unknown) => {
      console.error(err);
      sessionStorage.removeItem(MODE); // no test game without its banner
      location.reload();
    });
    return;
  }
  const ask = () => { login().then((m) => m.ask()).catch(console.error); };
  addEventListener('keydown', (e) => {
    if (!e.ctrlKey || !e.altKey || e.code !== 'KeyM') return; // Ctrl+Shift+M belongs to browsers (profiles, device view)
    e.preventDefault();
    ask();
  });

  const url = new URL(location.href);
  if (url.searchParams.has('admin')) {
    url.searchParams.delete('admin'); // or it would ask again after leaving
    history.replaceState(null, '', url);
    ask();
  }

  // The Moon lets touches through, so its place on the screen counts, not the target.
  let timer = 0;
  let from = { x: 0, y: 0 };
  const stop = () => { clearTimeout(timer); timer = 0; };
  addEventListener('pointerdown', (e) => {
    stop();
    const moon = document.querySelector('.head-moon')?.getBoundingClientRect();
    if (!moon || e.clientX < moon.left || e.clientX > moon.right || e.clientY < moon.top || e.clientY > moon.bottom) return;
    from = { x: e.clientX, y: e.clientY };
    timer = window.setTimeout(() => { timer = 0; ask(); }, HOLD);
  });
  addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 16) stop(); });
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, stop);
  addEventListener('contextmenu', (e) => { if (timer) e.preventDefault(); });
}
