// 紙研 電腦版 — 主程式（main process）
// 作者:ArchieKUO
'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme, protocol, net, Menu, clipboard, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const { pathToFileURL } = require('url');

const APP_ID = 'tw.archiekuo.zhiyan';
const DIST = path.join(__dirname, 'dist');
const PRINT_TMP = path.join(os.tmpdir(), 'zhiyan-print');
const DOC_EXT = new Set(['.docx', '.pdf', '.txt', '.md']);

app.setAppUserModelId(APP_ID);
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

// ---------- 單一執行個體：第二次開檔時交給已開啟的視窗 ----------
if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}

let win = null;
let allowClose = false;
const pendingOpen = [];

function filesFromArgv(argv) {
  return argv.slice(1)
    .filter(a => !a.startsWith('-') && a !== '.')
    .map(a => path.resolve(a))
    .filter(p => DOC_EXT.has(path.extname(p).toLowerCase()) && fs.existsSync(p));
}

app.on('second-instance', (_e, argv) => {
  const files = filesFromArgv(argv);
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
    files.forEach(f => win.webContents.send('app:open-file', f));
  } else {
    pendingOpen.push(...files);
  }
});

// ---------- 設定 ----------
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');
let settings = {};
function loadSettings() {
  try { settings = JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')) || {}; } catch { settings = {}; }
}
let settingsTimer = null;
function saveSettingsSoon() {
  clearTimeout(settingsTimer);
  settingsTimer = setTimeout(saveSettingsNow, 300);
}
function saveSettingsNow() {
  clearTimeout(settingsTimer);
  try {
    fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true });
    const tmp = SETTINGS_FILE() + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf8');
    fs.renameSync(tmp, SETTINGS_FILE());
  } catch (e) { console.error('settings save failed', e); }
}

// ---------- Google 雲端硬碟位置 ----------
function detectGoogleDrive() {
  const names = ['我的雲端硬碟', 'My Drive'];
  if (process.platform === 'win32') {
    for (let c = 67; c <= 90; c++) { // C..Z
      const root = String.fromCharCode(c) + ':\\';
      for (const n of names) {
        const p = path.join(root, n);
        try { if (fs.statSync(p).isDirectory()) return p; } catch { /* 沒有 */ }
      }
    }
  }
  const home = os.homedir();
  // 鏡像模式：C:\Users\名字\我的雲端硬碟
  for (const n of names) {
    const p = path.join(home, n);
    try { if (fs.statSync(p).isDirectory()) return p; } catch { /* 沒有 */ }
  }
  for (const n of ['Google Drive', 'Google 雲端硬碟', 'GoogleDrive']) {
    for (const sub of ['', ...names]) {
      const p = path.join(home, n, sub);
      try { if (fs.statSync(p).isDirectory()) return p; } catch { /* 沒有 */ }
    }
  }
  return null;
}

function ensureFolder() {
  if (settings.folder) {
    try { if (fs.statSync(settings.folder).isDirectory()) return settings.folder; } catch { /* 資料夾不見了 */ }
  }
  const drive = detectGoogleDrive();
  const base = drive || app.getPath('documents');
  const folder = path.join(base, '紙研');
  try { fs.mkdirSync(folder, { recursive: true }); } catch (e) { console.error(e); }
  settings.folder = folder;
  settings.folderOnDrive = !!drive;
  saveSettingsSoon();
  return folder;
}

