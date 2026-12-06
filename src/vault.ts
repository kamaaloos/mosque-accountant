import { getItem, removeItem, setItem } from './store';

const USERS_KEY = 'mosque-accountant-users';
const TX_KEY = 'mosque-accountant-tx';
const FUNDS_KEY = 'mosque-accountant-funds';
const CATEGORIES_KEY = 'mosque-accountant-categories';
const SETTINGS_KEY = 'mosque-accountant-settings';
const RECOVERY_KEY = 'mosque-accountant-recovery';
const ITERATIONS = 210_000;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type Role = 'admin' | 'member';
export type AppUser = { id: string; name: string; hash: string; role: Role };
export type LedgerRow = {
  id: number;
  date: string;
  type: 'Income' | 'Expense';
  category: string;
  description: string;
  fund: string;
  amount: number;
  savedBy?: string;
  updatedBy?: string;
  voidedAt?: string;
  voidedBy?: string;
};
export type FundRow = { name: string; color: string; note: string };
export type CategoryRow = { name: string; type: 'Income' | 'Expense' };

export type BackupFile = {
  app: 'mosque-accountant';
  version: 1;
  exportedAt: string;
  transactions: LedgerRow[];
  funds: FundRow[];
  categories?: CategoryRow[];
  people: AppUser[];
  settings: Record<string, unknown>;
  recovery: string | null;
};

export type EncryptedBackupFile = {
  app: 'mosque-accountant';
  format: 'encrypted';
  version: 1;
  exportedAt: string;
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
};

const BACKUP_KDF_ITERS = 210_000;

