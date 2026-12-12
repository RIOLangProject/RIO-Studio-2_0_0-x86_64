/* RIO Studio - renderer: custom title bar, Monaco editor, explorer, libraries, panels. */
(() => {
'use strict';

/* ======================================================================== helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
function h(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'html') n.innerHTML = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(c));
  return n;
}
const basename = (p) => p.replace(/\/+$/, '').split('/').pop();
const dirname = (p) => { const i = p.replace(/\/+$/, '').lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); };
const joinPath = (a, b) => (a.endsWith('/') ? a : a + '/') + b;
const isAbs = (p) => p.startsWith('/');
const shq = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
const stripExt = (b) => { const i = b.lastIndexOf('.'); return i > 0 ? b.slice(0, i) : b; };
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ======================================================================== i18n */
let LANG = 'en';
function t(s, ...args) {
  let r = LANG === 'fr' && window.FR && window.FR[s] !== undefined ? window.FR[s] : s.split('|')[0];
  let i = 0;
  if (args.length) r = r.replace(/%[sdu]/g, () => String(args[i++]));
  return r;
}
function resolveLang(cfgLang, locale) {
  if (cfgLang === 'fr' || cfgLang === 'en') return cfgLang;
  return /^fr/i.test(locale || navigator.language || '') ? 'fr' : 'en';
}

/* ======================================================================== icons */
const ICONS = {
  search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/>',
  sidebar: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M6 3v10"/>',
  panel: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 9h12"/>',
  minimize: '<path d="M2 8h12"/>', maximize: '<rect x="3" y="3" width="10" height="10"/>',
  restore: '<rect x="3" y="5" width="8" height="8"/><path d="M5 5V3h8v8h-2"/>', close: '<path d="m3 3 10 10M13 3 3 13"/>',
  files: '<path d="M9 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V6z"/><path d="M9 2v4h4"/>',
  package: '<path d="M8 1.8 13.5 4.6v6.8L8 14.2 2.5 11.4V4.6z"/><path d="M2.5 4.6 8 7.4l5.500-2.800M8 7.400v6.800"/>',
  gear: '<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.400 3.400l1.300 1.300M11.300 11.300l1.300 1.300M12.600 3.400l-1.300 1.300M4.700 11.300l-1.300 1.300"/>',
  newfile: '<path d="M9 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V6z"/><path d="M9 2v4h4M8 8.500v3M6.500 10h3"/>',
  newfolder: '<path d="M2 4.500A1.500 1.500 0 0 1 3.500 3H6l1.500 1.500h5A1.500 1.500 0 0 1 14 6v6a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 2 12z"/><path d="M8 7.500v3M6.500 9h3"/>',
  refresh: '<path d="M13 8a5 5 0 1 1-1.500-3.500M13 2.500v2.500h-2.500"/>',
  folderopen: '<path d="M2 12.500V4.500A1.500 1.500 0 0 1 3.500 3H6l1.500 1.500h5A1.500 1.500 0 0 1 14 6v1.500"/><path d="M2 12.500 3.800 8h10.700l-2 4.500a1 1 0 0 1-1 .5H3"/>',
  add: '<path d="M8 3v10M3 8h10"/>', remove: '<path d="M3 8h10"/>',
  play: '<path d="M4.500 2.800v10.400L13 8z" fill="currentColor"/>',
  bug: '<path d="M8 5.500c-2 0-3 1.200-3 3V10c0 1.700 1.300 3 3 3s3-1.300 3-3V8.500c0-1.800-1-3-3-3zM8 5.500V13M5 8.500H2.500M11 8.500h2.500M5.200 11 3 12.500M10.800 11l2.200 1.500M6 5.500 5 3.500M10 5.500l1-2"/>',
  build: '<path d="M10.500 2.500a3.500 3.500 0 0 0-3.300 4.700L2.800 11.600a1.300 1.300 0 0 0 1.800 1.800l4.400-4.400a3.500 3.500 0 0 0 4.700-3.300l-2 2-1.800-.4-.4-1.800z"/>',
  stop: '<rect x="3.500" y="3.500" width="9" height="9" rx="1" fill="currentColor"/>',
  check: '<path d="m3 8.500 3.200 3.200L13 4.800"/>',
  clear: '<circle cx="8" cy="8" r="5.500"/><path d="m5.500 10.500 5-5"/>',
  chevR: '<path d="m6 3.500 4.500 4.500L6 12.500"/>', chevD: '<path d="m3.500 6 4.500 4.500L12.500 6"/>',
  folder: '<path d="M2 4.500A1.500 1.500 0 0 1 3.500 3H6l1.500 1.500h5A1.500 1.500 0 0 1 14 6v6a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 2 12z" fill="#c09553" stroke="none"/>',
  folderO: '<path d="M2 4.500A1.500 1.500 0 0 1 3.500 3H6l1.500 1.500h5A1.500 1.500 0 0 1 14 6v1H4.500L2 12.500z" fill="#c09553" stroke="none"/><path d="M4 8h10.500l-2 4.500H2z" fill="#d9ab68" stroke="none"/>',
  file: '<path d="M9 2H4.500A1.500 1.500 0 0 0 3 3.500v9A1.500 1.500 0 0 0 4.500 14h7a1.500 1.500 0 0 0 1.500-1.500V6z"/><path d="M9 2v4h4"/>',
  fileC: '<path d="M9 2H4.500A1.500 1.500 0 0 0 3 3.500v9A1.500 1.500 0 0 0 4.500 14h7a1.500 1.500 0 0 0 1.500-1.500V6z" stroke="#5aa0e6"/><path d="M9 2v4h4" stroke="#5aa0e6"/>',
  fileAsm: '<path d="M9 2H4.500A1.500 1.500 0 0 0 3 3.500v9A1.500 1.500 0 0 0 4.500 14h7a1.500 1.500 0 0 0 1.500-1.500V6z" stroke="#e5a04b"/><path d="M9 2v4h4" stroke="#e5a04b"/>',
  pkg: '<path d="M8 1.800 13.500 4.600v6.800L8 14.200 2.500 11.400V4.600z" stroke="#b58cf0"/>',
  image: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><circle cx="5.5" cy="6.5" r="1"/><path d="m2.5 12 3.5-3.5 2.5 2.5 2-2 3 3"/>',
  err: '<circle cx="8" cy="8" r="6"/><path d="m5.800 5.800 4.400 4.400M10.200 5.800l-4.400 4.400"/>',
  warn: '<path d="M8 2.500 14.200 13H1.800z"/><path d="M8 6.500v3.200M8 11.300v.2"/>',
};
/* Filled / outline icons drawn on their own grid (vb). `f` = filled by currentColor. */
const P = (d) => `<path fill="currentColor" d="${d}"/>`;
Object.assign(ICONS, {
  minimize: { vb: '0 0 36 36', d: P('M27 27H9a1 1 0 0 1 0-2h18a1 1 0 0 1 0 2') },
  maximize: { vb: '0 0 36 36', d: P('M27.89 9h-20a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V11a2 2 0 0 0-2-2m-20 16V11h20v14Z') },
  restore: { vb: '0 0 36 36', d: P('M28 8H14a2 2 0 0 0-2 2v2h2v-2h14v10h-2v2h2a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2') + P('M22 14H8a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V16a2 2 0 0 0-2-2M8 26V16h14v10Z') },
  close: { vb: '0 0 36 36', d: P('m19.41 18l7.29-7.29a1 1 0 0 0-1.41-1.41L18 16.59l-7.29-7.3A1 1 0 0 0 9.3 10.7l7.29 7.3l-7.3 7.29a1 1 0 1 0 1.41 1.41l7.3-7.29l7.29 7.29a1 1 0 0 0 1.41-1.41Z') },
  play: { vb: '0 0 12 12', d: P('M3.5 10.5C2.67 10.5 2 9.83 2 9V3c0-.83.67-1.5 1.5-1.5c.26 0 .52.07.74.2l5.63 3.22c.39.22.63.64.63 1.09s-.24.86-.63 1.09l-5.63 3.22c-.23.13-.48.2-.74.2zm0-8c-.28 0-.5.22-.5.5v6c0 .36.43.61.75.43l5.62-3.22c.06-.04.13-.11.13-.22s-.07-.18-.13-.22L3.75 2.56a.54.54 0 0 0-.25-.06') },
  bug: { vb: '0 0 24 24', d: P('M21.75 12H19.5V9c0-.555-.153-1.075-.417-1.522L20.78 5.78a.75.75 0 0 0-1.061-1.06l-1.697 1.696A3 3 0 0 0 16.5 6c0-2.481-2.019-4.5-4.5-4.5A4.505 4.505 0 0 0 7.5 6c-.555 0-1.075.153-1.522.417L4.28 4.721a.75.75 0 0 0-1.06 1.06l1.696 1.697A3 3 0 0 0 4.5 9v3H2.25a.75.75 0 0 0 0 1.5H4.5c0 1.799.636 3.45 1.695 4.744l-2.601 2.602a.75.75 0 0 0 1.062 1.06l2.601-2.601A7.47 7.47 0 0 0 12.002 21c1.798 0 3.45-.636 4.744-1.695l2.601 2.601a.753.753 0 0 0 1.062 0a.75.75 0 0 0 0-1.06l-2.601-2.602a7.47 7.47 0 0 0 1.695-4.744h2.25a.75.75 0 0 0 0-1.5zM12 3c1.655 0 3 1.346 3 3H9c0-1.654 1.345-3 3-3m6 10.5c0 3.309-2.691 6-6 6s-6-2.691-6-6V9a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 9zm-3.219-2.469l-1.719 1.719l1.719 1.719a.75.75 0 0 1-1.062 1.06L12 13.81l-1.719 1.72a.753.753 0 0 1-1.062 0a.75.75 0 0 1 0-1.061l1.719-1.719l-1.719-1.719a.75.75 0 0 1 1.06-1.06L12 11.69l1.718-1.72a.75.75 0 0 1 1.061 1.061z') },
  build: { vb: '0 0 512 512', d: '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="32" d="M393.87 190a32.1 32.1 0 0 1-45.25 0l-26.57-26.57a32.09 32.09 0 0 1 0-45.26L382.19 58a1 1 0 0 0-.3-1.64c-38.82-16.64-89.15-8.16-121.11 23.57c-30.58 30.35-32.32 76-21.12 115.84a31.93 31.93 0 0 1-9.06 32.08L64 380a48.17 48.17 0 1 0 68 68l153.86-167a31.93 31.93 0 0 1 31.6-9.13c39.54 10.59 84.54 8.6 114.72-21.19c32.49-32 39.5-88.56 23.75-120.93a1 1 0 0 0-1.6-.26Z"/><circle cx="96" cy="416" r="16" fill="currentColor"/>' },
  stop: { vb: '0 0 24 24', d: P('M6 16V8q0-.825.588-1.412T8 6h8q.825 0 1.413.588T18 8v8q0 .825-.587 1.413T16 18H8q-.825 0-1.412-.587T6 16') },
  /* sidebar toggle: Fluent panel-left (regular = hidden, filled = shown) */
  sidebar: { vb: '0 0 16 16', d: '<path fill="currentColor" d="M2 5.5A2.5 2.5 0 0 1 4.5 3h7A2.5 2.5 0 0 1 14 5.5v5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 2 10.5zM7 4v8h4.5a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 11.5 4zM6 4H4.5A1.5 1.5 0 0 0 3 5.5v5A1.5 1.5 0 0 0 4.5 12H6z"/>' },
  sidebarOn: { vb: '0 0 16 16', d: '<path fill="currentColor" d="M4.5 3A2.5 2.5 0 0 0 2 5.5v5A2.5 2.5 0 0 0 4.5 13h7a2.5 2.5 0 0 0 2.5-2.5v-5A2.5 2.5 0 0 0 11.5 3zM7 4h4.5A1.5 1.5 0 0 1 13 5.5v5a1.5 1.5 0 0 1-1.5 1.5H7z"/>' },
  /* bottom-panel toggle: panel-left (Fluent) redrawn with the panel at the bottom */
  panel: { vb: '0 0 16 16', d: '<path fill="currentColor" fill-rule="evenodd" d="M4.5 3h7A2.5 2.5 0 0 1 14 5.5v5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 2 10.5v-5A2.5 2.5 0 0 1 4.5 3m0 1A1.5 1.5 0 0 0 3 5.5V8h10V5.5A1.5 1.5 0 0 0 11.5 4zM13 9H3v1.5A1.5 1.5 0 0 0 4.5 12h7a1.5 1.5 0 0 0 1.5-1.5z"/>' },
  panelOn: { vb: '0 0 16 16', d: '<path fill="currentColor" fill-rule="evenodd" d="M4.5 3A2.5 2.5 0 0 0 2 5.5v5A2.5 2.5 0 0 0 4.5 13h7a2.5 2.5 0 0 0 2.5-2.5v-5A2.5 2.5 0 0 0 11.5 3zm0 1h7A1.5 1.5 0 0 1 13 5.5V8H3V5.5A1.5 1.5 0 0 1 4.5 4"/>' },
  check: { vb: '0 0 24 24', d: P('m9.55 15.15l8.475-8.475q.3-.3.7-.3t.7.3t.3.713t-.3.712l-9.175 9.2q-.3.3-.7.3t-.7-.3L4.55 13q-.3-.3-.288-.712t.313-.713t.713-.3t.712.3z') },
});
function svg(name, cls) {
  const ic = ICONS[name];
  if (ic && typeof ic === 'object') return `<svg class="i f ${cls || ''}" viewBox="${ic.vb}" aria-hidden="true">${ic.d}</svg>`;
  return `<svg class="i ${cls || ''}" viewBox="0 0 16 16" aria-hidden="true">${ic || ''}</svg>`;
}
function applyIcons(root) {
  for (const n of $$('[data-ico]', root)) { if (!n.dataset.icoDone) { n.innerHTML = svg(n.dataset.ico); n.dataset.icoDone = '1'; } }
}

/* ======================================================================== state */
const S = {
  cfg: null, rio: null, rioVersion: '', root: null, home: '/', iconUrl: '',
  docs: [], cur: null, nextId: 1, untitled: 0,
  problems: [], libs: [], selLib: null,
  expanded: new Set(), selPath: null,
  monaco: null, editor: null, modalOpen: false, lastSay: '',
};
let monaco, editor;

function say(msg) { S.lastSay = msg; $('#st-left').textContent = msg; }
const IMAGE_RE = /\.(png|jpe?g|gif|webp|bmp|ico|avif|svg)$/i;
function fileUrl(p) { return 'file://' + encodeURI(p).replace(/#/g, '%23').replace(/\?/g, '%3F'); }
function kindForPath(p) {
  if (!p) return 'rio';
  if (IMAGE_RE.test(p)) return 'image';
  if (p.endsWith('.rio')) return 'rio';
  if (p.endsWith('.c') || p.endsWith('.h')) return 'c';
  if (p.endsWith('.asm')) return 'asm';
  return 'text';
}
function langIdFor(kind, path) {
  if (kind === 'rio') return 'rio';
  if (kind === 'c') return 'c';
  if (kind === 'asm') return 'nasm';
  if (path) {
    const ext = '.' + (path.split('.').pop() || '').toLowerCase();
    const l = monaco.languages.getLanguages().find((x) => (x.extensions || []).includes(ext));
    if (l) return l.id;
  }
  return 'plaintext';
}
function fileIconHtml(name) {
  if (name.endsWith('.rio')) return `<img src="${S.iconUrl}" alt="">`;
  if (name.endsWith('.riox')) return svg('pkg');
  if (/\.(c|h)$/.test(name)) return svg('fileC');
  if (name.endsWith('.asm')) return svg('fileAsm');
  if (IMAGE_RE.test(name)) return svg('image');
  return svg('file');
}

/* ======================================================================== modal dialogs */
function modal(build, buttons, opts = {}) {
  return new Promise((resolve) => {
    const ov = $('#overlay');
    const box = h('div', { class: 'dlg', role: 'dialog' });
    if (opts.width) box.style.width = opts.width;
    const prevFocus = document.activeElement;
    let done = false;
    const close = (v) => {
      if (done) return; done = true;
      ov.classList.remove('show'); ov.replaceChildren(); S.modalOpen = false;
      if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (_) {}
      resolve(v);
    };
    const ctx = { close, box };
    build(box, ctx);
    const bar = h('div', { class: 'btns' });
    for (const b of buttons) {
      bar.append(h('button', { class: 'btn' + (b.primary ? ' primary' : ''), text: b.label, onclick: () => {
        if (b.validate && b.validate() === false) return;
        close(typeof b.value === 'function' ? b.value() : b.value);
      } }));
    }
    box.append(bar);
    const cancelBtn = buttons.find((b) => b.cancel);
    ov.replaceChildren(box);
    ov.classList.add('show'); S.modalOpen = true;
    ov.onmousedown = (e) => { if (e.target === ov && cancelBtn) close(cancelBtn.value); };
    box.onkeydown = (e) => {
      if (e.key === 'Escape' && cancelBtn) { e.stopPropagation(); close(cancelBtn.value); }
      else if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !opts.noEnter) {
        const p = buttons.find((b) => b.primary); if (p) { e.preventDefault(); p.validate && p.validate() === false ? 0 : close(typeof p.value === 'function' ? p.value() : p.value); }
      }
    };
    const f = $('input,select', box) || $('.btn.primary', box);
    if (f) { f.focus(); if (f.select) try { f.select(); } catch (_) {} }
  });
}
const msgBox = (text, title) => modal((b) => { b.append(h('h2', { text: title || 'RIO Studio' }), h('div', { class: 'msg', text })); },
  [{ label: t('OK'), value: true, primary: true, cancel: true }]);
const confirmBox = (text) => modal((b) => { b.append(h('div', { class: 'msg', text })); },
  [{ label: t('Cancel'), value: false, cancel: true }, { label: t('Yes'), value: true, primary: true }]);
function promptText(title, label, def) {
  let inp;
  return modal((b) => {
    inp = h('input', { type: 'text', value: def || '' });
    b.append(h('h2', { text: title }), h('label', { text: label }), inp);
  }, [{ label: t('Cancel'), value: null, cancel: true }, { label: t('OK'), value: () => inp.value.trim() || null, primary: true }]);
}

/* ======================================================================== context / drop-down menus */
let openMenuEl = null, menuCleanup = null;
function closeMenu() {
  if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; }
  if (menuCleanup) { menuCleanup(); menuCleanup = null; }
  $$('#menubar button.open').forEach((b) => b.classList.remove('open'));
}
function showMenu(items, x, y, onHoverOther) {
  closeMenu();
  const m = h('div', { class: 'menu' });
  for (const it of items) {
    if (it === '-') { m.append(h('div', { class: 'msep' })); continue; }
    const row = h('div', { class: 'mi' + (it.disabled ? ' disabled' : '') + (it.checked ? ' checked' : '') },
      h('span', { class: 'lbl', text: it.label }), it.accel ? h('span', { class: 'acc', text: it.accel }) : null);
    row.addEventListener('click', (e) => { e.stopPropagation(); if (it.disabled) return; closeMenu(); it.run && it.run(); });
    m.append(row);
  }
  $('#menu-layer').append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(2, Math.min(x, innerWidth - r.width - 4)) + 'px';
  m.style.top = Math.max(2, Math.min(y, innerHeight - r.height - 4)) + 'px';
  openMenuEl = m;
  const away = (e) => { if (!m.contains(e.target) && !(e.target.closest && e.target.closest('#menubar'))) closeMenu(); };
  const key = (e) => { if (e.key === 'Escape') closeMenu(); };
  setTimeout(() => { document.addEventListener('mousedown', away, true); document.addEventListener('keydown', key, true); }, 0);
  menuCleanup = () => { document.removeEventListener('mousedown', away, true); document.removeEventListener('keydown', key, true); };
  return m;
}

/* ======================================================================== documents */
const isDirty = (d) => d.model.getAlternativeVersionId() !== d.savedAlt;
const docTitle = (d) => (d.path ? basename(d.path) : `Untitled-${d.untitledNo}`);
const docKey = (d) => d.path || `untitled:${d.untitledNo}`;

function updateWindowTitle() {
  const d = S.cur;
  const r = S.root ? basename(S.root) : null;
  document.title = d ? `${isDirty(d) ? '● ' : ''}${docTitle(d)}${r ? ' - ' + r : ''} - RIO Studio` : 'RIO Studio';
  $('#cmd-text').textContent = r || 'RIO Studio';
  $('#cmdcenter').title = d ? (d.path || docTitle(d)) : '';
}

function createDoc(path, text, kindOverride) {
  const d = { id: S.nextId++, path: path || null, untitledNo: 0, kind: kindOverride || kindForPath(path),
    viewState: null, err: 0, warn: 0, gen: 0, timer: 0, closed: false, decos: [] };
  if (!path) d.untitledNo = ++S.untitled;
  d.model = monaco.editor.createModel(text || '', langIdFor(d.kind, path));
  d.model.updateOptions({ tabSize: 2, indentSize: 2, insertSpaces: true });
  d.savedAlt = d.model.getAlternativeVersionId();
  d.model.onDidChangeContent(() => { renderTabs(); updateWindowTitle(); scheduleCheck(d); clearStaleDecos(d); });
  S.docs.push(d);
  activate(d);
  scheduleCheck(d);
  return d;
}

function setDocPath(d, p) {
  d.path = p; d.kind = kindForPath(p) === 'image' ? 'text' : kindForPath(p);
  monaco.editor.setModelLanguage(d.model, langIdFor(d.kind, p));
}

function activate(d) {
  if (S.cur && S.cur !== d && !S.cur.closed) S.cur.viewState = editor.saveViewState();
  S.cur = d;
  $('#welcome').hidden = !!d; $('#editor').style.visibility = d && d.kind !== 'image' ? 'visible' : 'hidden';
  showViewer(d && d.kind === 'image' ? d : null);
  if (d) {
    editor.setModel(d.model);
    if (d.viewState) editor.restoreViewState(d.viewState);
    if (d.kind !== 'image') editor.focus();
  } else editor.setModel(null);
  renderTabs(); updateStatus(); updateWindowTitle();
  if (d) { const tab = $('.tab.active'); if (tab) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}

/* ---------- image viewer ---------- */
function showViewer(d) {
  const v = $('#viewer');
  v.hidden = !d;
  if (!d) { $('#viewer-img').removeAttribute('src'); return; }
  const img = $('#viewer-img');
  v.classList.remove('actual');
  const isSvg = /\.svg$/i.test(d.path || '');
  $('#viewer-text').hidden = !isSvg;
  $('#viewer-text').textContent = t('Edit as text');
  $('#viewer-zoom').textContent = t('Actual size');
  $('#viewer-info').textContent = '';
  img.onload = () => { $('#viewer-info').textContent = `${basename(d.path)}  -  ${img.naturalWidth} x ${img.naturalHeight}`; };
  img.onerror = () => { $('#viewer-info').textContent = t('Cannot display this image:\n%s', d.path).replace('\n', ' '); };
  img.src = fileUrl(d.path) + '?v=' + Date.now();
}
function toggleViewerZoom() {
  const v = $('#viewer'); v.classList.toggle('actual');
  $('#viewer-zoom').textContent = v.classList.contains('actual') ? t('Fit') : t('Actual size');
}
async function viewerEditAsText() {
  const d = S.cur; if (!d || d.kind !== 'image') return;
  const p = d.path; await closeDoc(d, true); await openFile(p, true);
}

function docByPath(p) { return S.docs.find((d) => d.path === p); }

async function openFile(p0, asText) {
  const p = await rio.fs.realpath(p0);
  const ex = docByPath(p);
  if (ex) { activate(ex); return ex; }
  if (IMAGE_RE.test(p) && !asText) return createDoc(p, '', 'image');
  const r = await rio.fs.read(p);
  if (r.error) { await msgBox(`${p}\n${r.error}`); return null; }
  if (r.tooBig) { await msgBox(t('This file is too large to open (over 50 MB):\n%s', p)); return null; }
  if (r.binary) { await msgBox(t('This file is binary (or not UTF-8) and cannot be edited:\n%s', p)); return null; }
  const d = createDoc(p, r.text, asText ? 'text' : undefined);
  d.encoding = r.encoding || null;
  return d;
}

function gotoPos(d, line, col) {
  activate(d);
  const ln = Math.max(1, Math.min(line || 1, d.model.getLineCount()));
  const pos = { lineNumber: ln, column: Math.max(1, col || 1) };
  editor.setPosition(pos); editor.revealPositionInCenter(pos); editor.focus();
}
async function gotoFileLine(p, line, col) { const d = await openFile(p); if (d) gotoPos(d, line, col); }

/* ---------- tabs ---------- */
let dragTab = null;
function renderTabs() {
  const box = $('#tabs');
  box.replaceChildren();
  for (const d of S.docs) {
    const dirty = isDirty(d);
    const tab = h('div', { class: 'tab' + (d === S.cur ? ' active' : ''), draggable: 'true', title: d.path || docTitle(d) },
      h('span', { class: 'tfi', html: fileIconHtml(docTitle(d)) }),
      h('span', { class: 'tname', text: docTitle(d) }),
      d.err ? h('span', { class: 'terr', text: '✗' }) : null,
      h('span', { class: 'tclose idle' + (dirty ? ' dirty' : ''), onclick: (e) => { e.stopPropagation(); closeDoc(d); } },
        h('span', { class: 'dot', style: dirty ? '' : 'display:none' }), h('span', { html: svg('close') })));
    tab.addEventListener('mousedown', (e) => { if (e.button === 1) { e.preventDefault(); closeDoc(d); } });
    tab.addEventListener('click', () => activate(d));
    tab.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showMenu([
        { label: t('Close'), run: () => closeDoc(d) },
        { label: t('Close others'), run: async () => { for (const x of S.docs.slice()) if (x !== d) if (!(await closeDoc(x))) break; } },
        { label: t('Close all'), run: async () => { for (const x of S.docs.slice()) if (!(await closeDoc(x))) break; } },
        '-', { label: t('Copy path'), disabled: !d.path, run: () => navigator.clipboard && navigator.clipboard.writeText(d.path) },
      ], e.clientX, e.clientY);
    });
    tab.addEventListener('dragstart', (e) => { dragTab = d; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', docTitle(d)); });
    tab.addEventListener('dragover', (e) => { if (dragTab) { e.preventDefault(); tab.classList.add('dragover'); } });
    tab.addEventListener('dragleave', () => tab.classList.remove('dragover'));
    tab.addEventListener('drop', (e) => {
      e.preventDefault(); tab.classList.remove('dragover');
      if (dragTab && dragTab !== d) {
        S.docs.splice(S.docs.indexOf(dragTab), 1);
        S.docs.splice(S.docs.indexOf(d), 0, dragTab);
        renderTabs();
      }
      dragTab = null;
    });
    tab.addEventListener('dragend', () => { dragTab = null; });
    box.append(tab);
  }
}

/* ---------- saving / closing ---------- */
async function writeDoc(d) {
  const r = await rio.fs.write(d.path, d.model.getValue(), d.encoding || undefined);
  if (r.error) { await msgBox(t('Cannot save %s:\n%s', d.path, r.error)); return false; }
  d.encoding = r.encoding === 'latin1' ? 'latin1' : null;
  d.savedAlt = d.model.getAlternativeVersionId();
  renderTabs(); updateWindowTitle();
  return true;
}
async function saveDocAs(d) {
  const sugg = d.path ? basename(d.path) : 'untitled.rio';
  const p = await rio.dialog.save({ title: t('Save as'), defaultPath: S.root ? joinPath(S.root, sugg) : sugg });
  if (!p) return false;
  clearProblems(d);
  setDocPath(d, p);
  const ok = await writeDoc(d);
  updateStatus(); refreshExplorer(); scheduleCheck(d);
  return ok;
}
async function saveDoc(d) { return d.path ? writeDoc(d) : saveDocAs(d); }
async function saveAllModified() { for (const d of S.docs) if (d.path && isDirty(d)) await writeDoc(d); }

async function confirmClose(d) {
  if (!isDirty(d)) return true;
  activate(d);
  const r = await modal((b) => b.append(h('div', { class: 'msg', text: t('Save changes to "%s" before closing?', docTitle(d)) })),
    [{ label: t("Don't save"), value: 'no' }, { label: t('Cancel'), value: 'cancel', cancel: true }, { label: t('Save'), value: 'yes', primary: true }]);
  if (r === 'yes') return saveDoc(d);
  return r === 'no';
}
async function closeDoc(d, force) {
  if (!force && !(await confirmClose(d))) return false;
  d.closed = true; clearTimeout(d.timer);
  rio.check.cancel(d.id);
  clearProblems(d);
  const i = S.docs.indexOf(d);
  S.docs.splice(i, 1);
  const wasCur = S.cur === d;
  if (wasCur) S.cur = null;
  if (wasCur) activate(S.docs[Math.min(i, S.docs.length - 1)] || null);
  else renderTabs();
  d.model.dispose();
  return true;
}

/* ======================================================================== diagnostics */
function scheduleCheck(d) {
  if (!S.cfg.autocheck || d.kind === 'text' || d.kind === 'image' || d.closed) return;
  clearTimeout(d.timer);
  d.timer = setTimeout(() => runCheck(d), 600);
}
async function runCheck(d) {
  if (!S.rio || d.kind === 'text' || d.kind === 'image' || d.closed) return;
  const gen = ++d.gen;
  const res = await rio.check.run({ id: d.id, gen, kind: d.kind, text: d.model.getValue(), filePath: d.path, untitledNo: d.untitledNo });
  if (d.closed || gen !== d.gen || !res || res.cancelled) return;
  applyDiagnostics(d, res.items || []);
}
const isIdent = (c) => /[A-Za-z0-9_.]/.test(c);
function byteColToIndex(line, col) {          // compiler columns are UTF-8 byte offsets (1-based)
  if (col <= 1) return 0;
  const enc = new TextEncoder(); let bytes = 0, i = 0;
  for (const ch of line) { if (bytes >= col - 1) break; bytes += enc.encode(ch).length; i += ch.length; }
  return i;
}
function markerRange(d, line, col) {
  const m = d.model;
  const ln = Math.max(1, Math.min(line, m.getLineCount()));
  const text = m.getLineContent(ln);
  let bi = Math.min(byteColToIndex(text, col), text.length);
  let st = bi, en = bi;
  while (st > 0 && isIdent(text[st - 1])) st--;
  while (en < text.length && isIdent(text[en])) en++;
  if (st === en) {                              // no identifier here: underline the whole statement
    st = 0; while (st < text.length && /\s/.test(text[st])) st++;
    en = text.length; while (en > st && /\s/.test(text[en - 1])) en--;
    if (en <= st) { st = 0; en = text.length; }
  }
  return { ln, startColumn: st + 1, endColumn: Math.max(en + 1, st + 1) };
}
function clearStaleDecos(d) { /* decorations follow the text; nothing to do */ }

function applyDiagnostics(d, items) {
  S.problems = S.problems.filter((p) => p.owner !== d.id);
  d.err = d.warn = 0;
  const markers = [], decos = [];
  for (const it of items) {
    const isErr = it.sev === 'error';
    if (isErr) d.err++; else d.warn++;
    if (it.self && it.line > 0) {
      const r = markerRange(d, it.line, it.col);
      markers.push({ severity: isErr ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning, message: it.msg,
        startLineNumber: r.ln, endLineNumber: r.ln, startColumn: r.startColumn, endColumn: r.endColumn, source: 'rio' });
      decos.push({ range: new monaco.Range(r.ln, 1, r.ln, 1), options: { isWholeLine: true,
        className: isErr ? 'line-error' : 'line-warning', glyphMarginClassName: isErr ? 'glyph-error' : 'glyph-warning',
        glyphMarginHoverMessage: { value: it.msg } } });
    }
    S.problems.push({ owner: d.id, sev: it.sev, msg: it.msg, file: it.file, line: it.line, col: it.col, path: it.path });
  }
  monaco.editor.setModelMarkers(d.model, 'rio', markers);
  d.decos = d.model.deltaDecorations(d.decos, decos);
  renderProblems(); renderTabs();
  if (d === S.cur) updateStatus();
}
function clearProblems(d) {
  S.problems = S.problems.filter((p) => p.owner !== d.id);
  d.err = d.warn = 0;
  if (!d.closed) { monaco.editor.setModelMarkers(d.model, 'rio', []); d.decos = d.model.deltaDecorations(d.decos, []); }
  renderProblems();
}
function recheckAll() { for (const d of S.docs) scheduleCheck(d); }

function renderProblems() {
  const e = S.problems.filter((p) => p.sev === 'error').length, w = S.problems.length - e;
  $('#ptab-problems').textContent = `${t('Problems')} (${S.problems.length})`;
  $('#st-problems').innerHTML = `${svg('err')}&nbsp;${e}&nbsp;&nbsp;${svg('warn')}&nbsp;${w}`;
  const box = $('#pane-problems');
  box.replaceChildren();
  if (!S.problems.length) { box.append(h('div', { class: 'empty-note', text: t('No problems detected') })); return; }
  for (const p of S.problems) {
    box.append(h('div', { class: 'prow', onclick: () => {
      if (p.path) gotoFileLine(p.path, p.line, p.col);
      else { const d = S.docs.find((x) => x.id === p.owner); if (d) gotoPos(d, p.line, p.col); }
    } }, h('span', { class: 'sev-' + p.sev, html: svg(p.sev === 'error' ? 'err' : 'warn') }),
    h('span', { class: 'pmsg', text: p.msg, title: p.msg }), h('span', { class: 'pfile', text: p.file }),
    h('span', { class: 'pline', text: p.line ? `${t('Line')} ${p.line}` : '' })));
  }
}

/* ======================================================================== status bar */
function updateStatus() {
  const d = S.cur;
  if (!d) { $('#st-pos').textContent = ''; $('#st-lang').textContent = ''; return; }
  if (d.kind === 'image') { $('#st-pos').textContent = ''; $('#st-lang').textContent = t('Image'); say(t('Ready')); return; }
  const pos = editor.getPosition() || { lineNumber: 1, column: 1 };
  $('#st-pos').textContent = `Ln ${pos.lineNumber}, Col ${pos.column}`;
  const names = { rio: 'RIO', c: 'C', nasm: 'Assembly (NASM)', plaintext: t('Plain text') };
  const lid = d.model.getLanguageId();
  const lang = monaco.languages.getLanguages().find((l) => l.id === lid);
  $('#st-lang').textContent = names[lid] || (lang && lang.aliases && lang.aliases[0]) || t('Plain text');
  const marks = monaco.editor.getModelMarkers({ resource: d.model.uri, owner: 'rio' }).filter((m) => m.startLineNumber === pos.lineNumber);
  if (marks.length) {
    const m = marks.find((x) => x.severity === monaco.MarkerSeverity.Error) || marks[0];
    say(`${m.severity === monaco.MarkerSeverity.Error ? '✗' : '⚠'} ${m.message}`);
  } else say(t('Ready'));
}

/* ======================================================================== console widgets (ANSI colours, clickable file:line) */
const LINK_RE = /([A-Za-z0-9_.\/~+-]+\.(?:rio|c|h|asm):\d+(?::\d+)?)/;
class Con {
  constructor(el) { this.el = el; this.cwd = null; this.reset(); }
  reset() { this.sgr = { fg: null, b: false, d: false }; this.cur = null; this.newLine(); }
  clear() { this.el.replaceChildren(); this.reset(); }
  newLine() {
    this.cur = h('div'); this.el.append(this.cur);
    while (this.el.childElementCount > 5000) this.el.firstChild.remove();
  }
  applySgr(codes) {
    const c = codes === '' ? [0] : codes.split(';').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < c.length; i++) {
      const n = c[i];
      if (n === 0) this.sgr = { fg: null, b: false, d: false };
      else if (n === 1) this.sgr.b = true; else if (n === 2) this.sgr.d = true; else if (n === 22) { this.sgr.b = false; this.sgr.d = false; }
      else if ((n >= 30 && n <= 37) || (n >= 90 && n <= 97)) this.sgr.fg = n;
      else if (n === 39) this.sgr.fg = null;
      else if (n === 38 || n === 48) i += c[i + 1] === 5 ? 2 : 4;
    }
  }
  span(text, cls) {
    const classes = [cls, this.sgr.fg ? 'c' + this.sgr.fg : '', this.sgr.b ? 'b' : '', this.sgr.d ? 'dim' : ''].filter(Boolean).join(' ');
    const parts = text.split(LINK_RE);
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      const node = i % 2 ? h('a', { class: classes, 'data-ref': parts[i], 'data-cwd': this.cwd || '', text: parts[i] }) : h('span', { class: classes, text: parts[i] });
      this.cur.append(node);
    }
  }
  write(text, cls) {
    const el = this.el, near = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    text = text.replace(/\r\n/g, '\n');
    for (const part of text.split(/(\x1b\[[0-9;?]*[A-Za-z])/)) {
      const m = /^\x1b\[([0-9;?]*)([A-Za-z])$/.exec(part);
      if (m) { if (m[2] === 'm') this.applySgr(m[1]); else if (m[2] === 'K' && m[1] === '2') this.cur.replaceChildren(); continue; }
      for (const seg of part.split(/(\n|\r)/)) {
        if (seg === '\n') this.newLine();
        else if (seg === '\r') this.cur.replaceChildren();
        else if (seg) this.span(seg, cls);
      }
    }
    if (near) el.scrollTop = el.scrollHeight;
  }
}
let termCon, toolCon;
async function onConsoleClick(e) {
  const a = e.target.closest && e.target.closest('a[data-ref]');
  if (!a) return;
  const parts = a.dataset.ref.split(':');
  const file = parts[0], line = parseInt(parts[1], 10) || 1, col = parseInt(parts[2], 10) || 0;
  const base = a.dataset.cwd || S.root || S.home;
  const full = isAbs(file) ? file : joinPath(base, file);
  if (await rio.fs.exists(full)) gotoFileLine(full, line, col);
}

/* ---------- bottom panel ---------- */
function showPane(name) {
  for (const b of $$('.ptab')) b.classList.toggle('active', b.dataset.pane === name);
  for (const p of $$('.pane')) p.hidden = p.id !== 'pane-' + name;
  S.pane = name;
}
function setPanelVisible(v, persist = true) {
  $('#panel').hidden = !v; $('#sash-panel').hidden = !v;
  $('#tg-panel').classList.toggle('on', v);
  $('#tg-panel').innerHTML = svg(v ? 'panelOn' : 'panel');
  S.cfg.panel = v;
  if (persist) rio.setConfig({ panel: v });
}
function showPanel(name) { if (name) showPane(name); setPanelVisible(true); }

/* ---------- terminal pane: output of the running program + input line ---------- */
const term = { procId: null, cwd: null, hist: [], hi: 0 };
function termPrompt() {
  $('#term-prompt').textContent = term.procId ? '▶' : `${basename(term.cwd || S.home) || '/'} ❯`;
  $('#term-input').placeholder = term.procId ? t('Type input for the running program (Enter to send)') : t('Type a command and press Enter');
}
async function termRun(cwd, cmd, opts = {}) {
  term.cwd = cwd; termCon.cwd = cwd;
  if (opts.clear !== false) termCon.clear();
  else if (termCon.cur.childNodes.length) termCon.write('\n');
  termCon.write('$ ' + cmd + '\n', 'hdr');
  const r = await rio.proc.start({ channel: 'term', cmd, cwd });
  if (r.error) { termCon.write(r.error + '\n', 'c31'); return; }
  term.procId = r.id; termPrompt();
  showPanel('terminal'); $('#term-input').focus();
}
function termStop() {
  if (term.procId) rio.proc.kill(term.procId); else say(t('Nothing is running'));
}
async function termShellLine(line) {
  const cwd = term.cwd || S.root || S.home;
  const m = /^cd(?:\s+(.*))?$/.exec(line);
  if (line === 'clear') { termCon.clear(); return; }
  if (m) {
    let arg = (m[1] || '').trim().replace(/^["']|["']$/g, '');
    if (!arg || arg === '~') arg = S.home; else if (arg.startsWith('~/')) arg = joinPath(S.home, arg.slice(2));
    const target = await rio.fs.realpath(isAbs(arg) ? arg : joinPath(cwd, arg));
    if (await rio.fs.isDir(target)) { term.cwd = target; termCon.cwd = target; termPrompt(); }
    else termCon.write(`cd: ${arg}: ${t('No such directory')}\n`, 'c31');
    return;
  }
  await termRun(cwd, line, { clear: false });
}
function wireTerminal() {
  const inp = $('#term-input');
  inp.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      const v = inp.value; inp.value = '';
      if (term.procId) { termCon.write(v + '\n', 'in'); rio.proc.stdin(term.procId, v + '\n'); }
      else if (v.trim()) { term.hist.push(v); term.hi = term.hist.length; termCon.write(`$ ${v}\n`, 'in'); await termShellLine(v.trim()); }
    } else if (e.key === 'ArrowUp' && !term.procId && term.hist.length) {
      e.preventDefault(); term.hi = Math.max(0, term.hi - 1); inp.value = term.hist[term.hi] || '';
    } else if (e.key === 'ArrowDown' && !term.procId && term.hist.length) {
      e.preventDefault(); term.hi = Math.min(term.hist.length, term.hi + 1); inp.value = term.hist[term.hi] || '';
    } else if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'c' && term.procId && inp.selectionStart === inp.selectionEnd) {
      e.preventDefault(); termStop();
    } else if (e.ctrlKey && e.key.toLowerCase() === 'd' && term.procId) {
      e.preventDefault(); rio.proc.eof(term.procId);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); termCon.clear(); }
  });
  $('#term-out').addEventListener('click', (e) => { onConsoleClick(e); if (!getSelection().toString()) inp.focus(); });
  $('#tool-out').addEventListener('click', onConsoleClick);
}

