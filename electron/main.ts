import { app, BrowserWindow, Menu, dialog, ipcMain, nativeImage, net, screen, shell, type Rectangle } from 'electron';
import { existsSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { encryptedStorePath, loadEncryptedStore, saveEncryptedStore } from './store';

const HEX = /^#[0-9a-f]{6}$/i;
const UPDATE_FEED_URLS = [
  process.env.MOSQUE_UPDATE_FEED_URL,
  'https://github.com/kamaaloos/mosque-accountant/releases/latest/download/latest.json',
  'https://ndlusjtskjlzjn0c.public.blob.vercel-storage.com/downloads/mosque-accountant/latest.json'
].filter((url): url is string => typeof url === 'string' && /^https:\/\//i.test(url.trim()));

function parseSemver(value: string): [number, number, number] | null {
  const match = String(value).trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function isNewerVersion(remote: string, local: string): boolean {
  const a = parseSemver(remote);
  const b = parseSemver(local);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

function appIconPath() {
  if (app.isPackaged) {
    const fromResources = path.join(process.resourcesPath, 'app-icon.png');
    const fromDist = path.join(__dirname, '../dist/app-icon.png');
    return existsSync(fromResources) ? fromResources : fromDist;
  }
  return path.join(app.getAppPath(), 'public', 'app-icon.png');
}

function defaultWindowIcon() {
  const image = nativeImage.createFromPath(appIconPath());
  return image.isEmpty() ? undefined : image;
}

function supportMode() {
  return app.commandLine.hasSwitch('support') || process.argv.includes('--support') || process.env.MOSQUE_SUPPORT === '1';
}

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1440, area.width);
  const height = Math.min(920, area.height);
  const support = supportMode();
  const win = new BrowserWindow({
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2),
    width,
    height,
    minWidth: Math.min(1080, area.width),
    minHeight: Math.min(700, area.height),
    title: support ? 'Mosque Accountant Support' : 'Mosque Accountant',
    icon: defaultWindowIcon(),
    backgroundColor: '#f4f7f5',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#f4f7f5', symbolColor: '#1c2430', height: 48 },
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: support ? ['--mosque-support'] : []
    }
  });
  win.removeMenu();
  keepTaskbarVisible(win);
  if (!app.isPackaged) win.loadURL('http://localhost:5173');
  else win.loadFile(path.join(__dirname, '../dist/index.html'));
}

