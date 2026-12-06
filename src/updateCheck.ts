export type UpdateInfo = {
  version: string;
  downloadUrl: string;
  fileName: string;
};

import { getItem, setItem } from './store';

const DISMISS_KEY = 'mosque-accountant-update-dismissed';

export function parseSemver(value: string): [number, number, number] | null {
  const match = String(value).trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function isNewerVersion(remote: string, local: string): boolean {
  const a = parseSemver(remote);
  const b = parseSemver(local);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

export function dismissedUpdateVersion(): string {
  try {
    return getItem(DISMISS_KEY) || '';
  } catch {
    return '';
  }
}

export function dismissUpdateVersion(version: string) {
  try {
    setItem(DISMISS_KEY, version);
  } catch {
    /* ignore */
  }
}

export async function checkForAppUpdate(): Promise<UpdateInfo | null> {
  if (!window.mosqueDesktop || window.mosqueDesktop.supportMode) return null;
  const result = await window.mosqueDesktop.checkUpdate?.();
  if (!result?.available || !result.version || !result.downloadUrl) return null;
  if (dismissedUpdateVersion() === result.version) return null;
  return {
    version: result.version,
    downloadUrl: result.downloadUrl,
    fileName: result.fileName || `MayleSoft-MosqueAccountant-Installer-${result.version}.exe`
  };
}