/* ---------- library tools (output pane) ---------- */
const toolCtx = new Map();
async function toolRun(title, script, cwd, after) {
  toolCon.cwd = cwd || S.root || S.home;
  toolCon.write('$ ' + script + '\n', 'hdr');
  showPanel('output');
  const r = await rio.proc.start({ channel: 'tool', cmd: script, cwd: toolCon.cwd });
  if (r.error) { toolCon.write(r.error + '\n', 'c31'); return; }
  toolCtx.set(r.id, { title, after });
  say(title + '...');
}

function wireProcEvents() {
  rio.on('proc:data', (m) => {
    if (m.channel === 'term') { if (m.id === term.procId) termCon.write(m.text); }
    else toolCon.write(m.text);
  });
  rio.on('proc:exit', (m) => {
    if (m.channel === 'term') {
      if (m.id !== term.procId) return;
      term.procId = null;
      const ok = m.code === 0;
      termCon.write(m.signal ? `\n[${t('Process terminated by signal')} ${m.signal}]\n` : `\n[${t('Process finished with exit code %s', m.code)}]\n`, ok ? 'c32' : 'c31');
      termPrompt();
    } else {
      const c = toolCtx.get(m.id); toolCtx.delete(m.id);
      if (!c) return;
      const ok = m.code === 0;
      toolCon.write(ok ? `\n✔ ${c.title}\n\n` : `\n✗ ${c.title} (${t('exit code')} ${m.code === null ? m.signal : m.code})\n\n`, ok ? 'c32' : 'c31');
      say(`${ok ? '✔' : '✗'} ${c.title}`);
      if (c.after) c.after();
    }
  });
}

