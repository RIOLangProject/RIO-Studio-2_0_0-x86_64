#!/bin/sh
# Builds a self-contained AppImage: Electron/Chromium runtime, Monaco and every Node module are inside.
# The target machine needs nothing installed (no Node.js, no npm, no libraries).
#   ./build-appimage.sh      ->  dist/RIO-Studio-<version>-<arch>.AppImage
# Building needs (on the build machine only): Node.js >= 18, npm, internet access.
set -e
cd "$(dirname "$0")"
command -v npm >/dev/null 2>&1 || { echo "npm not found: install Node.js (https://nodejs.org)"; exit 1; }
npm install --no-audit --no-fund
npx electron-builder --linux AppImage
echo
ls -lh dist/*.AppImage
echo "run it with:  chmod +x dist/*.AppImage && ./dist/RIO-Studio-*.AppImage"
echo "(no FUSE on the machine? use:  ./dist/RIO-Studio-*.AppImage --appimage-extract-and-run)"
