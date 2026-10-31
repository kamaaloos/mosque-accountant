const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const os = require('os');

const PUBLISHER = 'MayleSoft';
const APP_EXE = 'Mosque Accountant.exe';
const APP_DISPLAY_NAME = 'Mosque Accountant';

let win = null;
let installing = false;
let installAborted = false;

function payloadRoot() {
  if (app.isPackaged) return path.join(process.resourcesPath, 'payload');
  return path.join(__dirname, 'payload');
}

function defaultInstallDir() {
  return path.join(os.homedir(), 'AppData', 'Local', PUBLISHER, APP_DISPLAY_NAME);
}

function sendProgress(data) {
  if (win && !win.isDestroyed()) win.webContents.send('install-progress', data);
}

function walkFiles(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    if (/setup.*\.exe$/i.test(name)) continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walkFiles(full, base, out);
    else out.push({ abs: full, rel: path.relative(base, full), size: st.size });
  }
  return out;
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function looksLikeInstall(dir) {
  if (!dir || !fs.existsSync(dir)) return false;
  try {
    const st = fs.statSync(dir);
    if (!st.isDirectory()) return false;
    if (fs.existsSync(path.join(dir, APP_EXE))) return true;
    // Partial / broken installs (e.g. failed mid-copy) still need wiping.
    if (fs.existsSync(path.join(dir, 'resources'))) return true;
    return fs.readdirSync(dir).length > 0;
  } catch (_) {
    return false;
  }
}

function knownInstallDirs() {
  return [defaultInstallDir()].filter(Boolean);
}

function removeFileQuiet(filePath) {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) { /* ignore */ }
}

function removeDirQuiet(dir) {
  const previousNoAsar = process.noAsar;
  process.noAsar = true;
  try {
    if (!fs.existsSync(dir)) return;
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (_) { /* ignore */ }
  finally {
    process.noAsar = previousNoAsar;
  }
}

function removeShortcuts() {
  removeFileQuiet(path.join(os.homedir(), 'Desktop', `${APP_DISPLAY_NAME}.lnk`));
  removeFileQuiet(path.join(
    os.homedir(),
    'AppData',
    'Roaming',
    'Microsoft',
    'Windows',
    'Start Menu',
    'Programs',
    PUBLISHER,
    `${APP_DISPLAY_NAME}.lnk`
  ));
}

function killRunningApp() {
  return new Promise((resolve) => {
    const child = spawn('taskkill', ['/IM', APP_EXE, '/F', '/T'], { windowsHide: true });
    child.on('close', () => resolve());
    child.on('error', () => resolve());
  });
}

async function uninstallExisting(installDir) {
  const targets = new Set();
  const chosen = (installDir || '').trim();
  if (chosen && fs.existsSync(chosen) && looksLikeInstall(chosen)) {
    targets.add(path.resolve(chosen));
  }
  for (const dir of knownInstallDirs()) {
    if (looksLikeInstall(dir)) targets.add(path.resolve(dir));
  }
  // Always clear the chosen destination if it already exists as a folder,
  // so upgrades and failed partial installs do not need a manual delete.
  if (chosen && fs.existsSync(chosen)) {
    try {
      if (fs.statSync(chosen).isDirectory()) targets.add(path.resolve(chosen));
    } catch (_) { /* ignore */ }
  }
  if (!targets.size) return { removed: [] };

  sendProgress({ percent: 3, message: 'Closing running Mosque Accountant…', file: '', copiedFiles: 0, totalFiles: 0 });
  await killRunningApp();
  await new Promise((r) => setTimeout(r, 600));

  const removed = [];
  for (const dir of targets) {
    if (installAborted) throw new Error('Installation cancelled.');
    sendProgress({ percent: 6, message: 'Removing previous version…', file: dir, copiedFiles: 0, totalFiles: 0 });
    removeShortcuts();
    removeDirQuiet(dir);
    if (fs.existsSync(dir)) {
      await new Promise((r) => setTimeout(r, 400));
      removeDirQuiet(dir);
    }
    if (fs.existsSync(dir)) {
      throw new Error(`Could not remove old install at ${dir}. Close Mosque Accountant and try again.`);
    }
    removed.push(dir);
  }
  removeShortcuts();
  return { removed };
}

function createWindowsShortcut({ shortcutPath, target, workingDir, description }) {
  const psPath = path.join(os.tmpdir(), `maylesoft-shortcut-${Date.now()}-${Math.random().toString(16).slice(2)}.ps1`);
  const lines = [
    '$ws = New-Object -ComObject WScript.Shell',
    `$s = $ws.CreateShortcut(${JSON.stringify(shortcutPath)})`,
    `$s.TargetPath = ${JSON.stringify(target)}`,
    `$s.WorkingDirectory = ${JSON.stringify(workingDir)}`,
    `$s.Description = ${JSON.stringify(description || APP_DISPLAY_NAME)}`,
    `$s.IconLocation = ${JSON.stringify(target)}`,
    '$s.Save()'
  ];
  fs.writeFileSync(psPath, lines.join('\r\n'), 'utf8');
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psPath], { windowsHide: true });
    let err = '';
    child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('close', (code) => {
      try { fs.unlinkSync(psPath); } catch (_) { /* ignore */ }
      if (code === 0) resolve();
      else reject(new Error(err || `Shortcut creation failed (${code})`));
    });
  });
}