/* ======================================================================== run / debug / build */
async function runAction(mode) {
  const d = S.cur;
  if (!d) { say(t('Open a file first')); return; }
  if (!S.rio) { await msgBox(t('The RIO interpreter was not found. Set its path in Settings.')); return; }
  if (!d.path && !(await saveDocAs(d))) return;
  await saveAllModified();
  const dir = dirname(d.path), base = basename(d.path), stem = stripExt(base);
  const qb = shq(base), qr = shq(S.rio);
  if (d.kind === 'rio') {
    let cmd;
    if (mode === 'build') cmd = `${qr} -b ${qb} -o ${shq(stem === base ? stem + '.out' : stem)}`;
    else cmd = `${qr} ${mode === 'debug' ? '--debug ' : ''}${qb} ${S.cfg.args || ''}`;
    await termRun(dir, cmd.trim());
  } else if (d.kind === 'c' || d.kind === 'asm') {
    const out = stem + '.riox';
    const cmd = `${qr} -b -lib ${d.kind === 'asm' ? '-n ' : ''}${qb} -o ${shq(out)} && ${qr} -lib add ${shq(out)}`;
    await toolRun(t('Build and install library %s', out), cmd, dir, refreshLibs);
  } else say(t('This file type cannot be run'));
}

/* ======================================================================== explorer */
async function buildDir(dir, depth, frag) {
  const ents = await rio.fs.readdir(dir);
  for (const e of ents) {
    const open = e.dir && S.expanded.has(e.path);
    const row = h('div', { class: 'row' + (S.selPath === e.path ? ' sel' : ''), style: `padding-left:${6 + depth * 12}px`, 'data-path': e.path, 'data-dir': e.dir ? '1' : '' },
      h('span', { class: 'chev', html: e.dir ? svg(open ? 'chevD' : 'chevR') : '' }),
      h('span', { class: 'fi', html: e.dir ? svg(open ? 'folderO' : 'folder') : fileIconHtml(e.name) }),
      h('span', { class: 'name', text: e.name }));
    frag.append(row);
    if (open) await buildDir(e.path, depth + 1, frag);
  }
}
let refreshSeq = 0;
async function refreshExplorer() {
  const seq = ++refreshSeq;
  const tree = $('#tree');
  $('#root-label').textContent = S.root ? basename(S.root) : t('No folder opened');
  if (!S.root) {
    tree.replaceChildren(h('div', { class: 'empty-note' }, h('p', { text: t('No folder opened') }),
      h('button', { class: 'btn primary', text: t('Open folder'), onclick: openFolderDialog })));
    return;
  }
  const frag = document.createDocumentFragment();
  await buildDir(S.root, 0, frag);
  if (seq !== refreshSeq) return;
  const keep = tree.scrollTop;
  tree.replaceChildren(frag);
  tree.scrollTop = keep;
}
async function setRoot(dir) {
  const r = await rio.fs.realpath(dir);
  if (!(await rio.fs.isDir(r))) return;
  S.root = r; S.expanded.clear(); S.selPath = null;
  rio.setConfig({ folder: r });
  if (!term.procId) { term.cwd = r; termCon.cwd = r; termPrompt(); }
  await refreshExplorer(); updateWindowTitle();
}
async function openFolderDialog() {
  const r = await rio.dialog.open({ title: t('Open folder'), folder: true, defaultPath: S.root || S.home });
  if (r && r[0]) await setRoot(r[0]);
}
function treeTarget(e) {
  const row = e.target.closest('.row');
  return row ? { path: row.dataset.path, dir: !!row.dataset.dir } : null;
}
function targetDir(ctx) { return !ctx ? S.root : ctx.dir ? ctx.path : dirname(ctx.path); }

