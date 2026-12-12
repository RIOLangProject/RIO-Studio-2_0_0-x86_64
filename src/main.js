'use strict';
/* RIO Studio - main process (Electron).
 * Frameless window (custom title bar drawn by the renderer), file system access,
 * native dialogs, rio / cc diagnostics and child processes. No GTK toolkit code. */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const cp = require('child_process');

const DEV = process.argv.includes('--dev') || !!process.env.RIO_STUDIO_DEV;
// Unprivileged installs of Electron have no SUID sandbox helper: run without it unless asked otherwise.
if (process.platform === 'linux' && !process.env.RIO_STUDIO_SANDBOX) {
  app.commandLine.appendSwitch('no-sandbox');
  app.commandLine.appendSwitch('disable-setuid-sandbox');
  app.commandLine.appendSwitch('disable-gpu-sandbox');
  app.commandLine.appendSwitch('disable-dev-shm-usage');      // use /tmp instead of /dev/shm (AppImage / restricted systems)
}
// Process / WM class name is "rio-studio" (shown by ps, top and the taskbar); the window title stays "RIO Studio".
app.setName('rio-studio');
process.title = 'rio-studio';
if (process.platform === 'linux') app.setDesktopName('rio-studio.desktop');
if (process.platform === 'linux' && process.env.RIO_STUDIO_NOGPU) app.disableHardwareAcceleration();
process.on('uncaughtException', (e) => { console.error('uncaught:', e && e.stack || e); });
process.on('unhandledRejection', (e) => { console.error('unhandled:', e && e.stack || e); });

const APP_DIR = path.join(__dirname, '..');
const ICON = path.join(APP_DIR, 'assets', 'rio-studio.png');   // taskbar / window icon
const STUDIO_DIR = path.join(os.homedir(), '.rio', 'studio');
const CFG_FILE = path.join(STUDIO_DIR, 'config.json');

/* ---------------------------------------------------------------- config */
const DEFAULTS = {
  rio: '', scheme: '', args: '', lang: 'auto', fontSize: 14, dark: true, autocheck: true,
  folder: '', files: [], width: 1320, height: 820, maximized: false,
  sidebar: true, panel: true, sideView: 'explorer',
};
let cfg = { ...DEFAULTS };

function loadIni(file) {              // migration from the GTK version (config.ini)
  const out = {};
  let txt;
  try { txt = fs.readFileSync(file, 'utf8'); } catch (_) { return null; }
  const kv = {};
  for (const line of txt.split('\n')) {
    const m = /^([A-Za-z_]+)=(.*)$/.exec(line.trim());
    if (m) kv[m[1]] = m[2];
  }
  if (kv.rio !== undefined) out.rio = kv.rio;
  if (kv.scheme !== undefined) out.scheme = '';          // GtkSourceView scheme ids do not exist here
  if (kv.args !== undefined) out.args = kv.args;
  if (kv.lang) out.lang = kv.lang;
  if (kv.font_size) out.fontSize = Math.max(8, Math.round(parseInt(kv.font_size, 10) * 4 / 3)) || 14;
  if (kv.dark) out.dark = kv.dark === 'true';
  if (kv.autocheck) out.autocheck = kv.autocheck === 'true';
  if (kv.folder) out.folder = kv.folder;
  if (kv.files) out.files = kv.files.split(';').filter(Boolean);
  if (kv.width) out.width = parseInt(kv.width, 10) || DEFAULTS.width;
  if (kv.height) out.height = parseInt(kv.height, 10) || DEFAULTS.height;
  return out;
}

function loadConfig() {
  try {
    cfg = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')) };
  } catch (_) {
    const ini = loadIni(path.join(STUDIO_DIR, 'config.ini'));
    cfg = { ...DEFAULTS, ...(ini || {}) };
  }
}
function saveConfig() {
  try {
    fs.mkdirSync(STUDIO_DIR, { recursive: true });
    fs.writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 2));
  } catch (_) { /* best effort */ }
}

