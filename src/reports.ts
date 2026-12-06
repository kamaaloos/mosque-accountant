import { digits, formatDate, monthName, phrase, quarterLabel, textOf, type Locale } from './i18n';

export type ReportGrain = 'day' | 'week' | 'month' | 'quarter' | 'year' | 'ytd' | 'custom' | 'all';

export type LedgerEntry = { date: string; type: 'Income' | 'Expense'; category: string; amount: number };

export type BreakdownRow = { label: string; income: number; expense: number; balance: number; count: number };

export type ReportGroup = { id: string; title: string; header: string; rows: BreakdownRow[] };

type Bucket = { label: string; start: string; end: string };
type GroupDraft = { id: string; title: string; header: string; buckets: Bucket[] };

export function todayIso(now = new Date()) {
  return iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function monthOf(anchor: string) {
  return parseDate(anchor).m;
}

export function yearOf(anchor: string) {
  return parseDate(anchor).y;
}

export function quarterOf(anchor: string) {
  return Math.floor((parseDate(anchor).m - 1) / 3) + 1;
}

export function withMonth(anchor: string, month: number) {
  return iso(parseDate(anchor).y, month, 1);
}

export function withYear(anchor: string, year: number) {
  const { m, d } = parseDate(anchor);
  return iso(year, m, Math.min(d, daysInMonth(year, m)));
}

export function withQuarter(anchor: string, quarter: number) {
  return iso(parseDate(anchor).y, (quarter - 1) * 3 + 1, 1);
}

export function listYears(dates: string[], anchor: string, now = new Date()) {
  const years = new Set<number>([parseDate(anchor).y, now.getFullYear()]);
  for (const date of dates) years.add(parseDate(date).y);
  return [...years].sort((a, b) => b - a);
}

export function formatLong(isoDate: string, locale: Locale = 'en') {
  return formatDate(isoDate, locale, 'long');
}

export function reportFilename(label: string) {
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `mosque-report-${slug || 'period'}.csv`;
}

export function applyPeriod<T extends LedgerEntry>(transactions: T[], grain: ReportGrain, anchor: string, customStart: string, customEnd: string, locale: Locale = 'en', now = new Date()) {
  const bounds = boundsFor(grain, anchor, customStart, customEnd, now, locale);
  const items = transactions.filter(t => t.date >= bounds.start && t.date <= bounds.end);
  const groups = bounds.groups.map(group => ({
    id: group.id,
    title: group.title,
    header: group.header,
    rows: group.buckets.map(bucket => ({ label: bucket.label, ...summarize(items.filter(t => t.date >= bucket.start && t.date <= bucket.end)) }))
  }));
  if (grain === 'all') {
    const years = [...new Set(items.map(item => item.date.slice(0, 4)))].sort();
    groups.unshift({
      id: 'year',
      title: phrase(locale, 'report.byYear'),
      header: phrase(locale, 'report.yearCol'),
      rows: years.map(year => ({ label: digits(year, locale), ...summarize(items.filter(item => item.date.startsWith(year))) }))
    });
  }
  const categories = categoryRows(items, locale);
  if (categories.length > 0) groups.push({ id: 'category', title: phrase(locale, 'report.byCategory'), header: phrase(locale, 'report.category'), rows: categories });
  return { label: bounds.label, start: bounds.start, end: bounds.end, items, groups };
}

function boundsFor(grain: ReportGrain, anchor: string, customStart: string, customEnd: string, now: Date, locale: Locale) {
  const today = todayIso(now);
  if (grain === 'all') {
    return { label: phrase(locale, 'report.allTime'), start: '0000-01-01', end: '9999-12-31', groups: [] as GroupDraft[] };
  }
  if (grain === 'custom') {
    const [start, end] = customStart <= customEnd ? [customStart, customEnd] : [customEnd, customStart];
    return { label: `${formatLong(start, locale)} – ${formatLong(end, locale)}`, start, end, groups: groupsForSpan(start, end, locale) };
  }
  if (grain === 'ytd') {
    const year = parseDate(today).y;
    const start = iso(year, 1, 1);
    return {
      label: phrase(locale, 'report.ytdLabel', { year: digits(year, locale) }),
      start,
      end: today,
      groups: [
        { id: 'quarter', title: phrase(locale, 'report.byQuarter'), header: phrase(locale, 'report.quarterCol'), buckets: quarterBuckets(year, locale).filter(bucket => bucket.start <= today).map(bucket => ({ ...bucket, end: bucket.end < today ? bucket.end : today })) },
        { id: 'month', title: phrase(locale, 'report.byMonth'), header: phrase(locale, 'report.monthCol'), buckets: eachMonth(start, today, locale) }
      ]
    };
  }
  const { y, m } = parseDate(anchor);
  if (grain === 'day') {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(anchor) ? anchor : today;
    return {
      label: formatLong(day, locale),
      start: day,
      end: day,
      groups: [{ id: 'day', title: phrase(locale, 'report.byDay'), header: phrase(locale, 'report.day'), buckets: [{ label: formatDate(day, locale, 'weekday'), start: day, end: day }] }]
    };
  }
  if (grain === 'week') {
    const start = startOfWeek(anchor);
    const end = addDays(start, 6);
    return { label: phrase(locale, 'report.weekOf', { date: formatLong(start, locale) }), start, end, groups: [{ id: 'day', title: phrase(locale, 'report.byDay'), header: phrase(locale, 'report.day'), buckets: eachDay(start, end, locale) }] };
  }
  if (grain === 'month') {
    const start = iso(y, m, 1);
    const end = iso(y, m, daysInMonth(y, m));
    return { label: `${monthName(m, locale)} ${digits(y, locale)}`, start, end, groups: [{ id: 'week', title: phrase(locale, 'report.byWeek'), header: phrase(locale, 'report.weekCol'), buckets: eachWeek(start, end, locale) }] };
  }
  if (grain === 'quarter') {
    const quarter = Math.floor((m - 1) / 3);
    const startMonth = quarter * 3 + 1;
    const endMonth = startMonth + 2;
    const start = iso(y, startMonth, 1);
    const end = iso(y, endMonth, daysInMonth(y, endMonth));
    return { label: `${quarterLabel(locale, quarter + 1)} ${digits(y, locale)}`, start, end, groups: [{ id: 'month', title: phrase(locale, 'report.byMonth'), header: phrase(locale, 'report.monthCol'), buckets: eachMonth(start, end, locale) }] };
  }
  return {
    label: digits(y, locale),
    start: iso(y, 1, 1),
    end: iso(y, 12, 31),
    groups: [
      { id: 'quarter', title: phrase(locale, 'report.byQuarter'), header: phrase(locale, 'report.quarterCol'), buckets: quarterBuckets(y, locale) },
      { id: 'month', title: phrase(locale, 'report.byMonth'), header: phrase(locale, 'report.monthCol'), buckets: eachMonth(iso(y, 1, 1), iso(y, 12, 31), locale) }
    ]
  };
}

function groupsForSpan(start: string, end: string, locale: Locale): GroupDraft[] {
  const days = daySpan(start, end);
  if (days <= 14) return [{ id: 'day', title: phrase(locale, 'report.byDay'), header: phrase(locale, 'report.day'), buckets: eachDay(start, end, locale) }];
  if (days <= 62) return [{ id: 'week', title: phrase(locale, 'report.byWeek'), header: phrase(locale, 'report.weekCol'), buckets: eachWeek(start, end, locale) }];
  if (days <= 400) return [{ id: 'month', title: phrase(locale, 'report.byMonth'), header: phrase(locale, 'report.monthCol'), buckets: eachMonth(start, end, locale) }];
  const first = parseDate(start).y;
  const last = parseDate(end).y;
  const buckets: Bucket[] = [];
  for (let year = first; year <= last; year += 1) {
    const yearStart = iso(year, 1, 1);
    const yearEnd = iso(year, 12, 31);
    buckets.push({ label: digits(year, locale), start: yearStart > start ? yearStart : start, end: yearEnd < end ? yearEnd : end });
  }
  return [{ id: 'year', title: phrase(locale, 'report.byYear'), header: phrase(locale, 'report.yearCol'), buckets }];
}

function quarterBuckets(year: number, locale: Locale): Bucket[] {
  return [1, 2, 3, 4].map(quarter => {
    const startMonth = (quarter - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    return { label: quarterLabel(locale, quarter), start: iso(year, startMonth, 1), end: iso(year, endMonth, daysInMonth(year, endMonth)) };
  });
}

function eachMonth(start: string, end: string, locale: Locale): Bucket[] {
  const from = parseDate(start);
  const to = parseDate(end);
  const buckets: Bucket[] = [];
  let year = from.y;
  let month = from.m;
  while (year < to.y || (year === to.y && month <= to.m)) {
    const monthStart = iso(year, month, 1);
    const monthEnd = iso(year, month, daysInMonth(year, month));
    buckets.push({
      label: from.y === to.y ? monthName(month, locale) : `${monthName(month, locale)} ${digits(year, locale)}`,
      start: monthStart > start ? monthStart : start,
      end: monthEnd < end ? monthEnd : end
    });
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
  return buckets;
}

function eachWeek(start: string, end: string, locale: Locale): Bucket[] {
  const buckets: Bucket[] = [];
  let cursor = start;
  while (cursor <= end) {
    const bucketEnd = minIso(addDays(startOfWeek(cursor), 6), end);
    const from = formatDate(cursor, locale, 'day');
    const to = formatDate(bucketEnd, locale, 'day');
    buckets.push({ label: cursor === bucketEnd ? from : `${from} – ${to}`, start: cursor, end: bucketEnd });
    cursor = addDays(bucketEnd, 1);
  }
  return buckets;
}

function eachDay(start: string, end: string, locale: Locale): Bucket[] {
  const buckets: Bucket[] = [];
  let cursor = start;
  while (cursor <= end) {
    buckets.push({ label: formatDate(cursor, locale, 'weekday'), start: cursor, end: cursor });
    cursor = addDays(cursor, 1);
  }
  return buckets;
}

function categoryRows(items: LedgerEntry[], locale: Locale): BreakdownRow[] {
  const totals = new Map<string, { income: number; expense: number; count: number }>();
  for (const item of items) {
    const row = totals.get(item.category) ?? { income: 0, expense: 0, count: 0 };
    if (item.type === 'Income') row.income += item.amount;
    else row.expense += item.amount;
    row.count += 1;
    totals.set(item.category, row);
  }
  return [...totals.entries()]
    .map(([label, row]) => ({ label: textOf(locale, label), income: row.income, expense: row.expense, balance: row.income - row.expense, count: row.count }))
    .sort((a, b) => (b.income + b.expense) - (a.income + a.expense));
}

function summarize(items: LedgerEntry[]) {
  let income = 0;
  let expense = 0;
  for (const item of items) {
    if (item.type === 'Income') income += item.amount;
    else expense += item.amount;
  }
  return { income, expense, balance: income - expense, count: items.length };
}

export function summarizeEntries(items: LedgerEntry[]) {
  return summarize(items);
}

function parseDate(isoDate: string) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return { y, m, d };
}

function iso(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function startOfWeek(isoDate: string) {
  const { y, m, d } = parseDate(isoDate);
  const date = new Date(y, m - 1, d);
  const weekday = date.getDay();
  date.setDate(date.getDate() - (weekday === 0 ? 6 : weekday - 1));
  return iso(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function addDays(isoDate: string, days: number) {
  const { y, m, d } = parseDate(isoDate);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return iso(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function daySpan(start: string, end: string) {
  const from = parseDate(start);
  const to = parseDate(end);
  const ms = new Date(to.y, to.m - 1, to.d).getTime() - new Date(from.y, from.m - 1, from.d).getTime();
  return Math.round(ms / 86400000) + 1;
}

function minIso(a: string, b: string) {
  return a < b ? a : b;
}
