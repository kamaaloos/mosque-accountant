/**
 * Copy the electron-builder Mosque Accountant folder into installer/payload.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const repoRoot = path.resolve(root, '..');
const source = path.join(repoRoot, 'release', 'win-unpacked');
const dest = path.join(root, 'payload');
const exeName = 'Mosque Accountant.exe';

function rimraf(dir) {
  if (!fs.existsSync(dir)) return;
  fs.rmSync(dir, { recursive: true, force: true });
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

if (!fs.existsSync(source)) {
  console.error(
    'Missing app payload:\n  ' +
      source +
      '\n\nBuild it first from the repo root:\n  npm run pack:win\n'
  );
  process.exit(1);
}

const exe = path.join(source, exeName);
if (!fs.existsSync(exe)) {
  console.error(exeName + ' not found in', source);
  process.exit(1);
}

console.log('Syncing payload…');
console.log('  from:', source);
console.log('  to:  ', dest);
rimraf(dest);
copyDir(source, dest);
console.log('Payload ready.');