// ---------- 視窗 ----------
const TOPBAR_H = 40;
function overlayColors(dark, c) {
  return { color: (c && c.color) || (dark ? '#1a202b' : '#ffffff'), symbolColor: (c && c.symbolColor) || (dark ? '#e8ecf3' : '#1c2333'), height: TOPBAR_H };
}
function createWindow() {
  const st = settings.window || {};
  const work = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(st.width || 1360, work.width),
    height: Math.min(st.height || 860, work.height),
    x: st.x, y: st.y,
    minWidth: 980, minHeight: 620,
    show: false,
    title: '紙研',
    icon: path.join(__dirname, 'build', 'icon.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f131a' : '#e4e8ef',
    autoHideMenuBar: true,
    // 標題列和頁籤併成一行：系統的「─ □ ✕」疊在畫面右上角
    titleBarStyle: 'hidden',
    titleBarOverlay: overlayColors(nativeTheme.shouldUseDarkColors),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });
  if (st.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.loadURL('app://zhiyan/index.html');

  const remember = () => {
    if (!win || win.isDestroyed()) return;
    const max = win.isMaximized();
    const b = max ? (settings.window || {}) : win.getBounds();
    settings.window = { x: b.x, y: b.y, width: b.width, height: b.height, maximized: max };
    saveSettingsSoon();
  };
  win.on('resize', remember);
  win.on('move', remember);
  win.on('maximize', remember);
  win.on('unmaximize', remember);

  // 關閉前先讓畫面把文件存好
  win.on('close', e => {
    if (allowClose) return;
    e.preventDefault();
    win.webContents.send('app:before-close');
    setTimeout(() => { if (win && !win.isDestroyed() && !allowClose) { allowClose = true; win.close(); } }, 8000);
  });
  win.on('closed', () => { win = null; });

  // 不讓頁面被導到別的網址；外部連結用預設瀏覽器開
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.session.setSpellCheckerLanguages(['en-US']);
  win.webContents.session.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'local-fonts' || perm === 'clipboard-read' || perm === 'clipboard-sanitized-write'));
  win.webContents.session.setPermissionCheckHandler((_wc, perm) => perm === 'local-fonts' || perm === 'clipboard-read' || perm === 'clipboard-sanitized-write');

  // 右鍵選單（含英文拼字建議）
  win.webContents.on('context-menu', (_e, p) => {
    const items = [];
    if (p.misspelledWord) {
      (p.dictionarySuggestions || []).slice(0, 6).forEach(s => items.push({ label: s, click: () => win.webContents.replaceMisspelling(s) }));
      if (!items.length) items.push({ label: '沒有拼字建議', enabled: false });
      items.push({ label: '加入字典', click: () => win.webContents.session.addWordToSpellCheckerDictionary(p.misspelledWord) });
      items.push({ type: 'separator' });
    }
    if (p.linkURL && /^https?:/i.test(p.linkURL)) {
      items.push({ label: '開啟連結', click: () => shell.openExternal(p.linkURL) });
      items.push({ label: '複製連結', click: () => clipboard.writeText(p.linkURL) });
      items.push({ type: 'separator' });
    }
    const f = p.editFlags || {};
    if (p.isEditable) {
      items.push({ label: '剪下', accelerator: 'CmdOrCtrl+X', role: 'cut', enabled: f.canCut });
      items.push({ label: '複製', accelerator: 'CmdOrCtrl+C', role: 'copy', enabled: f.canCopy });
      items.push({ label: '貼上', accelerator: 'CmdOrCtrl+V', role: 'paste', enabled: f.canPaste });
      items.push({ label: '貼上純文字', accelerator: 'CmdOrCtrl+Shift+V', role: 'pasteAndMatchStyle', enabled: f.canPaste });
      items.push({ type: 'separator' });
      items.push({ label: '全選', accelerator: 'CmdOrCtrl+A', role: 'selectAll' });
    } else if (p.selectionText) {
      items.push({ label: '複製', accelerator: 'CmdOrCtrl+C', role: 'copy' });
    }
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
}

// ---------- 自訂協定：app://zhiyan/ 讀 dist，app://zhiyan/print-tmp/ 讀列印暫存 ----------
function registerProtocol() {
  protocol.handle('app', req => {
    const u = new URL(req.url);
    let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    let base = DIST;
    if (rel.startsWith('print-tmp/')) { base = PRINT_TMP; rel = rel.slice('print-tmp/'.length); }
    const full = path.normalize(path.join(base, rel));
    if (!full.startsWith(base)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(full).toString());
  });
}

// ---------- 檔案工具 ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function atomicWrite(file, data) {
  const dir = path.dirname(file);
  await fsp.mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `.~${path.basename(file)}.${process.pid}.tmp`);
  await fsp.writeFile(tmp, data);
  let lastErr = null;
  for (let i = 0; i < 6; i++) {
    try { await fsp.rename(tmp, file); return; } catch (e) { lastErr = e; await sleep(150 * (i + 1)); }
  }
  // 原檔被別的程式鎖住時，改成直接覆寫
  try { await fsp.writeFile(file, data); await fsp.unlink(tmp).catch(() => {}); return; } catch (e) { lastErr = e; }
  await fsp.unlink(tmp).catch(() => {});
  throw lastErr;
}

