#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
#  Install Atelier — the fashion design studio — on this Mac.
#
#  Double-click this file. (The first time, macOS may say it is from an
#  unidentified developer: right-click it, choose Open, then Open again.)
#
#  What it does, step by step:
#   1. checks this Mac (macOS 12 Monterey or newer, Apple silicon or Intel)
#   2. downloads the official Electron app engine for this Mac from GitHub
#      and checks its fingerprint (SHA-256), so a damaged or altered download
#      is refused
#   3. puts Atelier inside it, gives it its name and icon, and signs it for
#      this Mac so macOS will open it
#   4. installs Atelier.app in Applications (or your own Applications folder)
#      and opens it
#  Nothing else on the Mac is changed. "Uninstall Atelier.command" removes it.
#  Your designs (.atelier files) are never touched by installing or removing.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

APP_NAME="Atelier"
BUNDLE_ID="studio.atelier.app"
APP_VERSION="__APP_VERSION__"
ELECTRON_VERSION="__ELECTRON_VERSION__"
SHA_ARM64="__SHA_ARM64__"
SHA_X64="__SHA_X64__"

bold=$'\033[1m'; dim=$'\033[2m'; pink=$'\033[38;5;204m'; red=$'\033[31m'; reset=$'\033[0m'
say()  { printf '%s\n' "$*"; }
step() { printf '\n%s▸ %s%s\n' "$pink$bold" "$*" "$reset"; }
fail() { printf '\n%s✗ %s%s\n\n' "$red$bold" "$*" "$reset"; pause_exit 1; }
pause_exit() {
  # keep the Terminal window open long enough to read it when double-clicked
  if [ -t 0 ] && [ -z "${ATELIER_NO_PAUSE:-}" ]; then read -r -p "Press Return to close this window." _ || true; fi
  exit "${1:-0}"
}

SELF="$0"
TMP=""
cleanup() { [ -n "$TMP" ] && rm -rf "$TMP"; }
trap cleanup EXIT

# the app's own files travel inside this script, after the __PAYLOAD__ line
extract_payload() {
  local dest="$1"
  mkdir -p "$dest"
  local line
  line=$(awk '/^__PAYLOAD__$/ { print NR + 1; exit 0 }' "$SELF")
  [ -n "$line" ] || fail "This installer is damaged (its app files are missing). Download it again."
  tail -n +"$line" "$SELF" | base64 -D 2>/dev/null | tar -xz -C "$dest" 2>/dev/null \
    || tail -n +"$line" "$SELF" | base64 -d | tar -xz -C "$dest"
}

# advanced: "Install Atelier.command --extract-only DIR" just unpacks the app files
if [ "${1:-}" = "--extract-only" ]; then
  extract_payload "${2:?folder needed}"
  say "Atelier's files are in ${2}"
  exit 0
fi

clear 2>/dev/null || true
say ""
say "  ${pink}${bold}Atelier${reset}  ${dim}fashion design studio · version ${APP_VERSION}${reset}"
say "  ${dim}This sets Atelier up on your Mac. It takes a minute or two.${reset}"

# ── 1. this Mac ──────────────────────────────────────────────────────────────
step "Checking this Mac"
[ "$(uname -s)" = "Darwin" ] || fail "This installer is for macOS. On other computers, open index.html in a browser instead."
OS_MAJOR=$(sw_vers -productVersion | cut -d. -f1)
if [ "$OS_MAJOR" -lt 12 ]; then
  fail "Atelier needs macOS 12 Monterey or newer (this Mac has $(sw_vers -productVersion)). Update macOS in System Settings › General › Software Update."
fi
if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = "1" ]; then ARCH="arm64"; SHA="$SHA_ARM64"; CHIP="Apple silicon"; else ARCH="x64"; SHA="$SHA_X64"; CHIP="Intel"; fi
say "  macOS $(sw_vers -productVersion) · ${CHIP}"
for tool in curl ditto shasum codesign sips iconutil /usr/libexec/PlistBuddy; do
  command -v "$tool" >/dev/null 2>&1 || [ -x "$tool" ] || fail "A standard macOS tool is missing: $tool"
done

TMP=$(mktemp -d -t atelier-install)

# ── 2. the app engine ────────────────────────────────────────────────────────
step "Downloading the app engine (Electron ${ELECTRON_VERSION}, about 110 MB)"
ZIP="$TMP/electron.zip"
URL="https://github.com/electron/electron/releases/download/v${ELECTRON_VERSION}/electron-v${ELECTRON_VERSION}-darwin-${ARCH}.zip"
CACHE="$HOME/Library/Caches/${BUNDLE_ID}/electron-v${ELECTRON_VERSION}-darwin-${ARCH}.zip"
if [ -f "$CACHE" ] && [ "$(shasum -a 256 "$CACHE" | cut -d' ' -f1)" = "$SHA" ]; then
  cp "$CACHE" "$ZIP"; say "  using the copy downloaded last time"
