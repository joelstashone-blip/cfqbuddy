#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
#  Uninstall Atelier from this Mac.
#
#  Double-click this file. (The first time, macOS may say it is from an
#  unidentified developer: right-click it, choose Open, then Open again.)
#
#  It removes Atelier.app. Then it asks whether to also remove Atelier's
#  settings and the work it autosaved on this Mac.
#  Your saved designs (.atelier files in Documents or wherever you saved them),
#  exports and tech packs are never deleted.
# ─────────────────────────────────────────────────────────────────────────────
set -uo pipefail

APP_NAME="Atelier"
BUNDLE_ID="studio.atelier.app"
bold=$'\033[1m'; dim=$'\033[2m'; pink=$'\033[38;5;204m'; reset=$'\033[0m'
say()  { printf '%s\n' "$*"; }
step() { printf '\n%s▸ %s%s\n' "$pink$bold" "$*" "$reset"; }
pause_exit() { if [ -t 0 ] && [ -z "${ATELIER_NO_PAUSE:-}" ]; then read -r -p "Press Return to close this window." _ || true; fi; exit "${1:-0}"; }

clear 2>/dev/null || true
say ""
say "  ${pink}${bold}Uninstall Atelier${reset}"
say "  ${dim}Your saved .atelier designs, exports and tech packs stay where they are.${reset}"

step "Closing Atelier"
if pgrep -f "/${APP_NAME}.app/Contents/MacOS/" >/dev/null 2>&1; then
  osascript -e "tell application \"${APP_NAME}\" to quit" >/dev/null 2>&1 || true
  sleep 2
  pkill -f "/${APP_NAME}.app/Contents/" >/dev/null 2>&1 || true
fi

step "Removing the app"
found=0
for d in "/Applications/${APP_NAME}.app" "$HOME/Applications/${APP_NAME}.app"; do
  [ -d "$d" ] || continue
  found=1
  if rm -rf "$d" 2>/dev/null && [ ! -d "$d" ]; then
    say "  removed $d ✓"
  else
    # Applications can need an administrator's password
    say "  macOS needs your password to remove $d"
    osascript -e "do shell script \"rm -rf '$d'\" with administrator privileges" >/dev/null 2>&1 && say "  removed $d ✓" || say "  could not remove $d — drag it to the Bin instead"
  fi
done
[ "$found" = 1 ] || say "  Atelier.app was not found in Applications (already removed?)"

DATA=(
  "$HOME/Library/Application Support/${APP_NAME}"
  "$HOME/Library/Caches/${APP_NAME}"
  "$HOME/Library/Caches/${BUNDLE_ID}"
  "$HOME/Library/Caches/${BUNDLE_ID}.ShipIt"
  "$HOME/Library/Preferences/${BUNDLE_ID}.plist"
  "$HOME/Library/Saved Application State/${BUNDLE_ID}.savedState"
  "$HOME/Library/HTTPStorages/${BUNDLE_ID}"
  "$HOME/Library/Logs/${APP_NAME}"
)
have=()
for p in "${DATA[@]}"; do [ -e "$p" ] && have+=("$p"); done

if [ "${#have[@]}" -gt 0 ]; then
  step "Settings and autosaved work"
  say "  Atelier also keeps its settings, your fabric library and the work it"
  say "  autosaved (what reopens next time) on this Mac:"
  for p in "${have[@]}"; do say "    ${dim}${p/#"$HOME"/\~}${reset}"; done
  say ""
  say "  Keep them if you might install Atelier again and want to carry on."
  answer="n"
  if [ -t 0 ]; then read -r -p "  Delete them too? Type y for yes, or press Return to keep them: " answer || answer="n"; fi
  if [ "${answer}" = "y" ] || [ "${answer}" = "Y" ] || [ "${answer}" = "yes" ]; then
    for p in "${have[@]}"; do rm -rf "$p" && say "  removed ${p/#"$HOME"/\~} ✓"; done
    defaults delete "${BUNDLE_ID}" >/dev/null 2>&1 || true
  else
    say "  kept ✓"
  fi
fi

step "Done"
say "  Atelier has been removed. Thank you for designing with it."
say ""
pause_exit 0
