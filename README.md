# Mosque Accountant

Desktop bookkeeping for one mosque on one computer. Electron, React, TypeScript, Vite, and Fluent UI.

The books, funds, people, and settings stay in browser storage on that computer. A backup file is the copy you keep somewhere else.

## Features

- Overview of income, expenses, net balance, and recent entries
- Transactions and funds, including edit and CSV or Excel import
- Sample workbook at `public/sample-import.xlsx`
- Reports with a chart you can open and print
- English, Arabic, and Somali. Arabic uses a right-to-left layout
- Admin and member sign-in, with a record of who saved or updated an entry
- Backup and restore of the books, funds, people, and settings
- 30-day trial, then an extension code from support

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

## Sign-in

The first sign-in creates the admin for this computer. The app shows an Install ID and a recovery key once, and saves both in the Documents folder as `Mosque-Accountant-recovery.txt`. The screen shows the full path. Email both to kamaaloos@gmail.com before continuing. Support stores them on the developer computer. The recovery key is not shown again. If that file is missing, the next admin sign-in creates a new key and saves it again.

An admin saved before recovery existed is shown a key the next time they sign in. Email that key with the Install ID the same way. Until that is done, a forgotten password cannot be reset.

If the admin password is forgotten, choose **Forgot admin password? Contact support** on the sign-in screen and email the Install ID. Support replies with the recovery key. After a reset, sign in as `admin` / `admin123` and set a new password.

## License

A new install runs for 30 days. With a week or less left, or after the trial ends, email the Install ID to kamaaloos@gmail.com. Paste the extension code from support into **Enter extension code**. The books stay closed when the trial has ended until a code is applied.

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

Backup and restore are on the admin Settings page. The backup includes sign-in data, so keep the file private. Restore replaces everything on this computer and asks before it does.

This is mosque bookkeeping for a single computer, not certified accounting software. The CSV and Excel export is a ledger export, not an audited financial statement.