async function newEntry(ctx, isDir) {
  const dir = targetDir(ctx);
  if (!dir) { await msgBox(t('Open a folder first')); return; }
  const n = await promptText(isDir ? t('New folder') : t('New file'), isDir ? t('Folder name:') : t('File name:'), isDir ? '' : 'main.rio');
  if (!n) return;
  const p = joinPath(dir, n);
  const r = await rio.fs.create(p, isDir);
  if (r.error === 'exists') { await msgBox(t('%s already exists', p)); return; }
  if (r.error) { await msgBox(r.error); return; }
  S.expanded.add(dir);
  await refreshExplorer();
  if (!isDir) openFile(p);
}
async function renameEntry(ctx) {
  if (!ctx) return;
  const b = basename(ctx.path);
  const n = await promptText(t('Rename'), t('New name:'), b);
  if (!n || n === b) return;
  const np = joinPath(dirname(ctx.path), n);
  const r = await rio.fs.rename(ctx.path, np);
  if (r.error) { await msgBox(t('Cannot rename %s', ctx.path)); return; }
  for (const d of S.docs) {
    if (d.path === ctx.path || (d.path && d.path.startsWith(ctx.path + '/'))) {
      clearProblems(d);
      setDocPath(d, np + d.path.slice(ctx.path.length));
      scheduleCheck(d);
    }
  }
  if (S.expanded.delete(ctx.path)) S.expanded.add(np);
  renderTabs(); updateStatus(); updateWindowTitle(); refreshExplorer();
}
async function deleteEntry(ctx) {
  if (!ctx) return;
  if (!(await confirmBox(t('Delete "%s"? This cannot be undone.', basename(ctx.path))))) return;
  for (const d of S.docs.slice()) if (d.path === ctx.path || (d.path && d.path.startsWith(ctx.path + '/'))) await closeDoc(d, true);
  await rio.fs.remove(ctx.path);
  refreshExplorer();
}
function wireExplorer() {
  const tree = $('#tree');
  tree.addEventListener('click', async (e) => {
    const x = treeTarget(e); if (!x) return;
    S.selPath = x.path;
    if (x.dir) { if (S.expanded.has(x.path)) S.expanded.delete(x.path); else S.expanded.add(x.path); await refreshExplorer(); }
    else { await refreshExplorer(); openFile(x.path); }
  });
  tree.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const ctx = treeTarget(e);
    if (ctx) { S.selPath = ctx.path; $$('.row', tree).forEach((r) => r.classList.toggle('sel', r.dataset.path === ctx.path)); }
    showMenu([
      { label: t('New file...'), run: () => newEntry(ctx, false) },
      { label: t('New folder...'), run: () => newEntry(ctx, true) },
      { label: t('Rename...'), disabled: !ctx, run: () => renameEntry(ctx) },
      { label: t('Delete'), disabled: !ctx, run: () => deleteEntry(ctx) },
      '-', { label: t('Refresh'), run: refreshExplorer },
    ], e.clientX, e.clientY);
  });
  $('#ex-newfile').onclick = () => newEntry(null, false);
  $('#ex-newfolder').onclick = () => newEntry(null, true);
  $('#ex-refresh').onclick = refreshExplorer;
  $('#ex-open').onclick = openFolderDialog;
}

