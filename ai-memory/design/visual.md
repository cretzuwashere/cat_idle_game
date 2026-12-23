# Visual language and UI kit (W5, 2026-12-23)
The look in one sentence: a room at night; one warm lamp, deep blue dusk outside, and the Moon always looks in.
Source of truth: `src/ui/styles/tokens.css`. This file says what the names mean and what to reuse.

## Materials (what a thing is made of tells what it does)
| Material | Tokens | Used for |
|---|---|---|
| Night sky | `--night-950..400` | head, tab bar, backdrop, wells in a panel |
| Plaster and wood | `--wall, --wall-lit, --wood*` | the wall of the house, floor, edges of head and action bar |
| Cloth with a dashed seam | `--cloth, --cloth-2, --stitch` | panels (`.panel`), sheets (`.sheet`), quiet buttons (`.btn`) |
| Paper | `--paper, --paper-2, --paper-off, --ink, --ink-2` | what can be bought or read: price tags, the goal note, Habit cards, toasts |
| Lamplight | `--lamp, --lamp-2` | Smithereens, THE main action of a screen (`.btn-main`), the chosen thing |
| Moonlight | `--moon` | hints, tips, things of the outer layers |

Meaning colours, never without a word or an icon: `--zoom` Zoomies/Sweep/rubble, `--habit` Habits, `--cat` cats and postures, `--good`, `--alert`.
At most one lamp-coloured button per screen. Paper is only for things to take: do not use it for plain panels.

## Type
`--font-story` (serif of the device) for names, headings and jokes: class `.story`. `--font-ui` for everything else.
Sizes `--t-xs` 12 px (labels only), `--t-sm` 13, `--t-md` 15, `--t-lg` 18, `--t-xl` 22, `--t-hero` 34. No web fonts.
Every running number gets `.num` (tabular digits) and a `min-width`, so the neighbours stay where they are.

## Space, touch, motion
`--s-1..6` = 4, 8, 12, 16, 24, 32 px. Touch targets `--touch` 44 px; a smaller drawing gets an invisible rim (`::before`, see `.why-more`).
`--fast` 130 ms press, `--mid` 240 ms appear, `--slow` 520 ms arrive; `--soft`, `--hop`. Only transform and opacity.
`html[data-motion='reduced']` switches all CSS motion off; script motion asks `calm` (src/ui/settings.ts).
Breakpoints: 740 px one side column, 1180 px two. Inside the wall container queries decide, not the window.

## Ready to use (base.css, src/ui/shell)
`.btn` + `.btn-main | .btn-zoom | .btn-bare | .btn-risk`, `.btn-wide`, `.btn-row`, `.seg` (choice of a few), `.switch`, `.row` (label left, control right), `.panel`, `.chip`, `.meter`, `.facts` (dl of label over number), `.cards` + `.card` (paper cards), `.note`, `.muted`, `.sr` (screen readers only).
`<Sheet title onClose testid>` = native dialog: from below on a phone, a card on a desk; focus and Escape come from the browser.
Messages (src/ui/toasts.ts), one place above the bar, one at a time: `toast()` = the answer to a tap, shown at once; `tell()` = news, 3 s each in a queue, held back while a dialog, a hint at the bar or a big moment is open. `<Icon id>` in shell/Icon.tsx for interface icons.
A button that cannot be used now gets `aria-disabled`, not `disabled`, stays pressable, and the refusal says why: Stock and Sweep shake and flash what is missing (`refusal` in bridge.ts), everything else gets a toast from `act()`.

## Plug in without editing W5 files
`src/ui/meta/index.ts(x)` is loaded by main.tsx. In it: `registerTab({ id, order, label, icon, shown, soon?, badge?, screen })` and `fillSlot(name, Component)` (src/ui/registry.ts lists orders and slots).
Read the game with `live(() => ...)` / `house` / `seen(id)` / `counter(key)` from src/ui/bridge.ts, inside `useComputed` that returns a string or number, never an object; change it only with `act(action)`.
Import your own css file next to your screens; put raw colours nowhere.

## Moments of the house (2026-12-23)
| Moment | Moving | Still version (reduced motion) |
|---|---|---|
| Push (`house/push.tsx`) | the cat or a paw swipes, one item falls and breaks, "+1"; pool of 6, no render, no layout | "+1" |
| Topple (`house/effects.ts`) | shelves fall, about 1 s of empty room, stamp with factor and value, new shelf from the side; 1.8 s, from the tenth on 0.6 s | the stamp |
| Last Topple (`house/Moments.tsx`) | shelves fall top to bottom onto a pile, the Moon closes its eyes, then the report; 2.5 s | the report |
Every moment is a picture over an engine that runs on; tap or key ends it. A house that is left does not fall. New effects: `transform` and `opacity` only, read boxes before writing.

- Numbers: names M to Non (1e30), then e-notation. `house/numbers.ts` decides once per loop from the whole reach of that loop, so the format changes only at a Topple. "Non", because "2 No per second" reads like a word.
- Phone, from 4 shelves the slim header, from 6 the tight rows (`.shelves-tight`, name on the shelf edge, `--row` 50, 46 or 44 px by screen height). All seven buy buttons stay above the bar down to 390x664.
- `shell/Guard.tsx` stands around every tab and every slot: a broken panel says so in its place and offers "Try again" and "Reload".
