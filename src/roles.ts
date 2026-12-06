import type { AppUser, Role } from './LoginScreen';

export type Action =
  | 'tx.add'
  | 'tx.edit'
  | 'tx.void'
  | 'tx.import'
  | 'tx.export'
  | 'fund.manage'
  | 'category.manage'
  | 'people.manage'
  | 'backup.manage'
  | 'settings.manage';

const MEMBER_OK: ReadonlySet<Action> = new Set(['tx.add', 'tx.export']);

export function can(user: AppUser | null | undefined, action: Action): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return MEMBER_OK.has(action);
}

export function isAdmin(user: AppUser | null | undefined): boolean {
  return user?.role === 'admin';
}

export function roleLabel(role: Role) {
  return role;
}