/* ======================================================================== libraries */
const RIO_API = ['rio_print', 'rio_eprint', 'rio_newline', 'rio_print_int', 'rio_arg_len', 'rio_arg_text', 'rio_main', 'rio_run', 'rio_spawn', 'rio_wait',
  'rio_has_access', 'rio_require_access', 'rio_run_priv', 'rio_getenv', 'rio_find_exe', 'rio_sleep_ms', 'rio_read', 'rio_write',
  'rio_open', 'rio_close', 'rio_exit', 'rio_getpid', 'rio_strlen', 'rio_sys3', 'rio_sys6'];
const fmtSize = (n) => n == null ? '' : n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KiB' : (n / 1048576).toFixed(1) + ' MiB';

async function refreshLibs() {
  S.libs = await rio.tool.libs();
  renderLibs();
}
function renderLibs() {
  const box = $('#libs-list');
  box.replaceChildren();
  if (!S.libs.length) { box.append(h('div', { class: 'empty-note', text: S.rio ? t('No libraries installed') : t('RIO not found') })); return; }
  for (const l of S.libs) {
    box.append(h('div', { class: 'row' + (S.selLib === l.name ? ' sel' : ''), style: 'padding-left:14px', title: t('Double-click to insert an import'),
      onclick: () => { S.selLib = l.name; renderLibs(); }, ondblclick: () => insertImport(l.name) },
    h('span', { class: 'fi', html: svg('pkg') }), h('span', { class: 'name', text: l.name }), h('span', { class: 'size', text: fmtSize(l.size) })));
  }
}
function insertImport(name) {
  const d = S.cur;
  if (!d || d.kind !== 'rio') { say(t('Open a .rio file to insert an import')); return; }
  const want = `import "${name}"`;
  const lines = d.model.getValue().split('\n');
  let last = -1, have = false;
  lines.forEach((ln, i) => {
    const s = ln.trimStart();
    if (s.startsWith('import ') || s.startsWith('+ ') || s.startsWith('+"')) { last = i; if (s.includes(`"${name}"`)) have = true; }
  });
  if (!have) {
    const m = d.model, at = last + 2;
    const edit = at > m.getLineCount()
      ? { range: new monaco.Range(m.getLineCount(), m.getLineMaxColumn(m.getLineCount()), m.getLineCount(), m.getLineMaxColumn(m.getLineCount())), text: '\n' + want }
      : { range: new monaco.Range(at, 1, at, 1), text: want + '\n' };
    m.pushEditOperations([], [edit], () => null);
  }
  say(have ? t('Already imported') : t('Import added'));
}
async function libAddDialog() {
  if (!S.rio) return;
  const fs = await rio.dialog.open({ title: t('Install libraries'), multi: true, defaultPath: S.root || undefined,
    filters: [{ name: t('RIO libraries (*.riox)'), extensions: ['riox'] }, { name: t('All files'), extensions: ['*'] }] });
  if (!fs || !fs.length) return;
  await toolRun(t('Install libraries'), `${shq(S.rio)} -lib add ${fs.map(shq).join(' ')}`, null, refreshLibs);
}
async function libBuildDialog() {
  if (!S.rio) return;
  const fs = await rio.dialog.open({ title: t('Library source (.c, .asm, .rio)'), defaultPath: S.root || undefined,
    filters: [{ name: t('Library sources'), extensions: ['c', 'asm', 'rio'] }, { name: t('All files'), extensions: ['*'] }] });
  if (!fs || !fs[0]) return;
  const src = fs[0], base = basename(src), out = stripExt(base) + '.riox', qr = shq(S.rio);
  const cmd = `${qr} -b -lib ${base.endsWith('.asm') ? '-n ' : ''}${shq(base)} -o ${shq(out)} && ${qr} -lib add ${shq(out)}`;
  await toolRun(t('Build and install library %s', out), cmd, dirname(src), refreshLibs);
}
async function libRemove() {
  if (!S.selLib || !S.rio) return;
  if (!(await confirmBox(t('Remove the library "%s"?', S.selLib)))) return;
  await toolRun(t('Remove library'), `${shq(S.rio)} -lib del ${shq(S.selLib)}`, null, () => { S.selLib = null; refreshLibs(); });
}
async function genHeader() {
  if (!S.rio || !S.root) { await msgBox(t('Open a folder first')); return; }
  await toolRun(t('Generate rio.h'), `${shq(S.rio)} --cheader > rio.h`, S.root, refreshExplorer);
}

