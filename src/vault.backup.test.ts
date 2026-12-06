import { beforeEach, describe, expect, it, vi } from 'vitest';

const memory = new Map<string, string>();

vi.mock('./store', () => ({
  getItem: (key: string) => (memory.has(key) ? memory.get(key)! : null),
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); }
}));

import { buildBackup, decryptBackup, encryptBackup, parseBackup, type BackupFile } from './vault';

const sample: BackupFile = {
  app: 'mosque-accountant',
  version: 1,
  exportedAt: '2026-11-01T00:00:00.000Z',
  transactions: [{ id: 1, date: '2026-11-01', type: 'Income', category: 'Donations', description: 'Gift', fund: 'General', amount: 25 }],
  funds: [{ name: 'General', color: '#5b8def', note: '' }],
  categories: [{ name: 'Donations', type: 'Income' }],
  people: [{ id: 'a', name: 'Admin', hash: 'pbkdf2$210000$YWJj$ZGVm', role: 'admin' }],
  settings: { mosqueName: 'Test Mosque' },
  recovery: 'pbkdf2$210000$YWJj$ZGVm'
};

describe('vault backup', () => {
  beforeEach(() => {
    memory.clear();
    memory.set('mosque-accountant-tx', JSON.stringify(sample.transactions));
    memory.set('mosque-accountant-funds', JSON.stringify(sample.funds));
    memory.set('mosque-accountant-categories', JSON.stringify(sample.categories));
    memory.set('mosque-accountant-users', JSON.stringify(sample.people));
    memory.set('mosque-accountant-recovery', JSON.stringify({ hash: sample.recovery }));
  });

  it('builds and parses a plain backup', () => {
    const file = buildBackup(sample.settings);
    expect(file).not.toBeNull();
    expect(parseBackup(file)).not.toBeNull();
    expect(parseBackup({ app: 'other' })).toBeNull();
  });

  it('round-trips a password-protected backup', async () => {
    const locked = await encryptBackup(sample, 'secret-pass');
    expect(locked.format).toBe('encrypted');
    const opened = await decryptBackup(locked, 'secret-pass');
    expect(opened?.transactions[0]?.amount).toBe(25);
    expect(await decryptBackup(locked, 'wrong-pass')).toBeNull();
  });
});
