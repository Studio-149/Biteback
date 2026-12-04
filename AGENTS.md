# Biteback

Biteback is Studio 149’s rotary Snake game for the BUSY Bar. Start each BUSY task at **https://go.busy.app/agents** for the current upstream guidance. Read the [play rules and setup](README.md) and [validation record](docs/VALIDATION.md) before changing the game.

Preserve the public repository identity `Studio-149/Biteback`, app ID `dev.studio149.biteback`, and existing MIT license. Food adds one body segment. Firing has a cooldown and keeps earned length. The wheel turns relative to the heading, Start fires, and OK pauses, resumes or starts the next run. Keep these controls consistent across both displays and documentation.

Use the pinned Node 24 toolchain, npm lockfile and official stock emulator in `scripts/versions.json`. Run `npm test` and `npm run smoke` for game changes. The app must work offline at the default firmware heap. Keep the runtime entry synchronous, detach listeners and timers on exit, and use the app's own storage directory for its best score. Keep official firmware and emulator sources intact.

Keep playtest builds on 0.x. The README and validation record identify the tested build and any outstanding hardware observations. Catalog entry and publication are separate milestones.
