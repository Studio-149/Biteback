# Biteback catalog submission packet

Version **1.0.0** was submitted to the BUSY JS Apps Contest for a first Games listing under `dev.studio149.biteback`. The catalog manifest pins [source commit `58ebcf7`](https://github.com/Studio-149/Biteback/commit/58ebcf790f01cef5c19ce7da5974c4ba49b1fd54). Follow the review in [catalog PR #333](https://github.com/busy-app/busy-apps-catalog/pull/333).

## Review as of 5 December 2026

[PR #333](https://github.com/busy-app/busy-apps-catalog/pull/333) is open. The [catalog bot](https://github.com/busy-app/busy-apps-catalog/pull/333#issuecomment-7426432941) reported 12 manifest, 22 build, 22 package and 6 catalog checks passing. Its warning asks a moderator to verify the entrant’s write access to Studio 149’s source repository. The PR already links [btutal’s commit on the app’s main branch](https://github.com/Studio-149/Biteback/commit/b4dd2070f2f02188eb21bf02882151a9ae6002bd) as evidence for that review.

## Submitted materials

- [Current catalog manifest](https://github.com/Studio-149/Biteback/blob/main/docs/catalog/manifest.yml) with the public source commit, display captures and four physical controls. The catalog PR adds `applications/dev.studio149.biteback/manifest.yml`.
- [Submitted PR text](catalog/PR-DRAFT.md) with the AI disclosure, author declarations and contest opt-in. The [gameplay preview](../README.md#gameplay-preview) was captured in the official emulator.
- [Release notes](../CHANGELOG.md), [source and emulator verification](VALIDATION.md), and [native screenshots](../screenshots).

The app builds with one npm lockfile, the official CLI and the default firmware heap. Its MIT license and third-party notices are in the source repository, and the installable package carries the notices, both launcher icons, settings and five sound effects.

## Verified release

| Check | Result |
| --- | --- |
| Pinned source | [Source CI](https://github.com/Studio-149/Biteback/actions/runs/47440248336) passed on commit `58ebcf790f01cef5c19ce7da5974c4ba49b1fd54`. Node 24 ran 33 project tests, the typecheck, a direct BUSY CLI build and 43 stock-emulator checks on firmware 1.5.1. |
| Catalog preparation | The upstream validator at [`d4fbe57`](https://github.com/busy-app/busy-apps-catalog/commit/d4fbe5740c12ad95ac48b26e15262415c1298002) cloned the public source at the pin. The local check covered the one-file scope, Games manifest, source location, app ID, version and API, license, packaged assets, two native icons, five front captures, and two rear captures. It reported zero technical findings. |
| Catalog-style archive | The locked build and repack were repeated with networking disabled during the build. The resulting archive was 90,600 bytes and had SHA-256 `63b7b8f2d0ce0f28f36b22979886bfbec9482ab7a3f59c7c21770442a840bcd6`. Its 15 payload files match the direct CLI build byte for byte. The repacked archive passed a fresh install and all 43 emulator checks. |
| Upgrade | Installing 1.0.0 over 0.4.3 preserved best points, longest length and muted effects. |
| Physical evidence | The 0.4.3 hardware endurance runs cover the gameplay code carried into 1.0.0. Very crowded boards can briefly hitch after a pickup. The 1.0.0 audio change was tested in the project suite and emulator. |

The submitted checklist links to the [catalog terms](https://github.com/busy-app/busy-apps-catalog/blob/main/TERMS.md) and [contest rules](https://busy.app/pages/terms-of-js-apps-contest).
