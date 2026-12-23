# F1: the owner's first real play, turned into releases (2026-12-24)
Base: public version 127d72a (line numbers are from it). Played as a newcomer on the public page, clicks only, sped-up clock: house 1 to the end on 1280x800, first 10 minutes on phone size, then Keys, Book, Street, house 2 with a full queue. Pictures and logs: `.private/f1/` (git-ignored). Marks: **M** = measured or seen, **E** = my estimate, not measured.

**Verdict.** The owner is right on almost everything; two points need a correction (8: the percentages on Stock are exact, the Sweep button misleads; 9: the login does open). The engine is sound. What fails is the order in which things appear, and that the game never says why. No branch is needed for R1-R10.

## 1. Release list
Each is one push to main, playable alone. Size: S = up to half a day of agent work, M = about one. "New" = only visible in a new game: the owner needs a private window.

| | Release | Balance | Old saves | Size |
|---|---|---|---|---|
| R1 | A calm first ten minutes | tiny (one easier star) | safe | S |
| R2 | The game says why (Sweep, Zoomies, Lean, Van, postures) | none | safe | S |
| R3 | Buy all | almost none | safe | S |
| R4 | A cat arrives | none | small new field | M |
| R5 | One new thing per Topple (house 1) | house 1 only, re-measure | running house 1 keeps its old rules | M |
| R6 | After the house: Keys, then one door | none | safe | M |
| R7 | A Street you can read, queue included | none | safe | S |
| R8 | Cats seat themselves; one choice per house | small | new switch, off in old saves until asked | M |
| R9 | Push that counts: Paws up to x2 | about 5% faster for tappers (E) | new house field, default 0 | M |
| R10 | Book, spacing, wording | none | safe | S |

### R1 A calm first ten minutes
- Habit choice in house 1 opens **after** the Topple, not at the first top item. Now a yellow "Choose a Habit" stands on desktop from **minute 1** (M, `d01.png`). Cause: `topArrived` opens the next draft in every house (`src/engine/house/house.ts:753-756`); GDD 3.8 wants that only with Packing. Fix: skip it when `spec.kind === 'first'`; `topple()` already opens a draft that was not opened.
- Not on screen in the first loop: What next, Why this number, shelf card, "Cats" panel, second star. What next returns after house 1. Files: `HouseScreen.tsx:68,75`, `model.ts` (`shows`), `Goal.tsx`.
- Second star of house 1 at **35 min** instead of 21. No bot ever reached 21: optimizer 27.4 min, best of 24 seeds 23.9 (ECONOMY "House 1"). `parOf` (`src/engine/meta/finish.ts:20`) and its twin `starTime` (`model.ts:350`). A finished house keeps its stars.
- Pudding sits down by herself at the second saucer, with one line: "Pudding helps. More saucers, more push."
- The goal stays visible: from three shelves on, at 1280x800, it slides under the header (M, `d08.png`, `d20.png`). Make it sticky.
- Tests: engine, no draft in house 1 before the Topple; e2e, list of visible panels at minutes 0, 1 and 3 (a budget, see 5); par.

### R2 The game says why
- Good one-line explanations **already exist and are shown nowhere**: `ba_sweep, ba_zoom, ba_nap, ba_van, ba_stare, ba_knead, ba_lean` (`src/text/content.ts:425-433`). `App.tsx:72` lets only `sh|cat|sy` through. Show each once, as a small card beside the thing, when it first matters, until closed (not a 3 s bubble).
- Sweep button and card: the total first. "Now -77%, later x1.5". See point 8.
- The Lean: at its first start a card: "This loop takes long, so the tower leans: push doubles by itself. Nothing is wrong." Later only the chip.
- Postures as a sentence with a reason (table in point 2), on the button's second line; "+0%" never stands alone: with empty shelves say what it will do with 10 items (the Habit cards already do, `habitEffect`).
- One panel per cat: selecting a shelf shows the cats' numbers **for that shelf**, the Cats panel shows other numbers for the same cat on the same screen (M, `d20.png`: Professor Stare +49% above, -53% below). Keep the Cats panel, fold the shelf's one.
- A "?" in the header opens the list of everything met so far (same texts).
- Tests: every `ba_` text is reachable; e2e, Lean card once; no "+0%" in a new loop.

