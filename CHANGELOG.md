# Changelog

## 1.0.0

- First submission-ready version. Steer with the wheel, grow with food, and fire through obstacles. The sides wrap, the rails are solid, and the Bar saves separate points and length records.
- Fixed an audio ordering issue following a quick pause and resume. The latest gameplay cue now plays when the previous stop finishes. Pausing again or exiting discards it.
- The movement, scoring, saved records and five sound assets carry forward from 0.4.3.

## 0.4.3

- Kept the snake moving on time when bullets are in flight. Optional projectile redraws yield to the next movement frame.
- Delayed rear score updates so eating does not interrupt the next movement frame.
- Verified cadence on a physical BUSY Bar in both speed stages, including long and crowded runs. Very dense boards can still briefly hitch after food.

## 0.4.2

- Removed background music without changing short gameplay sounds or their mute preference.

## 0.4.1

- Reworked food placement and reachability checks to reduce the pickup hitch.

## 0.4.0

- Added the jade title mark, a shot-ready pixel, and clearer personal-best results.

## 0.3.0

- Added points, separate points and length records, and length milestones at 8 and 12.

## 0.2.0

- Added horizontal wraparound, visible top and bottom rails, traveling two-pixel bullets, and sound effects.

## 0.1.0

- First rotary Snake playtest, with growth, shooting, pause, and a saved longest-snake record.
