// 紙研 電腦版 — 畫面與主程式之間的安全橋樑 · 作者:ArchieKUO
'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const inv = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
const on = (ch, fn) => { const h = (_e, ...a) => fn(...a); ipcRenderer.on(ch, h); return () => ipcRenderer.removeListener(ch, h); };

contextBridge.exposeInMainWorld('zy', {
  info: () => inv('app:info'),
  pendingOpen: () => inv('app:pending-open'),
  closeNow: () => inv('app:close-now'),
  getSettings: () => inv('settings:get'),
  setSettings: patch => inv('settings:set', patch),
  listFolder: () => inv('folder:list'),
  searchFolder: q => inv('folder:search', q),
  chooseFolder: () => inv('folder:choose'),
  openFolder: () => inv('folder:open'),
  readFile: p => inv('file:read', p),
  statFile: p => inv('file:stat', p),
  writeFile: (p, data) => inv('file:write', p, data),
  uniquePath: (folder, base, ext) => inv('file:unique', folder, base, ext),
  renameFile: (p, base) => inv('file:rename', p, base),
  copyFile: p => inv('file:copy', p),
  trashFile: p => inv('file:trash', p),
  revealFile: p => inv('file:reveal', p),
  openDialog: kind => inv('file:open-dialog', kind),
  saveDialog: (defaultPath, kind) => inv('file:save-dialog', defaultPath, kind),
  exportPdf: opts => inv('pdf:export', opts),
  fetchImage: url => inv('net:image', url),
  setTheme: v => inv('theme:set', v),
  openExternal: url => inv('shell:external', url),
  setTitle: t => inv('win:title', t),
  setOverlay: c => inv('win:overlay', c),
  platform: process.platform,
  paste: () => inv('edit:paste'),
  pastePlain: () => inv('edit:paste-plain'),
  pathForFile: f => { try { return webUtils.getPathForFile(f); } catch { return ''; } },
  onOpenFile: fn => on('app:open-file', fn),
  onBeforeClose: fn => on('app:before-close', fn),
  onFolderChanged: fn => on('folder:changed', fn),
  onThemeChanged: fn => on('theme:changed', fn),
});
