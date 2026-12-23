// Password, then: which game to test with. Lazy, loaded when somebody asks for the panel. Never writes to the real slot.
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { browserStore } from '../app/browser.ts';
import { session } from '../ui/bridge.ts';
import { MODE, UNLOCKED } from './gate.ts';
import { canCheck, check } from './password.ts';
import { hasTestGame, resume, startCopy, startFresh } from './slot.ts';
import './admin.css';

let host: HTMLElement | null = null;
export function ask(): void {
  if (host) return;
  host = document.body.appendChild(document.createElement('div'));
  const close = () => { if (!host) return; render(null, host); host.remove(); host = null; };
  render(<Login close={close} />, host);
}

function Login({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(sessionStorage.getItem(UNLOCKED) === '1');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [seed, setSeed] = useState('');
  useEffect(() => { dialog.current!.showModal(); }, []);

  const submit = async (e: Event) => {
    e.preventDefault();
    const field = (e.currentTarget as HTMLFormElement).elements.namedItem('password') as HTMLInputElement;
    if (!canCheck()) { setNote('This page is not on https, so the browser cannot check passwords. Use the published page.'); return; }
    setBusy(true);
    const right = await check(field.value);
    setBusy(false);
    field.value = '';
    if (!right) { setNote('Wrong password.'); return; }
    sessionStorage.setItem(UNLOCKED, '1');
    setNote('');
    setOpen(true);
  };
  const enter = (fill: () => void) => {
    try {
      fill();
      sessionStorage.setItem(MODE, '1');
      location.reload(); // the real game saves itself on the way out, as on every reload
    } catch (err) {
      setNote(`That did not work: ${err instanceof Error ? err.message : String(err)}`);
    }
  };
  const store = browserStore();
  return (
    <dialog class="sheet adm-login" ref={dialog} onClose={close} aria-label="Admin" data-testid="admin-login">
      <div class="sheet-head"><h2>Admin</h2><button class="btn btn-bare" onClick={() => dialog.current!.close()}>Close</button></div>
      <div class="sheet-body">
        {!open ? (
          <form onSubmit={submit}>
            <label>Password<input name="password" type="password" autocomplete="current-password" autocapitalize="none" autofocus required /></label>
            <button class="btn btn-main btn-wide" disabled={busy}>{busy ? 'Checking...' : 'Unlock'}</button>
          </form>
        ) : (
          <div class="adm-start">
            <p class="muted">Tests run in a separate save. Your real game stops while you test, and is there again when you leave.</p>
            <button class="btn btn-main btn-wide" onClick={() => enter(() => startCopy(store, session().exportFile().text))}>Copy of my game</button>
            {hasTestGame(store) && <button class="btn btn-wide" onClick={() => enter(() => resume(store, Date.now()))}>Go on with the last test game</button>}
            <div class="adm-line">
              <input inputmode="numeric" placeholder="seed (any)" aria-label="Seed" value={seed} onInput={(e) => setSeed(e.currentTarget.value)} />
              <button class="btn" onClick={() => enter(() => startFresh(store, Date.now(), Number.parseInt(seed, 10) >>> 0 || Math.floor(Math.random() * 1e9)))}>New game</button>
            </div>
          </div>
        )}
        <p role="alert" class="adm-note">{note}</p>
      </div>
    </dialog>
  );
}
