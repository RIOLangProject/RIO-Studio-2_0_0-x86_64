# RIO Studio 2.0

IDE for the RIO language. Rewritten on **Electron + Monaco**: no GTK, and a fully custom frameless window
(title bar with menus, search/command box, layout toggles and window buttons drawn by the app itself).

    ./build.sh            # npm install + creates the ./rio-studio launcher
    ./build.sh --install  # same + installs in ~/.local (menu entry, `rio-studio` command)
    ./rio-studio [folder|files...]

    ./build-appimage.sh   # self-contained AppImage in dist/ (Electron, Monaco and all modules bundled)

The AppImage runs on any x86_64 Linux without installing Node.js, npm or any library (only the `rio` compiler is
external, see below). Node.js >= 18 and internet are needed only to *build* it. Without FUSE:
`./RIO-Studio-*.AppImage --appimage-extract-and-run`.

Needs Node.js >= 18 (to build / run from sources). The `rio` executable is found through `$RIO_BIN`, Settings, `$PATH`, `~/.local/bin`, `/usr/local/bin`.

| Feature | How |
|---|---|
| Live errors | the real compiler (`rio -b`) checks the file 0.6 s after you stop typing; C libraries are checked with `cc -fsyntax-only` + the real `rio.h` (F8 = check now). Squiggles, gutter icons, hover text, Problems panel |
| Run / Debug / Build | F5 / F6 / F7 in the Terminal panel; the input line sends text to the program (Ctrl+D = end of input), Shift+F5 / Ctrl+C = stop; click on `file.rio:6:7` opens the line. When nothing runs, the input line runs shell commands (`cd`, `clear` supported) |
| Libraries | sidebar tab: list (`rio -lib list`), install, remove, build `.c/.asm/.rio` + install, insert `import` (double-click), generate `rio.h` |
| Editor | Monaco: tabs (drag to reorder), minimap, find/replace (Ctrl+F / Ctrl+H), go to line (Ctrl+G), comment (Ctrl+/), completion, bracket colours, zoom (Ctrl +/-/0) |
| Quick open | Ctrl+P = go to file, Ctrl+Shift+P (or `>` in the box) = commands |
| Explorer | right click: new file/folder, rename, delete |
| UI | English / French (automatic), dark / light, colour schemes: Settings (Ctrl+,) |

Notes
- The terminal is an output panel with an input line (pipes), not a full terminal emulator: programs that need a real TTY (curses, cursor movement) will not render like in a terminal.
- File open/save dialogs are the system ones (Electron uses the desktop file chooser).
- Chromium's SUID sandbox helper is not installed for npm-installed Electron, so the app starts with `--no-sandbox` (set `RIO_STUDIO_SANDBOX=1` and run Electron yourself to keep it). The window only loads local files.
- Settings are in `~/.rio/studio/config.json` (the old `config.ini` is imported on first start).
- `RIO_STUDIO_DEV=1` enables F12 / Ctrl+Shift+I (developer tools).

Files: `src/main.js` (window, files, rio, processes), `src/preload.js` (bridge), `src/renderer/` (UI: `renderer.js`, `style.css`, `rio-lang.js` = RIO syntax, `i18n.js` = French).
