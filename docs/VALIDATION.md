# Biteback 0.1.0 playtest

On 4 December 2026 the game passed 14 model tests and 23 checks on the official BUSY Bar emulator. The smoke check builds, installs and plays the package on stock firmware 1.5.1 with API 27.16.0. Controls are sent through the same input API exposed by the device. Assertions inspect the rendered displays, runtime log and saved record.

| What was exercised | Observed result |
| --- | --- |
| Growth | The opening food takes the snake from four segments to five. |
| Shot | Start fires a visible beam and opens one block. The snake keeps its five segments, then crosses the gap between the remaining blocks. |
| Steering | Clockwise turns a right-moving snake down. A counterclockwise input then turns it right. |
| Pause | OK freezes the board. Turning and firing during pause leave it frozen. OK resumes movement. |
| Crash and retry | A collision shows the result and best length. Retry restores the four-segment snake and the original obstacle. |
| Record and exit | Back exits cleanly. A second launch displays the saved best length and also exits cleanly. |

Model tests also cover cooldown, hits on the nearest block, shots stopped by the body, self-collision, entering a vacating tail cell, the food-placement rules and a full board.

## Native captures

| Front · 72 × 16 | Rear · 160 × 80 |
| --- | --- |
| [Firing through the opening barrier](../screenshots/front-1.png) | [Title and controls](../screenshots/back-1.png) |
| [Steering through the gap](../screenshots/front-2.png) | [Round result and best length](../screenshots/back-2.png) |
| [Title](../screenshots/front-3.png) | |

The README preview enlarges the first front capture with nearest-neighbor scaling. The native PNGs are unedited emulator captures. The emulator revision, SDK, compiler and Node versions are pinned in [versions.json](../scripts/versions.json) and the npm lockfile. Each CI run retains the installable package and its own smoke report. [CI runs](https://github.com/Studio-149/Biteback/actions)

## First physical playtest

Try two openings on a BUSY Bar. In the first, eat the food and shoot straight through the barrier. In the second, save the shot and turn around it. Check whether you can reach Start without losing your place on the wheel and whether one detent gives one predictable corner. The default pace is 300 ms per movement step and firing recharges after three steps. These timings have been exercised in the emulator. Physical wheel feel and display latency remain to be measured.
