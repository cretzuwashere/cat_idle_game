// Idle motion costs nothing by itself: Chrome moves it off the main thread. But every frame that the page needs for something else
// (numbers, a tap) styles and paints every moving part again, unless its movement stands still at that moment. With the steps
// inside the keyframes it never does. So the steps become steps of the whole animation, and all animations share one clock: a page
// with twenty cats is drawn anew eight times a second at most, like a film, however many frames there are in between.
// The keyframes and the rhythm stay in art.css; without this file everything looks the same and costs more.
const TICK = 125; // ms
/** ms from one picture to the next */
const FILM: Record<string, number> = {
  'ca-breathe': 250, 'ca-tail': 125, 'ca-push': 125, 'ca-lean': 125, 'ca-paw': 125, 'ca-look': 125,
  'art-twinkle': 250, 'art-drift': 125, 'art-smoke': 125, // small steps: these are large and slow, and one picture every 750 ms looked like a stutter
};

function slow({ target, animationName }: AnimationEvent): void {
  const each = FILM[animationName];
  if (!each || !(target instanceof Element)) return;
  for (const a of target.getAnimations()) {
    if (!(a instanceof CSSAnimation) || a.animationName !== animationName) continue;
    const effect = a.effect as KeyframeEffect;
    const time = Number(effect.getTiming().duration);
    if (!(time >= each)) return; // less motion: over before it began
    effect.setKeyframes(effect.getKeyframes().map(({ computedOffset, offset, composite, easing, ...look }) => ({ ...look, offset: computedOffset })) as Keyframe[]);
    effect.updateTiming({ easing: `steps(${Math.round(time / each)})` });
    void a.ready.then(() => { if (typeof a.startTime === 'number') a.startTime = Math.floor(a.startTime / TICK) * TICK; }, () => { /* gone already */ });
  }
}
if (typeof document !== 'undefined' && typeof CSSAnimation !== 'undefined') document.addEventListener('animationstart', slow, true);
