# Biteback

Biteback is a growing Snake survival game for the BUSY Bar. Eat a piece of food and the snake grows by one segment. When a block cuts across your path, steer around it or shoot a small moving bullet to make an opening. Every segment you earn stays on the snake, even when you fire.

![Native BUSY Bar front display. The five-segment snake fires a two-pixel shot toward the first block.](docs/playtest-front.png)

*First meal collected, first shot fired. Actual emulator capture enlarged 8×.*

## Play

| Control | Action |
| --- | --- |
| Turn the wheel left or right | Make a quarter-turn relative to the direction the snake is moving. |
| Tap Start/Pause | Fire straight ahead. A two-pixel bullet travels ahead and breaks the first block it reaches. The amber pixel on the head means it’s ready again. |
| Press the wheel (OK) | Start a round, pause or resume play, or retry after a crash. |
| Press Back | Exit the app. |

The 72 × 16 front display has a 36 × 7 playfield between two one-pixel rails. The snake advances on its own. Eat the first food straight ahead, then decide whether to turn or fire before you reach the first block. The snake and bullets wrap left to right and right to left. Hitting a top or bottom rail, your body, or an intact block ends the run. The rear display shows points, length, and both personal bests. The front shows your final score and NEW BEST, TIED BEST, or how far short you finished. Your previous longest-snake record carries over.

## Score and progression

- **+10** for eating food.
- **+5** for the first successful crossing of a cell you opened with a shot. The gap has a small violet marker. Firing or hitting a block alone scores nothing.
- **+20** each at lengths 8 and 12. At 8, a new gate appears away from the head. At 12, the snake speeds up. A brief rail flash and sound mark both milestones.

## Sound

Only gameplay cues play: fire, impact, food, crash, and milestones. In the Bar’s app picker, open **Biteback → Setup → Sound effects** to mute them. Biteback does not change the Bar’s volume.

## Try it on a BUSY Bar

Use Node 24. From the app repository, build the package and install it over USB with the Bar connected in Apps mode.

```sh
npm ci
npm run build
npm run app:install
npm run app:run
```

The installable file is `dist/dev.studio149.biteback.tgz`. The CI workflow also publishes the package as the **biteback-app** artifact. The [hardware playtest](docs/VALIDATION.md#physical-endurance-043) records short and crowded runs with the 0.4.3 gameplay code.

## Run the emulator checks

```sh
npm run setup
npm test
npm run smoke
```

Setup restores the lockfile and a pinned copy of the official BUSY Bar emulator. To reuse a matching installation, set `BITEBACK_EMULATOR_DIR` to its checkout. The smoke script exercises the packaged app on stock firmware and writes its recordings to `.busy-artifacts/`. See [validation and native captures](docs/VALIDATION.md). [GitHub Actions](https://github.com/Studio-149/Biteback/actions)

## Catalog handoff

See the [submission packet](docs/SUBMISSION.md) for the pinned manifest, checks and draft text. Biteback has not been submitted to the catalog.

## Project

Studio 149 · `dev.studio149.biteback` · Version 1.0.0. The project builds TypeScript into the native JavaScript app using the official BUSY CLI. AI assisted with the design, implementation, artwork, tests and documentation under Studio 149’s direction. [MIT license](LICENSE) · [Bundled third-party notices](src/resources/THIRD-PARTY-NOTICES.txt)
