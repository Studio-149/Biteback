#!/usr/bin/env bash
# Restore Biteback's locked dependencies and an independent, pinned headless emulator.
set -euo pipefail

BITEBACK_SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BITEBACK_APP_DIR="$(CDPATH= cd -- "$BITEBACK_SCRIPT_DIR/.." && pwd)"
BITEBACK_PINS="$BITEBACK_SCRIPT_DIR/versions.json"

for BITEBACK_COMMAND in node npm git; do
  if ! command -v "$BITEBACK_COMMAND" >/dev/null; then
    printf 'Missing %s. Install Node 24, npm and Git before running setup.\n' "$BITEBACK_COMMAND" >&2
    exit 1
  fi
done
node -e 'if (Number(process.versions.node.split(".")[0]) !== 24) throw new Error("Use Node 24 (see .nvmrc), then rerun setup.")'

BITEBACK_EMULATOR_REPOSITORY="$(node -p 'require(process.argv[1]).emulatorRepository' "$BITEBACK_PINS")"
BITEBACK_EMULATOR_REVISION="$(node -p 'require(process.argv[1]).emulatorRevision' "$BITEBACK_PINS")"
BITEBACK_FIRMWARE="$(node -p 'require(process.argv[1]).firmware' "$BITEBACK_PINS")"
BITEBACK_TOOLS_DIR="${BITEBACK_TOOLS_DIR:-${HOME}/.cache/studio149-biteback}"
BITEBACK_EMULATOR_DIR="${BITEBACK_EMULATOR_DIR:-$BITEBACK_TOOLS_DIR/emulator}"
BITEBACK_TOOLS_DIR="$(node -p 'require("node:path").resolve(process.argv[1])' "$BITEBACK_TOOLS_DIR")"
BITEBACK_EMULATOR_DIR="$(node -p 'require("node:path").resolve(process.argv[1])' "$BITEBACK_EMULATOR_DIR")"

for BITEBACK_EXTERNAL_DIR in "$BITEBACK_TOOLS_DIR" "$BITEBACK_EMULATOR_DIR"; do
  case "$BITEBACK_EXTERNAL_DIR/" in
    "$BITEBACK_APP_DIR/"*)
      printf 'Keep the emulator and its state outside the app repository: %s\n' "$BITEBACK_EXTERNAL_DIR" >&2
      exit 1
      ;;
  esac
done
if [[ ! -f "$BITEBACK_APP_DIR/package-lock.json" ]]; then
  printf 'Missing package-lock.json. Restore the committed lockfile before setup.\n' >&2
  exit 1
fi

mkdir -p -- "$BITEBACK_TOOLS_DIR"
if [[ ! -e "$BITEBACK_EMULATOR_DIR" ]]; then
  BITEBACK_EMULATOR_PARENT="$(dirname -- "$BITEBACK_EMULATOR_DIR")"
  mkdir -p -- "$BITEBACK_EMULATOR_PARENT"
  BITEBACK_STAGING_DIR="$(mktemp -d "$BITEBACK_EMULATOR_PARENT/biteback-emulator-install.XXXXXXXX")"
  trap 'if [[ -n "${BITEBACK_STAGING_DIR:-}" ]]; then rm -rf -- "$BITEBACK_STAGING_DIR"; fi' EXIT
  git init --quiet "$BITEBACK_STAGING_DIR"
  git -C "$BITEBACK_STAGING_DIR" remote add origin "$BITEBACK_EMULATOR_REPOSITORY"
  git -C "$BITEBACK_STAGING_DIR" fetch --quiet --depth 1 origin "$BITEBACK_EMULATOR_REVISION"
  git -C "$BITEBACK_STAGING_DIR" checkout --quiet --detach FETCH_HEAD
  mv -- "$BITEBACK_STAGING_DIR" "$BITEBACK_EMULATOR_DIR"
  BITEBACK_STAGING_DIR=""
fi

BITEBACK_ACTUAL_REVISION="$(git -C "$BITEBACK_EMULATOR_DIR" rev-parse HEAD)"
if [[ "$BITEBACK_ACTUAL_REVISION" != "$BITEBACK_EMULATOR_REVISION" ]]; then
  printf 'Expected emulator %s; found %s. Choose a fresh BITEBACK_TOOLS_DIR or the correct BITEBACK_EMULATOR_DIR.\n' "$BITEBACK_EMULATOR_REVISION" "$BITEBACK_ACTUAL_REVISION" >&2
  exit 1
fi
if ! git -C "$BITEBACK_EMULATOR_DIR" diff --quiet HEAD --; then
  printf 'The emulator has tracked local changes. Use a clean checkout at the pinned revision.\n' >&2
  exit 1
fi
test -s "$BITEBACK_EMULATOR_DIR/packages/engine/build/$BITEBACK_FIRMWARE/runtime.wasm"
test -s "$BITEBACK_EMULATOR_DIR/packages/engine/build/$BITEBACK_FIRMWARE/screen.wasm"

# The official checkout includes its firmware WASM. The headless server needs no
# separate npm installation, Electron desktop application, account or API keys.
npm --prefix "$BITEBACK_APP_DIR" ci --ignore-scripts --no-audit --no-fund
printf 'Ready: Node %s; emulator %s; firmware %s\n' "$(node --version)" "$BITEBACK_EMULATOR_REVISION" "$BITEBACK_FIRMWARE"
printf 'Emulator: %s\nNext: npm test && npm run smoke\n' "$BITEBACK_EMULATOR_DIR"
