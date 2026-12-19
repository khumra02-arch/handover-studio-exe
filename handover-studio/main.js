'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');

const DEV = process.argv.includes('--dev');
const TEST = process.env.HS_TEST === '1';
if (process.env.HS_USER_DATA) app.setPath('userData', process.env.HS_USER_DATA);

let win = null;
const dataDir = () => path.join(app.getPath('userData'), 'data');
const NAMES = new Set(['settings', 'templates', 'sequences', 'history']);

/* ---------- storage (atomic JSON files with .bak) ---------- */
function filePath(name) {
  if (!NAMES.has(name)) throw new Error('Unknown store: ' + name);
  return path.join(dataDir(), name + '.json');
}
function readStore(name) {
  const f = filePath(name);
  for (const candidate of [f, f + '.bak']) {
    try {
      return JSON.parse(fs.readFileSync(candidate, 'utf8'));
    } catch (e) { /* try backup */ }
  }
  return null;
}
function writeStore(name, data) {
  const f = filePath(name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  if (fs.existsSync(f)) {
    try { fs.copyFileSync(f, f + '.bak'); } catch (e) { /* ignore */ }
  }
  fs.renameSync(tmp, f);
}

/* ---------- fonts (inlined into print documents) ---------- */
function fontCss() {
  const dir = path.join(__dirname, 'src', 'fonts');
  const face = (file, range) => {
    const b64 = fs.readFileSync(path.join(dir, file)).toString('base64');
    return `@font-face{font-family:'Cairo';font-weight:200 1000;font-style:normal;src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${range};}`;
  };
  return (
    face('cairo-arabic-wght-normal.woff2', 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC') +
    face('cairo-latin-wght-normal.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD')
  );
}

/* ---------- printing ---------- */
async function loadPrintWindow(html) {
  const tmp = path.join(os.tmpdir(), 'handover-studio-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.html');
  fs.writeFileSync(tmp, html);
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  await w.loadFile(tmp);
  await w.webContents.executeJavaScript('document.fonts ? document.fonts.ready.then(()=>true) : true').catch(() => null);
  return { w, tmp };
}
function cleanup(r) {
  try { if (r.w && !r.w.isDestroyed()) r.w.destroy(); } catch (e) { /* */ }
  try { fs.unlinkSync(r.tmp); } catch (e) { /* */ }
}

/* ---------- IPC ---------- */
function registerIpc() {
  ipcMain.handle('store:get', (e, name) => readStore(name));
  ipcMain.handle('store:set', (e, name, data) => { writeStore(name, data); return true; });

  /* Commit a printed batch: sequence counters + history together. */
  ipcMain.handle('batch:commit', (e, { sequences, history }) => {
    writeStore('sequences', sequences);
    writeStore('history', history);
    return true;
  });

  ipcMain.handle('fonts:css', () => fontCss());
  ipcMain.handle('assets:default', () => {
    const rd = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'src', 'assets', f)).toString('base64');
    return { logoMark: rd('logo-mark.png'), logoFull: rd('logo-full.png') };
  });

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(), name: app.getName(), dataPath: dataDir(), platform: process.platform, electron: process.versions.electron,
  }));
  ipcMain.handle('app:openData', () => shell.openPath(dataDir()));
  ipcMain.handle('app:reveal', (e, p) => { shell.showItemInFolder(p); return true; });

  ipcMain.handle('file:save', async (e, { defaultName, content, filters, base64 }) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: defaultName, filters: filters || [] });
    if (r.canceled || !r.filePath) return { canceled: true };
    fs.writeFileSync(r.filePath, base64 ? Buffer.from(content, 'base64') : content);
    return { ok: true, path: r.filePath };
  });
  ipcMain.handle('file:open', async (e, { filters }) => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: filters || [] });
    if (r.canceled || !r.filePaths[0]) return { canceled: true };
    return { ok: true, path: r.filePaths[0], content: fs.readFileSync(r.filePaths[0], 'utf8') };
  });

  /* Print or save a PDF. Returns {ok} only once the job really happened, so numbers are never wasted. */
  ipcMain.handle('print:run', async (e, { html, mode, defaultName, paper }) => {
    const r = await loadPrintWindow(html);
    try {
      const wc = r.w.webContents;
      const landscape = paper.w > paper.h;
      const pageSize = { width: Math.round(Math.min(paper.w, paper.h) * 1000), height: Math.round(Math.max(paper.w, paper.h) * 1000) }; // microns, portrait
      if (mode === 'pdf') {
        let target = null;
        if (TEST && process.env.HS_TEST_PDF) target = process.env.HS_TEST_PDF;
        else {
          const sel = await dialog.showSaveDialog(win, { defaultPath: defaultName || 'slips.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
          if (sel.canceled || !sel.filePath) return { canceled: true };
          target = sel.filePath;
        }
        const buf = await wc.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } });
        fs.writeFileSync(target, buf);
        return { ok: true, path: target, bytes: buf.length };
      }
      if (TEST) return { ok: true, test: true };
      return await new Promise((resolve) => {
        wc.print({ silent: false, printBackground: true, margins: { marginType: 'none' }, pageSize, landscape }, (success, reason) => {
          if (success) resolve({ ok: true });
          else if (/cancel/i.test(reason || '')) resolve({ canceled: true });
          else resolve({ error: reason || 'Print failed' });
        });
      });
    } catch (err) {
      return { error: String(err && err.message ? err.message : err) };
    } finally {
      cleanup(r);
    }
  });
}

/* ---------- window ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 680,
    title: 'Handover Studio', backgroundColor: '#f3f5f9',
    show: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  if (DEV) win.webContents.openDevTools({ mode: 'detach' });
  if (TEST) {
    win.webContents.on('console-message', (e, level, msg) => console.log('[renderer]', msg));
    win.webContents.on('render-process-gone', (e, d) => console.log('[renderer gone]', d.reason));
  }
}

const gotLock = TEST ? true : app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    registerIpc();
    if (!DEV) Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
