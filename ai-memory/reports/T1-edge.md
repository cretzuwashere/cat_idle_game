# T1 edge cases, saves, admin (2026-12-23)
Frozen build of 2026-12-23 11:45, installed Chrome through Playwright, milestones from house 1 to the end. Tested only, nothing in `src/` changed. Lines are those of the sources of that build; at the end of the test only `src/engine/house/*` and `engine/types.ts` had changed since.
**No blocker: no way was found to lose or damage a save without pressing Import, Start over or Open.** Every finding below was seen at least twice.
`BASE=<url of a served build> node tests-manual/findings.ts` says which of 1 to 7 are still there.

## Major
**1. Leaving a house before its first Topple empties the House tab.** `src/ui/house/HouseDone.tsx:17`: `e?.log.reduce(...)` without a start value; the log is empty. "Reduce of empty array with no initial value".
Where: houses that may be left at any time (`engine/meta/actions.ts`, `leave`): Dare, Old Address, Moon phase; seen for all three, 1280 and 390 px. By the same rule Quick Call, Stroll, Rematch and free houses (not tried).
Steps: nothing queued for the front household; start a Dare (or a new run: Old Address stands there by itself); "Leave this house", "Leave it standing". Under the tabs there is nothing. Opening the tab again throws again. The game goes on, the save is good, the Street tab works; a reload brings the card back.

**2. Site data blocked in the browser: blank page for ever.** `src/app/lock.ts:60-61`: `navigator.locks.request` rejects with SecurityError, the catch returns because the lock was never ours, the session stays `'starting'` and `App.tsx` shows only the backdrop. No message, no console error.
Steps: Chrome, Settings, "block all cookies" (or `profile.default_content_setting_values.cookies = 2`), open the game. The notice "this browser does not allow storage here" exists and works when only `localStorage` throws, but is never reached here.

**3. The way back is one step deep, so a second import, reset or restore deletes the real game.** `src/app/session.ts:429-431`: `before` is one slot and is overwritten each time, `bak` and `day` are erased.
Steps: Eclipse 4 (5 days played). Import file A, see that it is the wrong one, import file B. Copies left: B and A. Same with "Start over" twice: the only copy is a game of 3 s. Each time the page says "Your present game is kept as an older copy", and nothing says what is dropped for it.
Proposal: never replace a `before` by a game with much less `tOnline`, or keep two; or name the copy that will go.

**4. A clock that was once wrong switches absences off until that date.** `session.ts:207, 222` (`latest`), kept by Import and Start over in `session.ts:422`.
Steps: page open, clock 365 days ahead for 4 s, clock right again. The open page goes on normally. Close, come back after 8 h: +0.1 s, no report. "Start over" keeps the 365 days. Only a line in Settings tells. The way out is export, delete site data, import.
This is GDD 18.1 as written, so a decision, not a slip; but for a game of ten days it means no idle progress at all. Proposal: let `latest` come down when the clock was seen plainly behind it for a while with the page open, and pay nothing for that change.

**5. The ending can lock the page.** `src/ui/meta/Finale.tsx:41, 53`: the closing button waits for `onDone` of the lazy picture. If the chunk does not arrive (`art/scenes.tsx:15` swallows the error), nobody calls it; Escape is off.
Steps: block `finale-*.js` (connection lost, or a new version published while the tab was open), press all 15 pushes. "It takes its time." stays for ever, no button (watched for 45 s, twice). A reload frees the player, but see 6.