function bytesToB64(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function b64ToBytes(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function digest(value: string) {
  const bytes = new TextEncoder().encode(value);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map(part => part.toString(16).padStart(2, '0')).join('');
}

async function pbkdf2(secret: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256);
  return new Uint8Array(bits);
}

export function isSlowHash(stored: string) {
  return stored.startsWith('pbkdf2$');
}

export async function hashSecret(secret: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(secret, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${bytesToB64(salt)}$${bytesToB64(hash)}`;
}

export async function verifySecret(secret: string, stored: string) {
  const parts = stored.split('$');
  if (parts[0] !== 'pbkdf2' || parts.length !== 4) return (await digest(secret)) === stored;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 2_000_000) return false;
  let salt: Uint8Array;
  let expected: Uint8Array;
  try {
    salt = b64ToBytes(parts[2]);
    expected = b64ToBytes(parts[3]);
  } catch { return false; }
  const actual = await pbkdf2(secret, salt, iterations);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let index = 0; index < actual.length; index += 1) diff |= actual[index] ^ expected[index];
  return diff === 0;
}

export function passwordSecret(name: string, password: string) {
  return `${name.trim()}\n${password}`;
}

export function makeRecoveryCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const chars = [...bytes].map(byte => ALPHABET[byte % ALPHABET.length]);
  return [0, 4, 8, 12].map(start => chars.slice(start, start + 4).join('')).join('-');
}

/** One-time temporary sign-in password after recovery reset. */
export function makeTempPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return [...bytes].map(byte => ALPHABET[byte % ALPHABET.length]).join('');
}

export function normalizeRecoveryCode(value: string) {
  const raw = value.toUpperCase().replace(/[^A-Z2-9]/g, '');
  if (raw.length !== 16) return value.trim();
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function readRecoveryHash() {
  try {
    const stored = getItem(RECOVERY_KEY);
    if (!stored) return '';
    const parsed = JSON.parse(stored) as { hash?: unknown };
    return typeof parsed.hash === 'string' && isSlowHash(parsed.hash) ? parsed.hash : '';
  } catch { return ''; }
}

export function writeRecoveryHash(hash: string) {
  setItem(RECOVERY_KEY, JSON.stringify({ hash }));
}

function validUser(value: unknown): value is AppUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as AppUser;
  return typeof user.id === 'string' && typeof user.name === 'string' && user.name.trim().length > 0 && typeof user.hash === 'string' && user.hash.length > 0 && (user.role === 'admin' || user.role === 'member');
}

function cleanTx(value: unknown): LedgerRow | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as LedgerRow;
  if (!Number.isFinite(row.id) || typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return null;
  if (row.type !== 'Income' && row.type !== 'Expense') return null;
  if (typeof row.category !== 'string' || typeof row.description !== 'string' || typeof row.fund !== 'string') return null;
  if (!Number.isFinite(row.amount) || row.amount <= 0) return null;
  const next: LedgerRow = { id: row.id, date: row.date, type: row.type, category: row.category, description: row.description, fund: row.fund, amount: row.amount };
  if (typeof row.savedBy === 'string') next.savedBy = row.savedBy;
  if (typeof row.updatedBy === 'string') next.updatedBy = row.updatedBy;
  if (typeof row.voidedAt === 'string') next.voidedAt = row.voidedAt;
  if (typeof row.voidedBy === 'string') next.voidedBy = row.voidedBy;
  return next;
}

function cleanFund(value: unknown): FundRow | null {
  if (!value || typeof value !== 'object') return null;
  const fund = value as FundRow;
  if (typeof fund.name !== 'string' || !fund.name.trim()) return null;
  if (typeof fund.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(fund.color)) return null;
  if (typeof fund.note !== 'string') return null;
  return { name: fund.name.trim(), color: fund.color.toLowerCase(), note: fund.note };
}

function cleanCategory(value: unknown): CategoryRow | null {
  if (!value || typeof value !== 'object') return null;
  const category = value as CategoryRow;
  if (typeof category.name !== 'string' || !category.name.trim()) return null;
  if (category.type !== 'Income' && category.type !== 'Expense') return null;
  return { name: category.name.trim(), type: category.type };
}

export function buildBackup(settings: Record<string, unknown>) {
  const read = (key: string) => {
    const stored = getItem(key);
    return stored ? JSON.parse(stored) as unknown : null;
  };
  const file: BackupFile = {
    app: 'mosque-accountant',
    version: 1,
    exportedAt: new Date().toISOString(),
    transactions: [],
    funds: [],
    categories: [],
    people: [],
    settings,
    recovery: readRecoveryHash() || null
  };
  const transactions = read(TX_KEY);
  const funds = read(FUNDS_KEY);
  const categories = read(CATEGORIES_KEY);
  const people = read(USERS_KEY);
  if (!Array.isArray(transactions) || !Array.isArray(funds) || !Array.isArray(people)) return null;
  const cleanTransactions = transactions.map(cleanTx);
  const cleanFunds = funds.map(cleanFund);
  if (cleanTransactions.some(row => !row) || cleanFunds.some(row => !row) || people.some(person => !validUser(person))) return null;
  file.transactions = cleanTransactions as LedgerRow[];
  file.funds = cleanFunds as FundRow[];
  if (Array.isArray(categories)) {
    const cleanCategories = categories.map(cleanCategory);
    if (!cleanCategories.some(row => !row)) file.categories = cleanCategories as CategoryRow[];
  }
  file.people = people.filter(validUser);
  if (!file.people.some(person => person.role === 'admin')) return null;
  return file;
}

export function parseBackup(value: unknown): BackupFile | null {
  if (!value || typeof value !== 'object') return null;
  const file = value as BackupFile;
  if (file.app !== 'mosque-accountant' || file.version !== 1) return null;
  if (!Array.isArray(file.transactions) || !Array.isArray(file.funds) || !Array.isArray(file.people)) return null;
  if (!file.settings || typeof file.settings !== 'object') return null;
  if (file.recovery !== null && (typeof file.recovery !== 'string' || !isSlowHash(file.recovery))) return null;
  const transactions = file.transactions.map(cleanTx);
  const funds = file.funds.map(cleanFund);
  if (transactions.some(row => !row) || funds.some(row => !row) || file.people.some(person => !validUser(person))) return null;
  const people = file.people.filter(validUser);
  if (!people.some(person => person.role === 'admin')) return null;
  const categories = Array.isArray(file.categories)
    ? file.categories.map(cleanCategory)
    : [];
  if (categories.some(row => !row) && Array.isArray(file.categories) && file.categories.length > 0) return null;
  return {
    app: 'mosque-accountant',
    version: 1,
    exportedAt: typeof file.exportedAt === 'string' ? file.exportedAt : new Date().toISOString(),
    transactions: transactions as LedgerRow[],
    funds: funds as FundRow[],
    categories: categories.length ? categories as CategoryRow[] : undefined,
    people,
    settings: file.settings as Record<string, unknown>,
    recovery: file.recovery
  };
}

export function writeBackup(file: BackupFile) {
  setItem(TX_KEY, JSON.stringify(file.transactions));
  setItem(FUNDS_KEY, JSON.stringify(file.funds));
  if (file.categories?.length) setItem(CATEGORIES_KEY, JSON.stringify(file.categories));
  setItem(USERS_KEY, JSON.stringify(file.people));
  setItem(SETTINGS_KEY, JSON.stringify(file.settings));
  if (file.recovery) setItem(RECOVERY_KEY, JSON.stringify({ hash: file.recovery }));
  else removeItem(RECOVERY_KEY);
}

export function isEncryptedBackup(value: unknown): value is EncryptedBackupFile {
  if (!value || typeof value !== 'object') return false;
  const file = value as EncryptedBackupFile;
  return file.app === 'mosque-accountant'
    && file.format === 'encrypted'
    && file.version === 1
    && typeof file.exportedAt === 'string'
    && Number.isInteger(file.iterations)
    && file.iterations >= 10_000
    && file.iterations <= 2_000_000
    && typeof file.salt === 'string'
    && typeof file.iv === 'string'
    && typeof file.ciphertext === 'string';
}

async function backupAesKey(password: string, salt: Uint8Array, iterations: number, usages: KeyUsage[]) {
  const raw = await pbkdf2(password, salt, iterations);
  return crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', false, usages);
}

export async function encryptBackup(file: BackupFile, password: string): Promise<EncryptedBackupFile> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await backupAesKey(password, salt, BACKUP_KDF_ITERS, ['encrypt']);
  const plain = new TextEncoder().encode(JSON.stringify(file));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  return {
    app: 'mosque-accountant',
    format: 'encrypted',
    version: 1,
    exportedAt: file.exportedAt,
    iterations: BACKUP_KDF_ITERS,
    salt: bytesToB64(salt),
    iv: bytesToB64(iv),
    ciphertext: bytesToB64(sealed)
  };
}

export async function decryptBackup(envelope: EncryptedBackupFile, password: string): Promise<BackupFile | null> {
  try {
    const salt = b64ToBytes(envelope.salt);
    const iv = b64ToBytes(envelope.iv);
    const cipher = b64ToBytes(envelope.ciphertext);
    if (salt.length < 8 || iv.length !== 12 || cipher.length < 16) return null;
    const key = await backupAesKey(password, salt, envelope.iterations, ['decrypt']);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher));
    return parseBackup(JSON.parse(new TextDecoder().decode(plain)) as unknown);
  } catch {
    return null;
  }
}
