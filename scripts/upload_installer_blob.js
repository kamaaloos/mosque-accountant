/**
 * Publish Mosque Accountant installer: GitHub Releases (primary), Vercel Blob (fallback).
 *
 * Primary URLs:
 *   https://github.com/<repo>/releases/download/v<version>/<installer.exe>
 *   https://github.com/<repo>/releases/latest/download/latest.json
 *
 * Auth (.env.local):
 *   GITHUB_TOKEN or GH_TOKEN  — required for GitHub (contents:write)
 *   BLOB_READ_WRITE_TOKEN     — optional Vercel Blob fallback
 *   GITHUB_REPO               — default kamaaloos/mosque-accountant
 *
 * Usage (after npm run ship):
 *   npm run upload:installer
 */

const fs = require("fs");
const https = require("https");
const path = require("path");
const { URL } = require("url");
const { spawnSync } = require("child_process");

const DEFAULT_REPO = "kamaaloos/mosque-accountant";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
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
    if (!(key in process.env) || process.env[key] === "") process.env[key] = value;
  }
}

function githubToken() {
  return (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "").trim();
}

function hasGhCli() {
  const cmd = process.platform === "win32" ? "where" : "which";
  return spawnSync(cmd, ["gh"], { encoding: "utf8" }).status === 0;
}

async function githubApi(pathname, { method = "GET", token, body, headers = {} } = {}) {
  const res = await fetch(`https://api.github.com${pathname}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "mosque-accountant-upload",
      ...headers
    },
    body
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const msg = (json && (json.message || JSON.stringify(json))) || text || res.statusText;
    const error = new Error(`GitHub API ${method} ${pathname}: ${res.status} ${msg}`);
    error.status = res.status;
    throw error;
  }
  return json;
}

async function ensureRelease(repo, tag, version, token) {
  try {
    return await githubApi(`/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`, { token });
  } catch (err) {
    if (err.status !== 404) throw err;
  }
  return githubApi(`/repos/${repo}/releases`, {
    method: "POST",
    token,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tag_name: tag,
      name: `Mosque Accountant ${version}`,
      body: `Installer build ${version}.`,
      draft: false,
      prerelease: false
    })
  });
}

async function deleteExistingAsset(repo, release, assetName, token) {
  const existing = (release.assets || []).find((asset) => asset.name === assetName);
  if (existing?.id) {
    await githubApi(`/repos/${repo}/releases/assets/${existing.id}`, { method: "DELETE", token });
  }
}

function uploadAssetStream(uploadUrl, filePath, assetName, token, size) {
  return new Promise((resolve, reject) => {
    const url = new URL(uploadUrl);
    const req = https.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || 443,
        path: `${url.pathname}${url.search}`,
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/octet-stream",
          "Content-Length": String(size),
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "mosque-accountant-upload"
        }
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(text ? JSON.parse(text) : null);
            } catch (err) {
              reject(err);
            }
            return;
          }
          reject(new Error(`GitHub asset upload ${assetName}: ${res.statusCode} ${text}`));
        });
      }
    );
    req.on("error", reject);
    const stream = fs.createReadStream(filePath);
    stream.on("error", reject);
    stream.pipe(req);
  });
}

async function uploadAsset(repo, release, filePath, assetName, token) {
  await deleteExistingAsset(repo, release, assetName, token);
  const uploadBase = String(release.upload_url || "").replace(/\{[^}]+\}$/, "");
  const size = fs.statSync(filePath).size;
  const sizeMb = (size / (1024 * 1024)).toFixed(1);
  console.log(`  Uploading ${assetName} (${sizeMb} MB)…`);
  // Stream the file — loading ~500MB+ into a Buffer crashes Node on Windows.
  const asset = await uploadAssetStream(
    `${uploadBase}?name=${encodeURIComponent(assetName)}`,
    filePath,
    assetName,
    token,
    size
  );
  console.log(`  Uploaded ${assetName}`);
  return asset;
}

function publishWithGh(repo, tag, version, localPath, latestPath) {
  const view = spawnSync("gh", ["release", "view", tag, "--repo", repo], { encoding: "utf8" });
  if (view.status !== 0) {
    const created = spawnSync(
      "gh",
      [
        "release",
        "create",
        tag,
        localPath,
        `${latestPath}#latest.json`,
        "--repo",
        repo,
        "--title",
        `Mosque Accountant ${version}`,
        "--notes",
        `Installer build ${version}.`
      ],
      { encoding: "utf8", stdio: ["ignore", "inherit", "inherit"] }
    );
    if (created.status !== 0) throw new Error("gh release create failed");
    return;
  }
  const upload = spawnSync(
    "gh",
    ["release", "upload", tag, localPath, `${latestPath}#latest.json`, "--repo", repo, "--clobber"],
    { encoding: "utf8", stdio: ["ignore", "inherit", "inherit"] }
  );
  if (upload.status !== 0) throw new Error("gh release upload failed");
}