## Minor
**6. Reload or close while the Moon falls (about 10 s): the ending never comes back.** `Finale.tsx:16`: `fallen` lives only in memory. The game counts as finished; title, line and figures of the end are not shown.
**7. The hint on the Zoomies bar is wider than a phone.** `ui/styles/shell.css:31`: `.zoomies { white-space: nowrap }` is inherited by the hint (`house.css:174` allows 15rem). "Enough Zoomies. Sweep now, or after two..." makes the page 414 px wide at 320, 360, 390 and 412 px, text cut off. At 320 px a sheet opened meanwhile has its Close button at x = 354 to 406. Milestone `house1-topple-2`, no hints read.
**8. The report of an absence is lost by a reload before it is read.** `session.ts:76, 245`: memory only. The gains themselves are kept.
**9. A crash of the whole browser loses more than the 10 s of the autosave.** Chrome slows down writing `localStorage` to disk by volume. Time between changes of its files: up to 61 s with a save of 61,000 characters, up to 102 s with 117,000 (watched 6 and 10 min); it should grow with the save (**unverified**). After four forced crashes in the first 26 s the save on disk was the one from before the start, 10 to 34 s old. Always readable. A crash of the tab alone loses nothing of what was saved. Writing `bak` less often than every 10 s would help. Power loss: not tested.

Seen, not rated: on phones and in landscape a refused tap puts its message over other controls for 2.4 s and takes their taps (`shell.css:55-58`).

## Tried, did not break
- **Tabs:** 20 closings of the playing tab with one waiting; 30 fast "Play here" among 4 tabs; frozen owner, take-over, wake-up while a third tab asks. Game time never went back, never two players.
- **Page life:** back/forward cache with one tab (5 times) and with another tab in between; frozen page with 5 and 11 min on the clock; tab crash 6 times inside a 36 h absence; 12 and 25 reloads inside one: same houses, Keys and Moonlight as without, paid once.
- **Absences** 5 s, 9 min, 1 h, 36 h, 30 days on 4 stages: right credit, 36 h limit holds, at most 2.6 s of work (one run each, busy computer).
- **Clock:** 1 h back, 40 jumps of 18 min (one gain of 9 min, no farming), save dated 30 days ahead, date 0 and absurd dates, four time zones on one storage, among them over the date line.
- **Saves:** cut, garbage in all copies, empty, only `bak`, foreign JSON, version 0 and 2, missing households or run, only a seed; main slot replaced under the running game by garbage, a newer version, another valid save. Newer versions stay untouched, damaged text is kept.
- **Import:** words, HTML, JSON, cut, quoted, 10 MB: refused with a sentence. Line breaks, BOM and URL-safe base64 are accepted.
- **Storage:** full (saving goes on; import asks before it goes on without a copy), cleared while playing (written again), throwing. Keys of other games always intact.
- **Fast clicks:** 2 and 10 clicks and Enter held down on "Choose" and "Start" for Street, District, Country, Eclipse: one run each. "Agree" (farewell to a tool) and "Leave this house" do not confirm themselves by a double click. 25 clicks on the last push.
- **Random pressing**, about 26,000 presses on stages from house 1 to the end: 1280 px, 320 px, 667x320, 640x400 at double density with reduced motion (= 200% zoom), keyboard only. No NaN, no raw text key; one error, finding 1. Sound switches were pressed in it, nobody listened.
- **Admin:** skip 24 h with autoplay, jump to Endless, three checkpoints at once, "come back after 48 h", x1000, Start over inside the test game; each ended by a tab crash, a close, a hard close and a reload (24 cases). All copies of the real save were the same text before and after. Real tab beside it, second admin tab, missing panel chunk: fine.

## Not covered
Real phones, Safari, Firefox; hours in the background in real time (only jumps of the clock); the night of a clock change itself (all times are epoch time, only the week of the weekly seed reads the local date); a computer that really sleeps; Chrome's own zoom (emulated by size and density); prestige buttons of a new Moon and of Endless under fast clicks; a whole house by keyboard; the ending in a hidden tab; saves above 120,000 characters.

## Scripts in tests-manual/
`findings.ts` (above), `monkey.ts <seconds> <desk,p320,land,calm,keys> [milestones]` (seed in `SEED`), `admin-kill.ts [kill|multi|chunk]` (reads the password from `.private/`, never prints it), `lib.ts`. They need `BASE`. They are outside `tsconfig.json`, so not type-checked.
Note: Vite allows one preview per project folder; with a second one running, serve the frozen build with any static server.
