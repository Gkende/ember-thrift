const { app, BrowserWindow, ipcMain, screen, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const power = require('./power');

app.setName('Ember');
app.commandLine.appendSwitch('lang', 'en-US'); // English everywhere, whatever the Windows language
// Developer-only: run a test copy with its own data folder, beside an installed Ember.
if (!app.isPackaged && process.env.EMBER_USERDATA) app.setPath('userData', process.env.EMBER_USERDATA);
if (!app.requestSingleInstanceLock()) app.quit();

// ---------- settings (one small JSON file, nothing else) ----------
const DEFAULTS = {
  animation: 'embers',
  speed: 1,
  fps: 30,
  calmWhenOn: true,
  accent: 'ember',
  monitors: { mode: 'app', perDisplay: {}, spanAnimation: 'aurora', autoAmbient: false },
  dimEnabled: false,
  dimLevel: 40,
  checkUpdates: true,
  state: { previousScheme: null, thriftScheme: null, previousBrightness: null },
};
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings = structuredClone(DEFAULTS);

function deepMerge(base, extra) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(extra || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object'
      ? deepMerge(base[k], v) : v;
  }
  return out;
}
function loadSettings() {
  try { settings = deepMerge(DEFAULTS, JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))); }
  catch { settings = structuredClone(DEFAULTS); }
}
function saveSettings() {
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
}

// ---------- windows ----------
let mainWin = null;
let ambientWins = [];

function createMain() {
  mainWin = new BrowserWindow({
    width: 1040, height: 700, minWidth: 780, minHeight: 580,
    frame: false, backgroundColor: '#07070c', show: false,
    title: 'Ember', icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  mainWin.removeMenu();
  mainWin.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWin.once('ready-to-show', () => mainWin.show());
  // Developer-only screenshot hook (never active in the installed app).
  if (!app.isPackaged && process.env.EMBER_SHOT) {
    mainWin.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 1500));
      if (process.env.EMBER_SHOT_JS) console.log('shot-js:', await mainWin.webContents.executeJavaScript(process.env.EMBER_SHOT_JS).catch((e) => 'ERR ' + e.message));
      mainWin.setAlwaysOnTop(true); mainWin.focus(); mainWin.webContents.invalidate();
      await new Promise((r) => setTimeout(r, 1200));
      fs.writeFileSync(process.env.EMBER_SHOT, (await mainWin.webContents.capturePage()).toPNG());
      app.exit(0);
    });
  }
  mainWin.on('closed', () => { mainWin = null; closeAmbient(); });
  // Links open in the real browser, never inside the app.
  mainWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  mainWin.webContents.on('will-navigate', (e) => e.preventDefault());
}

function displayList() {
  const primary = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => ({
    id: String(d.id), index: i + 1, label: d.label || `Display ${i + 1}`, primary: d.id === primary,
    bounds: d.bounds, scaleFactor: d.scaleFactor,
  }));
}