async function publishGithub({ repo, version, fileName, localPath, latestPath, feedConfig }) {
  const tag = `v${version}`;
  fs.writeFileSync(latestPath, JSON.stringify(feedConfig, null, 2) + "\n", "utf8");

  const token = githubToken();
  if (hasGhCli()) {
    if (token && !process.env.GH_TOKEN) process.env.GH_TOKEN = token;
    console.log(`Publishing GitHub Release ${tag} (gh)…`);
    publishWithGh(repo, tag, version, localPath, latestPath);
  } else if (token) {
    console.log(`Publishing GitHub Release ${tag} (API stream)…`);
    let release = await ensureRelease(repo, tag, version, token);
    console.log(`  Release ready (id ${release.id})`);
    await uploadAsset(repo, release, localPath, fileName, token);
    release = await githubApi(`/repos/${repo}/releases/${release.id}`, { token });
    await uploadAsset(repo, release, latestPath, "latest.json", token);
  } else {
    throw new Error(
      "Missing GitHub auth. Set GITHUB_TOKEN / GH_TOKEN in .env.local, or install GitHub CLI (`gh auth login`)."
    );
  }

  return {
    url: `https://github.com/${repo}/releases/download/${tag}/${fileName}`,
    downloadUrl: `https://github.com/${repo}/releases/download/${tag}/${fileName}`,
    feedUrl: `https://github.com/${repo}/releases/latest/download/latest.json`,
    store: "GitHub Releases"
  };
}

async function publishBlob({ productSlug, fileName, localPath, feedConfig, token }) {
  const { put } = await import("@vercel/blob");
  const bytes = fs.readFileSync(localPath);
  const blobKey = `downloads/${productSlug}/${fileName}`;
  console.log(
    `Uploading Vercel Blob fallback ${blobKey} (${(bytes.length / (1024 * 1024)).toFixed(1)} MB)…`
  );
  const blob = await put(blobKey, bytes, {
    access: "public",
    token,
    addRandomSuffix: false,
    allowOverwrite: true,
    multipart: true,
    contentType: "application/octet-stream",
    cacheControlMaxAge: 60 * 60 * 24 * 7
  });
  const downloadUrl = blob.url.includes("?") ? `${blob.url}&download=1` : `${blob.url}?download=1`;
  const body = {
    ...feedConfig,
    blobPath: blobKey,
    url: blob.url,
    downloadUrl,
    store: "MayleSoft Vercel Blob"
  };
  const feed = await put(`downloads/${productSlug}/latest.json`, JSON.stringify(body, null, 2) + "\n", {
    access: "public",
    token,
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60
  });
  return {
    url: blob.url,
    downloadUrl,
    feedUrl: feed.url,
    blobPath: blobKey,
    store: "MayleSoft Vercel Blob"
  };
}

function syncLandingFallbacks(root, { version, fileName, primaryUrl, downloadUrl, fallbackUrl }) {
  const scriptPath = path.join(root, "landing", "script.js");
  const htmlPath = path.join(root, "landing", "index.html");
  const installerRe = /MayleSoft-MosqueAccountant-Installer-\d+\.\d+\.\d+\.exe/g;
  const versionMetaRe = /(MayleSoft Installer )\d+\.\d+\.\d+/g;

  if (fs.existsSync(scriptPath)) {
    let script = fs.readFileSync(scriptPath, "utf8");
    if (!script.includes("DEFAULT_DOWNLOAD_URL")) {
      script = script.replace(/const DEFAULT_BLOB_URL =/, "const DEFAULT_DOWNLOAD_URL =");
    }
    if (!script.includes("DEFAULT_FALLBACK_URL")) {
      script = script.replace(
        /const DEFAULT_VERSION = '[^']+';/,
        `const DEFAULT_FALLBACK_URL =\n    '';\n  const DEFAULT_VERSION = '${version}';`
      );
    }
    script = script
      .replace(
        /const LOCAL_INSTALLER_PATH = 'downloads\/[^']+';/,
        `const LOCAL_INSTALLER_PATH = 'downloads/${fileName}';`
      )
      .replace(
        /const DEFAULT_DOWNLOAD_URL =\s*'[^']+';/,
        `const DEFAULT_DOWNLOAD_URL =\n    '${primaryUrl}';`
      )
      .replace(
        /const DEFAULT_FALLBACK_URL =\s*'[^']*';/,
        `const DEFAULT_FALLBACK_URL =\n    '${fallbackUrl || ""}';`
      )
      .replace(/const DEFAULT_NAME = '[^']+';/, `const DEFAULT_NAME = '${fileName}';`)
      .replace(/const DEFAULT_VERSION = '[^']+';/, `const DEFAULT_VERSION = '${version}';`);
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

