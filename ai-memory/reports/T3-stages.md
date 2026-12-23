# T3 every stage in a real browser (2026-12-23)
Frozen build of 2026-12-23 16:36, installed Chrome through Playwright, 1440x900, 390x844 and 360 wide. Tested only, nothing in `src/` changed. Line numbers are those of that build; others were editing `src/` meanwhile, so check a finding against the present source first (at 17:35 the lines of 1, 3 and 5 were unchanged).
**No blocker.** 5 major, 11 minor, 7 polish. Known findings of W6, W10, P1, T1, T2 are not repeated.
Screenshots: `<session scratchpad>/t3/shots/`, a temporary folder, not in the repo. "CP" = checkpoint id in the admin panel.

## Major
**1. Heatwave: the cat buttons advise the wrong posture.** CP `first-keys`, desk and 390.
Steps: Move in to the Heatwave house (The Quiet Button Cottage), open Cats. Expected: Nap is shown as the good choice (under 50% Naps push is ×0.01). Actual: Knead promises "+0% ... ×100" and changes nothing (8.07/s stays 8.07/s); Nap raises 8.07 to 807.2/s and the Topple clock from 7:39 to 5:06, but its button only says "×2.5 Zoomies".
Cause: `src/ui/house/model.ts`, `previewSeat`: `grown` leaves the Heatwave gate out; the Nap label never shows income. `b2-house.png`, `b2-cats.png`.

**2. A running Dare does not say what it is.** CP `first-dare`, and again by starting Butterfingers with "We dare" after `first-trait`; all sizes.
Expected: name and rule on the House tab. Actual: the head says only "Dare", and "Rules of this house" lists only The Lean. "Each purchase stops pushing for 4 s" is nowhere on that tab, so after a purchase the income is 0 without a reason ("Not pushing right now ×0"). The name stands only in What next. `f3.png` (desk), `f5.png` (rules sheet, 390).

**3. The house head keeps the name of the previous house.** CP `town-4`, 390; also seen at `tour-3`, desk, after a skip of 8 h.
Steps: move in, queue one more house, let the first one fall and the next start by itself (x100). Expected: the new name. Actual: head "The Narrow Kettle Lodge", What next "The Leaning Kettle Rooms", still so 3 s later; a reload repairs it. `g5.png`, `g2.png`.
Probable cause: `src/ui/house/Rules.tsx:20`, `houseName` returns for a lot before it reads a signal that changes with the house, so the computed is not run again.

**4. "A landmark works everywhere, also abroad" is not true for the household that travels.** CP `tour-1`, `tour-3`, `tour-8`, Map, Town. The spec of the front house holds no landmark in a country, the side households keep theirs (`src/engine/meta/kit.ts:236-244` says so on purpose, GDD 11.2). The trip sheet also says "You keep: The whole town". Text: `src/text/ui-meta.ts:484`. Read from the engine state, not measured as income.

**5. The end card of a side household shows the strength line of the front house.** CP `first-exam`, Household 1: "Time 56:10", under it "Without your kit 5 h 19. You: 3 h 06." CP `moon-1`, Household 2: "Time 1 h 32", "You: 2 h 20". Cause: `src/ui/meta/HouseEnd.tsx:27`, `strength(0, more)`. `crawl/first-exam.p390.house.png`, `z2.png`.

## Minor
**6. "Queue it" for a Dare or a Quick Call answers only "Not now".** CP `litter-3`, `town-4`, `first-dare`, 390, Street, Small jobs. While Old Address or a Dare stands, the button looks ready (`aria-disabled=false`), nothing is queued, no reason is given. `src/engine/meta/lots.ts:115-117`. `e2.png`.
**7. An idle household gets no advice.** (a) CP `first-exam`, `moon-1`: the page of the idle household offers only "Queue it, Household 1/2", that is another household, and does not say it is a Tower. (b) `town-1`, all houses done, last Commission running at Household 1: the front house has "nothing to push" for 1 h 19 and What next is silent about it. `z2.png`, `o1.png`.
**8. One house, two names.** Head "Commission", lists "Lamp", "Postcard: ...", "Rope 1" (`eclipse-1`, tour, `moon-4`); head "The Moon, up close", list "Thread Moon" (`moon-1`). `z1.png`.
**9. Offer cards show three times that do not explain each other.** `first-keys`: About 35:01, present plan 56:27, suggested seats 38:18; `first-dare` 9:27 / 44:26 / 12:46; `first-exam` 1 h 30 / 2 h 18 / 1 h 46. No button leads to "About", and the big button takes the slowest. The two plan times are honest (56:14 and 37:45 after moving in).
**10. Phone, no house standing: the selected third household tab is off the screen** (right edge 460 px) and is not scrolled into view. `first-exam`, `moon-4`, `moon-8`, 390 and 360. `z2.png`.
**11. Old Address "falls in minutes" does not hold.** 18:35 at `town-4`, 51:57 at `tour-3` (it really took that long), 48 s at `town-8`.
**12. Above e1000 the numbers lose their digits.** `moon-1` to `after`: money e1,131, price e1,131, income e1,130. Neither "can I pay" nor a gain of 15% can be read. `j3.png`.
**13. What next asks to spend what was put away.** `finale`: "Keys to spend: 5", "Moonlight to spend: 30".
**14. 360 px: shelf names shrink to "W.", "Lo...", "Chi..."** beside the chip "Does not count" (`town-8`, `eclipse-2`). `u1.png`.
**15. "Buy the star called Ladder" has no way there.** End of Eclipse 4: no link, and in the Sky the 19 stars have a price but no name until tapped; Ladder is the last one. `l2.png`, `l3.png`.
**16. Admin panel: "Finish the run" can hang.** CP `eclipse-1`: page blocked for 200 s, then "Not possible: Not now" and the run is not finished. CP `eclipse-4`: no answer within 580 s. One try each. After "Go" to Eclipse 3 the same button worked in 20 s, and in the Eclipse 4 begun from there in 37 s.