function worldBounds(displays) {
  const minX = Math.min(...displays.map((d) => d.bounds.x));
  const minY = Math.min(...displays.map((d) => d.bounds.y));
  const maxX = Math.max(...displays.map((d) => d.bounds.x + d.bounds.width));
  const maxY = Math.max(...displays.map((d) => d.bounds.y + d.bounds.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function closeAmbient() {
  for (const w of ambientWins) if (!w.isDestroyed()) w.close();
  ambientWins = [];
  mainWin?.webContents.send('ambient:changed', false);
}

function startAmbient() {
  closeAmbient();
  const displays = displayList();
  const world = worldBounds(displays);
  const m = settings.monitors;
  for (const d of displays) {
    const anim = m.mode === 'span' ? m.spanAnimation : (m.perDisplay[d.id] || settings.animation);
    if (!anim || anim === 'none') continue;
    const config = {
      animation: anim, speed: settings.speed, fps: settings.fps, accent: settings.accent,
      span: m.mode === 'span',
      view: m.mode === 'span'
        ? { x: d.bounds.x - world.x, y: d.bounds.y - world.y, width: d.bounds.width, height: d.bounds.height }
        : { x: 0, y: 0, width: d.bounds.width, height: d.bounds.height },
      world: m.mode === 'span' ? { width: world.width, height: world.height } : { width: d.bounds.width, height: d.bounds.height },
      label: `${d.index}`,
    };
    const w = new BrowserWindow({
      x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
      frame: false, backgroundColor: '#000000', skipTaskbar: true, resizable: false, movable: false,
      fullscreenable: true, show: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
    });
    w.removeMenu();
    w.loadFile(path.join(__dirname, 'renderer', 'ambient.html'), { query: { c: JSON.stringify(config) } });
    w.once('ready-to-show', () => { w.setFullScreen(true); w.show(); });
    w.on('closed', () => { ambientWins = ambientWins.filter((x) => x !== w); if (!ambientWins.length) mainWin?.webContents.send('ambient:changed', false); });
    ambientWins.push(w);
  }
  if (ambientWins.length) mainWin?.webContents.send('ambient:changed', true);
  return ambientWins.length;
}

// ---------- power ----------
async function powerStatus() {
  if (!power.isWindows) return { supported: false, on: false, scheme: 'Windows only' };
  const active = await power.getActiveScheme();
  const on = !!active.guid && (active.guid === power.POWER_SAVER || active.guid === settings.state.thriftScheme);
  return { supported: true, on, scheme: power.englishName(active.guid, settings.state.thriftScheme), guid: active.guid };
}

async function setThrift(on) {
  if (!power.isWindows) throw new Error('Ember only controls power on Windows.');
  const active = await power.getActiveScheme();
  if (on) {
    const saver = await power.ensurePowerSaverScheme();
    if (active.guid && active.guid !== saver) settings.state.previousScheme = active.guid;
    settings.state.thriftScheme = saver;
    await power.setActive(saver);
    if (settings.dimEnabled) {
      const current = await power.getBrightness();
      if (current !== null) {
        settings.state.previousBrightness = current;
        if (current > settings.dimLevel) await power.setBrightness(settings.dimLevel);
      }
    }
    saveSettings();
    if (settings.monitors.mode !== 'app' && settings.monitors.autoAmbient) startAmbient();
  } else {
    const back = settings.state.previousScheme && settings.state.previousScheme !== settings.state.thriftScheme
      ? settings.state.previousScheme : power.BALANCED;
    await power.setActive(back).catch(() => power.setActive(power.BALANCED));
    if (settings.state.previousBrightness !== null) {
      await power.setBrightness(settings.state.previousBrightness);
      settings.state.previousBrightness = null;
    }
    saveSettings();
    closeAmbient();
  }
  return powerStatus();
}

// ---------- erase everything ----------
async function deleteAllData({ restorePower }) {
  closeAmbient();
  if (restorePower) {
    try { if ((await powerStatus()).on) await setThrift(false); } catch { /* keep going: erasing matters more */ }
  }
  await session.defaultSession.clearStorageData();
  await session.defaultSession.clearCache();
  try { fs.rmSync(settingsFile(), { force: true }); } catch { /* already gone */ }
  // Downloaded-but-not-installed updates live in their own folder.
  if (process.env.LOCALAPPDATA) {
    try { fs.rmSync(path.join(process.env.LOCALAPPDATA, 'ember-thrift-updater'), { recursive: true, force: true }); } catch { /* not there */ }
  }
  settings = structuredClone(DEFAULTS);

  // Chromium keeps some files open while Ember runs, so a tiny one-shot command
  // removes Ember's whole data folder a moment after the app has closed.
  const dir = app.getPath('userData');
  if (process.platform === 'win32' && path.basename(dir) === 'Ember') {
    // Verbatim so Node doesn't add \" escapes, which cmd.exe can't read.
    spawn('cmd.exe', ['/d /s /c', `"ping 127.0.0.1 -n 4 >nul & rmdir /s /q "${dir}""`], {
      detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true,
    }).unref();
  }
  setTimeout(() => app.exit(0), 300);
  return true;
}

// ---------- updates ----------
// One check when Ember opens (and when you press "Check for updates"): it asks GitHub
// whether a newer release exists. Nothing is downloaded unless you say yes, and
// nothing about you is sent. When the window closes, nothing keeps checking.
let updater = null;
function getUpdater() {
  if (updater) return updater;
  updater = require('electron-updater').autoUpdater;
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  updater.logger = null;
  const send = (type, data = {}) => mainWin?.webContents.send('update:event', { type, ...data });
  updater.on('update-available', (i) => send('available', { version: i.version }));
  updater.on('update-not-available', () => send('none'));
  updater.on('download-progress', (p) => send('progress', { percent: Math.round(p.percent) }));
  updater.on('update-downloaded', (i) => send('ready', { version: i.version }));
  updater.on('error', (e) => send('error', { message: 'Could not reach the update server. Check your connection and try again.' }));
  return updater;
}
async function checkForUpdates() {
  if (!app.isPackaged && !process.env.EMBER_FORCE_UPDATE_CHECK) {
    mainWin?.webContents.send('update:event', { type: 'error', message: 'Update checks only run in the installed app.' });
    return false;
  }
  const u = getUpdater();
  if (!app.isPackaged) u.forceDevUpdateConfig = true;
  try { await u.checkForUpdates(); return true; } catch { return false; } // errors arrive via the 'error' event
}

// ---------- IPC ----------
ipcMain.handle('update:check', () => checkForUpdates());
ipcMain.handle('update:download', () => getUpdater().downloadUpdate().then(() => true, () => false));
ipcMain.handle('update:install', () => { getUpdater().quitAndInstall(false, true); return true; });
ipcMain.handle('settings:get', () => settings);
ipcMain.handle('settings:set', (_e, patch) => {
  const clean = { ...(patch || {}) };
  delete clean.state; // power bookkeeping is owned by this process only
  settings = deepMerge(settings, clean);
  saveSettings();
  return settings;
});
ipcMain.handle('displays:get', () => displayList());
ipcMain.handle('power:status', () => powerStatus());
// Windows' own error text is in the PC's language, so the app shows its own English message.
ipcMain.handle('power:set', (_e, on) => setThrift(!!on).catch((e) => {
  const known = /^(Ember only|Windows could not|Bad power plan)/.test(e.message || '');
  throw new Error(known ? e.message : "Windows wouldn't switch power plans. Please try again.");
}));
ipcMain.handle('ambient:start', () => startAmbient());
ipcMain.handle('ambient:stop', () => closeAmbient());
ipcMain.handle('data:delete', (_e, opts) => deleteAllData(opts || {}));
ipcMain.handle('data:path', () => app.getPath('userData'));
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.on('window:minimize', () => mainWin?.minimize());
ipcMain.on('window:maximize', () => { if (!mainWin) return; mainWin.isMaximized() ? mainWin.unmaximize() : mainWin.maximize(); });
ipcMain.on('window:close', () => mainWin?.close());

app.on('second-instance', () => { if (mainWin) { if (mainWin.isMinimized()) mainWin.restore(); mainWin.focus(); } });

app.whenReady().then(() => {
  loadSettings();
  createMain();
  if (settings.checkUpdates && (app.isPackaged || process.env.EMBER_FORCE_UPDATE_CHECK)) {
    mainWin.webContents.once('did-finish-load', () => setTimeout(checkForUpdates, 2500));
  }
  const notify = () => mainWin?.webContents.send('displays:changed', displayList());
  screen.on('display-added', notify);
  screen.on('display-removed', notify);
  screen.on('display-metrics-changed', notify);
});

// Closing the window quits Ember completely: no tray icon, no background service.
app.on('window-all-closed', () => app.quit());
