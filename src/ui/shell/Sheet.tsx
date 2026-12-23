// A native <dialog>: focus stays inside, Escape and a tap outside close it, the game goes on behind it.
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { t } from '../../text/index.ts';
import { dialogs } from '../toasts.ts';
import { Icon } from './Icon.tsx';
import { Toasts } from './Toasts.tsx';

interface Props {
  title: ComponentChildren;
  onClose: () => void;
  children: ComponentChildren;
  wide?: boolean;
  /** false: only the buttons inside close it */
  easy?: boolean;
  testid?: string;
}
export function Sheet({ title, onClose, children, wide, easy = true, testid }: Props) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { // open before anybody can see it: a key pressed earlier would go to the page behind
    const before = document.activeElement as HTMLElement | null;
    const dialog = box.current!;
    dialog.showModal();
    dialogs.value++;
    return () => { dialogs.value--; dialog.close(); /* while it is open the page behind takes no focus */ if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  return (
    <dialog
      ref={box} class={`sheet${wide ? ' sheet-wide' : ''}`} data-testid={testid} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); if (easy) onClose(); }}
      onClick={(e) => { if (easy && e.target === box.current) onClose(); }}
    >
      <div class="sheet-head">
        <h2 id={id} tabIndex={-1} autofocus>{title}</h2>
        {easy && <button class="btn btn-bare" aria-label={t('close')} onClick={onClose}><Icon id="close" /></button>}
      </div>
      <div class="sheet-body">{children}</div>
      <Toasts />{/* an open dialog hides the ones of the page */}
    </dialog>
  );
}