/* ======================================================================== templates */
const TPL_RIO = [
  '.. New RIO program (F5 to run, F8 to check)', 'let n 3', 'repeat n >>', '  print "Hello from RIO, turn " turn', 'end', ''].join('\n');
const TPL_C = [
  '#include "rio.h"', '',
  '/* Build and install:  F5   (rio -b -lib mylib.c && rio -lib add mylib.riox)',
  ' * Use from RIO:       import "mylib"   then   call hello   or   greet "you"  */', '',
  '/* a non-static function void name(void) is callable with:  call hello */',
  'void hello(void)', '{', '    rio_print("Hello from a native C library!");', '    rio_newline();', '}', '',
  '/* sx_<name> becomes a new RIO statement:  greet "world" */',
  'void sx_greet(long argc, long *argv)', '{', '    if (argc < 1) return;', '    rio_print("Hello, ");',
  '    rio_write(1, rio_arg_text(argv[0]), (size_t)rio_arg_len(argv[0]));', '    rio_newline();', '}', ''].join('\n');

/* ======================================================================== appearance */
const SCHEMES = [['', 'Automatic'], ['rio-dark', 'RIO Dark'], ['rio-light', 'RIO Light'], ['vs-dark', 'Dark (VS)'], ['vs', 'Light (VS)'],
  ['hc-black', 'High contrast dark'], ['hc-light', 'High contrast light']];
function applyTheme() {
  const dark = S.cfg.dark;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  monaco.editor.setTheme(S.cfg.scheme || (dark ? 'rio-dark' : 'rio-light'));
  editor.updateOptions({ fontSize: S.cfg.fontSize });
  rio.win.setBackground(dark ? '#131417' : '#f1f1f4');
}
function zoom(delta) {
  S.cfg.fontSize = delta === 0 ? 14 : Math.max(8, Math.min(40, S.cfg.fontSize + delta));
  editor.updateOptions({ fontSize: S.cfg.fontSize });
  rio.setConfig({ fontSize: S.cfg.fontSize });
  say(`${S.cfg.fontSize}px`);
}
function applyI18n() {
  for (const n of $$('[data-i18n]')) n.textContent = t(n.dataset.i18n);
  for (const n of $$('[data-i18n-title]')) n.title = t(n.dataset.i18nTitle);
  document.documentElement.lang = LANG;
}

/* ======================================================================== commands & menus */
const ed = (id) => () => { if (!S.cur) return; editor.focus(); editor.trigger('menu', id, null); };
const CMD = {
  new: { label: 'New RIO file', accel: 'Ctrl+N', run: () => createDoc(null, TPL_RIO) },
  newC: { label: 'New C library', run: () => { const d = createDoc(null, TPL_C, 'c'); updateStatus(); return d; } },
  open: { label: 'Open file...', accel: 'Ctrl+O', run: async () => {
    const fs = await rio.dialog.open({ title: t('Open file'), multi: true, defaultPath: S.root || undefined,
      filters: [{ name: t('All files'), extensions: ['*'] }, { name: t('Source files'), extensions: ['rio', 'c', 'h', 'asm', 'txt', 'md'] }, { name: t('Images'), extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'avif', 'svg'] }] });
    for (const f of fs || []) await openFile(f);
  } },
  openFolder: { label: 'Open folder...', accel: 'Ctrl+Shift+O', run: openFolderDialog },
  save: { label: 'Save', accel: 'Ctrl+S', run: () => S.cur && saveDoc(S.cur) },
  saveAs: { label: 'Save as...', accel: 'Ctrl+Shift+S', run: () => S.cur && saveDocAs(S.cur) },
  saveAll: { label: 'Save all', accel: 'Ctrl+Alt+S', run: async () => { for (const d of S.docs) if (isDirty(d)) await saveDoc(d); } },
  closeTab: { label: 'Close tab', accel: 'Ctrl+W', run: () => S.cur && closeDoc(S.cur) },
  settings: { label: 'Settings...', accel: 'Ctrl+,', run: () => settingsDialog() },
  quit: { label: 'Quit', accel: 'Ctrl+Q', run: () => rio.win.close() },
  undo: { label: 'Undo', accel: 'Ctrl+Z', run: ed('undo') }, redo: { label: 'Redo', accel: 'Ctrl+Shift+Z', run: ed('redo') },
  find: { label: 'Find...', accel: 'Ctrl+F', run: ed('actions.find') },
  findNext: { label: 'Find next', accel: 'F3', run: ed('editor.action.nextMatchFindAction') },
  findPrev: { label: 'Find previous', accel: 'Shift+F3', run: ed('editor.action.previousMatchFindAction') },
  replace: { label: 'Replace...', accel: 'Ctrl+H', run: ed('editor.action.startFindReplace') },
  gotoLine: { label: 'Go to line...', accel: 'Ctrl+G', run: ed('editor.action.gotoLine') },
  comment: { label: 'Toggle comment', accel: 'Ctrl+/', run: ed('editor.action.commentLine') },
  run: { label: 'Run program', accel: 'F5', run: () => runAction('run') },
  debug: { label: 'Debug (trace)', accel: 'F6', run: () => runAction('debug') },
  build: { label: 'Build executable', accel: 'F7', run: () => runAction('build') },
  stop: { label: 'Stop', accel: 'Shift+F5', run: termStop },
  check: { label: 'Check file now', accel: 'F8', run: () => { if (S.cur) { clearTimeout(S.cur.timer); runCheck(S.cur); } } },
  args: { label: 'Program arguments...', run: async () => {
    const s = await promptText(t('Program arguments'), t('Arguments passed to the RIO program:'), S.cfg.args);
    if (s !== null) { S.cfg.args = s; rio.setConfig({ args: s }); }
  } },
  console: { label: 'RIO console (rio -c)', run: () => S.rio && termRun(S.root || S.home, `${shq(S.rio)} -c`) },
  reference: { label: 'RIO language reference', accel: 'F1', run: () => S.rio && termRun(S.root || S.home, `${shq(S.rio)} -l`) },
  libAdd: { label: 'Install a library (.riox)...', run: libAddDialog },
  libBuild: { label: 'Build a library from source...', run: libBuildDialog },
  libRemove: { label: 'Remove the selected library', run: libRemove },
  genHeader: { label: 'Generate rio.h in the project', run: genHeader },
  libRefresh: { label: 'Refresh the list', run: refreshLibs },
  toggleSidebar: { label: 'Toggle sidebar', accel: 'Ctrl+B', run: () => setSidebarVisible($('#sidebar').hidden) },
  togglePanel: { label: 'Toggle terminal', accel: 'Ctrl+`', run: () => { if ($('#panel').hidden) { showPanel(); if (S.pane === 'terminal') $('#term-input').focus(); } else setPanelVisible(false); } },
  problems: { label: 'Problems', accel: 'Ctrl+Shift+M', run: () => showPanel('problems') },
  zoomIn: { label: 'Zoom in', accel: 'Ctrl+=', run: () => zoom(1) }, zoomOut: { label: 'Zoom out', accel: 'Ctrl+-', run: () => zoom(-1) },
  zoomReset: { label: 'Reset zoom', accel: 'Ctrl+0', run: () => zoom(0) },
  quickOpen: { label: 'Go to file...', accel: 'Ctrl+P', run: () => openPalette('files') },
  palette: { label: 'Command palette', accel: 'Ctrl+Shift+P', run: () => openPalette('cmds') },
  about: { label: 'About', run: aboutDialog },
};
const MENUS = [
  ['File', ['new', 'newC', 'open', 'openFolder', '-', 'save', 'saveAs', 'saveAll', '-', 'closeTab', 'settings', 'quit']],
  ['Edit', ['undo', 'redo', '-', 'find', 'findNext', 'findPrev', 'replace', 'gotoLine', '-', 'comment']],
  ['Run|menu', ['run', 'debug', 'build', 'stop', '-', 'check', 'args', 'console']],
  ['Libraries', ['libAdd', 'libBuild', 'libRemove', '-', 'genHeader', 'libRefresh']],
  ['View', ['toggleSidebar', 'togglePanel', 'problems', '-', 'quickOpen', 'palette', '-', 'zoomIn', 'zoomOut', 'zoomReset']],
  ['Help', ['reference', 'about']],
];
function menuItems(ids) {
  return ids.map((id) => id === '-' ? '-' : { label: t(CMD[id].label), accel: CMD[id].accel, run: CMD[id].run });
}
function buildMenubar() {
  const bar = $('#menubar');
  bar.replaceChildren();
  MENUS.forEach(([name, ids]) => {
    const b = h('button', { text: t(name) });
    const open = () => {
      const r = b.getBoundingClientRect();
      showMenu(menuItems(ids), r.left, r.bottom + 2);
      b.classList.add('open');
    };
    b.addEventListener('mousedown', (e) => { e.preventDefault(); if (b.classList.contains('open')) closeMenu(); else open(); });
    b.addEventListener('mouseenter', () => { if (openMenuEl && !b.classList.contains('open')) open(); });
    bar.append(b);
  });
}

