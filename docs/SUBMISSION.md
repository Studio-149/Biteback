# Biteback catalog submission packet

**Ready for author review; not submitted.** This is the first proposed catalog entry for `dev.studio149.biteback`, version **0.4.3**, in Games. The main branch has all release material. The draft pins [the exact public source commit](https://github.com/Studio-149/Biteback/commit/b4dd2070f2f02188eb21bf02882151a9ae6002bd); it is not a request to publish the moving head of main.

## Contents

- [Catalog manifest](catalog/manifest.yml): if the author authorizes a submission, copy only this file into `applications/dev.studio149.biteback/manifest.yml` in the BUSY Apps Catalog fork. Do not copy the other package or repo files into the catalog.
- [Pull request draft](catalog/PR-DRAFT.md): proposed text and AI disclosure. All attestations, including the optional contest checkbox, remain unchecked for the submitting author.
- [Release notes](../CHANGELOG.md) and [validation record](VALIDATION.md): gameplay, native controls, hardware endurance, and screenshots.

## Release audit

- The pinned public source uses MIT, one npm lockfile, the official BUSY CLI, and Node 24. The app ID and saved record keys are unchanged. Only two personal bests and the optional effects setting are stored locally; the app makes no external network requests.
- 31 project tests, TypeScript, a fresh official emulator run on firmware 1.5.1 / API 27.16.0, and 43 native checks passed. [Hosted CI passed for the pinned commit](https://github.com/Studio-149/Biteback/actions/runs/47438189826). The pinned runtime source is unchanged from the physically tested 0.4.3. The known residual hitch after eating on an extremely crowded board is recorded in the validation notes.
- All five front and two rear captures are raw native emulator PNGs. The gameplay cover shows a flying shot; the other captures include wraparound, steering, the title and the points result. Both launcher icons and the bundled license notices passed package checks.
- The upstream catalog tooling fetched the public pinned commit, built it locally with networking disabled, checked the package and live catalog, and found no technical issues. A local scope simulation changed only the future manifest. This is not a catalog CI run: the author attestation was intentionally left false, and hosted checks and moderator review can only run on a future PR.

The repacked local catalog artifact (SHA-256 `887672c0d4fe09133db67712aa7cdb62431ab087bbc0e37d69fbe4acc9c10d18`) also passed a separate fresh install, launch, first pickup, barrier crossing, and clean exit on stock firmware 1.5.1.

Before an eventual submission, the author should review the [catalog author terms](https://github.com/busy-app/busy-apps-catalog/blob/main/TERMS.md) and, if entering, the [contest rules](https://busy.app/pages/terms-of-js-apps-contest). Nothing in this packet accepts either set of terms.
