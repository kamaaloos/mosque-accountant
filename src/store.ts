/**
 * Durable key/value store.
 * In Electron: encrypted file under userData (AES-256-GCM).
 * Falls back to localStorage when not running as desktop.
 */

const PREFIX = 'mosque-accountant';

let cache: Record<string, string> = {};
let ready = false;
let saveTimer = 0;
let saving: Promise<void> = Promise.resolve();

function desktop() {
  const api = window.mosqueDesktop;
  if (!api?.loadStore || !api.saveStore) return null;
  return api;
}

function readLocalFallback(): Record<string, string> {
  const data: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PREFIX)) continue;
      const value = localStorage.getItem(key);
      if (value != null) data[key] = value;
    }
  } catch { /* ignore */ }
  return data;
}

function writeLocalFallback(data: Record<string, string>) {
  try {
    const keep = new Set(Object.keys(data));
    const remove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(PREFIX) && !keep.has(key)) remove.push(key);
    }
    for (const key of remove) localStorage.removeItem(key);
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  } catch { /* ignore */ }
}

async function flush() {
  const data = { ...cache };
  const api = desktop();
  if (api?.saveStore) {
    await api.saveStore(data);
    return;
  }
  writeLocalFallback(data);
}

function scheduleSave() {
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = 0;
    saving = flush().catch(() => undefined);
  }, 120);
}

export async function initStore(): Promise<void> {
  if (ready) return;
  const api = desktop();
  if (api?.loadStore && api.saveStore) {
    const fromDisk = await api.loadStore();
    const local = readLocalFallback();
    cache = { ...local, ...fromDisk };
    const migrated = Object.keys(fromDisk).length === 0 && Object.keys(local).length > 0;
    // Only write when we have something to persist. Never push an empty map after a failed load.
    if (Object.keys(cache).length > 0) await api.saveStore(cache);
    if (migrated) {
      try {
        for (const key of Object.keys(local)) localStorage.removeItem(key);
      } catch { /* keep local copy if clear fails */ }
    }
  } else {
    cache = readLocalFallback();
  }
  ready = true;
}

export function getItem(key: string): string | null {
  if (!ready) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  return key in cache ? cache[key] : null;
}

export function setItem(key: string, value: string) {
  cache[key] = value;
  if (!ready) {
    try { localStorage.setItem(key, value); } catch { /* ignore */ }
    return;
  }
  scheduleSave();
}

export function removeItem(key: string) {
  delete cache[key];
  if (!ready) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
    return;
  }
  scheduleSave();
}

export async function flushStore() {
  if (saveTimer) {
    window.clearTimeout(saveTimer);
    saveTimer = 0;
  }
  await saving;
  await flush();
}

export async function storeFilePath() {
  return (await desktop()?.storePath?.()) || '';
}
