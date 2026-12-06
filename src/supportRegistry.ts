import { normalizeInstallId } from './license';
import { getItem, setItem } from './store';
import { normalizeRecoveryCode } from './vault';

const REGISTRY_KEY = 'mosque-accountant-support-registry';

export type SupportRecord = { installId: string; recoveryKey: string; note: string; savedAt: string };

type RegistryFile = { app: 'mosque-accountant-support'; version: 1; records: SupportRecord[] };

function validRecord(value: unknown): value is SupportRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as SupportRecord;
  return Boolean(normalizeInstallId(record.installId)) && typeof record.recoveryKey === 'string' && record.recoveryKey.trim().length > 0 && typeof record.note === 'string' && typeof record.savedAt === 'string';
}

export function readRegistry(): SupportRecord[] {
  try {
    const stored = getItem(REGISTRY_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored) as RegistryFile;
    if (!parsed || !Array.isArray(parsed.records)) return [];
    return parsed.records.filter(validRecord).map(record => ({
      installId: normalizeInstallId(record.installId),
      recoveryKey: normalizeRecoveryCode(record.recoveryKey),
      note: record.note.trim(),
      savedAt: record.savedAt
    }));
  } catch { return []; }
}

function writeRegistry(records: SupportRecord[]) {
  const file: RegistryFile = { app: 'mosque-accountant-support', version: 1, records };
  setItem(REGISTRY_KEY, JSON.stringify(file));
}

export function saveRecord(installId: string, recoveryKey: string, note: string) {
  const id = normalizeInstallId(installId);
  const key = normalizeRecoveryCode(recoveryKey);
  if (!id || key.replace(/-/g, '').length !== 16) return '';
  const next: SupportRecord = { installId: id, recoveryKey: key, note: note.trim(), savedAt: new Date().toISOString() };
  const records = readRegistry().filter(record => record.installId !== id);
  writeRegistry([next, ...records]);
  return id;
}

export function findRecord(installId: string) {
  const id = normalizeInstallId(installId);
  return readRegistry().find(record => record.installId === id) ?? null;
}

export function exportRegistry() {
  const file: RegistryFile = { app: 'mosque-accountant-support', version: 1, records: readRegistry() };
  return JSON.stringify(file, null, 2);
}

export function importRegistry(value: unknown) {
  if (!value || typeof value !== 'object') return false;
  const file = value as RegistryFile;
  if (file.app !== 'mosque-accountant-support' || file.version !== 1 || !Array.isArray(file.records)) return false;
  const incoming = file.records.filter(validRecord);
  const merged = new Map(readRegistry().map(record => [record.installId, record]));
  for (const record of incoming) {
    const installId = normalizeInstallId(record.installId);
    merged.set(installId, { ...record, installId, recoveryKey: normalizeRecoveryCode(record.recoveryKey), note: record.note.trim() });
  }
  writeRegistry([...merged.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt)));
  return true;
}
