'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
const send = (ch) => (...a) => ipcRenderer.send(ch, ...a);
const EVENTS = new Set(['win:state', 'win:focus', 'app:close-request', 'app:open-paths', 'proc:data', 'proc:exit']);

contextBridge.exposeInMainWorld('rio', {
  init: invoke('init'),
  setConfig: invoke('cfg:set'),
  win: {
    minimize: send('win:minimize'), toggleMaximize: send('win:toggle-maximize'), close: send('win:close'),
    forceClose: send('win:force-close'), fullscreen: send('win:fullscreen'), setBackground: send('win:set-bg'),
  },
  openExternal: send('shell:open-external'),
  fs: {
    readdir: invoke('fs:readdir'), read: invoke('fs:read'), write: invoke('fs:write'), create: invoke('fs:create'),
    rename: invoke('fs:rename'), remove: invoke('fs:delete'), exists: invoke('fs:exists'), isDir: invoke('fs:isdir'),
    realpath: invoke('fs:realpath'), listAll: invoke('fs:list-all'),
  },
  dialog: { open: invoke('dlg:open'), save: invoke('dlg:save') },
  tool: { info: invoke('rio:info'), libs: invoke('rio:libs'), header: invoke('rio:header') },
  check: { run: invoke('check:run'), cancel: invoke('check:cancel') },
  proc: { start: invoke('proc:start'), stdin: send('proc:stdin'), eof: send('proc:eof'), kill: send('proc:kill') },
  on(channel, cb) {
    if (!EVENTS.has(channel)) return () => {};
    const h = (_e, p) => cb(p);
    ipcRenderer.on(channel, h);
    return () => ipcRenderer.removeListener(channel, h);
  },
});
