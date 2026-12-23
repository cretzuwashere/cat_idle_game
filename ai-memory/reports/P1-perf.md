# P1 performance (2026-12-23)
Measured with `tests-manual/perf.ts` (CDP trace, production build, Pixel 7 emulation, installed Chrome, 4x slowdown unless it says 1x), old and new in turn in the same minutes. Old = the same commit with my folders as they were before.
**No real phone was used.** The computer was fully loaded most of the time; `cpu` (processor time) is the steadier number, `busy` is what the goals are about.

## Result (median of 3, in brackets all three)
| Scene | busy ms/s old | new | cpu ms/s old | new | other |
|---|---|---|---|---|---|
| Push 8/s, first loop | 757 (756 757 797) | **273** (292 273 259) | 166 | 62 | largest gap 35 -> 14 ms |
| Push 8/s, 7 shelves | 921 (921 956 879) | **248** (315 248 234) | 212 | 59 | largest gap 83 -> 35 ms |
| the same, 1x (1 run) | 120 / 200 | 42 / 72 | 110 / 189 | 38 / 66 | first loop / 7 shelves |
| Watching, Eclipse 3, three households by hand | 341 (279 489 341) | **144** (80 220 144) | 78 | 26 | |
| the same, everything automatic | 202 (202 202 348) | **111** (103 237 111) | 44 | 23 | |
| Watching house 1, 7 shelves | 186 (167 186 225) | **89** (80 126 89) | 41 | 19 | |
| Hidden page | 470 (470 486 404) | **11** (20 9 11) | 87 | 2 | |

**7 shelves: the goal of 350 is met only when the computer is calm.** Four rounds of three runs that day, old -> new: 958 -> 328, 993 -> 537, 921 -> 248, 985 -> 413; the largest gap in the new build was 97 ms (goal 60), 236 in the old. Processor time is steadier: 144-212 -> 59-87. The first loop: 786 -> 298, 895 -> 350, 757 -> 273.

Longest single task, ms (goal 150), with sound, median of 3, new = everything of the day together, W8's sound worker too:
| Moment | old | new |
|---|---|---|
| Topple | 778 (737 864 778) | **120** (120 110 139) |
| Cats sheet | 59 (53 59 71) | **76** (60 76 127) |
| House falls | 765 (718 1151 765) | 287 (435 287 213), goal missed |
| Switching tabs | 497 (497 590 475) | 446 (322 446 573), goal missed |

## Causes, by cost
1. **A frame of the page on every refresh of the screen (144/s here), as long as anything flew.** The effects canvas ran `requestAnimationFrame` in the page; and two `Animation` objects on one element, even a finished one, keep Chrome from moving it off the main thread. Now: canvas in a worker (`src/art/fx-worker.ts`, the drawing is `fx-draw.ts`), one `Animation` per element, used again and again (`move()` in push.tsx).
2. **`body:has(...)`**: each drawing put into the wall restyled the whole page (about 900 elements per tap). Now classes on the body (`src/ui/shell/onBody.ts`).
3. **Each end of a movement costs about six frames** (its last 40 ms run in the page). The pieces of a push now rest invisible and are taken back together after 0.7 s of quiet.
4. **Every frame of the page moved every cat and star again.** Their steps are now steps of the whole animation, on one common clock (`src/art/film.ts`), so most frames find nothing to change.
5. **Time estimates on every frame.** Now twice a second at most, and an answer that is slow to find is asked for so rarely that it takes 1% of the time, at least once a second (`thrifty` in bridge.ts).
6. **The numbers were made twice per tick**, before and after it. Now once.
7. **A Topple did everything in one task.** The new wall and the new estimate now have their own; the photo of the old wall covers the moment between.

## What behaves differently
- On a **slow** device (more than 3 ms of script per tick) the numbers move 5 times a second instead of 10. Buttons and the "+1" answer at once as before. Fast devices: no change.
- Hidden page: no numbers, no pictures; only the engine and the save.
- Breathing, tail and lean of the cats: periods changed by 1-3% to fit the common clock.
- Cats sheet, a mistake found on the way: a Knead was marked best because of what it grows to, but once she sat like that it was judged by its first step, and the sheet sent her away again. Now both are judged fully grown, and it says "now … +x%". The hint at the Cats button follows the same rule.

