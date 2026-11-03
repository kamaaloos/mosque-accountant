/**
 * Bump patch version in the app and installer package.json files.
 * Usage: node scripts/bump-version.js [major|minor|patch]
 */

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const kind = (process.argv[2] || "patch").toLowerCase();
if (!["major", "minor", "patch"].includes(kind)) {
  console.error(`Unknown bump kind "${kind}". Use major, minor, or patch.`);
  process.exit(1);
}

const targets = [
  path.join(root, "package.json"),
  path.join(root, "MayleSoft-Installer", "package.json"),
];

function bump(version) {
  const parts = String(version).split(".").map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n) || n < 0)) {
    throw new Error(`Invalid semver "${version}"`);
  }
  let [major, minor, patch] = parts;
  if (kind === "major") {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (kind === "minor") {
    minor += 1;
    patch = 0;
  } else {
    patch += 1;
  }
  return `${major}.${minor}.${patch}`;
}

function writePackage(file, next) {
  const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
  const prev = pkg.version;
  pkg.version = next;
  fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n", "utf8");

  const lockPath = path.join(path.dirname(file), "package-lock.json");
  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, "utf8"));
    lock.version = next;
    if (lock.packages && lock.packages[""]) {
      lock.packages[""].version = next;
    }
    fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n", "utf8");
  }

  return prev;
}

const base = JSON.parse(fs.readFileSync(targets[0], "utf8")).version;
const next = bump(base);

for (const file of targets) {
  const prev = writePackage(file, next);
  console.log(`${path.relative(root, file)}: ${prev} → ${next}`);
}
