#!/bin/sh
# RIO Studio 2.0 (Electron): setup script
#   ./build.sh            installs the dependencies (npm) and creates ./rio-studio (launcher)
#   ./build.sh --install  same, then installs into ~/.local (menu entry + `rio-studio` command)
# needs: Node.js >= 18 and npm.   (no GTK / GtkSourceView / VTE needed any more)
set -e
cd "$(dirname "$0")"
command -v npm >/dev/null 2>&1 || { echo "npm not found: install Node.js (https://nodejs.org)"; exit 1; }
[ -d node_modules/electron ] && [ -d node_modules/monaco-editor ] || npm install --no-audit --no-fund

cat > rio-studio <<'LAUNCH'
#!/bin/sh
D="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
# run Electron through a link named "rio-studio" so the process shows up as "rio-studio" (ps, top, taskbar)
mkdir -p "$D/.bin" && ln -sf "$D/node_modules/electron/dist/electron" "$D/.bin/rio-studio"
exec "$D/.bin/rio-studio" "$D" --no-sandbox "$@"
LAUNCH
chmod +x rio-studio
echo "built: ./rio-studio"

if [ "$1" = "--install" ]; then
    DEST="$HOME/.local/share/rio-studio"
    mkdir -p "$DEST" "$HOME/.local/bin" "$HOME/.local/share/applications" "$HOME/.local/share/icons/hicolor/512x512/apps"
    rm -rf "$DEST/src" "$DEST/assets" "$DEST/.bin"
    cp assets/rio-studio.png "$HOME/.local/share/icons/hicolor/512x512/apps/rio-studio.png"
    cp -r src assets package.json node_modules rio-studio "$DEST/"
    ln -sf "$DEST/rio-studio" "$HOME/.local/bin/rio-studio"
    cat > "$HOME/.local/share/applications/rio-studio.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=RIO Studio
Comment=Development studio for the RIO language
Exec=$DEST/rio-studio %F
Icon=rio-studio
Terminal=false
Categories=Development;IDE;
MimeType=text/x-rio;
StartupWMClass=rio-studio
DESK
    gtk-update-icon-cache -q -t "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
    update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
    echo "installed: rio-studio (command + menu entry)"
fi