## Polish
**17.** Phone: the hint "Tap the number" lies over the house name, the rules button and the numbers of Goal and Cats for up to 20 s; at 360 a one-line hint is 42 px high. `s3.png`.
**18.** 360: the close button of a toast is 42 px wide (`town-8`).
**19.** Helpers: 13 identical lines "Something helpful. Its Dare has not been thought up yet."
**20.** Wording: "Sweep for 1 Zoomies"; "Zoomies bank -1" with a hyphen for the minus; Wobbly Tower "then downwards, then again"; "Overnight" lists things due in 30 min; long names cut in lists and in the phone head; on desk at `town-4` the facts of the offer card wrap ("Best so / far").
**21.** Finale on 390: the row of 14 cats shows 12, the first and the last are off the screen. `i.png`.
**22.** Older copies: straight after an import "About a day ago" holds a copy that is seconds old. `g7.png`.
**23.** The Instinct Crack of Dawn is active from Street 1. The Keys page names it, nothing says where it came from; Instincts are introduced with the next Litter.

## What held
- All 30 checkpoints on the three screens: no console error or warning, no HTTP error, no placeholder or raw id, no broken picture, no sideways scrolling (also not during a Topple, sampled every frame at `litter-2` and `house1-topple-3`). One aborted request for the sound worker, once, without a visible effect.
- Times: at `tour-3` with x100 all three houses ended when promised, and House, Street, Map and What next agreed.
- Previews of posture changes matched the income after the tap in the cases compared, for example +55% and ÷286.7 (Heatwave is the exception, finding 1).
- Saves: reload at five stages gave the same run, Keys, loop, crew, cats. Export and import kept run, Keys and cats; damaged and shortened text is refused; the old game stays as a copy. The real slot did not change during an admin visit (tour-3, skip 8 h, back after 8 h); after leaving, play goes on from there.
- Back after 8 h: report with 4 h 48 worked, 3 houses, +9 Keys.
- First game on 390, by tapping: first Topple after about 7 min, second Habit at about 9:20, second Topple at about 13:50.

## Stage by device
"Views" = every tab, page and main sheet opened and checked by script, a part of the pictures looked at. "Acts" = done by clicking.

| Stage | desk | 390 | 360 | Acts |
|---|---|---|---|---|
| House 1 (`house1-*`) | views | views, first game about 14 min | views | stock, Sweep, seat, posture, Topple, Habit, hints |
| Street 1 (`first-*`) | views | views | views | choose a house, Move in, Use them, buy a Key, start a Dare, stock, seat |
| Litters (`litter-1..3`) | views | views | views | New Litter twice, draft, stock, seat |
| Town (`town-1/4/8`, `first-tower`) | views | views | views | next district twice, landmark chosen, queue, draft, stock, Sweep, seat |
| Tour (`tour-1/3/8`) | views | views | views | next country, 8 h away, draft, stock, seat |
| Eclipse (`eclipse-1..4`, `first-exam`) | views | views | views | Eclipse 1 and 4 started, star bought, draft, seat; exam table opened |
| New Moon (`moon-1/4/8`) | views | views | views | New Moon started (desk), phase 4 agreed (390) |
| End (`finale`, `push`, `after`) | views | views | views | finale started, all pushes and the ending (390), Endless started (desk) |

Prestige, from the sheet to the state after it: every layer by the ordinary button (Litter, District, Country, Eclipse, New Moon, finale, Endless) and by "Go to a run" in the admin panel. What the sheets say is lost and kept agreed with the state, except finding 4. To reach the end of a run, houses were finished with the admin panel.

## Not tested
- A whole run, a phase of the Moon, an exam or a rope played to its end by hand; lighting a lamp; choosing a quirk; raising a landmark; Combined Ticket, repacking, travelling home; Standing Orders and Autopilot; House of the week, Seed box, album replay.
- Desk: the first ten minutes at normal speed (only 390). 360: views only, no acts.
- Whether each new system is explained at its first appearance was only seen for House 1, Keys, Dares, Litter and the "New:" lines of the run sheets, not for all.
- Real phones, Safari, Firefox, screen readers, sound. Most pictures of the walk were judged by script, not by eye.

## Script
`BASE=<url of a served build> node tests-manual/stages.ts [screens] [ids] [folder for pictures]`: all checkpoints, exit 1 on a problem. About 5 to 9 minutes. The final version found nothing on this build (30 checkpoints, exit 0); an earlier run had caught 17 and 18, which depend on a hint or toast being up at that moment.
