#!/usr/bin/env bash
# Packages a macOS .app bundle into a styled, Retina-ready DMG using dmgbuild.
# Usage: .github/dmg/build.sh <path-to-Merit.app> <output.dmg> [volume-name]
set -euo pipefail

if [ "$#" -lt 2 ] || [ "$#" -gt 3 ]; then
  echo "Usage: $0 <path-to-app> <output.dmg> [volume-name]" >&2
  exit 2
fi

APP_PATH="$1"
OUT_DMG="$2"
VOL_NAME="${3:-Merit}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -d "$APP_PATH" ]; then
  echo "App bundle not found: $APP_PATH" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT_DMG")"
rm -f "$OUT_DMG"

SETTINGS_FILE="$SCRIPT_DIR/settings.py"
DMGBUILD_ARGS=(
  -s "$SETTINGS_FILE"
  -D "app_path=$APP_PATH"
  -D "dmg_dir=$SCRIPT_DIR"
  "$VOL_NAME"
  "$OUT_DMG"
)

if command -v uv >/dev/null 2>&1; then
  uv run --with 'dmgbuild[badge_icons]==2.0.0' dmgbuild "${DMGBUILD_ARGS[@]}"
elif command -v dmgbuild >/dev/null 2>&1; then
  dmgbuild "${DMGBUILD_ARGS[@]}"
else
  echo "Neither 'uv' nor 'dmgbuild' is installed." >&2
  exit 1
fi