### R3 Buy all
- Appears after Topple 2 (four shelves), replaces x10; Max stays. One tap: first the top item if it can be paid, then always the **cheapest next item** on any lower shelf until nothing can be paid. Label: "Buy all: 14 items, +210%".
- A new engine action `stockAll` (one bulk action, no state), shared by button and key B. It is still a tap, so Helpful Human and Auto-Stock keep their worth.
- Files: `house.ts` (next to `stock`), `types.ts`, `actions.ts`, `HouseScreen.tsx:146`, `model.ts` (`counted`), `ui.ts`.
- Tests: spends in price order, never more than the cash, respects closed shelves; label = result; e2e.

### R4 A cat arrives
- One loop **before**: a silhouette on the window sill and in the goal card, "Somebody is watching. Topple to let him in."
- At the Topple, after the stamp: full card with large portrait, name (**can be changed**), two lines of character, "Good at: Stare. Makes the cats beside him stronger", and one choice, his first job: two buttons with real effects. Then he walks to his shelf.
- Same card for all 14 cats and for Biscuit, who now appears as one line in a list after house 1 (M, `end2.png`). Between houses the end card names the next cat: "Noodle: 3 houses to go".
- Now (M, `seat-cat_professor-2.png`): Professor lies half hidden on the floor, while the bubble talks about Stare and calls him "her".
- Files: new `src/ui/house/Arrival.tsx`, `Moments.tsx`, `Goal.tsx:24`, `HouseEnd.tsx`, texts; cat names in the save (`catNames`, optional, in `sanitize.ts`), `name()` reads them.
- Tests: once per cat, also for old saves (no cards for cats already owned), name limits and escaping, reduced motion.

### R5 One new thing per Topple (house 1)
- See the table in 3.1. `spec.ts:101-104` (gates, first draft from the third Topple), `FIRST_HOUSE_POSTS` to 1,2,2,2,3,3, `from` in `cats.ts` and `habits.ts`, Lean of house 1 from 540 to about 480 s.
- Balance: fewer Habits (3, not 5) make it slower, an earlier second cat and Lean faster. Re-measure with `sim/house1.ts` (**on GitHub, not on this PC**). Targets: active 30-38, casual 40-47 min, first Topple 4-6.
- Risk: other tests count on Knead at T:3. The outer game is untouched: `gates` is empty in all other houses.
- Tests: per Topple at most one new system; `tests/sim/house1.test.ts`; old fixture in the middle of house 1.

### R6 After the house: Keys, then one door
- Three steps instead of one page with everything: (1) result and new cat; (2) "3 Keys", with the two that cost exactly 3 (Helpful Human, Reflex), one button "Take both" and "See all 30"; line: "Every house pays 2 or more. The slowest door and the third star pay one more each."; (3) three doors.
- House 2 offers its three doors with one sentence each: what is different, what helps, about how long. **One** time and **one** button; suggested seats are the default. "With my own seats" goes into the fold with the stars.
- Instincts, Planned runs, Helpers and small jobs stay hidden until the street has something to say about them.
- Files: `HouseEnd.tsx`, `build.tsx` (`MoveIn`), `Keys.tsx`, `Street.tsx`, `ui-meta.ts`. Tests: e2e steps, reload in the middle of each step.

### R7 A Street you can read
- Each house has one of five states, with a word: done, "you are here", "queued 1-3", "choose now", later. Title: "Choose house 6". Queue rows: number, trait picture, time.
- Queue full: no cards, only "3 houses wait. The next choice comes when you move." The queue appears with the second Topple of house 2: not at once, but early enough for the first night.
- One sentence on top: "Nine houses make a street. Each has a rule. At the end the cats start a new street, stronger."

