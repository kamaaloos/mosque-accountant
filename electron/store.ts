import { app, safeStorage } from 'electron';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, promises as fs } from 'node:fs';
import path from 'node:path';

const DIR_NAME = 'mosque-data';
const KEY_FILE = 'store.key';
const KEY_BAK = 'store.key.bak';
const DATA_FILE = 'store.enc';
const DATA_BAK = 'store.enc.bak';
/** Key file prefix when the AES key is wrapped with OS DPAPI / safeStorage. */
const KEY_WRAP = 'safe1:';

function dataDir() {
  return path.join(app.getPath('userData'), DIR_NAME);
}

function keyPath() {
  return path.join(dataDir(), KEY_FILE);
}

function keyBakPath() {
  return path.join(dataDir(), KEY_BAK);
}

function dataPath() {
  return path.join(dataDir(), DATA_FILE);
}

function dataBakPath() {
  return path.join(dataDir(), DATA_BAK);
}

async function writeWrappedKey(key: Buffer) {
  if (!safeStorage.isEncryptionAvailable()) {
    await fs.writeFile(keyPath(), key);
    return;
  }
  const sealed = safeStorage.encryptString(key.toString('base64'));
  await fs.writeFile(keyPath(), `${KEY_WRAP}${sealed.toString('base64')}`, 'utf8');
}

async function readKeyFile(): Promise<Buffer> {
  const file = keyPath();
  if (!existsSync(file)) {
    const key = randomBytes(32);
    await fs.mkdir(dataDir(), { recursive: true });
    await writeWrappedKey(key);
    return key;
  }

  const raw = await fs.readFile(file);
  const asText = raw.toString('utf8');

  if (asText.startsWith(KEY_WRAP)) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('store key is OS-wrapped but safeStorage is unavailable');
    const sealed = Buffer.from(asText.slice(KEY_WRAP.length), 'base64');
    return Buffer.from(safeStorage.decryptString(sealed), 'base64');
  }

  if (raw.length === 32) return raw;

  if (existsSync(keyBakPath())) {
    const bak = await fs.readFile(keyBakPath());
    if (bak.length === 32) return bak;
  }

  throw new Error('unrecognized store key file');
}

/** Wrap a legacy plaintext key only after we know it decrypts the store. */
async function sealLegacyKeyIfNeeded(key: Buffer, wasLegacyPlain: boolean) {
  if (!wasLegacyPlain || !safeStorage.isEncryptionAvailable()) return;
  try {
    if (!existsSync(keyBakPath())) await fs.copyFile(keyPath(), keyBakPath());
    await writeWrappedKey(key);
  } catch {
    /* keep plaintext key if wrapping fails */
  }
}

function encrypt(key: Buffer, plaintext: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

function decrypt(key: Buffer, payload: string) {
  const raw = Buffer.from(payload, 'base64');
  if (raw.length < 28) throw new Error('store payload too short');
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const data = raw.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

function parseStoreJson(json: string): Record<string, string> {
  const parsed = JSON.parse(json) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof k === 'string' && typeof v === 'string') out[k] = v;
  }
  return out;
}

export async function loadEncryptedStore(): Promise<Record<string, string>> {
  const file = dataPath();
  if (!existsSync(file)) return {};

  const payload = (await fs.readFile(file, 'utf8')).trim();
  if (!payload) return {};

  try {
    const keyFile = keyPath();
    const before = existsSync(keyFile) ? await fs.readFile(keyFile) : null;
    const wasLegacyPlain = Boolean(before && before.length === 32 && !before.toString('utf8').startsWith(KEY_WRAP));
    const key = await readKeyFile();
    const json = decrypt(key, payload);
    const out = parseStoreJson(json);
    await sealLegacyKeyIfNeeded(key, wasLegacyPlain);
    return out;
  } catch (err) {
    // Never pretend a corrupt/unreadable store is empty — that invited overwriting real books.
    console.error('[mosque-store] failed to load encrypted store; leaving file untouched', err);
    try {
      if (existsSync(dataBakPath())) {
        const bakPayload = (await fs.readFile(dataBakPath(), 'utf8')).trim();
        const key = await readKeyFile();
        return parseStoreJson(decrypt(key, bakPayload));
      }
    } catch (bakErr) {
      console.error('[mosque-store] backup restore also failed', bakErr);
    }
    return {};
  }
}

export async function saveEncryptedStore(data: Record<string, string>) {
  await fs.mkdir(dataDir(), { recursive: true });
  const key = await readKeyFile();

  // Refuse to clobber a non-empty on-disk store with an empty in-memory map.
  if (Object.keys(data).length === 0 && existsSync(dataPath())) {
    const existing = await fs.readFile(dataPath(), 'utf8');
    if (existing.trim().length > 0) {
      console.error('[mosque-store] refused to overwrite non-empty store with empty data');
      return;
    }
  }

  const payload = encrypt(key, JSON.stringify(data));
  if (existsSync(dataPath())) {
    try { await fs.copyFile(dataPath(), dataBakPath()); } catch { /* best effort */ }
  }
  const temp = `${dataPath()}.tmp`;
  await fs.writeFile(temp, payload, 'utf8');
  await fs.rename(temp, dataPath());
}

export function encryptedStorePath() {
  return dataPath();
}
