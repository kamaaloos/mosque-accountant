# MayleSoft Installer (Mosque Accountant)

Electron installer that copies the packaged **Mosque Accountant** app into the chosen folder. Install stays inside this window.

## Build the app payload first

From the repo root:

```bat
npm run pack:win
```

That creates `release\win-unpacked\Mosque Accountant.exe`.

## Start (dev)

```bat
cd MayleSoft-Installer
npm install
npm start
```

## Build customer installer

```bat
cd MayleSoft-Installer
npm run dist
```

Output: `dist\MayleSoft-MosqueAccountant-Installer-1.0.0.exe`

Or from the repo root:

```bat
npm run ship
```

Send only that installer to customers. Keep `npm run support` on the developer computer.