/* ---------------------------------------------------------------- environment */
let rioBin = null;
let tmpDir = null;

function isExec(p) {
  try { fs.accessSync(p, fs.constants.X_OK); return fs.statSync(p).isFile(); } catch (_) { return false; }
}
function whichRio() {
  for (const d of (process.env.PATH || '').split(path.delimiter)) {
    if (d && isExec(path.join(d, 'rio'))) return path.join(d, 'rio');
  }
  return null;
}
function findRio() {
  const env = process.env.RIO_BIN;
  if (env && isExec(env)) return env;
  if (cfg.rio && isExec(cfg.rio)) return cfg.rio;
  const w = whichRio();
  if (w) return w;
  const cand = [path.join(os.homedir(), '.local', 'bin', 'rio'), '/usr/local/bin/rio', '/usr/bin/rio',
                '/opt/rio/rio', path.join(APP_DIR, 'rio')];
  return cand.find(isExec) || null;
}
function makeEnv(extra) {
  const env = { ...process.env, ...(extra || {}) };
  if (rioBin && rioBin.includes('/')) env.PATH = path.dirname(rioBin) + path.delimiter + (env.PATH || '');
  return env;
}
function rioLibDir() {
  const h = process.env.RIO_HOME;
  return h ? path.join(h, 'lib') : path.join(os.homedir(), '.rio', 'lib');
}
function capture(file, args, cwd) {
  return new Promise((resolve) => {
    cp.execFile(file, args, { cwd: cwd || undefined, env: makeEnv(), maxBuffer: 16 << 20 }, (err, so, se) => {
      resolve({ ok: !err, out: (so || '') + (se || '') });
    });
  });
}

/* ---------------------------------------------------------------- desktop integration */
// First launch on Linux: install the icon + a menu entry so the taskbar shows the RIO logo.
// Re-run silently if the executable moved (AppImage relocated) so the entry never goes stale.
function installDesktopEntry() {
  if (process.platform !== 'linux') return;
  try {
    const data = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
    const iconDir = path.join(data, 'icons', 'hicolor', '512x512', 'apps');
    const iconDst = path.join(iconDir, 'rio-studio.png');
    const appsDir = path.join(data, 'applications');
    const deskFile = path.join(appsDir, 'rio-studio.desktop');
    const exe = process.env.APPIMAGE || (app.isPackaged ? process.execPath : '');
    if (!exe) return;                                   // dev run (npm start): nothing to register
    const desk = ['[Desktop Entry]', 'Type=Application', 'Name=RIO Studio',
      'Comment=Development studio for the RIO language',
      `Exec="${exe}" --no-sandbox %F`, 'Icon=rio-studio', 'Terminal=false',
      'Categories=Development;IDE;', 'MimeType=text/x-rio;', 'StartupWMClass=rio-studio', ''].join('\n');
    let cur = ''; try { cur = fs.readFileSync(deskFile, 'utf8'); } catch (_) {}
    if (cur === desk && fs.existsSync(iconDst)) return;
    fs.mkdirSync(iconDir, { recursive: true }); fs.mkdirSync(appsDir, { recursive: true });
    fs.copyFileSync(ICON, iconDst);
    fs.writeFileSync(deskFile, desk);
    cp.execFile('gtk-update-icon-cache', ['-q', '-t', path.join(data, 'icons', 'hicolor')], () => {});
    cp.execFile('update-desktop-database', [appsDir], () => {});
  } catch (e) { console.error('desktop entry:', e && e.message); }
}

/* ---------------------------------------------------------------- window */
let win = null;
let forceClose = false;
let pendingOpen = [];
let rendererReady = false;

function send(ch, payload) { if (win && !win.isDestroyed()) win.webContents.send(ch, payload); }

