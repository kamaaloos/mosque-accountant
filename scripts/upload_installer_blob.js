/**
 * Upload Mosque Accountant installer to the shared MayleSoft Vercel Blob store.
 *
 * Blob path (does not collide with NGO Fundraising):
 *   downloads/mosque-accountant/MayleSoft-MosqueAccountant-Installer-<version>.exe
 *
 * Prerequisites:
 * 1. Same MayleSoft Blob store token as other MayleSoft apps.
 * 2. Copy BLOB_READ_WRITE_TOKEN into .env.local at the repo root (never commit).
 * 3. Installer from npm run ship (version comes from MayleSoft-Installer/package.json).
 *
 * Usage (from repo root):
 *   npm run upload:installer
 */

const fs = require("fs");
const path = require("path");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env) || process.env[key] === "") {
      process.env[key] = value;
    }
  }
}

async function main() {
  const root = path.join(__dirname, "..");
  loadEnvFile(path.join(root, ".env"));
  loadEnvFile(path.join(root, ".env.local"));
  loadEnvFile(path.join(root, "landing", ".env.local"));

  const token = (process.env.BLOB_READ_WRITE_TOKEN || "").trim();
  if (!token) {
    console.error(
      "Missing BLOB_READ_WRITE_TOKEN.\n" +
        "Add it to .env.local (MayleSoft Blob store), then re-run:\n" +
        "  npm run upload:installer"
    );
    process.exit(1);
  }

  const installerPkg = JSON.parse(
    fs.readFileSync(
      path.join(root, "MayleSoft-Installer", "package.json"),
      "utf8"
    )
  );
  const version =
    process.env.INSTALLER_VERSION || String(installerPkg.version || "").trim();
  if (!version) {
    console.error("Could not read installer version from MayleSoft-Installer/package.json");
    process.exit(1);
  }
  const productSlug =
    (process.env.BLOB_PRODUCT_SLUG || "mosque-accountant").trim();
  const fileName =
    process.env.INSTALLER_FILE_NAME ||
    `MayleSoft-MosqueAccountant-Installer-${version}.exe`;
  // Prefer the just-built installer over any stale landing/downloads copy.
  const candidates = [
    process.env.INSTALLER_LOCAL_PATH,
    path.join(root, "MayleSoft-Installer", "dist", fileName),
    path.join(root, "landing", "downloads", fileName),
  ].filter(Boolean);
  const localPath = candidates.find((p) => fs.existsSync(p));
  const configPath =
    process.env.DOWNLOAD_CONFIG_PATH ||
    path.join(root, "landing", "download-config.json");
  const blobKey = `downloads/${productSlug}/${fileName}`;

  if (!localPath) {
    console.error(`Installer not found. Looked for:\n  ${candidates.join("\n  ")}`);
    console.error("Run npm run ship first.");
    process.exit(1);
  }

  const { put } = await import("@vercel/blob");
  const bytes = fs.readFileSync(localPath);
  console.log(
    `Uploading ${fileName} → ${blobKey} (${(bytes.length / (1024 * 1024)).toFixed(1)} MB)…`
  );

  const blob = await put(blobKey, bytes, {
    access: "public",
    token,
    addRandomSuffix: false,
    allowOverwrite: true,
    multipart: true,
    contentType: "application/octet-stream",
    cacheControlMaxAge: 60 * 60 * 24 * 7,
  });

  const downloadUrl = blob.url.includes("?")
    ? `${blob.url}&download=1`
    : `${blob.url}?download=1`;

  const config = {
    product: productSlug,
    version,
    fileName,
    blobPath: blobKey,
    url: blob.url,
    downloadUrl,
    uploadedAt: new Date().toISOString(),
    store: "MayleSoft Vercel Blob",
  };

  const feedKey = `downloads/${productSlug}/latest.json`;
  const feedBlob = await put(feedKey, JSON.stringify(config, null, 2) + "\n", {
    access: "public",
    token,
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });

  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n", "utf8");

  const landingCopy = path.join(root, "landing", "downloads", fileName);
  if (path.resolve(localPath) !== path.resolve(landingCopy)) {
    fs.mkdirSync(path.dirname(landingCopy), { recursive: true });
    fs.copyFileSync(localPath, landingCopy);
    console.log(`Copied to landing/downloads/${fileName}`);
  }

  syncLandingFallbacks(root, {
    version,
    fileName,
    blobUrl: blob.url,
    downloadUrl,
  });

  console.log("Uploaded.");
  console.log(`  Product:      ${productSlug}`);
  console.log(`  Blob path:    ${blobKey}`);
  console.log(`  Public URL:   ${blob.url}`);
  console.log(`  Download URL: ${downloadUrl}`);
  console.log(`  Update feed:  ${feedBlob.url}`);
  console.log(`  Config:       landing/download-config.json`);
  console.log("  Note: redeploy the landing folder so the site shows this version.");
}

function syncLandingFallbacks(root, { version, fileName, blobUrl, downloadUrl }) {
  const scriptPath = path.join(root, "landing", "script.js");
  const htmlPath = path.join(root, "landing", "index.html");
  const installerRe = /MayleSoft-MosqueAccountant-Installer-\d+\.\d+\.\d+\.exe/g;
  const versionMetaRe = /(MayleSoft Installer )\d+\.\d+\.\d+/g;

  if (fs.existsSync(scriptPath)) {
    let script = fs.readFileSync(scriptPath, "utf8");
    script = script
      .replace(
        /const LOCAL_INSTALLER_PATH = 'downloads\/[^']+';/,
        `const LOCAL_INSTALLER_PATH = 'downloads/${fileName}';`
      )
      .replace(
        /const DEFAULT_BLOB_URL =\s*'[^']+';/,
        `const DEFAULT_BLOB_URL =\n    '${blobUrl}';`
      )
      .replace(
        /const DEFAULT_NAME = '[^']+';/,
        `const DEFAULT_NAME = '${fileName}';`
      )
      .replace(
        /const DEFAULT_VERSION = '[^']+';/,
        `const DEFAULT_VERSION = '${version}';`
      );
    fs.writeFileSync(scriptPath, script, "utf8");
  }

  if (fs.existsSync(htmlPath)) {
    let html = fs.readFileSync(htmlPath, "utf8");
    html = html
      .replace(installerRe, fileName)
      .replace(
        /https:\/\/[^"']+MayleSoft-MosqueAccountant-Installer-\d+\.\d+\.\d+\.exe(?:\?download=1)?/g,
        downloadUrl
      )
      .replace(versionMetaRe, `$1${version}`);
    fs.writeFileSync(htmlPath, html, "utf8");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