/* ---------- command palette / quick open ---------- */
async function openPalette(mode) {
  const ov = $('#overlay');
  const input = h('input', { type: 'text', placeholder: t('Search files by name (type > for commands)') });
  const list = h('div', { id: 'pal-list' });
  ov.replaceChildren(h('div', { id: 'palette' }, input, list)); ov.classList.add('show'); S.modalOpen = true;
  const prev = document.activeElement;
  let files = null, items = [], sel = 0;
  const close = () => { ov.classList.remove('show'); ov.replaceChildren(); S.modalOpen = false; document.removeEventListener('keydown', onKey, true); if (S.cur) editor.focus(); else if (prev && prev.focus) prev.focus(); };
  const score = (q, s) => {                    // subsequence match; consecutive and basename matches score higher
    q = q.toLowerCase(); const ls = s.toLowerCase(); let qi = 0, sc = 0, run = 0;
    for (let i = 0; i < ls.length && qi < q.length; i++) { if (ls[i] === q[qi]) { qi++; run++; sc += 1 + run; } else run = 0; }
    if (qi < q.length) return -1;
    if (basename(ls).includes(q)) sc += 40;
    return sc - ls.length * 0.05;
  };
  const render = () => {
    list.replaceChildren();
    if (!items.length) { list.append(h('div', { class: 'none', text: input.value.startsWith('>') ? t('No matching command') : t('No matching file') })); return; }
    items.forEach((it, i) => {
      const row = h('div', { class: 'pi' + (i === sel ? ' sel' : '') }, h('span', { text: it.label }), it.dir ? h('span', { class: 'pdir', text: it.dir }) : null, it.accel ? h('span', { class: 'acc', text: it.accel }) : null);
      row.addEventListener('mousemove', () => { if (sel !== i) { sel = i; $$('.pi', list).forEach((r, j) => r.classList.toggle('sel', j === i)); } });
      row.addEventListener('click', () => { close(); it.run(); });
      list.append(row);
    });
    const s = $('.pi.sel', list); if (s) s.scrollIntoView({ block: 'nearest' });
  };
  const update = () => {
    const v = input.value;
    if (v.startsWith('>')) {
      const q = v.slice(1).trim();
      items = Object.entries(CMD).map(([id, c]) => ({ label: t(c.label), accel: c.accel, run: c.run }))
        .map((x) => ({ x, s: q ? score(q, x.label) : 0 })).filter((o) => o.s >= 0).sort((a, b) => b.s - a.s).map((o) => o.x);
    } else {
      const all = files || [];
      const open = S.docs.filter((d) => d.path).map((d) => S.root && d.path.startsWith(S.root + '/') ? d.path.slice(S.root.length + 1) : d.path);
      const pool = [...new Set([...open, ...all])];
      items = (v ? pool.map((p) => ({ p, s: score(v, p) })).filter((o) => o.s >= 0).sort((a, b) => b.s - a.s).map((o) => o.p) : pool).slice(0, 80)
        .map((p) => ({ label: basename(p), dir: dirname(p) === '/' || !p.includes('/') ? '' : dirname(p), run: () => openFile(isAbs(p) ? p : joinPath(S.root, p)) }));
    }
    sel = 0; render();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); const it = items[sel]; if (it) { close(); it.run(); } }
  };
  document.addEventListener('keydown', onKey, true);
  ov.onmousedown = (e) => { if (e.target === ov) close(); };
  input.addEventListener('input', update);
  if (mode === 'cmds') input.value = '> ';
  input.focus();
  update();
  files = S.root ? await rio.fs.listAll(S.root) : [];
  update();
}

/* ======================================================================== settings / about */
async function settingsDialog() {
  const c = S.cfg;
  const rioIn = h('input', { type: 'text', value: c.rio || S.rio || '', placeholder: 'rio' });
  const sc = h('select', {}, SCHEMES.map(([v, n]) => h('option', { value: v, text: v ? n : t('Automatic') })));
  sc.value = c.scheme || '';
  const fsz = h('input', { type: 'number', min: 8, max: 40, value: c.fontSize });
  const dark = h('input', { type: 'checkbox' }); dark.checked = c.dark;
  const chk = h('input', { type: 'checkbox' }); chk.checked = c.autocheck;
  const lg = h('select', {}, [['auto', t('Automatic')], ['en', 'English'], ['fr', 'Français']].map(([v, n]) => h('option', { value: v, text: n })));
  lg.value = c.lang;
  const res = await modal((b) => {
    b.append(h('h2', { text: t('Settings') }), h('div', { class: 'grid' },
      h('label', { text: t('RIO executable:') }), rioIn,
      h('button', { class: 'btn', text: '...', onclick: async () => {
        const f = await rio.dialog.open({ title: t('Choose the rio executable') }); if (f && f[0]) rioIn.value = f[0];
      } }),
      h('label', { text: t('Color scheme:') }), h('div', { style: 'grid-column:2/4' }, sc),
      h('label', { text: t('Font size:') }), h('div', { style: 'grid-column:2/4' }, fsz),
      h('span'), h('label', { class: 'check' }, dark, t('Dark interface')),
      h('span'), h('label', { class: 'check' }, chk, t('Check code while typing')),
      h('label', { text: t('Interface language:') }), h('div', { style: 'grid-column:2/4' }, lg)));
  }, [{ label: t('Cancel'), value: false, cancel: true }, { label: t('OK'), value: true, primary: true }], { width: '560px', noEnter: false });
  if (!res) return;
  const langChanged = lg.value !== c.lang;
  Object.assign(c, { rio: rioIn.value.trim(), scheme: sc.value, fontSize: Math.max(8, Math.min(40, parseInt(fsz.value, 10) || 14)),
    dark: dark.checked, autocheck: chk.checked, lang: lg.value });
  const r = await rio.setConfig({ rio: c.rio, scheme: c.scheme, fontSize: c.fontSize, dark: c.dark, autocheck: c.autocheck, lang: c.lang });
  S.rio = r.rio;
  applyTheme();
  if (langChanged) { LANG = resolveLang(c.lang, navigator.language); rebuildChrome(); await msgBox(t('Restart RIO Studio to apply the new language.')); }
  refreshRioInfo(); rio.tool.header(); refreshLibs(); recheckAll();
}
function aboutDialog() {
  modal((b) => b.append(h('div', { class: 'about' }, h('img', { src: S.iconUrl, alt: '' }), h('div', {},
    h('h2', { text: 'RIO Studio' }), h('div', { text: `${t('Version')} ${S.version}` }),
    h('div', { class: 'msg', style: 'margin:8px 0', text: t('Development studio for the RIO programming language.\nEditor, live diagnostics, terminal and library manager.') }),
    h('a', { text: 'https://riolangproject.fast-page.org/', onclick: () => rio.openExternal('https://riolangproject.fast-page.org/') })))),
  [{ label: t('OK'), value: true, primary: true, cancel: true }]);
}
async function refreshRioInfo() {
  const i = await rio.tool.info();
  S.rio = i.rio; S.rioVersion = i.version;
  $('#st-rio').textContent = i.rio ? (i.version || 'RIO') : t('RIO not found');
}

/* ======================================================================== layout, keyboard, chrome */
function setSidebarVisible(v, persist = true) {
  $('#sidebar').hidden = !v; $('#sash-side').hidden = !v;
  $('#tg-sidebar').classList.toggle('on', v);
  $('#tg-sidebar').innerHTML = svg(v ? 'sidebarOn' : 'sidebar');
  $('#act-explorer').classList.toggle('active', v && S.cfg.sideView === 'explorer');
  $('#act-libs').classList.toggle('active', v && S.cfg.sideView === 'libs');
  S.cfg.sidebar = v;
  if (persist) rio.setConfig({ sidebar: v });
}
function setSideView(name) {
  const same = S.cfg.sideView === name && !$('#sidebar').hidden;
  S.cfg.sideView = name;
  $('#view-explorer').hidden = name !== 'explorer'; $('#view-libs').hidden = name !== 'libs';
  rio.setConfig({ sideView: name });
  setSidebarVisible(same ? false : true);
}
function wireSash(sashId, onDrag) {
  const s = $(sashId);
  s.addEventListener('pointerdown', (e) => {
    e.preventDefault(); s.setPointerCapture(e.pointerId); s.classList.add('drag');
    const move = (ev) => onDrag(ev);
    const up = () => { s.classList.remove('drag'); s.removeEventListener('pointermove', move); s.removeEventListener('pointerup', up); };
    s.addEventListener('pointermove', move); s.addEventListener('pointerup', up);
  });
}
const SHORTCUTS = { 'Ctrl+N': 'new', 'Ctrl+O': 'open', 'Ctrl+Shift+O': 'openFolder', 'Ctrl+S': 'save', 'Ctrl+Shift+S': 'saveAs', 'Ctrl+Alt+S': 'saveAll',
  'Ctrl+W': 'closeTab', 'Ctrl+,': 'settings', 'Ctrl+Q': 'quit', 'F5': 'run', 'F6': 'debug', 'F7': 'build', 'Shift+F5': 'stop', 'F8': 'check',
  'Ctrl+B': 'toggleSidebar', 'Ctrl+`': 'togglePanel', 'Ctrl+J': 'togglePanel', 'Ctrl+Shift+M': 'problems', 'F1': 'reference',
  'Ctrl+P': 'quickOpen', 'Ctrl+Shift+P': 'palette' };