function createWindow() {
  win = new BrowserWindow({
    width: cfg.width, height: cfg.height, minWidth: 720, minHeight: 440,
    frame: false,                         // <- no native/GTK title bar: the renderer draws its own
    backgroundColor: cfg.dark ? '#131417' : '#ffffff',
    icon: ICON, show: false, title: 'RIO Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: !!process.env.RIO_STUDIO_SANDBOX, spellcheck: false,
    },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  let shown = false;
  const reveal = () => { if (shown || !win || win.isDestroyed()) return; shown = true; if (cfg.maximized) win.maximize(); win.show(); };
  win.once('ready-to-show', reveal);
  setTimeout(reveal, 4000);             // safety net: never stay invisible if ready-to-show does not fire
  win.webContents.on('did-fail-load', (_e, code, desc, url) => console.error('load failed:', code, desc, url));
  win.webContents.on('render-process-gone', (_e, d) => console.error('renderer gone:', d.reason));
  win.webContents.on('console-message', (_e, level, msg, line, src) => { if (level >= 2) console.error('[renderer]', msg, src + ':' + line); });

  const state = () => send('win:state', { maximized: win.isMaximized(), fullscreen: win.isFullScreen() });
  win.on('maximize', state); win.on('unmaximize', state);
  win.on('enter-full-screen', state); win.on('leave-full-screen', state);
  win.on('focus', () => send('win:focus', true));
  win.on('blur', () => send('win:focus', false));

  win.on('close', (e) => {
    if (!forceClose) { e.preventDefault(); send('app:close-request'); return; }
    try {
      cfg.maximized = win.isMaximized();
      if (!cfg.maximized && !win.isFullScreen()) { const b = win.getBounds(); cfg.width = b.width; cfg.height = b.height; }
      saveConfig();
    } catch (_) {}
  });
  win.on('closed', () => { win = null; });

  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); } });
  win.webContents.on('before-input-event', (e, input) => {
    if (DEV && input.type === 'keyDown' && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')))
      win.webContents.toggleDevTools();
  });
}

function cliPaths(argv, cwd) {
  const args = argv.slice(app.isPackaged ? 1 : 2).filter((a) => !a.startsWith('-'));
  return args.map((a) => path.resolve(cwd || process.cwd(), a));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) { console.error('RIO Studio is already running (single instance): forwarding to it and exiting.'); app.quit(); }
else {
  app.on('second-instance', (_e, argv, cwd) => {
    const paths = cliPaths(argv, cwd);
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (paths.length) send('app:open-paths', paths); }
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    loadConfig();
    rioBin = findRio();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rio-studio-'));
    pendingOpen = cliPaths(process.argv, process.cwd());
    installDesktopEntry();
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    for (const p of procs.values()) killTree(p.child, 'SIGKILL');
    for (const c of checks.values()) { try { c.proc.kill('SIGKILL'); } catch (_) {} }
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  });
}

/* ---------------------------------------------------------------- window IPC */
ipcMain.on('win:minimize', () => win && win.minimize());
ipcMain.on('win:toggle-maximize', () => { if (!win) return; if (win.isMaximized()) win.unmaximize(); else win.maximize(); });
ipcMain.on('win:close', () => win && win.close());
ipcMain.on('win:force-close', () => { forceClose = true; if (win) win.close(); else app.quit(); });
ipcMain.on('win:fullscreen', () => win && win.setFullScreen(!win.isFullScreen()));
ipcMain.on('win:set-bg', (_e, c) => win && win.setBackgroundColor(c));
ipcMain.on('shell:open-external', (_e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });

ipcMain.handle('init', () => {
  rendererReady = true;
  const open = pendingOpen; pendingOpen = [];
  return {
    cfg, rio: rioBin, open, locale: app.getLocale(), home: os.homedir(),
    maximized: win ? win.isMaximized() : false, platform: process.platform,
    iconUrl: 'file://' + ICON, version: app.getVersion(), tmp: tmpDir,
  };
});

