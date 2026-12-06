import { beforeEach, describe, expect, it, vi } from 'vitest';

const memory = new Map<string, string>();

vi.mock('./store', () => ({
  getItem: (key: string) => (memory.has(key) ? memory.get(key)! : null),
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); }
}));

import { addDays, issueExtension, normalizeInstallId, readInstall, redeemExtension } from './license';

describe('license', () => {
  beforeEach(() => {
    memory.clear();
    vi.stubGlobal('window', { dispatchEvent: () => true });
  });

  it('normalizes install ids', () => {
    expect(normalizeInstallId('abcd-efgh-ijkl')).toBe('ABCD-EFGH-IJKL');
    expect(normalizeInstallId('short')).toBe('');
  });

  it('adds calendar days', () => {
    expect(addDays('2026-01-30', 2)).toBe('2026-02-01');
  });

  it('redeems a valid extension code', async () => {
    const install = readInstall();
    const expiresAt = addDays(install.expiresAt, 30);
    const code = await issueExtension(install.id, expiresAt);
    expect(code.startsWith('MA1.')).toBe(true);
    const result = await redeemExtension(code);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.record.expiresAt).toBe(expiresAt);
  });

  it('rejects a forged code', async () => {
    readInstall();
    const result = await redeemExtension('MA1.2099-01-01.AAAA-BBBB-CCCC-DDDD');
    expect(result).toEqual({ ok: false, error: 'err.license' });
  });
});
