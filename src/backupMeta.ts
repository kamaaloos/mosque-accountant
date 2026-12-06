import { getItem, setItem } from './store';

const KEY = 'mosque-accountant-backup-meta';

export type BackupMeta = {
  lastBackupAt: string;
  /** 0 = off, else remind after this many days */
  remindDays: number;
};

const DEFAULT: BackupMeta = { lastBackupAt: '', remindDays: 14 };

export function readBackupMeta(): BackupMeta {
  try {
    const stored = getItem(KEY);
    if (!stored) return { ...DEFAULT };
    const parsed = JSON.parse(stored) as Partial<BackupMeta>;
    const remindDays = Number(parsed.remindDays);
    return {
      lastBackupAt: typeof parsed.lastBackupAt === 'string' ? parsed.lastBackupAt : '',
      remindDays: [0, 7, 14, 30].includes(remindDays) ? remindDays : DEFAULT.remindDays
    };
  } catch {
    return { ...DEFAULT };
  }
}

export function writeBackupMeta(patch: Partial<BackupMeta>) {
  const next = { ...readBackupMeta(), ...patch };
  setItem(KEY, JSON.stringify(next));
  return next;
}

export function markBackupDone() {
  return writeBackupMeta({ lastBackupAt: new Date().toISOString() });
}

export function backupOverdue(meta = readBackupMeta(), now = new Date()) {
  if (!meta.remindDays) return false;
  if (!meta.lastBackupAt) return true;
  const last = Date.parse(meta.lastBackupAt);
  if (!Number.isFinite(last)) return true;
  return now.getTime() - last >= meta.remindDays * 86_400_000;
}

export function daysSinceBackup(meta = readBackupMeta(), now = new Date()) {
  if (!meta.lastBackupAt) return null;
  const last = Date.parse(meta.lastBackupAt);
  if (!Number.isFinite(last)) return null;
  return Math.floor((now.getTime() - last) / 86_400_000);
}