ipcMain.handle('cfg:set', (_e, patch) => {
  Object.assign(cfg, patch || {});
  saveConfig();
  if (patch && 'rio' in patch) rioBin = findRio();
  return { rio: rioBin };
});

/* ---------------------------------------------------------------- file system */
ipcMain.handle('fs:readdir', (_e, dir) => {
  try {
    const out = [];
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      if (d.name.startsWith('.')) continue;
      const p = path.join(dir, d.name);
      let isDir = d.isDirectory();
      if (!isDir && d.isSymbolicLink()) { try { isDir = fs.statSync(p).isDirectory(); } catch (_) {} }
      out.push({ name: d.name, path: p, dir: isDir });
    }
    out.sort((a, b) => (a.dir !== b.dir) ? (a.dir ? -1 : 1) : a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    return out;
  } catch (_) { return []; }
});

ipcMain.handle('fs:read', (_e, p) => {
  try {
    if (fs.statSync(p).size > 50 * 1024 * 1024) return { tooBig: true };
    const buf = fs.readFileSync(p);
    if (p.endsWith('.riox')) return { binary: true };
    try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(buf) }; } catch (_) {}
    // not UTF-8: accept legacy 8-bit text (Latin-1) as long as it looks like text (no NUL / few control bytes)
    const head = buf.subarray(0, 8192);
    let bad = 0;
    for (const b of head) { if (b === 0) { bad = head.length; break; } if (b < 9 || (b > 13 && b < 32)) bad++; }
    if (bad > head.length * 0.01) return { binary: true };
    return { text: buf.toString('latin1'), encoding: 'latin1' };
  } catch (err) { return { error: err.message }; }
});
ipcMain.handle('fs:write', (_e, p, text, encoding) => {
  try {
    if (encoding === 'latin1' && !/[^\u0000-\u00ff]/.test(text)) { fs.writeFileSync(p, Buffer.from(text, 'latin1')); return { ok: true, encoding: 'latin1' }; }
    fs.writeFileSync(p, text); return { ok: true, encoding: 'utf8' };
  } catch (err) { return { error: err.message }; }
});
ipcMain.handle('fs:create', (_e, p, isDir) => {
  try {
    if (fs.existsSync(p)) return { error: 'exists' };
    if (isDir) fs.mkdirSync(p, { recursive: true });
    else { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, ''); }
    return { ok: true };
  } catch (err) { return { error: err.message }; }
});
ipcMain.handle('fs:rename', (_e, a, b) => {
  try { if (fs.existsSync(b)) return { error: 'exists' }; fs.renameSync(a, b); return { ok: true }; }
  catch (err) { return { error: err.message }; }
});
ipcMain.handle('fs:delete', (_e, p) => {
  try { fs.rmSync(p, { recursive: true, force: true }); return { ok: true }; } catch (err) { return { error: err.message }; }
});
ipcMain.handle('fs:exists', (_e, p) => fs.existsSync(p));
ipcMain.handle('fs:isdir', (_e, p) => { try { return fs.statSync(p).isDirectory(); } catch (_) { return false; } });
ipcMain.handle('fs:realpath', (_e, p) => { try { return fs.realpathSync(p); } catch (_) { return p; } });
ipcMain.handle('fs:list-all', (_e, root) => {
  const out = [];
  const skip = new Set(['node_modules', '.git']);
  const walk = (dir) => {
    let ents;
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const d of ents) {
      if (out.length >= 8000) return;
      if (d.name.startsWith('.') || skip.has(d.name)) continue;
      const p = path.join(dir, d.name);
      if (d.isDirectory()) walk(p); else out.push(path.relative(root, p));
    }
  };
  if (root) walk(root);
  return out;
});