- Cats sheet under One Trick: the engine lets all cats follow (`place`, GDD: "all cats share one posture"), but the sheet tried the whole arrangement (`setPlan`) and said "not allowed". The preview now runs the same `place` on a copy (`previewSeat` in model.ts), says "all: ×11.37" and has one sentence above. Test in house-feel.spec.ts: all cats follow, and the income afterwards is the promised one.
- The Lean (new clock of W1): the factor has the game's number format ("The Lean ×2.1 M", then "The tower falls ×..."). The sheet "Rules of this house" explains it with W4's sentence; start, fall and pace of doubling come from the running house (`leanTimes` in model.ts), so the first house says 7 min and Habits count. When the start is at or after the fall (Leaning Moon) a shorter sentence says that it falls at once. That one is not tested in a browser. On a wide screen the line is a button to that sheet.
- The wall under the Lean: tilt in 3 small steps while it leans, then the full tilt when it falls (`leaning`); a jolt with dust when it begins, a longer one with debris when it falls (`jolt` in effects.ts), once per loop, not with reduced motion. Tests in house-feel.spec.ts, with Pace 2.

## Checked
- Effects worker, phone and desktop: used and found under the base path; without Worker, without OffscreenCanvas, or with the worker file missing the page draws; with reduced motion (system or setting) nothing falls and nothing moves for ever.
- Pictures old/new at 390 and 1440 px (start, hints, full wall, Cats, late game, ready Topple, two tabs): only the running numbers and what hangs on them differ.
- All house specs (house, house-feel, slice) on phone and desktop: 60 of 60 on the commit of the day plus my files, 66 of 66 (with the tests for One Trick and the Lean) at 16:28 on everything in the shared folder, with tests/ui 61 of 61 and no type errors. `vitest run tests/ui`: 51 of 51, on the commit of 2026-12-23 plus my files. In the shared folder `times.test.ts` failed 7 of 23 at 15:24, while times.ts and the engine were being changed. At 16:11 the whole unit suite had 43 failures of 840 there, in tests/content, tests/engine/progress, tests/meta/catchup and spec-push, tests/sim/traits: the balance was being edited; none in tests/ui.
- `house.spec.ts` "nothing on the wall moves": the 1 px was the arrival of the shelves (they grow from 80%, once). On a busy computer their first frame comes 1-2 s after `load`, so the fixed 800 ms measured in the middle; it also failed on the old build. Exact positions in every frame for 6 s after the arrival: no change of 0.001 px, 12 of 12 runs, also slowed 5x. The test now waits for the end of the arrival: 16 of 16.
- Sweep buttons of 43 px: the same moment. They are laid out 52 px wide and 44-56 px high in 6 saves at 12 phone sizes; only while the shelves arrive (0.5 s) they look like 41.6 px and more. Tests that measure sizes should wait for the arrival too.

## Long session
`--scenes=long`, clock 20 times as fast, tapping, buying, sweeping, toppling, opening Cats and tabs, real touches for the sound.
- From Eclipse 3, 4 minutes = 80 game minutes, several houses: nodes in memory 3235 1916 2942 2942 1944 2993 3026 3063 2062 3087 3092. On the wall about 20 more than the page has; on the screen between houses about 1700 more, the last old wall, which goes when the next one comes. Listeners 117-127, heap 9.1-10.8 MB, animations 19-64, audio nodes 3-10. Only the heap creeps a little: between houses, always the same screen, 9.2 9.4 9.7 9.8 9.9 9.9 9.8 MB; what the 0.6 MB are I did not look up.
- From the first loop to loop 6: nodes 563 -> 1570 and heap 4.8 -> 7.9 MB as the wall fills; never more than 90 nodes outside the page.
- Four minutes, not hours: a slow leak of a few KB per minute would not show.

## Still slow, and whose
- **First visit to another tab: 320-570 ms** (goal 150). 81 ms at 1x the first time, 19-27 ms every later time. It is the first layout of so much new text. Balanced headings, container queries and the pictures are not the reason (tried without each); one plain font for all saves a quarter. Not solved.
- **End of a house: 210-435 ms**: `estimateOffer` (engine/meta, about 100 ms at 1x with the profiler on) and then the first layout of the page of results (about 220 ms). The first is W2b's.
- **The first 10 s after loading: about 240 ms/s at 1x**, `countEstimates` called from `play` in src/app/session.ts; then 28 ms/s. Not seen in the old numbers of STATUS. W2b's.
- `new AudioContext()` at the first touch: once, 20-570 ms (W8.md).
- `src/ui/meta/meta.css` still has `:has()` (228, 266-269, 387-388, 435, 442-443 when I looked). They are not on the body; I did not measure them.

## For whoever adds motion
- Never `:has()` on body or a big container. Never a second `animate()` on an element that is animated again and again: reuse the object.
- Do not hide an animated element with `display: none`: Chrome then runs its animation in the page, on every refresh.
- Measure: `node tests-manual/perf.ts old=URL new=URL --scenes=start,wall --runs=3`; `--css=new:rules` shows what a rule costs, `--why` who dirtied the page. A touch sent by the tool itself adds about 10 frames/s that a finger does not (seen in the trace), so real pushing should be a little cheaper (**unverified** on a phone).
