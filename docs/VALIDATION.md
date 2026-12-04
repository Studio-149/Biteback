# Biteback 0.2.0 playtest

On 4 December 2026 the game passed 19 tests and 32 checks on the official BUSY Bar emulator. The smoke check builds, installs and plays the package on stock firmware 1.5.1 with API 27.16.0. Controls are sent through the same input API exposed by the device. Assertions inspect the rendered displays, runtime log and saved record.

| What was exercised | Observed result |
| --- | --- |
| Growth | The opening food takes the snake from four segments to five. |
| Shot | Start draws exactly two moving projectile pixels, with no beam or trail. The bullet takes time to reach the wall and opens only the hit block. The snake keeps its length and passes through the gap. |
| Edges | The top and bottom have one visible pixel row each. The sides are open: the head returns at the left while the tail is still at the right. Hitting a rail still ends a run. |
| Steering | Clockwise turns a right-moving snake down. A counterclockwise input then turns it right. |
| Pause | OK freezes the board. Turning and firing during pause leave it frozen. OK resumes movement. |
| Crash and retry | A collision shows the result and best length. Retry restores the four-segment snake and the original obstacle. |
| Audio | A quiet tune plays in-round. Fire, hit, food, and crash use separate cues; the title and pause are silent, and both settings can be disabled. |
| Record and exit | Back exits cleanly. A second launch displays the saved best length and also exits cleanly. |

Model tests also cover cooldown, swept hits on the nearest block, bounded bullet range, shots stopped by the body, bidirectional wrapping, self-collision, entering a vacating tail cell, the food-placement rules and a full board.

## Native captures

| Front · 72 × 16 | Rear · 160 × 80 |
| --- | --- |
| [Firing through the opening barrier](../screenshots/front-1.png) | [Title and controls](../screenshots/back-1.png) |
| [Steering through the gap](../screenshots/front-2.png) | [Round result and best length](../screenshots/back-2.png) |
| [Title](../screenshots/front-3.png) | |

The README preview enlarges the first front capture with nearest-neighbor scaling. The native PNGs are unedited emulator captures. The emulator revision, SDK, compiler and Node versions are pinned in [versions.json](../scripts/versions.json) and the npm lockfile. Each CI run retains the installable package and its own smoke report. [CI runs](https://github.com/Studio-149/Biteback/actions)

## Physical playtest

Try two openings on a BUSY Bar. In the first, eat the food and shoot straight through the barrier. In the second, save the shot and turn around it. Check whether you can reach Start without losing your place on the wheel and whether one detent gives one predictable corner. Then stay on a clear row until you exit one side and reappear on the other. Snake movement remains 300 ms per step, the bullet advances every 100 ms while visible, and firing recharges after three snake steps. Actual drawing throughput can stretch these intervals; physical feel for this build remains to be tested.
