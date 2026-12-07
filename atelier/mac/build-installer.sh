#!/bin/bash
# Builds the Mac installer: "Install Atelier.command" with the app's files packed inside it,
# next to "Uninstall Atelier.command", zipped as Atelier-Mac-Installer.zip (the zip keeps the
# scripts double-clickable). Run from anywhere: bash atelier/mac/build-installer.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="$HERE/out"
ELECTRON_VERSION="45.6.1"
SHA_ARM64="dc75a922132e76691ab5fbbbd35c57faf0f584752ceb047cdb1cd207b3711eec"
SHA_X64="038b5d278513e9044f99d6848cb6fbe1fdf86665fc6ac620e4f08e8956130352"
VERSION=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$ROOT/package.json" | head -1)

rm -rf "$OUT" && mkdir -p "$OUT/Atelier Installer"
# the app's own files (what Electron runs)
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
( cd "$ROOT" && cp -R index.html tutorial.html css js vendor electron package.json "$STAGE/" && mkdir -p "$STAGE/build" && cp build/icon.png build/icon.svg "$STAGE/build/" )
# Electron reads package.json for the entry point and the app's name; it needs nothing else from it
python3 - "$STAGE/package.json" <<'PY'
import json, sys
p = sys.argv[1]; d = json.load(open(p))
json.dump({k: d[k] for k in ('name', 'productName', 'version', 'description', 'main', 'private') if k in d}, open(p, 'w'), indent=2)
PY
PAYLOAD=$(cd "$STAGE" && COPYFILE_DISABLE=1 tar -czf - . | base64 | fold -w 76)

INST="$OUT/Atelier Installer/Install Atelier.command"
sed -e "s/__APP_VERSION__/$VERSION/" -e "s/__ELECTRON_VERSION__/$ELECTRON_VERSION/" -e "s/__SHA_ARM64__/$SHA_ARM64/" -e "s/__SHA_X64__/$SHA_X64/" "$HERE/installer-head.sh" > "$INST"
printf '\n__PAYLOAD__\n%s\n' "$PAYLOAD" >> "$INST"
cp "$HERE/Uninstall Atelier.command" "$OUT/Atelier Installer/"
cp "$HERE/READ ME FIRST.txt" "$OUT/Atelier Installer/"
chmod 755 "$OUT/Atelier Installer/"*.command
( cd "$OUT" && rm -f Atelier-Mac-Installer.zip && zip -qry Atelier-Mac-Installer.zip "Atelier Installer" )
echo "built $OUT/Atelier-Mac-Installer.zip ($(du -h "$OUT/Atelier-Mac-Installer.zip" | cut -f1)) — Atelier $VERSION, Electron $ELECTRON_VERSION"