else
  curl -fL --retry 3 --progress-bar -o "$ZIP" "$URL" || fail "The download did not work. Check the internet connection and run this installer again."
fi
step "Checking the download's fingerprint"
GOT=$(shasum -a 256 "$ZIP" | cut -d' ' -f1)
[ "$GOT" = "$SHA" ] || fail "The download does not match the official Electron release, so it was not used. Run the installer again."
say "  matches the official release ✓"
mkdir -p "$(dirname "$CACHE")" && cp "$ZIP" "$CACHE" 2>/dev/null || true

# ── 3. build Atelier.app ─────────────────────────────────────────────────────
step "Building Atelier.app"
ditto -x -k "$ZIP" "$TMP/engine"
APP="$TMP/${APP_NAME}.app"
mv "$TMP/engine/Electron.app" "$APP"
RES="$APP/Contents/Resources"
rm -f "$RES/default_app.asar"
extract_payload "$RES/app"
# call it Atelier (Dock, menu bar, Finder). The program file inside keeps its name, because
# Electron finds its helper processes by that name.
PL="$APP/Contents/Info.plist"
PB=/usr/libexec/PlistBuddy
$PB -c "Set :CFBundleName ${APP_NAME}" "$PL"
$PB -c "Set :CFBundleDisplayName ${APP_NAME}" "$PL" 2>/dev/null || $PB -c "Add :CFBundleDisplayName string ${APP_NAME}" "$PL"
$PB -c "Set :CFBundleIdentifier ${BUNDLE_ID}" "$PL"
$PB -c "Set :CFBundleShortVersionString ${APP_VERSION}" "$PL"
$PB -c "Set :CFBundleVersion ${APP_VERSION}" "$PL"
$PB -c "Set :CFBundleIconFile atelier.icns" "$PL"
$PB -c "Add :LSApplicationCategoryType string public.app-category.graphics-design" "$PL" 2>/dev/null || true
$PB -c "Add :NSHumanReadableCopyright string Made for one designer" "$PL" 2>/dev/null || true
# Atelier opens .atelier collection files from Finder
$PB -c "Delete :CFBundleDocumentTypes" "$PL" 2>/dev/null || true
$PB -c "Add :CFBundleDocumentTypes array" "$PL"
$PB -c "Add :CFBundleDocumentTypes:0 dict" "$PL"
$PB -c "Add :CFBundleDocumentTypes:0:CFBundleTypeName string Atelier Collection" "$PL"
$PB -c "Add :CFBundleDocumentTypes:0:CFBundleTypeRole string Editor" "$PL"
$PB -c "Add :CFBundleDocumentTypes:0:LSHandlerRank string Owner" "$PL"
$PB -c "Add :CFBundleDocumentTypes:0:CFBundleTypeIconFile string atelier.icns" "$PL"
$PB -c "Add :CFBundleDocumentTypes:0:CFBundleTypeExtensions array" "$PL"
$PB -c "Add :CFBundleDocumentTypes:0:CFBundleTypeExtensions:0 string atelier" "$PL"
# the icon, made from the app's own artwork
ICONSET="$TMP/atelier.iconset"; mkdir -p "$ICONSET"
SRC="$RES/app/build/icon.png"
for s in 16 32 128 256 512; do
  sips -z $s $s "$SRC" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s * 2)) $((s * 2)) "$SRC" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$RES/atelier.icns"
rm -f "$RES/electron.icns"
# sign it for this Mac (macOS will not run a changed app without a signature)
xattr -cr "$APP" 2>/dev/null || true
codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || fail "Could not sign the app for this Mac."
say "  ready ✓"

# ── 4. install ───────────────────────────────────────────────────────────────
step "Installing"
if pgrep -f "/${APP_NAME}.app/Contents/MacOS/" >/dev/null 2>&1; then
  say "  closing the Atelier that is open (it reopens when this is done)"
  osascript -e "tell application \"${APP_NAME}\" to quit" >/dev/null 2>&1 || true
  sleep 2
fi
DEST="/Applications"
if [ ! -w "$DEST" ]; then DEST="$HOME/Applications"; mkdir -p "$DEST"; fi
if [ -d "$DEST/${APP_NAME}.app" ]; then
  say "  replacing the Atelier that was already there (your work is kept)"
  rm -rf "$DEST/${APP_NAME}.app"
fi
ditto "$APP" "$DEST/${APP_NAME}.app"
# let Finder know Atelier opens .atelier files
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$DEST/${APP_NAME}.app" >/dev/null 2>&1 || true
say "  installed in ${DEST} ✓"

step "Done"
say "  Atelier is in ${bold}${DEST}${reset}. Opening it now…"
say "  ${dim}Tip: drag it from Applications to the Dock to keep it handy.${reset}"
say "  ${dim}New to it? In Atelier, choose Help › Atelier tutorial.${reset}"
open "$DEST/${APP_NAME}.app"
say ""
pause_exit 0