async function installApp({ installDir, desktopShortcut, startMenuShortcut }) {
  installAborted = false;
  // Electron intercepts paths that contain "app.asar" and treats them as archives.
  // The payload includes resources/app.asar — copy it as a normal file.
  const previousNoAsar = process.noAsar;
  process.noAsar = true;
  try {
    const source = payloadRoot();
    const exeSource = path.join(source, APP_EXE);
    if (!fs.existsSync(exeSource)) {
      throw new Error(`Application payload missing (${APP_EXE}). Run npm run pack:win in the app folder first.`);
    }

    const files = walkFiles(source);
    if (!files.length) throw new Error('Payload folder is empty.');
    const totalBytes = files.reduce((n, f) => n + f.size, 0) || 1;
    let copiedBytes = 0;
    let copiedFiles = 0;

    sendProgress({ percent: 1, message: 'Checking for previous installation…', file: '', copiedFiles: 0, totalFiles: files.length });
    const prior = await uninstallExisting(installDir);
    if (prior.removed.length) {
      sendProgress({ percent: 10, message: `Removed previous install (${prior.removed.length})`, file: prior.removed[0], copiedFiles: 0, totalFiles: files.length });
    }

    ensureDir(installDir);
    sendProgress({ percent: prior.removed.length ? 12 : 0, message: 'Preparing files…', file: '', copiedFiles: 0, totalFiles: files.length });

    for (const file of files) {
      if (installAborted) throw new Error('Installation cancelled.');
      const dest = path.join(installDir, file.rel);
      ensureDir(path.dirname(dest));
      fs.copyFileSync(file.abs, dest);
      copiedBytes += file.size;
      copiedFiles += 1;
      const copyPct = Math.round((copiedBytes / totalBytes) * 87);
      const percent = Math.min(99, 12 + copyPct);
      sendProgress({
        percent,
        message: `Copying ${copiedFiles} / ${files.length} files`,
        file: file.rel.replace(/\\/g, '/'),
        copiedFiles,
        totalFiles: files.length
      });
      await new Promise((r) => setImmediate(r));
    }

    const target = path.join(installDir, APP_EXE);

    if (desktopShortcut) {
      sendProgress({ percent: 99, message: 'Creating desktop shortcut…', file: '', copiedFiles, totalFiles: files.length });
      await createWindowsShortcut({
        shortcutPath: path.join(os.homedir(), 'Desktop', `${APP_DISPLAY_NAME}.lnk`),
        target,
        workingDir: installDir
      });
    }

    if (startMenuShortcut) {
      sendProgress({ percent: 99, message: 'Creating Start Menu shortcut…', file: '', copiedFiles, totalFiles: files.length });
      const programs = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', PUBLISHER);
      ensureDir(programs);
      await createWindowsShortcut({
        shortcutPath: path.join(programs, `${APP_DISPLAY_NAME}.lnk`),
        target,
        workingDir: installDir
      });
    }

    sendProgress({ percent: 100, message: 'Installation complete.', file: '', copiedFiles: files.length, totalFiles: files.length });
    return { installDir, exePath: target };
  } finally {
    process.noAsar = previousNoAsar;
  }
}

app.whenReady().then(() => {
  win = new BrowserWindow({
    width: 960,
    height: 640,
    minWidth: 800,
    minHeight: 550,
    frame: false,
    backgroundColor: '#070a16',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => win.show());

  ipcMain.handle('window-action', (_e, action) => {
    if (action === 'minimize') win.minimize();
    if (action === 'close' && !installing) win.close();
    if (action === 'close' && installing) {
      installAborted = true;
      win.close();
    }
  });

  ipcMain.handle('get-defaults', () => {
    const defaultDir = defaultInstallDir();
    const existing = knownInstallDirs().filter((d) => looksLikeInstall(d));
    return {
      defaultDir,
      payloadReady: fs.existsSync(path.join(payloadRoot(), APP_EXE)),
      version: app.getVersion(),
      appName: APP_DISPLAY_NAME,
      alreadyInstalled: existing.length > 0,
      existingDirs: existing
    };
  });

  ipcMain.handle('check-install', (_e, dir) => {
    const target = (dir || '').trim() || defaultInstallDir();
    const existing = [
      ...(looksLikeInstall(target) ? [path.resolve(target)] : []),
      ...knownInstallDirs().filter((d) => looksLikeInstall(d))
    ].filter((v, i, arr) => arr.indexOf(v) === i);
    return { alreadyInstalled: existing.length > 0, existingDirs: existing, target };
  });

  ipcMain.handle('choose-directory', async (_e, current) => {
    const result = await dialog.showOpenDialog(win, {
      title: 'Choose installation folder',
      defaultPath: current || defaultInstallDir(),
      properties: ['openDirectory', 'createDirectory']
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('install', async (_e, options) => {
    if (installing) throw new Error('Installation is already running.');
    installing = true;
    try {
      return await installApp(options || {});
    } finally {
      installing = false;
    }
  });

  ipcMain.handle('launch', async (_e, exePath) => {
    if (!exePath || !fs.existsSync(exePath)) throw new Error('Installed application not found.');
    await shell.openPath(exePath);
    return true;
  });

  ipcMain.handle('open-folder', async (_e, dir) => {
    if (dir && fs.existsSync(dir)) await shell.openPath(dir);
    return true;
  });
});

app.on('window-all-closed', () => app.quit());
