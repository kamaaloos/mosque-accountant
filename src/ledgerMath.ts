/** Active (non-voided) ledger rows. */
export function liveRows<T extends { voidedAt?: string }>(rows: readonly T[]) {
  return rows.filter(row => !row.voidedAt);
}

export function monthTotals(
  rows: readonly { date: string; type: 'Income' | 'Expense'; amount: number; voidedAt?: string }[],
  monthPrefix: string
) {
  const month = liveRows(rows).filter(row => row.date.startsWith(monthPrefix));
  const income = month.filter(row => row.type === 'Income').reduce((sum, row) => sum + row.amount, 0);
  const expense = month.filter(row => row.type === 'Expense').reduce((sum, row) => sum + row.amount, 0);
  return { income, expense, balance: income - expense, count: month.length };
}
