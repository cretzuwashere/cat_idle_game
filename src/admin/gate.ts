// The only admin code in the main bundle: which slot this tab plays, and the three ways to ask for the panel.
// Panel, password check and tools are lazy chunks. Test mode is a property of the page load: a page in test mode opens the
// admin slot and never the real one; going in and out reloads the page. That is what keeps the real save safe.
import { h } from 'preact';
import { chunk, missing } from '../chunk.ts';
import type { Slot } from '../save/storage.ts';
import { t } from '../text/index.ts';
import { fillSlot } from '../ui/registry.ts';

const panel = chunk(() => import('./panel.tsx'), true);
const login = chunk(() => import('./login.tsx'), true);

/** sessionStorage: this tab only, gone when it closes */
export const MODE = 'cat_idle_game:admin-mode';
export const UNLOCKED = 'cat_idle_game:admin-unlocked';
const HOLD = 3000; // ms on the Moon
const TAP = 250; // a shorter press is a tap: its place is not even looked up, because that forces a layout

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
  const url = new URL(location.href);
  const byAddress = url.searchParams.has('admin');
  /** A page that is older than the published version has lost these files. The new page has them, and asks at once. */
  const renew = async () => {
    if (byAddress) return; // this page is the new one already: `missing` says the rest
    const fresh = new URL(url);
    fresh.searchParams.set('admin', '');
    if (!(await fetch(fresh, { method: 'HEAD', cache: 'no-store' })).ok) return;
    missing.value = false;
    location.replace(fresh); // the game saves itself on the way out
  };
  const ask = () => { login().then((m) => m.ask()).catch((err: unknown) => { console.error(err); renew().catch(console.error); }); };
  fillSlot('settings', () => h('div', { class: 'row' },
    h('div', null, h('span', null, t('set.admin')), h('p', null, t('set.adminNote'))),
    h('div', { class: 'row-end' }, h('button', { class: 'btn', onClick: ask, 'data-testid': 'admin-open' }, t('set.adminOpen')))));
  addEventListener('keydown', (e) => {
    if (!e.ctrlKey || !e.altKey || e.code !== 'KeyM') return; // Ctrl+Shift+M belongs to browsers (profiles, device view)
    e.preventDefault();
    ask();
  });

  if (byAddress) {
    url.searchParams.delete('admin'); // or it would ask again after leaving
    history.replaceState(null, '', url);
    ask();
  }

  // The Moon lets touches through, so its place on the screen counts, not the target.
  let timer = 0;
  let onMoon = false;
  let from = { x: 0, y: 0 };
  const stop = () => { clearTimeout(timer); timer = 0; onMoon = false; };
  addEventListener('pointerdown', (e) => {
    stop();
    from = { x: e.clientX, y: e.clientY };
    timer = window.setTimeout(() => {
      const moon = document.querySelector('.head-moon')?.getBoundingClientRect();
      if (!moon || from.x < moon.left || from.x > moon.right || from.y < moon.top || from.y > moon.bottom) return stop();
      onMoon = true;
      timer = window.setTimeout(() => { stop(); ask(); }, HOLD - TAP);
    }, TAP);
  });
  addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 16) stop(); });
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, stop);
  addEventListener('contextmenu', (e) => { if (onMoon) e.preventDefault(); });
}
