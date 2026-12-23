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
`toast({ kind, title?, text, key? })` in src/ui/toasts.ts. `<Icon id>` in shell/Icon.tsx for interface icons.
A button that cannot be used now gets `aria-disabled`, not `disabled`, stays pressable, and the refusal says why (`act()` does the toast).

## Plug in without editing W5 files
`src/ui/meta/index.ts(x)` is loaded by main.tsx. In it: `registerTab({ id, order, label, icon, shown, soon?, badge?, screen })` and `fillSlot(name, Component)` (src/ui/registry.ts lists orders and slots).
Read the game with `live(() => ...)` / `house` / `seen(id)` / `counter(key)` from src/ui/bridge.ts, inside `useComputed` that returns a string or number, never an object; change it only with `act(action)`.
Import your own css file next to your screens; put raw colours nowhere.