/* ---------------------------------------------------------------- dialogs */
ipcMain.handle('dlg:open', async (_e, o) => {
  o = o || {};
  const props = [o.folder ? 'openDirectory' : 'openFile'];
  if (o.multi) props.push('multiSelections');
  const r = await dialog.showOpenDialog(win, { title: o.title, defaultPath: o.defaultPath || undefined, filters: o.filters, properties: props });
  return r.canceled ? null : r.filePaths;
});
ipcMain.handle('dlg:save', async (_e, o) => {
  o = o || {};
  const r = await dialog.showSaveDialog(win, { title: o.title, defaultPath: o.defaultPath || undefined });
  return r.canceled ? null : r.filePath;
});

/* ---------------------------------------------------------------- rio */
ipcMain.handle('rio:info', async () => {
  let version = '';
  if (rioBin) { const r = await capture(rioBin, ['-v']); if (r.ok) version = r.out.split('\n')[0].trim(); }
  return { rio: rioBin, version };
});

ipcMain.handle('rio:libs', async () => {
  if (!rioBin) return [];
  const r = await capture(rioBin, ['-lib', 'list']);
  if (!r.ok) return [];
  const dir = rioLibDir();
  const libs = [];
  for (let t of r.out.split('\n')) {
    t = t.trim();
    if (!t || t.startsWith('no libraries') || t.startsWith('rio:')) continue;
    let size = null;
    try { size = fs.statSync(path.join(dir, t + '.riox')).size; } catch (_) {}
    libs.push({ name: t, size });
  }
  return libs;
});

ipcMain.handle('rio:header', async () => {              // rio.h for the C checks
  if (!rioBin) return false;
  const r = await capture(rioBin, ['--cheader']);
  if (r.ok) { try { fs.writeFileSync(path.join(tmpDir, 'rio.h'), r.out); return true; } catch (_) {} }
  return false;
});

/* ---------------------------------------------------------------- live diagnostics */
const checks = new Map();                                 // doc id -> { proc, gen }
const DIAG_RE = /^(.+?):(\d+):(?:(\d+):)? (fatal error|error|warning): (.*)$/gm;

function rmQuiet(f) { if (f) try { fs.unlinkSync(f); } catch (_) {} }

ipcMain.handle('check:cancel', (_e, id) => {
  const c = checks.get(id);
  if (c) { try { c.proc.kill('SIGKILL'); } catch (_) {} checks.delete(id); }
});

