#!/usr/bin/env bash
# Embeds the compiled Liquid Glass Assets.car and CFBundleIconName into a packaged macOS .app bundle
# before notarization, preserving code signature entitlements and hardened runtime when signed.
# Usage: .github/macos/inject-icon.sh <path-to-Merit.app> [signing-identity]
set -euo pipefail

if [ "$#" -lt 1 ] || [ "$#" -gt 2 ]; then
  echo "Usage: $0 <path-to-app> [signing-identity]" >&2
  exit 2
fi

APP_PATH="$1"
SIGN_IDENTITY="${2:-}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ASSETS_CAR="$SCRIPT_DIR/Assets.car"
PLIST="$APP_PATH/Contents/Info.plist"

if [ ! -d "$APP_PATH" ]; then
  echo "App bundle not found: $APP_PATH" >&2
  exit 1
fi
if [ ! -f "$ASSETS_CAR" ]; then
  echo "Assets.car not found: $ASSETS_CAR" >&2
  exit 1
fi

ENTITLEMENTS_TMP="$(mktemp -t merit-entitlements.XXXXXX.plist)"
trap 'rm -f "$ENTITLEMENTS_TMP"' EXIT
if ! codesign -d --entitlements "$ENTITLEMENTS_TMP" --xml "$APP_PATH" >/dev/null 2>&1; then
  rm -f "$ENTITLEMENTS_TMP"
  ENTITLEMENTS_TMP=""
elif [ ! -s "$ENTITLEMENTS_TMP" ]; then
  rm -f "$ENTITLEMENTS_TMP"
  ENTITLEMENTS_TMP=""
fi

cp "$ASSETS_CAR" "$APP_PATH/Contents/Resources/Assets.car"
if /usr/libexec/PlistBuddy -c "Print :CFBundleIconName" "$PLIST" >/dev/null 2>&1; then
  /usr/libexec/PlistBuddy -c "Set :CFBundleIconName AppIcon" "$PLIST"
else
  /usr/libexec/PlistBuddy -c "Add :CFBundleIconName string AppIcon" "$PLIST"
fi

SIGN_ARGS=(--force --deep)
if [ -n "$SIGN_IDENTITY" ]; then
  SIGN_ARGS+=(--options runtime --timestamp --sign "$SIGN_IDENTITY")
else
  SIGN_ARGS+=(--sign -)
fi
if [ -n "${ENTITLEMENTS_TMP:-}" ] && [ -s "$ENTITLEMENTS_TMP" ]; then
  SIGN_ARGS+=(--entitlements "$ENTITLEMENTS_TMP")
fi

codesign "${SIGN_ARGS[@]}" "$APP_PATH"
codesign --verify --deep --strict --verbose=2 "$APP_PATH"