function keepTaskbarVisible(win: BrowserWindow) {
  if (process.platform !== 'win32') return;
  let fitting = false;
  let snapped = false;
  let normal: Rectangle = win.getBounds();

  const workArea = () => screen.getDisplayMatching(win.getBounds()).workArea;
  const remember = () => {
    if (fitting || win.isMaximized()) return;
    const bounds = win.getBounds();
    const area = workArea();
    const filling = Math.abs(bounds.x - area.x) <= 2 && Math.abs(bounds.y - area.y) <= 2 && Math.abs(bounds.width - area.width) <= 2 && Math.abs(bounds.height - area.height) <= 2;
    if (filling) return;
    snapped = false;
    normal = bounds;
  };
  const limitSize = () => {
    if (win.isDestroyed()) return;
    const area = workArea();
    win.setMaximumSize(area.width, area.height);
  };
  const placeInWorkArea = () => {
    if (fitting || win.isDestroyed() || !win.isMaximized()) return;
    const area = workArea();
    const bounds = win.getBounds();
    const covers = bounds.x < area.x - 1 || bounds.y < area.y - 1 || bounds.width > area.width + 1 || bounds.height > area.height + 1;
    if (!snapped && !covers) return;
    fitting = true;
    win.unmaximize();
    if (snapped) {
      snapped = false;
      win.setBounds(normal);
    } else {
      snapped = true;
      win.setMaximumSize(area.width, area.height);
      win.setBounds(area);
    }
    fitting = false;
  };

  limitSize();
  win.on('resize', remember);
  win.on('move', () => { remember(); limitSize(); });
  win.on('maximize', () => setImmediate(placeInWorkArea));
  const onMetrics = () => limitSize();
  screen.on('display-metrics-changed', onMetrics);
  win.on('closed', () => screen.removeListener('display-metrics-changed', onMetrics));
}
ipcMain.handle('support-mode', () => supportMode());
ipcMain.handle('app-version', () => app.getVersion());
ipcMain.handle('check-update', async (event) => {
  if (event.sender.isDestroyed() || supportMode()) {
    return { available: false, current: app.getVersion() };
  }
  const current = app.getVersion();
  let best: { version: string; downloadUrl: string; fileName: string } | null = null;
  for (const feed of UPDATE_FEED_URLS) {
    try {
      const res = await net.fetch(feed, { cache: 'no-store', redirect: 'follow' });
      if (!res.ok) continue;
      const cfg = (await res.json()) as {
        version?: unknown;
        downloadUrl?: unknown;
        url?: unknown;
        fallbackUrl?: unknown;
        fileName?: unknown;
      };
      const version = typeof cfg.version === 'string' ? cfg.version.trim() : '';
      const primary =
        (typeof cfg.downloadUrl === 'string' && cfg.downloadUrl.trim()) ||
        (typeof cfg.url === 'string' && cfg.url.trim()) ||
        '';
      const fallback = typeof cfg.fallbackUrl === 'string' ? cfg.fallbackUrl.trim() : '';
      const downloadUrl = /^https:\/\//i.test(primary) ? primary : fallback;
      const fileName = typeof cfg.fileName === 'string' ? cfg.fileName.trim() : '';
      if (!version || !downloadUrl || !/^https:\/\//i.test(downloadUrl) || !parseSemver(version)) continue;
      if (!best || isNewerVersion(version, best.version)) {
        best = { version, downloadUrl, fileName };
      }
    } catch {
      /* try next feed */
    }
  }
  if (!best) {
    return { available: false, current };
  }
  if (!isNewerVersion(best.version, current)) {
    return {
      available: false,
      current,
      version: best.version,
      downloadUrl: best.downloadUrl,
      fileName: best.fileName
    };
  }
  return { available: true, current, ...best };
});
ipcMain.handle('open-external', async (event, url: unknown) => {
  if (event.sender.isDestroyed() || typeof url !== 'string' || !/^https:\/\//i.test(url)) return false;
  await shell.openExternal(url);
  return true;
});
ipcMain.handle('store-load', async (event) => {
  if (event.sender.isDestroyed()) return {};
  return loadEncryptedStore();
});
ipcMain.handle('store-save', async (event, data: unknown) => {
  if (event.sender.isDestroyed() || !data || typeof data !== 'object' || Array.isArray(data)) return false;
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (typeof key === 'string' && key.startsWith('mosque-accountant') && typeof value === 'string' && value.length <= 8_000_000) {
      next[key] = value;
    }
  }
  await saveEncryptedStore(next);
  return true;
});
ipcMain.handle('store-path', async (event) => {
  if (event.sender.isDestroyed()) return '';
  return encryptedStorePath();
});
ipcMain.handle('save-backup-file', async (event, payload: unknown) => {
  if (event.sender.isDestroyed() || !payload || typeof payload !== 'object') return '';
  const body = payload as { name?: unknown; json?: unknown };
  const name = typeof body.name === 'string' ? body.name.replace(/[<>:"/\\|?*\u0000]/g, '_').slice(0, 120) : '';
  const json = typeof body.json === 'string' ? body.json : '';
  if (!name || !json || json.length > 20_000_000) return '';
  const suggested = path.join(app.getPath('documents'), name.endsWith('.json') ? name : `${name}.json`);
  const owner = BrowserWindow.fromWebContents(event.sender);
  const picked = await (owner
    ? dialog.showSaveDialog(owner, {
        defaultPath: suggested,
        filters: [{ name: 'JSON', extensions: ['json'] }]
      })
    : dialog.showSaveDialog({
        defaultPath: suggested,
        filters: [{ name: 'JSON', extensions: ['json'] }]
      }));
  if (picked.canceled || !picked.filePath) return '';
  await fs.writeFile(picked.filePath, json, 'utf8');
  return picked.filePath;
});
function recoveryNotePath() {
  return path.join(app.getPath('documents'), 'Mosque-Accountant-recovery.txt');
}
ipcMain.handle('recovery-file-status', async (event) => {
  if (event.sender.isDestroyed()) return false;
  try {
    await fs.access(recoveryNotePath());
    return true;
  } catch { return false; }
});
ipcMain.handle('save-recovery-note', async (event, text: unknown) => {
  if (event.sender.isDestroyed() || typeof text !== 'string') return '';
  const body = text.replace(/\u0000/g, '').trim();
  if (body.length < 8 || body.length > 4000) return '';
  const file = recoveryNotePath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `\uFEFF${body}\n`, 'utf8');
  return file;
});
ipcMain.handle('clear-recovery-note', async (event) => {
  if (event.sender.isDestroyed()) return false;
  try {
    await fs.unlink(recoveryNotePath());
    return true;
  } catch {
    return false;
  }
});
ipcMain.on('set-chrome', (event, payload: { titleBar?: unknown; symbol?: unknown; icon?: unknown }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || !payload || typeof payload !== 'object') return;
  const titleBar = typeof payload.titleBar === 'string' && HEX.test(payload.titleBar) ? payload.titleBar : '';
  const symbol = typeof payload.symbol === 'string' && HEX.test(payload.symbol) ? payload.symbol : '#1c2430';
  if (titleBar) win.setTitleBarOverlay({ color: titleBar, symbolColor: symbol, height: 48 });
  if (typeof payload.icon === 'string' && payload.icon.startsWith('data:image/png;base64,') && payload.icon.length <= 350_000) {
    const image = nativeImage.createFromDataURL(payload.icon);
    if (!image.isEmpty()) win.setIcon(image);
  } else if (payload.icon === '') {
    const image = defaultWindowIcon();
    if (image) win.setIcon(image);
  }
});
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