function onKeyDown(e) {
  if (S.modalOpen) return;
  const ctrl = e.ctrlKey || e.metaKey;
  let name = e.key;
  if (e.code === 'Backquote') name = '`';
  else if (name.length === 1) name = name.toUpperCase();
  if (ctrl && !e.altKey) {                                  // zoom: layout independent
    let z = null;
    if (e.key === '=' || e.key === '+' || e.code === 'NumpadAdd') z = 1;
    else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') z = -1;
    else if (e.code === 'Digit0' || e.code === 'Numpad0' || e.key === '0') z = 0;
    if (z !== null) { e.preventDefault(); e.stopPropagation(); zoom(z); return; }
  }
  const combo = (ctrl ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + name;
  const id = SHORTCUTS[combo];
  if (id) { e.preventDefault(); e.stopPropagation(); CMD[id].run(); }
}

function renderWelcome() {
  const w = $('#welcome');
  w.replaceChildren(h('span', { class: 'welcome-logo', html: logoSvg() }), h('h1', { text: 'RIO Studio' }),
    h('p', { text: t('The development studio for the RIO language') }),
    ...[['New RIO file', 'Ctrl+N', 'new'], ['Open file', 'Ctrl+O', 'open'], ['Open folder', 'Ctrl+Shift+O', 'openFolder'], ['New C library', '', 'newC']]
      .map(([l, a, id]) => h('button', { class: 'btn', onclick: () => CMD[id].run() }, t(l), h('span', { text: a }))));
}
function rebuildChrome() {
  applyI18n(); buildMenubar(); renderWelcome(); renderProblems(); renderLibs(); refreshExplorer(); termPrompt(); refreshRioInfo(); updateStatus();
  $('#cmdcenter').title = t('Go to file...');
}

async function saveSession() {
  await rio.setConfig({ files: S.docs.filter((d) => d.path).map((d) => d.path), folder: S.root || '' });
}
let closing = false;
async function onCloseRequest() {
  if (closing) return; closing = true;
  try {
    await saveSession();
    for (const d of S.docs.slice()) if (!(await confirmClose(d))) return;
    rio.win.forceClose();
  } finally { closing = false; }
}
async function openPaths(list) {
  for (const p of list) if (await rio.fs.isDir(p)) await setRoot(p);
  for (const p of list) {
    if (await rio.fs.isDir(p)) continue;
    if (!S.root) await setRoot(dirname(p));
    if (await rio.fs.exists(p)) await openFile(p); else createDoc(null, '');
  }
}

/* ======================================================================== boot */
async function boot() {
  const info = await rio.init();
  S.cfg = info.cfg; S.rio = info.rio; S.home = info.home; S.iconUrl = info.iconUrl; S.version = info.version;
  LANG = resolveLang(S.cfg.lang, info.locale);
  document.documentElement.dataset.theme = S.cfg.dark ? 'dark' : 'light';
  $('#tb-logo').innerHTML = logoSvg();

  const cfgReq = { paths: { vs: '../../node_modules/monaco-editor/min/vs' } };
  if (LANG === 'fr') cfgReq['vs/nls'] = { availableLanguages: { '*': 'fr' } };
  window.require.config(cfgReq);
  window.MonacoEnvironment = { getWorkerUrl: () => new URL('monaco-worker.js', location.href).href };
  await new Promise((res, rej) => window.require(['vs/editor/editor.main'], res, rej));
  monaco = window.monaco; S.monaco = monaco;
  window.registerRioLanguages(monaco);

  editor = monaco.editor.create($('#editor'), {
    model: null, theme: S.cfg.scheme || (S.cfg.dark ? 'rio-dark' : 'rio-light'),
    fontFamily: "'JetBrains Mono','Fira Code','DejaVu Sans Mono',monospace", fontSize: S.cfg.fontSize, fontLigatures: false,
    automaticLayout: true, glyphMargin: true, minimap: { enabled: true }, scrollBeyondLastLine: false,
    renderLineHighlight: 'all', bracketPairColorization: { enabled: true }, matchBrackets: 'always', smoothScrolling: true,
    cursorBlinking: 'smooth', padding: { top: 6 }, fixedOverflowWidgets: true, tabSize: 2, insertSpaces: true,
    quickSuggestions: { other: true, comments: false, strings: false }, wordBasedSuggestions: 'currentDocument',
    mouseWheelZoom: false, guides: { indentation: true }, accessibilitySupport: 'off',
  });
  editor.onDidChangeCursorPosition(() => updateStatus());

  const provider = (withLang) => ({
    triggerCharacters: [], provideCompletionItems(model, pos) {
      const w = model.getWordUntilPosition(pos);
      const range = { startLineNumber: pos.lineNumber, endLineNumber: pos.lineNumber, startColumn: w.startColumn, endColumn: w.endColumn };
      const K = monaco.languages.CompletionItemKind;
      const out = [];
      if (withLang) {
        for (const k of window.RIO_KEYWORDS.concat(['turn'])) out.push({ label: k, kind: K.Keyword, insertText: k, range });
        for (const l of S.libs) out.push({ label: l.name, kind: K.Module, detail: t('Library'), insertText: l.name, range });
      }
      for (const f of RIO_API) out.push({ label: f, kind: K.Function, insertText: f, range, detail: 'rio.h' });
      return { suggestions: out };
    },
  });
  monaco.languages.registerCompletionItemProvider('rio', provider(true));
  monaco.languages.registerCompletionItemProvider('c', provider(false));

  // chrome
  applyIcons(document);
  applyI18n(); buildMenubar(); renderWelcome();
  termCon = new Con($('#term-out')); toolCon = new Con($('#tool-out'));
  wireTerminal(); wireProcEvents(); wireExplorer();
  $('#pane-problems').append(); renderProblems();
  $('#tb-logo').addEventListener('dblclick', () => rio.win.close());
  $('#cmdcenter').onclick = () => openPalette('files');
  $('#w-min').onclick = () => rio.win.minimize();
  $('#w-max').onclick = () => rio.win.toggleMaximize();
  $('#w-close').onclick = () => rio.win.close();
  $('#tg-sidebar').onclick = () => CMD.toggleSidebar.run();
  $('#tg-panel').onclick = () => CMD.togglePanel.run();
  $('#act-explorer').onclick = () => setSideView('explorer');
  $('#act-libs').onclick = () => setSideView('libs');
  $('#act-settings').onclick = () => settingsDialog();
  $('#st-problems').onclick = () => showPanel('problems');
  $('#st-rio').onclick = () => settingsDialog();
  $$('[data-cmd]').forEach((b) => { b.onclick = () => CMD[b.dataset.cmd].run(); });
  $$('.ptab').forEach((b) => { b.onclick = () => showPane(b.dataset.pane); });
  $('#pn-clear').onclick = () => { if (S.pane === 'terminal') termCon.clear(); else if (S.pane === 'output') toolCon.clear(); else { S.problems = []; for (const d of S.docs) clearProblems(d); } };
  $('#pn-close').onclick = () => setPanelVisible(false);
  $('#viewer-zoom').onclick = toggleViewerZoom; $('#viewer-img').onclick = toggleViewerZoom; $('#viewer-text').onclick = viewerEditAsText;
  $('#lb-add').onclick = libAddDialog; $('#lb-del').onclick = libRemove; $('#lb-refresh').onclick = refreshLibs;
  $('#lb-insert').onclick = () => S.selLib && insertImport(S.selLib);
  $('#lb-build').onclick = libBuildDialog; $('#lb-header').onclick = genHeader;
  wireSash('#sash-side', (e) => { const x = e.clientX - $('#activity').getBoundingClientRect().right; $('#sidebar').style.width = Math.max(160, Math.min(620, x)) + 'px'; });
  wireSash('#sash-panel', (e) => { const r = $('#center').getBoundingClientRect(); $('#panel').style.height = Math.max(80, Math.min(r.height - 120, r.bottom - e.clientY)) + 'px'; });
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('contextmenu', (e) => { if (!e.target.closest('#tree,.tab,.monaco-editor,input,.console')) e.preventDefault(); });

  rio.on('win:state', (s) => { $('#w-max').innerHTML = svg(s.maximized ? 'restore' : 'maximize'); $('#w-max').dataset.icoDone = '1'; });
  $('#w-max').innerHTML = svg(info.maximized ? 'restore' : 'maximize');
  rio.on('win:focus', (f) => { if (f) refreshExplorer(); });
  rio.on('app:close-request', onCloseRequest);
  rio.on('app:open-paths', openPaths);

  $('#view-explorer').hidden = S.cfg.sideView !== 'explorer'; $('#view-libs').hidden = S.cfg.sideView !== 'libs';
  setSidebarVisible(S.cfg.sidebar !== false, false);
  setPanelVisible(S.cfg.panel !== false, false);
  showPane('terminal');
  activate(null);
  termPrompt();

  refreshRioInfo(); rio.tool.header(); refreshLibs();
  if (info.open.length) await openPaths(info.open);
  else {
    if (S.cfg.folder && (await rio.fs.isDir(S.cfg.folder))) await setRoot(S.cfg.folder);
    for (const f of S.cfg.files || []) if (await rio.fs.exists(f)) await openFile(f);
  }
  refreshExplorer(); updateWindowTitle();
  if (!S.rio) { say(t('RIO not found - open Settings to set its path')); $('#st-rio').textContent = t('RIO not found'); }
  else say(t('Ready'));
  term.cwd = S.root || S.home; termCon.cwd = term.cwd; termPrompt();
}
boot().catch((err) => { console.error(err); document.body.append(h('pre', { style: 'color:#f88;padding:20px;user-select:text', text: 'RIO Studio failed to start:\n' + (err && err.stack || err) })); });
})();
