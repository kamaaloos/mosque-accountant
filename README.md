# Mosque Accountant

Desktop bookkeeping for one mosque on one computer. Electron, React, TypeScript, Vite, and Fluent UI.

On the desktop app, books, funds, people, and settings live in an encrypted file under the app’s user data folder. Browser preview still uses local storage. A backup file is the copy you keep somewhere else (plain JSON or password-protected).

## Features

- Overview of income, expenses, net balance, and recent entries
- Transactions and funds, including edit, void (with audit), and CSV or Excel import
- Empty books by default; optional sample data in Settings
- Sample workbook at `public/sample-import.xlsx`
- Reports with a chart you can open and print (day through year)
- English, Arabic, and Somali. Arabic uses a right-to-left layout
- Admin and member roles (RBAC); who saved or updated an entry is recorded
- Encrypted on-disk store (AES-GCM, OS-wrapped key on Windows)
- Backup and restore: plain JSON or password-protected, with reminders
- 30-day soft trial, then an offline extension code from support
- Update notice when a newer installer is published

## Run

```bash
npm install
npm run dev
```

Node.js 20 or newer is recommended.

## Build

```bash
npm run build
npm start
```

## Landing page

Marketing site (English, Arabic, Somali):

```bash
cd landing
npx --yes serve -l 4173 .
```

Open [http://localhost:4173](http://localhost:4173). After `npm run ship`, publish the installer to **GitHub Releases** (primary). Vercel Blob is tried as a fallback if `BLOB_READ_WRITE_TOKEN` still works:

```bash
# .env.local with GITHUB_TOKEN (required) and optional BLOB_READ_WRITE_TOKEN — see .env.example
npm run upload:installer
```

That updates `landing/download-config.json` and release `latest.json`. Commit/push the landing changes and redeploy the `landing` folder to Vercel so the site shows the new version.

## Ship (Windows installer)

Build the app folder, then the MayleSoft customer installer:

```bash
npm run ship
```

Or step by step:

```bash
npm run pack:win
cd MayleSoft-Installer
npm install
npm run dist
```

Customer file: `MayleSoft-Installer/dist/MayleSoft-MosqueAccountant-Installer-1.0.0.exe`

That installer copies Mosque Accountant into the chosen folder and can add Desktop and Start Menu shortcuts. Keep support on your computer with `npm run support`. Do not put `--support` in the customer build.

## Sign-in

The first sign-in creates the admin for this computer. The app shows an Install ID and a recovery key once. Copy the key and email it with the Install ID to kamaaloos@gmail.com before continuing. Support stores them on the developer computer. A Documents note is optional and is wiped after you continue if you saved one. The recovery key is not shown again.

Passwords must be at least 8 characters. If the admin password is forgotten, choose **Forgot admin password? Contact support**, enter the recovery key from support, then sign in with the one-time temporary password shown on screen and set a new password.

## Code signing (optional)

Authenticode signing reduces SmartScreen warnings. With a Windows code-signing certificate (`.pfx`), set these before `npm run pack:win` or `npm run ship`:

```bash
# PowerShell
$env:CSC_LINK = "C:\path\to\certificate.pfx"
$env:CSC_KEY_PASSWORD = "your-pfx-password"
```

`electron-builder` picks those up automatically. Without them, builds stay unsigned.

## License

A new install runs for 30 days. With a week or less left, or after the trial ends, email the Install ID to kamaaloos@gmail.com. Paste the extension code from support into **Enter extension code**. The books stay closed when the trial has ended until a code is applied.

This is a **soft / honor-system** entitlement: codes are checked on the computer only. It is not DRM. Do not treat the client secret as revenue protection.

## Support registry

The registry opens only in the Electron window started with `--support`. A browser tab such as `http://localhost:5173/#support` will not show it.

```bash
npm run support
```

Look at the desktop window titled **Mosque Accountant Support**. After a build:

```bash
npm run start:support
```

There you can save an Install ID with its recovery key, look up a key, and issue an extension code for 30, 90, 180, or 365 days, or for a date you choose. Export the registry if you want a file copy. Keep that list on the developer computer only.

## Data

New installs start with empty books (default funds and categories only). Admins can load sample transactions from Settings. Backup and restore are on the admin Settings page — choose readable JSON or a password-protected file. Restore replaces everything on this computer and asks before it does.

This is mosque bookkeeping for a single computer, not certified accounting software. The CSV and Excel export is a ledger export, not an audited financial statement.
