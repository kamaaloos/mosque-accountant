import { describe, expect, it } from 'vitest';
import { liveRows, monthTotals } from './ledgerMath';

const rows = [
  { date: '2026-11-01', type: 'Income' as const, amount: 100 },
  { date: '2026-11-02', type: 'Expense' as const, amount: 40 },
  { date: '2026-11-03', type: 'Income' as const, amount: 50, voidedAt: '2026-11-04T00:00:00.000Z', voidedBy: 'Admin' },
  { date: '2026-10-01', type: 'Income' as const, amount: 999 }
];

describe('ledgerMath', () => {
  it('filters voided rows', () => {
    expect(liveRows(rows)).toHaveLength(3);
  });

  it('excludes voided amounts from month totals', () => {
    expect(monthTotals(rows, '2026-11')).toEqual({ income: 100, expense: 40, balance: 60, count: 2 });
  });
});
