# Biteback 0.4.3 playtest

On 4 December 2026 the game passed 30 tests and 43 checks on the official BUSY Bar emulator. The smoke check builds, installs and plays the package on stock firmware 1.5.1 with API 27.16.0. Controls are sent through the same input API exposed by the device. Assertions inspect the rendered displays, runtime log and saved record.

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
| Audio | Fire, hit, food, crash and milestones use short cues. There is no background track. The title and pause are silent, and native Setup can mute effects. |
| Record and exit | Back exits cleanly. A second launch displays the saved best length and also exits cleanly. |

Model tests also cover cooldown, swept hits on the nearest block, bounded bullet range, shots stopped by the body, bidirectional wrapping, self-collision, entering a vacating tail cell, the food-placement rules and a full board.

## Native captures

| Front · 72 × 16 | Rear · 160 × 80 |
| --- | --- |
| [Firing through the opening barrier](../screenshots/front-1.png) | [Title and controls](../screenshots/back-1.png) |
| [Steering through the gap](../screenshots/front-2.png) | [Round result and best length](../screenshots/back-2.png) |
| [Title](../screenshots/front-3.png) | |
| [New points best](../screenshots/front-4.png) | |

The README preview enlarges the first front capture with nearest-neighbor scaling. The native PNGs are unedited emulator captures. The emulator revision, SDK, compiler and Node versions are pinned in [versions.json](../scripts/versions.json) and the npm lockfile. Each CI run retains the installable package and its own smoke report. [CI runs](https://github.com/Studio-149/Biteback/actions)

## Physical playtest

Try two openings on a BUSY Bar. In the first, eat the food and shoot straight through the barrier. In the second, save the shot and turn around it. Check whether you can reach Start without losing your place on the wheel and whether one detent gives one predictable corner. Then stay on a clear row until you exit one side and reappear on the other. Snake movement is 300 ms per step initially and 250 ms from length 12, the bullet advances every 100 ms while visible, and firing recharges after three snake steps. Actual drawing throughput can stretch these intervals; physical feel for this build remains to be tested.

## Pickup cadence (0.4.1)

A local time-instrumented stock-emulator comparison of the first bite measured six runs per build, three with audio enabled and three muted. In 0.4.0 the growth step took 147–149 ms and the following movement interval was 477–493 ms, versus about 330 ms for ordinary intervals. The record-write call took 0–1 ms; muting did not remove the stall.

0.4.1 chooses a random empty cell, tries a simple legal path, and uses a flat-queue reachability search only when needed. The optimized probe measured 6–33 ms for growth, with the following movement interval at about 350–367 ms. It never uses the shortcut to place food behind an impassable barrier. If the random cell is unreachable, the search draws from the reachable region; the moving-tail fallback and full-board win remain. The patch does not change the movement rate, audio, scoring, or either record. These timings are emulator measurements, not physical measurements.

## Effects only (0.4.2)

The background loop and its four audio assets were removed. All five event cues and their mute setting remain. The upgrade probe installed 0.4.1 with music enabled and effects disabled, then confirmed that 0.4.2 stayed silent. The old settings file can retain an inert music value; the new app no longer reads it or offers it in Setup.

## Rendering cadence (0.4.3)

The app schedules each move against wall-clock time, with no burst of hidden catch-up moves. The front movement frame takes priority; projectile animation draws only when there is time before the next move. Projectile collisions still sweep each crossed cell. Score/length text updates on a later move; pause, crash, and retry refresh both displays.

On the same physical BUSY Bar running firmware 1.5.1, a temporary instrumented build ran the first-food and scripted-shot routes without active screen polling. The previous timing was about 410 ms for ordinary moves, 543–574 ms immediately after the first bite, and 847 ms for the first move after firing. The new timing was 297–312 ms across both short routes, including 301/312 ms after the first bite and 305 ms after firing. This is a limited playtest benchmark, not a worst-case guarantee for very long games. The temporary app and benchmark data were removed and the production records were untouched.