ipcMain.handle('check:run', (_e, o) => new Promise((resolve) => {
  const { id, gen, kind, text, filePath, untitledNo } = o;
  const prev = checks.get(id);
  if (prev) { try { prev.proc.kill('SIGKILL'); } catch (_) {} }
  const base = filePath ? path.basename(filePath) : `untitled-${untitledNo}.rio`;
  const dir = filePath ? path.dirname(filePath) : null;
  let tmpFile = null;
  if (kind === 'rio' && filePath) {         // imports are relative to the file: keep the copy next to it
    const f = path.join(dir, `.studio-check-${process.pid}-${base}`);
    try { fs.writeFileSync(f, text); tmpFile = f; } catch (_) {}
  }
  if (!tmpFile) {
    const sub = path.join(tmpDir, 'chk-' + id);
    fs.mkdirSync(sub, { recursive: true });
    tmpFile = path.join(sub, base);
    fs.writeFileSync(tmpFile, text);
  }
  let outFile = path.join(tmpDir, `out-${id}.bin`);
  let file, args;
  if (kind === 'rio') { file = rioBin; args = ['-b', tmpFile, '-o', outFile]; }
  else if (kind === 'asm') { outFile += '.riox'; file = rioBin; args = ['-b', '-lib', '-n', tmpFile, '-o', outFile]; }
  else {
    file = process.env.CC || 'cc'; outFile = null;
    args = ['-fsyntax-only', '-Wall', '-Wextra', '-Wno-unused-parameter', '-ffreestanding', '-fno-diagnostics-color', '-I', tmpDir];
    if (dir) args.push('-I', dir);
    args.push(tmpFile);
  }
  if (!file) { rmQuiet(tmpFile); return resolve({ cancelled: true }); }

  let finished = false;
  const done = (val) => {
    if (finished) return; finished = true;
    rmQuiet(tmpFile); rmQuiet(outFile);
    if (checks.get(id) && checks.get(id).gen === gen) checks.delete(id);
    resolve(val);
  };
  const proc = cp.execFile(file, args, { cwd: dir || undefined, env: makeEnv({ LC_ALL: 'C' }), maxBuffer: 8 << 20 }, (err, so, se) => {
    if (proc.killed || (err && err.killed) || (err && err.code === 'ENOENT')) return done({ cancelled: true });
    const outText = (so || '') + (se || '');
    const failed = !!err;
    const items = [];
    DIAG_RE.lastIndex = 0;
    let m;
    while ((m = DIAG_RE.exec(outText))) {
      const f = m[1];
      const self = f === tmpFile || (!f.includes('/') && path.basename(f) === base);
      const isErr = !m[4].startsWith('warning');
      items.push({
        self, line: parseInt(m[2], 10), col: m[3] ? parseInt(m[3], 10) : 0, sev: isErr ? 'error' : 'warning', msg: m[5],
        file: self ? base : path.basename(f),
        path: self ? filePath || null : (path.isAbsolute(f) || !dir ? f : path.join(dir, f)),
      });
    }
    if (!items.length && failed) {          // error without a position (missing library, ...)
      const first = outText.trim().split('\n')[0] || '';
      if (first) items.push({ self: true, line: 0, col: 0, sev: 'error', msg: first, file: base, path: filePath || null });
    }
    done({ items });
  });
  checks.set(id, { proc, gen });
}));

/* ---------------------------------------------------------------- child processes (terminal panel / library tools) */
const procs = new Map();                                  // id -> { child, channel, stops }
let procSeq = 0;

function killTree(child, sig) {
  if (!child || child.exitCode !== null) return;
  try { process.kill(-child.pid, sig); } catch (_) { try { child.kill(sig); } catch (_) {} }
}

ipcMain.handle('proc:start', (_e, { channel, cmd, cwd }) => {
  if (channel === 'term') for (const p of procs.values()) if (p.channel === 'term') killTree(p.child, 'SIGKILL');
  let dir = cwd;
  try { if (!dir || !fs.statSync(dir).isDirectory()) dir = os.homedir(); } catch (_) { dir = os.homedir(); }
  const id = ++procSeq;
  let child;
  try {
    child = cp.spawn('/bin/sh', ['-c', cmd], { cwd: dir, env: makeEnv({ TERM: 'dumb' }), detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (err) { return { error: err.message }; }
  const rec = { child, channel, stops: 0 };
  procs.set(id, rec);
  const onData = (stream) => (d) => send('proc:data', { id, channel, stream, text: d.toString('utf8') });
  child.stdout.on('data', onData('out'));
  child.stderr.on('data', onData('err'));
  child.stdin.on('error', () => {});
  child.on('error', (err) => { send('proc:data', { id, channel, stream: 'err', text: err.message + '\n' }); });
  child.on('close', (code, signal) => { procs.delete(id); send('proc:exit', { id, channel, code, signal }); });
  return { id };
});
ipcMain.on('proc:stdin', (_e, id, text) => { const p = procs.get(id); if (p && p.child.stdin.writable) p.child.stdin.write(text); });
ipcMain.on('proc:eof', (_e, id) => { const p = procs.get(id); if (p) try { p.child.stdin.end(); } catch (_) {} });
ipcMain.on('proc:kill', (_e, id) => {                      // first call = Ctrl+C, repeated = SIGKILL
  const p = procs.get(id);
  if (!p) return;
  killTree(p.child, p.stops++ === 0 ? 'SIGINT' : 'SIGKILL');
});
