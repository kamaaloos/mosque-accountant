import { getItem, setItem } from './store';

const INSTALL_KEY = 'mosque-accountant-install';
const TRIAL_DAYS = 30;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Soft trial only — anyone who unpacks the app can forge codes. Not DRM. */
const LICENSE_SECRET = 'MayleSoft Mosque Accountant license v1';

export type InstallRecord = { id: string; installedAt: string; expiresAt: string };

function localToday() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(iso: string, days: number) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  const nextMonth = String(date.getMonth() + 1).padStart(2, '0');
  const nextDay = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${nextMonth}-${nextDay}`;
}

function daySpan(from: string, to: string) {
  const start = new Date(`${from}T00:00:00`).getTime();
  const end = new Date(`${to}T00:00:00`).getTime();
  return Math.round((end - start) / 86400000);
}

function makeInstallId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = [...bytes].map(byte => ALPHABET[byte % ALPHABET.length]);
  return [0, 4, 8].map(start => chars.slice(start, start + 4).join('')).join('-');
}

export function normalizeInstallId(value: string) {
  const raw = value.toUpperCase().replace(/[^A-Z2-9]/g, '');
  if (raw.length !== 12) return '';
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function readStored(): InstallRecord | null {
  try {
    const stored = getItem(INSTALL_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as InstallRecord;
    const id = normalizeInstallId(parsed?.id ?? '');
    if (!id || !validDate(parsed.installedAt) || !validDate(parsed.expiresAt)) return null;
    return { id, installedAt: parsed.installedAt, expiresAt: parsed.expiresAt };
  } catch { return null; }
}

export function readInstall(): InstallRecord {
  const existing = readStored();
  if (existing) return existing;
  const today = localToday();
  const record = { id: makeInstallId(), installedAt: today, expiresAt: addDays(today, TRIAL_DAYS) };
  setItem(INSTALL_KEY, JSON.stringify(record));
  return record;
}

export function daysLeft(record = readInstall()) {
  return daySpan(localToday(), record.expiresAt);
}

export function licenseActive(record = readInstall()) {
  return daysLeft(record) >= 0;
}

export function trialSpan(record: InstallRecord) {
  return daySpan(record.installedAt, record.expiresAt) <= 30;
}

function writeInstall(record: InstallRecord) {
  setItem(INSTALL_KEY, JSON.stringify(record));
  window.dispatchEvent(new Event('mosque-license'));
}

async function macFor(installId: string, expiresAt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(LICENSE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bits = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${installId}|${expiresAt}`)));
  const bytes = bits.slice(0, 10);
  let value = 0n;
  let size = 0;
  const chars: string[] = [];
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
    size += 8;
    while (size >= 5) {
      size -= 5;
      chars.push(ALPHABET[Number((value >> BigInt(size)) & 31n)]);
    }
  }
  return [0, 4, 8, 12].map(start => chars.slice(start, start + 4).join('')).join('-');
}

export async function issueExtension(installId: string, expiresAt: string) {
  const id = normalizeInstallId(installId);
  if (!id || !validDate(expiresAt)) return '';
  const mac = await macFor(id, expiresAt);
  return `MA1.${expiresAt}.${mac}`;
}

export async function redeemExtension(code: string): Promise<{ ok: true; record: InstallRecord } | { ok: false; error: 'err.license' | 'err.licenseDate' | 'err.licenseShort' }> {
  const match = code.trim().toUpperCase().match(/^MA1\.(\d{4}-\d{2}-\d{2})\.([A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4})$/);
  if (!match || !validDate(match[1])) return { ok: false, error: 'err.license' };
  const record = readInstall();
  const expected = await macFor(record.id, match[1]);
  let diff = expected.length === match[2].length ? 0 : 1;
  for (let index = 0; index < expected.length; index += 1) diff |= expected.charCodeAt(index) ^ match[2].charCodeAt(index);
  if (diff !== 0) return { ok: false, error: 'err.license' };
  if (daySpan(localToday(), match[1]) < 0) return { ok: false, error: 'err.licenseDate' };
  if (match[1] <= record.expiresAt && daysLeft(record) >= 0) return { ok: false, error: 'err.licenseShort' };
  const next = { ...record, expiresAt: match[1] };
  writeInstall(next);
  return { ok: true, record: next };
}