async function main() {
  const root = path.join(__dirname, "..");
  loadEnvFile(path.join(root, ".env"));
  loadEnvFile(path.join(root, ".env.local"));
  loadEnvFile(path.join(root, "landing", ".env.local"));

  const installerPkg = JSON.parse(
    fs.readFileSync(path.join(root, "MayleSoft-Installer", "package.json"), "utf8")
  );
  const version =
    process.env.INSTALLER_VERSION || String(installerPkg.version || "").trim();
  if (!version) {
    console.error("Could not read installer version from MayleSoft-Installer/package.json");
    process.exit(1);
  }

  const productSlug = (process.env.BLOB_PRODUCT_SLUG || "mosque-accountant").trim();
  const repo = (process.env.GITHUB_REPO || DEFAULT_REPO).trim();
  const fileName =
    process.env.INSTALLER_FILE_NAME ||
    `MayleSoft-MosqueAccountant-Installer-${version}.exe`;
  const candidates = [
    process.env.INSTALLER_LOCAL_PATH,
    path.join(root, "MayleSoft-Installer", "dist", fileName),
    path.join(root, "landing", "downloads", fileName)
  ].filter(Boolean);
  const localPath = candidates.find((p) => fs.existsSync(p));
  const configPath =
    process.env.DOWNLOAD_CONFIG_PATH || path.join(root, "landing", "download-config.json");
  const latestPath = path.join(root, "landing", "latest.release.json");

  if (!localPath) {
    console.error(`Installer not found. Looked for:\n  ${candidates.join("\n  ")}`);
    console.error("Run npm run ship first.");
    process.exit(1);
  }

  const tag = `v${version}`;
  const githubUrl = `https://github.com/${repo}/releases/download/${tag}/${fileName}`;
  const githubFeed = `https://github.com/${repo}/releases/latest/download/latest.json`;

  let primary = null;
  let fallback = null;

  const baseFeed = {
    product: productSlug,
    version,
    fileName,
    url: githubUrl,
    downloadUrl: githubUrl,
    feedUrl: githubFeed,
    fallbackUrl: "",
    uploadedAt: new Date().toISOString(),
    store: "GitHub Releases"
  };

  try {
    primary = await publishGithub({
      repo,
      version,
      fileName,
      localPath,
      latestPath,
      feedConfig: baseFeed
    });
    console.log(`GitHub Releases OK: ${primary.downloadUrl}`);
  } catch (err) {
    console.error("GitHub Releases upload failed:", err.message || err);
  }

  const blobToken = (process.env.BLOB_READ_WRITE_TOKEN || "").trim();
  if (blobToken) {
    try {
      fallback = await publishBlob({
        productSlug,
        fileName,
        localPath,
        feedConfig: {
          ...baseFeed,
          url: primary?.url || githubUrl,
          downloadUrl: primary?.downloadUrl || githubUrl,
          fallbackUrl: "",
          store: "MayleSoft Vercel Blob"
        },
        token: blobToken
      });
      console.log(`Vercel Blob fallback OK: ${fallback.downloadUrl}`);
    } catch (err) {
      console.warn("Vercel Blob fallback skipped:", err.message || err);
    }
  } else {
    console.warn("No BLOB_READ_WRITE_TOKEN — skipping Vercel Blob fallback.");
  }

  if (!primary && !fallback) {
    console.error("No upload succeeded.");
    process.exit(1);
  }

  const chosen = primary || fallback;
  const config = {
    product: productSlug,
    version,
    fileName,
    url: chosen.url,
    downloadUrl: chosen.downloadUrl,
    feedUrl: primary?.feedUrl || fallback?.feedUrl || githubFeed,
    fallbackUrl: primary && fallback ? fallback.downloadUrl : "",
    blobPath: fallback?.blobPath || "",
    uploadedAt: new Date().toISOString(),
    store: chosen.store,
    stores: [primary?.store, fallback?.store].filter(Boolean)
  };

  if (primary && githubToken()) {
    try {
      const feedBody = {
        ...config,
        url: primary.url,
        downloadUrl: primary.downloadUrl,
        feedUrl: primary.feedUrl,
        fallbackUrl: fallback?.downloadUrl || ""
      };
      fs.writeFileSync(latestPath, JSON.stringify(feedBody, null, 2) + "\n", "utf8");
      const release = await githubApi(`/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`, {
        token: githubToken()
      });
      await uploadAsset(repo, release, latestPath, "latest.json", githubToken());
    } catch (err) {
      console.warn("Could not refresh GitHub latest.json:", err.message || err);
    }
  }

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
    primaryUrl: chosen.url,
    downloadUrl: chosen.downloadUrl,
    fallbackUrl: config.fallbackUrl
  });

  console.log("Uploaded.");
  console.log(`  Product:       ${productSlug}`);
  console.log(`  Primary store: ${config.store}`);
  console.log(`  Download URL:  ${config.downloadUrl}`);
  if (config.fallbackUrl) console.log(`  Fallback URL:  ${config.fallbackUrl}`);
  console.log(`  Update feed:   ${config.feedUrl}`);
  console.log(`  Config:        landing/download-config.json`);
  console.log("  Note: commit + push landing changes, then redeploy Vercel landing.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
