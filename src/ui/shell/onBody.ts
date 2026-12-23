// A class on <body> for as long as something is on screen, so that things far away in the page can make room for it.
import { useLayoutEffect } from 'preact/hooks';

export function useOnBody(name: string, on = true): void {
  useLayoutEffect(() => {
    if (!on) return;
    document.body.classList.add(name);
    return () => document.body.classList.remove(name);
  }, [name, on]);
}
