import { app, BrowserWindow, Menu, ipcMain, nativeImage, screen, type Rectangle } from 'electron';
import { existsSync, promises as fs } from 'node:fs';
import path from 'node:path';

const HEX = /^#[0-9a-f]{6}$/i;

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