### R8 Cats seat themselves
- Default after every Topple: the cats take the best plan (`bestSeats` and the Professor's search exist). A cat moved by hand stays where she is until the house ends.
- The rare choice, **once per house at the door**: two or three plans in words ("Everybody shoves", "Professor watches, two push") with their times. It uses the search behind "Ask the Professor".
- Files: `plans.ts`, `estimates.ts`, `HouseTools.tsx`, `Cats.tsx`. Cut the search into pieces (`spare`), or the Topple stutters. Tests: determinism, traits that forbid seats, offline equals online.

### R9 Push that counts
- Every tap warms the paws: +10% push, up to **x2**; after 10 s without a tap it cools step by step. Shown on the button, **in "per second"** and as the line "Paws" in Why. The tap still gives its +1 in loop 1.
- Engine: `paws` and its next step as timed events (like Knead steps), 0 when away, never automated. No effect on bots, so the 240 h floor stays as measured.
- Worth (E): x2 is 0.3 decades; my loop 3 climbed 6.2 decades in 9 minutes, so about 5% per loop, much more in loop 1. Check the first Topple stays over 3 min.
- Tests: split waits give the same result, cap, away = 0, sanitizer.

### R10 Book, spacing, wording
- The Book opens with its first page: a picture of house 1 with time and stars, then the four cats. Now the first page says "Still empty" (M, `m4-book.png`). The Album tab waits for the town.
- Spacing: see 6. Text budget: panels at most two lines per item.

## 2. Point by point
**1 The Lean.** Seen: a red chip "The Lean in 51 s", then "x4, more in 1 s". The explanation is two taps away in "Rules of this house"; `ba_lean` is never shown. My loops 3 to 6 took 9.1, 8.9, 10.4 and 11.3 min: **all ended around or after minute 9, when the Lean starts**. So a newcomer is carried by a mechanic nobody told him about. R2, R5. Check: first Lean brings a card.

**2 Cat jobs, Zoomies.** Real reasons, for the texts of R2:
| Job | Say | Best when |
|---|---|---|
| Shove | stronger with every item on her shelf | a full shelf that is not swept |
| Knead | grows every 10 s while left alone | long loops, a shelf you leave alone |
| Stare | makes the cats beside him stronger | he sits between two strong cats |
| Nap | charges Zoomies, no push | nearly empty shelf, early in the loop |
| Zoomies | pay for Sweeps | a Sweep trades items for a bonus that stays until the Topple |
Each posture has a specialist (Pudding, Biscuit, Professor, Dumpling), and nobody says so. At the start of a loop every option reads "+0%" (M). In mid-loop Knead reads "-69% ... +116%", which nobody can use (M, `d45.png`).

**3 Buying.** Right. House 1 took 1,100 items (M, end card), so up to 1,100 taps with x1. Max works for one shelf only, so every round is still one tap per shelf. R3.

**4 Seats.** Right. I seated each cat once with the first good button, never moved one, and finished in 52 min, like the owner. The numbers that would tell a good seat from a bad one change every second. Change the design: R8.

**5 New cats.** Right. See R4. The next cat is one word in a list of six rewards ("Kitchen Counter, Professor, one more post, the Stare, a Habit, push x3").

**6 Too much at once.** Right, and worse than described: the Habit choice comes at minute 1. At the first Topple these are new together: shelf, x3, Zoomies, Sweep, Nap, Habit cards, x1/x10/Max, star clock. R1, R5.

**7 Push.** Right. A tap adds `spec.push * st.push` = 1 for the whole house (`house.ts:897`). Loop 2: ten taps = +10 while the cats make 3/s (M); loop 6: 1 against 10^30. It never touches the income, and the paw always takes the lowest stocked shelf (`push.tsx:37`, only a picture). What next still says "Nothing waits for you. Push something." R9.

**8 Percentages.** Partly not as described. **Stock is exact**: 64 of 64 logged purchases raised the income by what the label said, within 1.5 points (M). The Sweep is the culprit: its green number is the gain of that shelf's rubble, not of the income.
| Sweep | Button said | Income really |
|---|---|---|
| min 13.7 Coffee Table | x1.51, back in 1 s | 2,119 to 489 (-77%) |
| min 16.2 Side Table | x1.5, back in 1 s | 70,521 to 4,166 (-94%, Pudding's Shove fell too) |
| min 43.8 Coffee Table | x3.88, back in 1 s | 1.11 T to 9.11 B (-99%) |
In the last stretch the percentage is also replaced by "+1 s" (clock), in the same place and without a word. In Why, "Habits x1" stands there although three Habits are taken.

**9 Admin.** On the public page the login opens with 3 s on the Moon and with Ctrl+Alt+M (M). I did not type the password, so what comes after it is **not checked**. Nothing on screen says the ways in exist.

**10 "back in 1 s".** Confirmed, for minutes. It is no countdown but a forecast: `countReturn` (`model.ts:161-189`) sweeps a copy, lets an automatic buyer spend the **money in hand**, and `Shelf.tsx:162` cuts it to at least 1 s. Whenever the money in hand buys everything back it stays at 1 s, also while no Sweep can be paid (Zoomies 0.0), and a player who buys by hand never gets it. Do not repair the number, replace it: R2.

**Ticks, Knead or Push.** Options refresh twice a second, the income ten times; "best" jumps between Shove and Knead because Knead is judged fully grown. R2 and R8 remove the need to watch.

**54 minutes and 21.** 54 is normal: my run 52, the game's own first estimate 53:39, casual bot 46.5. 21 is impossible. R1.

**Choosing a house, Keys.** About eleven facts per card, two times, two buttons. Only two Keys show because the page lists what 3 Keys can buy together (`suggest.ts`); the other 28 are in a closed fold. How to earn more is said nowhere. R6.

**Street, queue.** Reproduced exactly (`m8-street-full.png`). `runView` marks the first **open** lot as current (`views.ts:85,90`); queued lots 3-5 look like untouched ones, so 6 is outlined. With a full queue the buttons fall back to "Move in" (`build.tsx:75`), although nothing can be moved into. The game state is right, only the picture is wrong. R7.

**Stutter.** Not measured. In the public version the chimney smoke moves one picture every 750 ms and the clouds one every 2 s **by design** (`src/art/film.ts:10`), so it looks jerky at any income. Whether falling pieces add to it is open.

## 3. Design decisions (one recommendation each)
### 3.1 What exists when
| Time | New | Hidden until later |
|---|---|---|
| 0-5, loop 1 | Push, Stock, goal, Pudding | all panels, postures, star |
| T1, ~5 | Bookcase, x3, **Professor** (Stare), Max | |
| T2, ~11 | **Zoomies and Sweep**, Buy all | |
| T3, ~18 | **first Habit**, 1 of 3 | |
| T4, ~25 | **Dumpling** (Nap), second Habit | |
| T5, ~32 | third Habit, last shelf | |
| House 2 | **Biscuit** (Knead), Keys, first house rule; queue from its second Topple | Packing |
| House 3 | Packing (as today) | Dares, Ask the Professor: house 4, as today |
A posture always comes with the cat who is best at it: one new face, one new word. The Lean is explained when it first happens.
### 3.2 Push: warm paws, up to x2, visible in the income (R9). Rejected: a tap worth seconds of income (rewards autoclickers, breaks the length); removing it (it is the title of the game).
### 3.3 Buy all: after Topple 2, top item first, then cheapest first (R3). Rejected: best payback first, because the player cannot follow it and it is the reward Auto-Stock.
### 3.4 Seats: automatic, with one choice per house (R8). Rejected: bigger seat bonuses, which only punish those who do not look.
### 3.5 Cats: silhouette, card, name, first job (R4). Rejected: choosing one of two cats; the balance and all plans count on a fixed order, and half of the art would be missed.
### 3.6 One clear moment each: Keys right after house 1; Street with the first choice of doors; queue at the second Topple of house 2; Book when house 1 falls, its picture flies into it.

## 4. When would a branch be right?
Not now. If the owner has played a new game after R5 and R8 and house 2 still feels like house 1 with a rule on top, open `rework/houses` with its own page: shorter houses (15-20 min), fewer loops, more of them. That moves every number and needs the simulations again. A warning sign today: house 2 is announced with 54 minutes, and the three choices I looked at (houses 2, 3 and 6) all offered the same three rules (Heatwave, Library Below, Wobbly Tower) (M).

## 5. Why the tests missed this, and one rule
Tests asked "does it work", bots know every rule, and T2-feel already reported the Habit at 1:17 and the empty Push; the texts were changed, the order was not. New rule: every release gets a **newcomer walk** (script `.private/f1/play.mjs` as a start) with a budget: at most one new system per Topple, at most two panels in loop 1, no unexplained word on screen. A person looks at the pictures.

## 6. Broken or odd, not mentioned by the owner
1. Contradicting Habits are offered: One Big Pile (counts 40 more items) and Light Touch (at most 20); together the 40 extra items of the first are worth nothing, without a word (M, minute 30).
2. "Professor ... She is annoyed" (`ui-meta.ts:689`), "her" in the Stare and Knead lines (`ui.ts:141-142`); Professor and Biscuit are "he".
3. "Who sits here?" breaks into three lines beside "2 of 2 posts taken, more with more shelves" at 1280 px (`m6-house2.png`).
4. Nap labels take three lines and touch the edge of the button (`d45.png`); on the phone the hint covers the name and number of the shelf (`p01.png`).
5. The hint "Pudding could sit up here" stays while the player buys, up to 90 s; my phone run ignored it: nothing else ever asked, and the first Topple took 8.6 instead of 7.2 min.
6. The end card shows the third star as won ("no trait here, so this star is free") and the second as open: 2 of 3 looks like a mistake.

## 7. Limits of this test
One desktop run and one short phone run, by script with my decisions built in (x1 only, no Max, seats once), so the times are a rough check. Sound, real thumbs, Safari and Firefox not tested. No simulation was run; everything about balance in R5, R8 and R9 is an estimate.
