const USERS_KEY = 'mosque-accountant-users';
const TX_KEY = 'mosque-accountant-tx';
const FUNDS_KEY = 'mosque-accountant-funds';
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
};
export type FundRow = { name: string; color: string; note: string };

type BackupFile = {
  app: 'mosque-accountant';
  version: 1;
  exportedAt: string;
  transactions: LedgerRow[];
  funds: FundRow[];
  people: AppUser[];
  settings: Record<string, unknown>;
  recovery: string | null;
};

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

export function normalizeRecoveryCode(value: string) {
  const raw = value.toUpperCase().replace(/[^A-Z2-9]/g, '');
  if (raw.length !== 16) return value.trim();
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function readRecoveryHash() {
  try {
    const stored = localStorage.getItem(RECOVERY_KEY);
    if (!stored) return '';
    const parsed = JSON.parse(stored) as { hash?: unknown };
    return typeof parsed.hash === 'string' && isSlowHash(parsed.hash) ? parsed.hash : '';
  } catch { return ''; }
}

export function writeRecoveryHash(hash: string) {
  localStorage.setItem(RECOVERY_KEY, JSON.stringify({ hash }));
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

export function buildBackup(settings: Record<string, unknown>) {
  const read = (key: string) => {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) as unknown : null;
  };
  const file: BackupFile = {
    app: 'mosque-accountant',
    version: 1,
    exportedAt: new Date().toISOString(),
    transactions: [],
    funds: [],
    people: [],
    settings,
    recovery: readRecoveryHash() || null
  };
  const transactions = read(TX_KEY);
  const funds = read(FUNDS_KEY);
  const people = read(USERS_KEY);
  if (!Array.isArray(transactions) || !Array.isArray(funds) || !Array.isArray(people)) return null;
  const cleanTransactions = transactions.map(cleanTx);
  const cleanFunds = funds.map(cleanFund);
  if (cleanTransactions.some(row => !row) || cleanFunds.some(row => !row) || people.some(person => !validUser(person))) return null;
  file.transactions = cleanTransactions as LedgerRow[];
  file.funds = cleanFunds as FundRow[];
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
  return {
    app: 'mosque-accountant',
    version: 1,
    exportedAt: typeof file.exportedAt === 'string' ? file.exportedAt : new Date().toISOString(),
    transactions: transactions as LedgerRow[],
    funds: funds as FundRow[],
    people,
    settings: file.settings as Record<string, unknown>,
    recovery: file.recovery
  };
}

export function writeBackup(file: BackupFile) {
  localStorage.setItem(TX_KEY, JSON.stringify(file.transactions));
  localStorage.setItem(FUNDS_KEY, JSON.stringify(file.funds));
  localStorage.setItem(USERS_KEY, JSON.stringify(file.people));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(file.settings));
  if (file.recovery) localStorage.setItem(RECOVERY_KEY, JSON.stringify({ hash: file.recovery }));
  else localStorage.removeItem(RECOVERY_KEY);
}
