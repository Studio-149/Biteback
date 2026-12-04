# Biteback catalog submission packet

Version **1.0.0** is prepared for a first Games listing under `dev.studio149.biteback`. The catalog manifest pins [source commit `58ebcf7`](https://github.com/Studio-149/Biteback/commit/58ebcf790f01cef5c19ce7da5974c4ba49b1fd54). Biteback has not been submitted.

## Prepared materials

- [Current catalog manifest](https://github.com/Studio-149/Biteback/blob/main/docs/catalog/manifest.yml) with the public source commit, display captures and four physical controls. The single file for a future catalog change is `applications/dev.studio149.biteback/manifest.yml`.
- [Current PR draft](https://github.com/Studio-149/Biteback/blob/main/docs/catalog/PR-DRAFT.md) with the AI disclosure and the submitting author's unchecked declarations.
- [Release notes](../CHANGELOG.md), [source and emulator verification](VALIDATION.md), and [native screenshots](../screenshots).

The app builds with one npm lockfile, the official CLI and the default firmware heap. Its MIT license and third-party notices are in the source repository, and the installable package carries the notices, both launcher icons, settings and five sound effects.

## Verified release

| Check | Result |
| --- | --- |
| Pinned source | [Source CI](https://github.com/Studio-149/Biteback/actions/runs/47440248336) passed on commit `58ebcf790f01cef5c19ce7da5974c4ba49b1fd54`. Node 24 ran 33 project tests, the typecheck, a direct BUSY CLI build and 43 stock-emulator checks on firmware 1.5.1. |
| Catalog preparation | The upstream validator at [`d4fbe57`](https://github.com/busy-app/busy-apps-catalog/commit/d4fbe5740c12ad95ac48b26e15262415c1298002) cloned the public source at the pin. The local check covered the one-file scope, Games manifest, source location, app ID, version and API, license, packaged assets, two native icons, five front captures, and two rear captures. It reported zero technical findings. The author declaration is intentionally unchecked. |
| Catalog-style archive | The locked build and repack were repeated with networking disabled during the build. The resulting archive was 90,600 bytes and had SHA-256 `63b7b8f2d0ce0f28f36b22979886bfbec9482ab7a3f59c7c21770442a840bcd6`. Its 15 payload files match the direct CLI build byte for byte. The repacked archive passed a fresh install and all 43 emulator checks. |
| Upgrade | Installing 1.0.0 over 0.4.3 preserved best points, longest length and muted effects. |
| Physical evidence | The 0.4.3 hardware endurance runs cover the gameplay code carried into 1.0.0. Very crowded boards can briefly hitch after a pickup. The 1.0.0 audio change was tested in the project suite and emulator. |

An eventual catalog PR requires a separate decision by the author. The draft links to the [catalog terms](https://github.com/busy-app/busy-apps-catalog/blob/main/TERMS.md) and [optional contest rules](https://busy.app/pages/terms-of-js-apps-contest).