function friendlyError(e) {
  const c = e && e.code;
  if (c === 'EBUSY' || c === 'EPERM' || c === 'EACCES') return '檔案正被其他程式使用中（例如 Word），或沒有寫入權限';
  if (c === 'ENOSPC') return '磁碟空間不足';
  if (c === 'ENOENT') return '找不到檔案或資料夾';
  return (e && e.message) || '未知錯誤';
}

async function uniquePath(folder, base, ext) {
  base = base.replace(/[\\/:*?"<>|]+/g, '_').trim() || '未命名文件';
  let p = path.join(folder, base + ext);
  for (let i = 2; fs.existsSync(p); i++) p = path.join(folder, `${base} (${i})${ext}`);
  return p;
}

async function listFolder(folder) {
  const out = [];
  let ents = [];
  try { ents = await fsp.readdir(folder, { withFileTypes: true }); } catch (e) { return { error: friendlyError(e), files: [] }; }
  for (const d of ents) {
    if (!d.isFile()) continue;
    const name = d.name;
    if (name.startsWith('~$') || name.startsWith('.~') || name.startsWith('.')) continue;
    const ext = path.extname(name).toLowerCase();
    if (!DOC_EXT.has(ext)) continue;
    try {
      const st = await fsp.stat(path.join(folder, name));
      out.push({ name, path: path.join(folder, name), ext, size: st.size, mtime: st.mtimeMs });
    } catch { /* 檔案剛被刪 */ }
  }
  return { files: out };
}

// 搜尋資料夾內所有 .docx / .txt 的內容
async function searchFolder(folder, q) {
  const JSZip = require('jszip');
  q = String(q || '').toLowerCase();
  if (!q) return [];
  const { files } = await listFolder(folder);
  const hits = [];
  for (const f of files) {
    let text = '';
    try {
      if (f.ext === '.docx') {
        const zip = await JSZip.loadAsync(await fsp.readFile(f.path));
        const xml = await zip.file('word/document.xml')?.async('string') || '';
        text = xml.replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
          .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
      } else if (f.ext === '.txt' || f.ext === '.md') {
        text = await fsp.readFile(f.path, 'utf8');
      }
    } catch { continue; }
    const name = f.name.toLowerCase();
    const i = text.toLowerCase().indexOf(q);
    if (i >= 0 || name.includes(q)) {
      const snippet = i >= 0 ? text.slice(Math.max(0, i - 24), i + q.length + 40).replace(/\s+/g, ' ').trim() : '';
      hits.push({ path: f.path, snippet });
    }
  }
  return hits;
}

// ---------- 資料夾變動監看 ----------
let watcher = null;
let watchTimer = null;
function watchFolder(folder) {
  try { watcher && watcher.close(); } catch { /* ignore */ }
  watcher = null;
  try {
    watcher = fs.watch(folder, { persistent: false }, () => {
      clearTimeout(watchTimer);
      watchTimer = setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.send('folder:changed'); }, 400);
    });
    watcher.on('error', () => {});
  } catch { /* 有些網路磁碟不支援 */ }
}

