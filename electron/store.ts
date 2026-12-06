import { app, safeStorage } from 'electron';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, promises as fs } from 'node:fs';
import path from 'node:path';

const DIR_NAME = 'mosque-data';
const KEY_FILE = 'store.key';
const DATA_FILE = 'store.enc';
/** Key file prefix when the AES key is wrapped with OS DPAPI / safeStorage. */
const KEY_WRAP = 'safe1:';

function dataDir() {
  return path.join(app.getPath('userData'), DIR_NAME);
}

function keyPath() {
  return path.join(dataDir(), KEY_FILE);
}

function dataPath() {
  return path.join(dataDir(), DATA_FILE);
}

async function writeKey(key: Buffer) {
  if (safeStorage.isEncryptionAvailable()) {
    const sealed = safeStorage.encryptString(key.toString('base64'));
    await fs.writeFile(keyPath(), `${KEY_WRAP}${sealed.toString('base64')}`, 'utf8');
    return;
  }
  await fs.writeFile(keyPath(), key);
}

async function ensureKey(): Promise<Buffer> {
  const dir = dataDir();
  await fs.mkdir(dir, { recursive: true });
  const file = keyPath();
  if (!existsSync(file)) {
    const key = randomBytes(32);
    await writeKey(key);
    return key;
  }

  const raw = await fs.readFile(file);
  const asText = raw.toString('utf8');

  if (asText.startsWith(KEY_WRAP)) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('store key is OS-wrapped but safeStorage is unavailable');
    const sealed = Buffer.from(asText.slice(KEY_WRAP.length), 'base64');
    return Buffer.from(safeStorage.decryptString(sealed), 'base64');
  }

  // Legacy plaintext 32-byte key — wrap with DPAPI when possible.
  if (raw.length === 32) {
    if (safeStorage.isEncryptionAvailable()) await writeKey(raw);
    return raw;
  }

  throw new Error('unrecognized store key file');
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

export async function loadEncryptedStore(): Promise<Record<string, string>> {
  const file = dataPath();
  if (!existsSync(file)) return {};
  try {
    const key = await ensureKey();
    const payload = await fs.readFile(file, 'utf8');
    const json = decrypt(key, payload.trim());
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'string') out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export async function saveEncryptedStore(data: Record<string, string>) {
  const key = await ensureKey();
  const payload = encrypt(key, JSON.stringify(data));
  await fs.mkdir(dataDir(), { recursive: true });
  const temp = `${dataPath()}.tmp`;
  await fs.writeFile(temp, payload, 'utf8');
  await fs.rename(temp, dataPath());
}

export function encryptedStorePath() {
  return dataPath();
}
