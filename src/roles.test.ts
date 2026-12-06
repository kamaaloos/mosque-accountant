import { describe, expect, it } from 'vitest';
import { can, isAdmin } from './roles';
import type { AppUser } from './LoginScreen';

const admin: AppUser = { id: '1', name: 'Admin', hash: 'x', role: 'admin' };
const member: AppUser = { id: '2', name: 'Member', hash: 'x', role: 'member' };

describe('roles', () => {
  it('treats null as denied', () => {
    expect(can(null, 'tx.add')).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it('allows admins everything', () => {
    expect(can(admin, 'tx.void')).toBe(true);
    expect(can(admin, 'settings.manage')).toBe(true);
    expect(isAdmin(admin)).toBe(true);
  });

  it('limits members to add and export', () => {
    expect(can(member, 'tx.add')).toBe(true);
    expect(can(member, 'tx.export')).toBe(true);
    expect(can(member, 'tx.edit')).toBe(false);
    expect(can(member, 'tx.void')).toBe(false);
    expect(can(member, 'tx.import')).toBe(false);
    expect(can(member, 'settings.manage')).toBe(false);
    expect(isAdmin(member)).toBe(false);
  });
});