// ---------- 匯出文字 PDF ----------
async function exportPdf(opts) {
  await fsp.mkdir(PRINT_TMP, { recursive: true });
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const htmlFile = path.join(PRINT_TMP, `print-${id}.html`);
  await fsp.writeFile(htmlFile, opts.html, 'utf8');
  const pw = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { sandbox: true, contextIsolation: true, javascript: true } });
  try {
    await pw.loadURL(`app://zhiyan/print-tmp/print-${id}.html`);
    await pw.webContents.executeJavaScript(`(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})));return true})()`);
    const pdf = await pw.webContents.printToPDF({
      pageSize: opts.pageSize,
      landscape: !!opts.landscape,
      margins: opts.margins,
      printBackground: true,
      displayHeaderFooter: !!opts.displayHeaderFooter,
      headerTemplate: opts.headerTemplate || '<span></span>',
      footerTemplate: opts.footerTemplate || '<span></span>',
      generateDocumentOutline: true,
      generateTaggedPDF: true,
    });
    await atomicWrite(opts.outPath, pdf);
    return { ok: true, path: opts.outPath, size: pdf.length };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  } finally {
    try { pw.destroy(); } catch { /* ignore */ }
    fsp.unlink(htmlFile).catch(() => {});
  }
}

// ---------- IPC ----------
function registerIpc() {
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    folder: ensureFolder(),
    folderOnDrive: !!settings.folderOnDrive,
    drivePath: detectGoogleDrive(),
    platform: process.platform,
    dark: nativeTheme.shouldUseDarkColors,
  }));
  ipcMain.handle('app:pending-open', () => pendingOpen.splice(0));
  ipcMain.handle('app:close-now', () => { saveSettingsNow(); allowClose = true; if (win) win.close(); });

  ipcMain.handle('settings:get', () => settings.ui || {});
  ipcMain.handle('settings:set', (_e, patch) => { settings.ui = { ...(settings.ui || {}), ...(patch || {}) }; saveSettingsSoon(); return true; });

  ipcMain.handle('folder:list', async () => { const f = ensureFolder(); watchFolder(f); return { folder: f, ...(await listFolder(f)) }; });
  ipcMain.handle('folder:search', async (_e, q) => searchFolder(ensureFolder(), q));
  ipcMain.handle('folder:choose', async () => {
    const r = await dialog.showOpenDialog(win, { title: '選擇紙研資料夾', defaultPath: settings.folder, properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    settings.folder = r.filePaths[0];
    settings.folderOnDrive = !!detectGoogleDrive() && settings.folder.startsWith(detectGoogleDrive());
    saveSettingsSoon();
    watchFolder(settings.folder);
    return settings.folder;
  });
  ipcMain.handle('folder:open', () => shell.openPath(ensureFolder()));

  ipcMain.handle('file:read', async (_e, p) => {
    try { const buf = await fsp.readFile(p); const st = await fsp.stat(p); return { ok: true, data: new Uint8Array(buf), mtime: st.mtimeMs }; }
    catch (e) { return { ok: false, error: friendlyError(e) }; }
  });
  ipcMain.handle('file:stat', async (_e, p) => { try { const st = await fsp.stat(p); return { mtime: st.mtimeMs, size: st.size }; } catch { return null; } });
  ipcMain.handle('file:write', async (_e, p, data) => {
    try { await atomicWrite(p, Buffer.from(data)); const st = await fsp.stat(p); return { ok: true, mtime: st.mtimeMs }; }
    catch (e) { return { ok: false, error: friendlyError(e) }; }
  });
  ipcMain.handle('file:unique', (_e, folder, base, ext) => uniquePath(folder || ensureFolder(), base, ext));
  ipcMain.handle('file:rename', async (_e, p, newBase) => {
    const ext = path.extname(p);
    const clean = String(newBase || '').replace(/[\\/:*?"<>|]+/g, '_').trim();
    if (!clean) return { ok: false, error: '檔名不能空白' };
    const target = path.join(path.dirname(p), clean + ext);
    if (target === p) return { ok: true, path: p };
    if (fs.existsSync(target)) return { ok: false, error: '同一個資料夾已經有這個檔名' };
    try { await fsp.rename(p, target); return { ok: true, path: target }; } catch (e) { return { ok: false, error: friendlyError(e) }; }
  });
  ipcMain.handle('file:copy', async (_e, p) => {
    try { const ext = path.extname(p); const t = await uniquePath(path.dirname(p), path.basename(p, ext) + ' 副本', ext); await fsp.copyFile(p, t); return { ok: true, path: t }; }
    catch (e) { return { ok: false, error: friendlyError(e) }; }
  });
  ipcMain.handle('file:trash', async (_e, p) => { try { await shell.trashItem(p); return { ok: true }; } catch (e) { return { ok: false, error: friendlyError(e) }; } });
  ipcMain.handle('file:reveal', (_e, p) => { shell.showItemInFolder(p); return true; });
  ipcMain.handle('file:open-dialog', async (_e, kind) => {
    const filters = kind === 'image'
      ? [{ name: '圖片', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'] }]
      : [{ name: '文件', extensions: ['docx', 'pdf', 'txt', 'md'] }, { name: 'Word', extensions: ['docx'] }, { name: 'PDF', extensions: ['pdf'] }];
    const r = await dialog.showOpenDialog(win, { title: kind === 'image' ? '插入圖片' : '開啟檔案', defaultPath: ensureFolder(), properties: ['openFile', 'multiSelections'], filters });
    return r.canceled ? [] : r.filePaths;
  });
  ipcMain.handle('file:save-dialog', async (_e, defaultPath, kind) => {
    const filters = kind === 'pdf' ? [{ name: 'PDF', extensions: ['pdf'] }] : kind === 'txt' ? [{ name: '純文字', extensions: ['txt'] }] : [{ name: 'Word 文件', extensions: ['docx'] }];
    const r = await dialog.showSaveDialog(win, { title: kind === 'pdf' ? '匯出 PDF' : '另存新檔', defaultPath, filters });
    return r.canceled ? null : r.filePath;
  });

  ipcMain.handle('pdf:export', (_e, opts) => exportPdf(opts));

  ipcMain.handle('net:image', async (_e, url) => {
    try {
      if (!/^https?:/i.test(url)) return null;
      const r = await net.fetch(url);
      if (!r.ok) return null;
      const type = r.headers.get('content-type') || 'image/png';
      if (!type.startsWith('image/')) return null;
      return { type, data: new Uint8Array(await r.arrayBuffer()) };
    } catch { return null; }
  });

  ipcMain.handle('theme:set', (_e, v) => { nativeTheme.themeSource = ['light', 'dark'].includes(v) ? v : 'system'; settings.theme = nativeTheme.themeSource; saveSettingsSoon(); return nativeTheme.shouldUseDarkColors; });
  ipcMain.handle('shell:external', (_e, url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return true; });
  ipcMain.handle('win:title', (_e, t) => { if (win) win.setTitle(String(t || '紙研')); return true; });
  ipcMain.handle('win:overlay', (_e, c) => { try { if (win && win.setTitleBarOverlay) win.setTitleBarOverlay(overlayColors(nativeTheme.shouldUseDarkColors, c)); } catch { /* 不支援的系統 */ } return true; });
  ipcMain.handle('edit:paste', () => { if (win) win.webContents.paste(); return true; });
  ipcMain.handle('edit:paste-plain', () => { if (win) win.webContents.pasteAndMatchStyle(); return true; });
}

// ---------- 啟動 ----------
app.whenReady().then(() => {
  loadSettings();
  if (settings.theme) nativeTheme.themeSource = settings.theme;
  Menu.setApplicationMenu(null);
  registerProtocol();
  registerIpc();
  ensureFolder();
  pendingOpen.push(...filesFromArgv(process.argv));
  fsp.rm(PRINT_TMP, { recursive: true, force: true }).catch(() => {});
  createWindow();
  nativeTheme.on('updated', () => { if (win && !win.isDestroyed()) win.webContents.send('theme:changed', nativeTheme.shouldUseDarkColors); });
});

app.on('window-all-closed', () => { saveSettingsNow(); app.quit(); });
app.on('before-quit', () => saveSettingsNow());
