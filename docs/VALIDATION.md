# Biteback 1.0.0 release verification

On 4 December 2026 the 1.0.0 candidate passed 33 project tests, TypeScript checking and 43 checks on the official BUSY Bar emulator. The smoke check builds, installs and plays the package on stock firmware 1.5.1 with API 27.16.0. Controls are sent through the same input API exposed by the device. Assertions inspect the rendered displays, runtime log and saved record.

| What was exercised | Observed result |
| --- | --- |
| Growth | The opening food takes the snake from four segments to five. |
| Shot | Start draws exactly two moving projectile pixels, with no beam or trail. The bullet takes time to reach the wall and opens only the hit block. The snake keeps its length and passes through the gap. |
| Edges | The top and bottom have one visible pixel row each. The sides are open: the head returns at the left while the tail is still at the right. Hitting a rail still ends a run. |
| Steering | Clockwise turns a right-moving snake down. A counterclockwise input then turns it right. |
| Pause | OK freezes the board. Turning and firing during pause leave it frozen. OK resumes movement. |
| Crash and retry | A collision shows the result and best length. Retry restores the four-segment snake and the original obstacle. |
| Points | Stock firmware verified 10 for the first bite, 5 for crossing the blasted cell, a front result score and separately saved records. Model tests verify no repeat award and 65/125 points at lengths 8/12 with one gap. |
| Readability | The new jade title and warm wordmark render on the front. The shot-ready pixel disappears on firing and comes back after the cooldown. Result details show a new points PB or shortfall; a tied score is not a new PB. |
| Audio | Fire, hit, food, crash and milestones use short cues. There is no background track. The title and pause are silent, and native Setup can mute effects. Two regression tests cover cue order after a rapid pause and resume and cancellation on another pause or exit. |
| Record and exit | Back exits cleanly. A second launch displays the saved best length and also exits cleanly. |

Model tests also cover cooldown, swept hits on the nearest block, bounded bullet range, shots stopped by the body, bidirectional wrapping, self-collision, entering a vacating tail cell, the food-placement rules and a full board.

## Upgrade from 0.4.3

On an isolated stock emulator, an installed 0.4.3 game earned 10 points and reached length five with effects disabled. After installing 1.0.0 over it, both records and the mute setting persisted. Firing and pausing produced no sound while muted, and the game exited cleanly. The native archive used for the release smoke test was 91,368 bytes with SHA-256 `ad74f069c7c8366170304e8813311f703e469b34739417f5ad31a4917aa7e551`.

## Native captures

| Front · 72 × 16 | Rear · 160 × 80 |
| --- | --- |
| [Firing through the opening barrier](../screenshots/front-1.png) | [Title and controls](../screenshots/back-1.png) |
| [Steering through the gap](../screenshots/front-2.png) | [Round result and best length](../screenshots/back-2.png) |
| [Title](../screenshots/front-3.png) | |
| [New points best](../screenshots/front-4.png) | |
| [Head wrapping left while the tail is still on the right](../screenshots/front-5.png) | |

The README preview enlarges the first front capture with nearest-neighbor scaling. The native PNGs are unedited emulator captures. The emulator revision, SDK, compiler and Node versions are pinned in [versions.json](../scripts/versions.json) and the npm lockfile. Each CI run retains the installable package and its own smoke report. [CI runs](https://github.com/Studio-149/Biteback/actions)

## Hardware coverage

The 1.0.0 release was exercised in the stock emulator. The physical measurements below are from the earlier 0.4.x builds. Version 1.0.0 changes the ordering of cues after pause and resume. It uses the same movement, rendering, score storage, and settings as 0.4.3. A dense board can still briefly hitch after eating.

## Pickup cadence (0.4.1)

A local time-instrumented stock-emulator comparison of the first bite measured six runs per build, three with audio enabled and three muted. In 0.4.0 the growth step took 147–149 ms and the following movement interval was 477–493 ms, versus about 330 ms for ordinary intervals. The record-write call took 0–1 ms; muting did not remove the stall.

0.4.1 chooses a random empty cell, tries a simple legal path, and uses a flat-queue reachability search only when needed. The optimized probe measured 6–33 ms for growth, with the following movement interval at about 350–367 ms. It never uses the shortcut to place food behind an impassable barrier. If the random cell is unreachable, the search draws from the reachable region; the moving-tail fallback and full-board win remain. The patch does not change the movement rate, audio, scoring, or either record. These timings are emulator measurements, not physical measurements.

## Effects only (0.4.2)

The background loop and its four audio assets were removed. All five event cues and their mute setting remain. The upgrade probe installed 0.4.1 with music enabled and effects disabled, then confirmed that 0.4.2 stayed silent. The old settings file can retain an inert music value; the new app no longer reads it or offers it in Setup.

## Rendering cadence (0.4.3)

The app schedules each move against wall-clock time, with no burst of hidden catch-up moves. The front movement frame takes priority; projectile animation draws only when there is time before the next move. Projectile collisions still sweep each crossed cell. Score/length text updates on a later move; pause, crash, and retry refresh both displays.

On the same physical BUSY Bar running firmware 1.5.1, a temporary instrumented build ran the first-food and scripted-shot routes without active screen polling. The previous timing was about 410 ms for ordinary moves, 543–574 ms immediately after the first bite, and 847 ms for the first move after firing. The new timing was 297–312 ms across both short routes, including 301/312 ms after the first bite and 305 ms after firing. This is a limited playtest benchmark, not a worst-case guarantee for very long games. The temporary app and benchmark data were removed and the production records were untouched.

## Physical endurance (0.4.3)

The hardware played an instrumented, scripted route on stock firmware 1.5.1. It started with the usual four segments and used the production game rules, scheduler, front display, rear display, and effects. The route supplied repeatable food and obstacle positions; it was not a human playthrough. Movement timestamps came from the app. No screen polling was used during the route; a separate results read ran every ten seconds.

| Run | Exercise | Movement timing |
| --- | --- | --- |
| 840-move endurance, 3 min 37 s | Grew from 4 to 74, ate 70 pieces, turned 46 times, and hit and crossed 49 shot openings. Reached lengths 8 and 12 on moves 28 and 60. | Before the speed-up: average 302 ms. After: average 255 ms, 95th percentile 280–289 ms, worst 332 ms. |
| Fast-stage splits | Three consecutive 210-move windows after the opening. | Averages 254.8, 255.0, and 255.0 ms; no rising average. |
| 220-move dense-board run, 57 s | Synthetic start at 185 segments, ending at 192. Seven pickups, 12 turns, 13 successful shots and gap crossings. | Average 257 ms, 95th percentile 300–309 ms, worst 399 ms after a bite. |

There were no display errors or scripted turn mismatches. The worst next interval after a pickup was 332 ms; the worst after a shot was 320 ms. The automated test suite also independently checks food placement against a reachability oracle across 2,600 seeded boards, including 1,000 starting at 185 segments or more.

The dense run completed without a missed scripted turn or display error. Five of six measurable post-pickup intervals exceeded 330 ms, so very crowded boards can still hitch on growth. There were no 450 ms intervals in either run.

A separate check on the installed production app sent Start and both wheel directions through the device input API and confirmed the visible projectile, barrier crossing, and two correct turns. Approximate command-to-visible times were 244 ms for the shot and 233/327 ms for the turns; polling and network latency are included. Both temporary runs were removed and production records and settings were preserved.
