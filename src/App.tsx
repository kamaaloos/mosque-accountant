import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Avatar, Button, Card, CardHeader, Input, Label, Select, Text, Badge, Switch,
  FluentProvider, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow,
  Dialog, DialogSurface, DialogTitle, DialogBody, DialogActions,
  Tab, TabList, Tooltip
} from '@fluentui/react-components';
import {
  Home24Regular, ArrowDownload24Regular, Add24Regular, ArrowUpRight24Regular,
  ArrowDownRight24Regular, Money24Regular, Wallet24Regular, ReceiptMoney24Regular,
  Settings24Regular, CalendarLtr24Regular, DocumentBulletList24Regular,
  Search24Regular, BuildingMosque24Regular, CheckmarkCircle24Regular, Print24Regular, SignOut24Regular, Edit24Regular, ArrowUpload24Regular
} from '@fluentui/react-icons';
import { applyPeriod, formatLong, listYears, monthOf, quarterOf, reportFilename, summarizeEntries, todayIso, withMonth, withQuarter, withYear, yearOf, type ReportGrain } from './reports';
import { ACCENTS, APP_ICON, CURRENCIES, DEFAULT_SETTINGS, FONTS, accentOf, buildTheme, fontOf, hexToHsv, hsvToHex, isHexColor, loadSettings, money, normalize, readableInk, rememberSettings, type Settings } from './settings';
import { canonical, describe, digits, formatDate, fundNote, headerIndex, I18nProvider, monthName, phrase, quarterLabel, textOf, useI18n, type Key, type Locale } from './i18n';
import * as XLSX from 'xlsx';
import { addPerson, currentUser, endSession, LoginScreen, readUsers, removePerson, updatePerson, type AppUser, type Role } from './LoginScreen';
import { LicensePanel } from './LicensePanel';
import { daysLeft, readInstall, type InstallRecord } from './license';
import { SupportDesk } from './SupportDesk';
import { clearRecoveryFile, saveRecoveryFile } from './recoveryFile';
import { backupOverdue, daysSinceBackup, markBackupDone, readBackupMeta, writeBackupMeta, type BackupMeta } from './backupMeta';
import { liveRows, monthTotals } from './ledgerMath';
import { can, isAdmin } from './roles';
import { flushStore, getItem, setItem } from './store';
import { checkForAppUpdate, dismissUpdateVersion, type UpdateInfo } from './updateCheck';
import { buildBackup, decryptBackup, encryptBackup, hashSecret, isEncryptedBackup, makeRecoveryCode, parseBackup, readRecoveryHash, writeBackup, writeRecoveryHash, type EncryptedBackupFile } from './vault';

type Tx = { id: number; date: string; type: 'Income' | 'Expense'; category: string; description: string; fund: string; amount: number; savedBy?: string; updatedBy?: string; voidedAt?: string; voidedBy?: string };
const seed: Tx[] = [
  { id: 9, date: '2026-11-06', type: 'Income', category: 'Jummah donations', description: 'Friday prayer donations', fund: 'General', amount: 770 },
  { id: 1, date: '2026-10-28', type: 'Income', category: 'Jummah donations', description: 'Friday prayer donations', fund: 'General', amount: 845 },
  { id: 2, date: '2026-10-27', type: 'Expense', category: 'Utilities', description: 'Electricity bill', fund: 'General', amount: 312.45 },
  { id: 3, date: '2026-10-26', type: 'Income', category: 'Zakat', description: 'Zakat contribution', fund: 'Zakat', amount: 1200 },
  { id: 4, date: '2026-10-25', type: 'Expense', category: 'Community programs', description: 'Youth program supplies', fund: 'Community', amount: 186.2 },
  { id: 5, date: '2026-10-24', type: 'Income', category: 'Monthly pledges', description: 'Member contributions', fund: 'General', amount: 2450 },
  { id: 6, date: '2026-10-23', type: 'Expense', category: 'Maintenance', description: 'Prayer hall repairs', fund: 'Building', amount: 675 },
  { id: 8, date: '2026-10-09', type: 'Income', category: 'Sadaqah', description: 'Sadaqah box', fund: 'Community', amount: 260 },
  { id: 7, date: '2026-10-02', type: 'Expense', category: 'Staff', description: 'Caretaker wages', fund: 'General', amount: 1400 },
  { id: 405, date: '2026-09-18', type: 'Expense', category: 'Supplies', description: 'Prayer hall supplies', fund: 'General', amount: 128.4 },
  { id: 404, date: '2026-09-04', type: 'Income', category: 'Jummah donations', description: 'Friday prayer donations', fund: 'General', amount: 690 },
  { id: 403, date: '2026-08-19', type: 'Expense', category: 'Utilities', description: 'August utilities', fund: 'General', amount: 241.15 },
  { id: 402, date: '2026-08-07', type: 'Income', category: 'Donations', description: 'General donation', fund: 'General', amount: 500 },
  { id: 401, date: '2026-07-11', type: 'Expense', category: 'Maintenance', description: 'Roof inspection', fund: 'Building', amount: 350 },
  { id: 305, date: '2026-06-26', type: 'Income', category: 'Monthly pledges', description: 'June pledges', fund: 'General', amount: 2300 },
  { id: 304, date: '2026-06-14', type: 'Expense', category: 'Community programs', description: 'Youth summer program', fund: 'Community', amount: 420 },
  { id: 303, date: '2026-05-08', type: 'Expense', category: 'Utilities', description: 'May utilities', fund: 'General', amount: 275.6 },
  { id: 302, date: '2026-04-24', type: 'Income', category: 'Jummah donations', description: 'Friday prayer donations', fund: 'General', amount: 805 },
  { id: 301, date: '2026-04-10', type: 'Income', category: 'Zakat', description: 'Zakat al-fitr', fund: 'Zakat', amount: 960 },
  { id: 206, date: '2026-03-27', type: 'Expense', category: 'Community programs', description: 'Iftar supplies', fund: 'Community', amount: 734.5 },
  { id: 205, date: '2026-03-06', type: 'Income', category: 'Sadaqah', description: 'Ramadan sadaqah', fund: 'Community', amount: 1560 },
  { id: 204, date: '2026-02-21', type: 'Expense', category: 'Maintenance', description: 'Heating repair', fund: 'Building', amount: 890 },
  { id: 203, date: '2026-02-03', type: 'Expense', category: 'Utilities', description: 'February utilities', fund: 'General', amount: 468.3 },
  { id: 202, date: '2026-01-16', type: 'Income', category: 'Monthly pledges', description: 'January pledges', fund: 'General', amount: 1980 },
  { id: 201, date: '2026-01-09', type: 'Income', category: 'Jummah donations', description: 'Friday prayer donations', fund: 'General', amount: 710 },
  { id: 105, date: '2025-12-20', type: 'Expense', category: 'Community programs', description: 'Winter community meal', fund: 'Community', amount: 540 },
  { id: 104, date: '2025-12-12', type: 'Income', category: 'Monthly pledges', description: 'December pledges', fund: 'General', amount: 2100 },
  { id: 103, date: '2025-12-05', type: 'Income', category: 'Zakat', description: 'Year-end zakat', fund: 'Zakat', amount: 1800 },
  { id: 102, date: '2025-11-18', type: 'Expense', category: 'Utilities', description: 'Heating and electricity', fund: 'General', amount: 410.8 },
  { id: 101, date: '2025-11-07', type: 'Income', category: 'Jummah donations', description: 'Friday prayer donations', fund: 'General', amount: 620 },
];
function loadTransactions(): Tx[] {
  try {
    const stored = getItem('mosque-accountant-tx');
    if (!stored) return [];
    const parsed = JSON.parse(stored) as Tx[];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}
type Fund = { name: string; color: string; note: string };
const DEFAULT_FUNDS: Fund[] = [
  { name: 'General', color: '#5b8def', note: 'Day-to-day mosque operations' },
  { name: 'Zakat', color: '#8b70d6', note: 'Restricted zakat contributions' },
  { name: 'Community', color: '#38a38b', note: 'Programs and community support' },
  { name: 'Building', color: '#d89b46', note: 'Maintenance and building works' },
];
const FUNDS_KEY = 'mosque-accountant-funds';
function loadFunds(): Fund[] {
  try {
    const stored = getItem(FUNDS_KEY);
    if (!stored) return DEFAULT_FUNDS;
    const parsed = JSON.parse(stored) as Fund[];
    if (!Array.isArray(parsed)) return DEFAULT_FUNDS;
    const next = parsed.filter(item => item && typeof item.name === 'string' && item.name.trim()).map(item => ({
      name: item.name.trim(),
      color: typeof item.color === 'string' && isHexColor(item.color) ? item.color : '#5b8def',
      note: typeof item.note === 'string' ? item.note : '',
    }));
    return next.length ? next : DEFAULT_FUNDS;
  } catch { return DEFAULT_FUNDS; }
}

function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const header = source.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = (header.match(/;/g) || []).length > (header.match(/,/g) || []).length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') { cell += '"'; index++; }
        else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) { row.push(cell); cell = ''; }
    else if (char === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (char !== '\r') cell += char;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(item => item.some(value => value.trim()));
}

function cellText(value: unknown) {
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(value ?? '').trim();
}

function sheetRows(sheet: XLSX.WorkSheet) {
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
  return grid.map(row => (Array.isArray(row) ? row : []).map(cellText)).filter(row => row.some(value => value.trim()));
}

async function readImportRows(file: File, marker: Key) {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const book = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const tables = book.SheetNames.map(name => sheetRows(book.Sheets[name]));
    return tables.find(rows => headerIndex(rows[0] ?? [], marker) >= 0) ?? tables[0] ?? [];
  }
  return parseCsv(await file.text());
}

const PAGE_KEY: Record<string, Key> = {
  Overview: 'nav.overview',
  Transactions: 'nav.transactions',
  Funds: 'nav.funds',
  Reports: 'nav.reports',
  Settings: 'nav.settings'
};
type Category = { name: string; type: 'Income' | 'Expense' };
const DEFAULT_CATEGORIES: Category[] = [
  { name: 'Donations', type: 'Income' }, { name: 'Jummah donations', type: 'Income' }, { name: 'Monthly pledges', type: 'Income' },
  { name: 'Zakat', type: 'Income' }, { name: 'Sadaqah', type: 'Income' }, { name: 'Other income', type: 'Income' },
  { name: 'Utilities', type: 'Expense' }, { name: 'Maintenance', type: 'Expense' }, { name: 'Community programs', type: 'Expense' },
  { name: 'Staff', type: 'Expense' }, { name: 'Supplies', type: 'Expense' }, { name: 'Other expense', type: 'Expense' }
];
const CATEGORIES_KEY = 'mosque-accountant-categories';
function loadCategories(): Category[] {
  try {
    const stored = getItem(CATEGORIES_KEY);
    if (!stored) return DEFAULT_CATEGORIES;
    const parsed = JSON.parse(stored) as Category[];
    if (!Array.isArray(parsed)) return DEFAULT_CATEGORIES;
    const next = parsed
      .filter(item => item && typeof item.name === 'string' && item.name.trim() && (item.type === 'Income' || item.type === 'Expense'))
      .map(item => ({ name: item.name.trim(), type: item.type as Category['type'] }));
    const seen = new Set<string>();
    const unique = next.filter(item => {
      const key = `${item.type}:${item.name.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!unique.some(item => item.type === 'Income') || !unique.some(item => item.type === 'Expense')) return DEFAULT_CATEGORIES;
    return unique;
  } catch { return DEFAULT_CATEGORIES; }
}

export default function App() {
  const [transactions, setTransactions] = useState<Tx[]>(loadTransactions);
  const [page, setPage] = useState('Overview');
  const [selectedFund, setSelectedFund] = useState<string | null>(null);
  const [reportLabel, setReportLabel] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [dialog, setDialog] = useState(false);
  const [fundAnchor, setFundAnchor] = useState(() => todayIso());
  const [fundScoped, setFundScoped] = useState(false);
  const [draft, setDraft] = useState({ type: 'Income', date: new Date().toISOString().slice(0, 10), category: 'Donations', description: '', fund: 'General', amount: '' });
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [funds, setFunds] = useState<Fund[]>(() => {
    const loaded = loadFunds();
    try { setItem(FUNDS_KEY, JSON.stringify(loaded)); } catch { /* keep the in-memory funds if storage is unavailable */ }
    return loaded;
  });
  const [categories, setCategories] = useState<Category[]>(() => {
    const loaded = loadCategories();
    try { setItem(CATEGORIES_KEY, JSON.stringify(loaded)); } catch { /* keep in-memory categories if storage is unavailable */ }
    return loaded;
  });
  const [fundDialog, setFundDialog] = useState<string | null>(null);
  const [fundDraft, setFundDraft] = useState({ name: '', color: '#5b8def', note: '' });
  const [fundError, setFundError] = useState('');
  const [catDialog, setCatDialog] = useState(false);
  const [catDraft, setCatDraft] = useState('');
  const [catError, setCatError] = useState('');
  const incomeCategories = useMemo(() => categories.filter(item => item.type === 'Income').map(item => item.name), [categories]);
  const expenseCategories = useMemo(() => categories.filter(item => item.type === 'Expense').map(item => item.name), [categories]);
  const categoryOptions = draft.type === 'Income' ? incomeCategories : expenseCategories;
  const [user, setUser] = useState<AppUser | null>(() => currentUser());
  const [supportAllowed, setSupportAllowed] = useState(() => Boolean(window.mosqueDesktop?.supportMode));
  const [supportDesk, setSupportDesk] = useState(() => Boolean(window.mosqueDesktop?.supportMode));
  const [hasRecovery, setHasRecovery] = useState(() => Boolean(readRecoveryHash()));
  const [install, setInstall] = useState<InstallRecord>(readInstall);
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [appVersion, setAppVersion] = useState('');
  useEffect(() => {
    if (window.location.hash.startsWith('#support')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    let live = true;
    void window.mosqueDesktop?.isSupportMode?.().then(ok => {
      if (!live || !ok) return;
      setSupportAllowed(true);
      setSupportDesk(true);
    });
    void window.mosqueDesktop?.getVersion?.().then(version => {
      if (live && version) setAppVersion(version);
    });
    void checkForAppUpdate().then(info => {
      if (live) setUpdate(info);
    });
    const onLicense = () => setInstall(readInstall());
    window.addEventListener('mosque-license', onLicense);
    return () => {
      live = false;
      window.removeEventListener('mosque-license', onLicense);
    };
  }, []);
  const closeDesk = () => setSupportDesk(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [importMessage, setImportMessage] = useState('');
  const [showVoided, setShowVoided] = useState(false);
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [backupMeta, setBackupMeta] = useState<BackupMeta>(() => readBackupMeta());
  const txFile = useRef<HTMLInputElement>(null);
  const fundFile = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const flush = () => { void flushStore(); };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, []);
  rememberSettings(settings);
  const theme = useMemo(() => buildTheme(settings), [settings]);
  const updateSettings = (patch: Partial<Settings>) => {
    if (!can(user, 'settings.manage')) {
      const allowed = Object.keys(patch).every(key => key === 'locale');
      if (!allowed) return;
    }
    setSettings(prev => { const next = normalize({ ...prev, ...patch }); rememberSettings(next); return next; });
  };
  const persist = (next: Tx[]) => { setTransactions(next); setItem('mosque-accountant-tx', JSON.stringify(next)); };
  const locale = settings.locale;
  const t = (key: Key, vars?: Record<string, string | number>) => phrase(locale, key, vars);
  const show = (value: string) => textOf(locale, value);
  const fundLabel = `${monthName(monthOf(fundAnchor), locale)} ${digits(yearOf(fundAnchor), locale)}`;
  const liveTransactions = useMemo(() => liveRows(transactions), [transactions]);
  const visibleTransactions = useMemo(() => (showVoided && isAdmin(user) ? transactions : liveTransactions), [showVoided, user, transactions, liveTransactions]);
  const fundMonthItems = useMemo(() => visibleTransactions.filter(item => item.date.startsWith(fundAnchor.slice(0, 7))), [visibleTransactions, fundAnchor]);
  const fundYears = useMemo(() => listYears(liveTransactions.map(item => item.date), fundAnchor), [liveTransactions, fundAnchor]);
  const totals = useMemo(() => monthTotals(transactions, fundAnchor.slice(0, 7)), [transactions, fundAnchor]);
  const matchesQuery = (item: Tx) => `${item.description} ${describe(locale, item.description)} ${item.category} ${show(item.category)} ${item.fund} ${show(item.fund)} ${item.savedBy ?? ''} ${item.updatedBy ?? ''}`.toLowerCase().includes(search.toLowerCase());
  const filtered = fundMonthItems.filter(row => (typeFilter === 'All' || row.type === typeFilter) && matchesQuery(row));
  const fundMatches = fundMonthItems.filter(matchesQuery);
  const beginNew = () => {
    if (!can(user, 'tx.add')) return;
    setEditingId(null);
    setDraft({ type: 'Income', date: new Date().toISOString().slice(0, 10), category: incomeCategories[0] ?? 'Other income', description: '', fund: funds[0]?.name ?? 'General', amount: '' });
    setDialog(true);
  };
  const beginEdit = (item: Tx) => {
    if (!can(user, 'tx.edit') || item.voidedAt) return;
    setEditingId(item.id);
    setDraft({ type: item.type, date: item.date, category: item.category, description: item.description, fund: item.fund, amount: String(item.amount) });
    setDialog(true);
  };
  const voidTransaction = (id: number) => {
    if (!user || !can(user, 'tx.void')) return;
    persist(transactions.map(item => item.id === id ? { ...item, voidedAt: new Date().toISOString(), voidedBy: user.name } : item));
    closeDialog();
  };
  const closeDialog = () => { setDialog(false); setEditingId(null); setConfirmVoid(false); setCatDialog(false); setCatDraft(''); setCatError(''); };
  const backupDue = isAdmin(user) && backupOverdue(backupMeta);
  const rememberCategories = (next: Category[]) => { setCategories(next); setItem(CATEGORIES_KEY, JSON.stringify(next)); };
  const beginNewCategory = () => {
    if (!can(user, 'category.manage')) return;
    setCatError('');
    setCatDraft('');
    setCatDialog(true);
  };
  const saveCategory = () => {
    if (!can(user, 'category.manage')) return;
    const name = catDraft.trim();
    const kind = draft.type === 'Expense' ? 'Expense' : 'Income';
    if (!name) { setCatError(t('err.catName')); return; }
    if (categories.some(item => item.type === kind && item.name.toLowerCase() === name.toLowerCase())) { setCatError(t('err.catTaken')); return; }
    rememberCategories([...categories, { name, type: kind }]);
    setDraft(current => ({ ...current, category: name }));
    setCatDialog(false);
    setCatDraft('');
    setCatError('');
  };
  const beginNewFund = () => {
    if (!can(user, 'fund.manage')) return;
    setFundError('');
    setFundDialog('__new__');
    setFundDraft({ name: '', color: '#5b8def', note: '' });
  };
  const beginEditFund = (fund: Fund) => {
    if (!can(user, 'fund.manage')) return;
    setFundError('');
    setFundDialog(fund.name);
    setFundDraft({ name: fund.name, color: fund.color, note: fund.note });
  };
  const saveFund = () => {
    if (!user || !can(user, 'fund.manage') || fundDialog === null) return;
    const name = fundDraft.name.trim();
    const note = fundDraft.note.trim();
    const color = isHexColor(fundDraft.color) ? fundDraft.color : '#5b8def';
    if (!name) { setFundError(t('err.fundName')); return; }
    const creating = fundDialog === '__new__';
    if (funds.some(item => item.name.toLowerCase() === name.toLowerCase() && (creating || item.name !== fundDialog))) { setFundError(t('err.fundTaken')); return; }
    if (creating) {
      rememberFunds([...funds, { name, color, note }]);
      setDraft(current => ({ ...current, fund: name }));
      setFundDialog(null);
      return;
    }
    const next = funds.map(item => item.name === fundDialog ? { name, color, note } : item);
    rememberFunds(next);
    if (name !== fundDialog) {
      persist(transactions.map(item => item.fund === fundDialog ? { ...item, fund: name, updatedBy: user.name } : item));
      if (selectedFund === fundDialog) setSelectedFund(name);
      setDraft(current => current.fund === fundDialog ? { ...current, fund: name } : current);
    }
    setFundDialog(null);
  };
  const removeFund = () => {
    if (!user || !can(user, 'fund.manage') || !fundDialog || fundDialog === '__new__') return;
    if (funds.length <= 1) { setFundError(t('err.fundLast')); return; }
    const fallback = funds.find(item => item.name !== fundDialog)?.name;
    if (!fallback) { setFundError(t('err.fundLast')); return; }
    rememberFunds(funds.filter(item => item.name !== fundDialog));
    persist(transactions.map(item => item.fund === fundDialog ? { ...item, fund: fallback, updatedBy: user.name } : item));
    if (selectedFund === fundDialog) setSelectedFund(fallback);
    setDraft(current => current.fund === fundDialog ? { ...current, fund: fallback } : current);
    setFundDialog(null);
  };
  const addTransaction = () => {
    const amount = Number(draft.amount);
    if (!user || !draft.description.trim() || !Number.isFinite(amount) || amount <= 0) return;
    if (editingId) {
      if (!can(user, 'tx.edit')) return;
      persist(transactions.map(item => item.id === editingId && !item.voidedAt ? { ...item, ...draft, type: draft.type as Tx['type'], amount, updatedBy: user.name } : item));
    } else {
      if (!can(user, 'tx.add')) return;
      persist([{ ...draft, id: Date.now(), type: draft.type as Tx['type'], amount, savedBy: user.name, updatedBy: '' }, ...transactions]);
    }
    closeDialog(); setDraft({ ...draft, description: '', amount: '' });
  };
  useEffect(() => {
    if (!importMessage) return;
    const timer = window.setTimeout(() => setImportMessage(''), 4200);
    return () => window.clearTimeout(timer);
  }, [importMessage]);
  const rememberFunds = (next: Fund[]) => { setFunds(next); setItem(FUNDS_KEY, JSON.stringify(next)); };
  const importTransactions = async (file: File) => {
    if (!can(user, 'tx.import')) return;
    const rows = await readImportRows(file, 'csv.date');
    const headers = rows[0] ?? [];
    const date = headerIndex(headers, 'csv.date');
    const type = headerIndex(headers, 'csv.type');
    const category = headerIndex(headers, 'csv.category');
    const description = headerIndex(headers, 'csv.description');
    const fund = headerIndex(headers, 'csv.fund');
    const amount = headerIndex(headers, 'csv.amount');
    if (rows.length < 2 || [date, type, description, fund, amount].some(index => index < 0)) {
      setImportMessage(t('import.txBad'));
      return;
    }
    const saved = headerIndex(headers, 'csv.saved');
    const updated = headerIndex(headers, 'csv.updated');
    const seen = new Set(transactions.map(item => `${item.date}|${item.type}|${item.description}|${item.fund}|${item.amount}`));
    const added: Tx[] = [];
    rows.slice(1).forEach((cells, index) => {
      const kind = canonical(cells[type] ?? '', 'type') as Tx['type'] | '';
      const when = cells[date]?.trim();
      const text = cells[description]?.trim();
      const fundName = canonical(cells[fund] ?? '', 'fund');
      const value = Number(String(cells[amount] ?? '').replace(/[^0-9.-]/g, ''));
      if ((kind !== 'Income' && kind !== 'Expense') || !/^\d{4}-\d{2}-\d{2}$/.test(when) || !text || !fundName || !Number.isFinite(value) || value <= 0) return;
      const key = `${when}|${kind}|${text}|${fundName}|${value}`;
      if (seen.has(key)) return;
      seen.add(key);
      added.push({ id: Date.now() + index, date: when, type: kind, category: canonical(category >= 0 ? cells[category] : '', 'cat') || (kind === 'Income' ? 'Other income' : 'Other expense'), description: text, fund: fundName, amount: value, savedBy: (saved >= 0 ? cells[saved] : '').trim() || user?.name || '', updatedBy: updated >= 0 ? cells[updated].trim() : '' });
    });
    if (!added.length) { setImportMessage(t('import.txNone')); return; }
    persist([...added, ...transactions]);
    const known = new Set(funds.map(item => item.name.toLowerCase()));
    const extra = [...new Set(added.map(item => item.fund))].filter(name => !known.has(name.toLowerCase()));
    if (extra.length) {
      const palette = ['#5b8def', '#8b70d6', '#38a38b', '#d89b46', '#d46a6a', '#3d8ea8'];
      rememberFunds([...funds, ...extra.map((name, index) => ({ name, color: palette[index % palette.length], note: '' }))]);
    }
    const knownCats = new Set(categories.map(item => `${item.type}:${item.name.toLowerCase()}`));
    const extraCats = [...new Map(added.map(item => [`${item.type}:${item.category.toLowerCase()}`, { name: item.category, type: item.type } as Category])).values()]
      .filter(item => !knownCats.has(`${item.type}:${item.name.toLowerCase()}`));
    if (extraCats.length) rememberCategories([...categories, ...extraCats]);
    setImportMessage(added.length === 1 ? t('import.txOne') : t('import.txOk', { count: digits(added.length, locale) }));
  };
  const importFunds = async (file: File) => {
    if (!can(user, 'fund.manage')) return;
    const rows = await readImportRows(file, 'csv.fundName');
    const headers = rows[0] ?? [];
    const nameCol = headerIndex(headers, 'csv.fundName');
    if (rows.length < 2 || nameCol < 0) { setImportMessage(t('import.fundBad')); return; }
    const colorCol = headerIndex(headers, 'csv.color');
    const noteCol = headerIndex(headers, 'csv.note');
    const next = funds.map(item => ({ ...item }));
    let changed = 0;
    rows.slice(1).forEach(cells => {
      const name = canonical(cells[nameCol] ?? '', 'fund');
      if (!name) return;
      const raw = colorCol >= 0 ? cells[colorCol].trim() : '';
      const color = isHexColor(raw) ? raw : isHexColor(`#${raw}`) ? `#${raw}` : '';
      const note = noteCol >= 0 ? cells[noteCol].trim() : '';
      const index = next.findIndex(item => item.name.toLowerCase() === name.toLowerCase());
      if (index >= 0) next[index] = { name: next[index].name, color: color || next[index].color, note: noteCol >= 0 ? note : next[index].note };
      else next.push({ name, color: color || '#5b8def', note });
      changed++;
    });
    if (!changed) { setImportMessage(t('import.fundNone')); return; }
    rememberFunds(next);
    setImportMessage(changed === 1 ? t('import.fundOne') : t('import.fundOk', { count: digits(changed, locale) }));
  };
  const exportCsv = (items: Tx[] = liveTransactions, filename = 'mosque-ledger.csv') => {
    if (!can(user, 'tx.export')) return;
    const rows = [[t('csv.date'), t('csv.type'), t('csv.category'), t('csv.description'), t('csv.fund'), t('csv.amount'), t('csv.saved'), t('csv.updated')], ...items.map(item => [item.date, show(item.type), show(item.category), item.description, show(item.fund), item.amount.toFixed(2), item.savedBy ?? '', item.updatedBy ?? ''])];
    const csv = rows.map(row => row.map(v => `"${String(v).replaceAll('"','""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  };
  const restoreArchive = (raw: unknown) => {
    const file = parseBackup(raw);
    if (!file) return 'err.backup';
    const nextSettings = normalize({ ...DEFAULT_SETTINGS, ...(file.settings as Settings) });
    writeBackup({ ...file, settings: nextSettings });
    rememberSettings(nextSettings);
    setSettings(nextSettings);
    setTransactions(file.transactions as Tx[]);
    setFunds(file.funds as Fund[]);
    if (file.categories?.length) rememberCategories(file.categories as Category[]);
    const actor = currentUser();
    if (!actor) { endSession(); setUser(null); }
    else setUser(actor);
    return '';
  };
  const openFund = (fund: string, scoped = false) => { setSelectedFund(fund); setFundScoped(scoped); setPage('Funds'); };
  const viewingFund = page === 'Funds' && selectedFund;
  const nav = [
    { name: 'Overview', icon: <Home24Regular /> }, { name: 'Transactions', icon: <ReceiptMoney24Regular /> },
    { name: 'Funds', icon: <Wallet24Regular /> }, { name: 'Reports', icon: <DocumentBulletList24Regular /> },
    { name: 'Settings', icon: <Settings24Regular /> },
  ];
  const roleName = user ? (user.role === 'admin' ? t('role.admin') : t('role.member')) : '';
  const heading = viewingFund ? show(viewingFund) : t(PAGE_KEY[page]);
  const upper = (value: string) => locale === 'ar' ? value : value.toLocaleUpperCase('en-GB');
  const trail = viewingFund ? `${upper(t('nav.finance'))} / ${upper(t('nav.funds'))} / ${upper(show(viewingFund))}` : `${upper(t('nav.finance'))} / ${upper(heading)}`;
  return <I18nProvider locale={locale}><FluentProvider theme={theme} dir={locale === 'ar' ? 'rtl' : 'ltr'}><div className="window-frame">
    <header className="titlebar"><img className="title-icon" src={settings.icon || APP_ICON} alt="" /><span>{supportDesk ? t('support.title') : settings.mosqueName}</span></header>
    {supportAllowed && supportDesk ? <SupportDesk onClose={closeDesk} /> : user && user.role === 'admin' && !hasRecovery ? <LoginScreen mosqueName={settings.mosqueName} icon={settings.icon || APP_ICON} motion={settings.motion} locale={locale} onLocale={next => updateSettings({ locale: next })} forceEnroll onEnter={() => { setHasRecovery(true); setUser(currentUser()); }} /> : user && daysLeft(install) < 0 ? <div className="license-gate"><LicensePanel blocking onChanged={setInstall} /><button type="button" className="login-alt" onClick={() => { endSession(); setUser(null); }}>{t('nav.signOut')}</button></div> : user ? <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">{settings.logo ? <img className="brand-logo" src={settings.logo} alt="" /> : <BuildingMosque24Regular />}</div><div><Text weight="semibold">{settings.mosqueName}</Text><Text size={200} className="muted">{t('brand.workspace')}</Text></div></div>
      <Text size={100} weight="semibold" className="nav-label">{upper(t('nav.workspace'))}</Text>
      <nav>{nav.map(item => <button key={item.name} className={`nav-item ${page === item.name ? 'active' : ''}`} onClick={() => { setPage(item.name); setSelectedFund(null); }}>{item.icon}<span>{t(PAGE_KEY[item.name])}</span></button>)}<button type="button" className="nav-item" onClick={() => { endSession(); setUser(null); }}><SignOut24Regular /><span>{t('nav.signOut')}</span></button></nav>
      <div className="sidebar-bottom"><div className="status-dot"/><div><Text size={200} weight="semibold">{user.name}</Text><Text size={100} className="muted">{roleName} · {settings.currency}</Text></div><button type="button" className={`settings-btn ${page === 'Settings' ? 'active' : ''}`} aria-label={t('nav.settings')} onClick={() => { setPage('Settings'); setSelectedFund(null); }}><Settings24Regular /></button></div>
    </aside>
    <main className="main">
      {daysLeft(install) >= 0 && daysLeft(install) <= 7 && <button type="button" className="license-banner" onClick={() => setLicenseOpen(true)}>{daysLeft(install) === 0 ? t('license.last') : t('license.soon', { days: digits(daysLeft(install), locale) })}</button>}
      {update && <div className="update-banner" role="status"><span>{t('update.available', { version: update.version })}</span><div className="update-actions"><button type="button" className="update-download" onClick={() => { void window.mosqueDesktop?.openExternal?.(update.downloadUrl); }}>{t('update.download')}</button><button type="button" className="update-dismiss" onClick={() => { dismissUpdateVersion(update.version); setUpdate(null); }}>{t('update.dismiss')}</button></div></div>}
      {backupDue && <button type="button" className="backup-banner" onClick={() => { setPage('Settings'); setSelectedFund(null); }}>{t('backup.overdue')}</button>}
      <div key={viewingFund ? `fund-${viewingFund}` : page} className="stage">
      <header className="topbar"><div><Text size={200} className="muted">{trail}</Text><h1>{heading}</h1></div><div className="top-actions"><label className="period"><CalendarLtr24Regular/><input type="month" aria-label={t('month')} value={fundAnchor.slice(0, 7)} onChange={event => { if (event.target.value) setFundAnchor(`${event.target.value}-01`); }} /></label><input ref={txFile} className="import-file" type="file" accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-label={t('import.tx')} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void importTransactions(file); }} /><input ref={fundFile} className="import-file" type="file" accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-label={t('import.funds')} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void importFunds(file); }} />{can(user, 'tx.import') && <Button appearance="secondary" icon={<ArrowUpload24Regular />} onClick={() => txFile.current?.click()}>{t('import.tx')}</Button>}{can(user, 'fund.manage') && <Button appearance="secondary" icon={<ArrowUpload24Regular />} onClick={() => fundFile.current?.click()}>{t('import.funds')}</Button>}{can(user, 'tx.import') && <a className="sample-link" href="/sample-import.xlsx" download="sample-import.xlsx">{t('import.sample')}</a>}{can(user, 'tx.export') && <Button appearance="secondary" icon={<ArrowDownload24Regular />} onClick={() => exportCsv()}>{t('export')}</Button>}{can(user, 'tx.add') && <Button appearance="primary" icon={<Add24Regular />} onClick={beginNew}>{t('tx.new')}</Button>}<div className="profile-chip" aria-label={`${user.name}, ${roleName}`}><Avatar name={user.name} color="brand" size={32} /><span className="profile-copy"><span className="profile-name">{user.name}</span><span className="profile-role">{roleName}</span></span></div></div></header>
      {importMessage && <p className="import-note" role="status">{importMessage}</p>}
      {page === 'Overview' && <>
        <div className="welcome"><div className="welcome-copy"><Text size={200} className="welcome-kicker">{t('greet')}</Text><h2>{t('overview.title')}</h2><p>{t('overview.lead')}</p></div><div className="welcome-art" aria-hidden="true"><span className="star s1"/><span className="star s2"/><span className="star s3"/><span className="star s4"/><div className="art-moon"/><div className="art-dome"/><div className="art-minaret"/></div></div>
        <section className="metrics">
          <Metric title={t('metric.income')} value={money(totals.income)} icon={<ArrowDownRight24Regular/>} tone="green" note={t('metric.incomeNote')} />
          <Metric title={t('metric.expense')} value={money(totals.expense)} icon={<ArrowUpRight24Regular/>} tone="orange" note={t('metric.expenseNote')} />
          <Metric title={t('metric.balance')} value={money(totals.balance)} icon={<Wallet24Regular/>} tone="blue" note={t('metric.balanceNote')} />
          <Metric title={t('metric.count')} value={digits(totals.count, locale)} icon={<ReceiptMoney24Regular/>} tone="purple" note={fundLabel} />
        </section>
        <section className="content-grid"><Card className="ledger-card panel-mint"><CardHeader header={<div className="card-title"><div><Text weight="semibold">{t('recent.title')}</Text><Text size={200} className="muted">{t('recent.note')}</Text></div><Button appearance="subtle" onClick={() => setPage('Transactions')}>{t('recent.all')} <ArrowUpRight24Regular/></Button></div>} /><TransactionTable items={fundMonthItems.slice(0,5)} onEdit={can(user, 'tx.edit') ? beginEdit : undefined} /></Card><Card className="fund-card panel-sand"><CardHeader header={<div className="card-title"><div><Text weight="semibold">{t('funds.card')}</Text><Text size={200} className="muted">{fundLabel}</Text></div><Badge appearance="tint" color="informative">{t('funds.count', { count: digits(funds.length, locale) })}</Badge></div>} /><FundSummary funds={funds} transactions={fundMonthItems} onOpen={fund => openFund(fund, true)} onEdit={can(user, 'fund.manage') ? beginEditFund : undefined}/><div className="fund-foot"><CheckmarkCircle24Regular/><span>{t('funds.tracked')}</span></div></Card></section>
      </>}
      {page === 'Transactions' && <Card className="all-transactions"><div className="table-toolbar"><div><Text weight="semibold">{t('ledger.title')}</Text><Text size={200} className="muted">{t('ledger.note', { label: fundLabel })}</Text></div><div className="filters"><Input contentBefore={<Search24Regular/>} placeholder={t('search')} value={search} onChange={(_,d)=>setSearch(d.value)} /><Select value={typeFilter} onChange={(_,d)=>setTypeFilter(d.value)}><option value="All">{t('filter.all')}</option><option value="Income">{t('type.income')}</option><option value="Expense">{t('type.expense')}</option></Select>{isAdmin(user) && <label className="void-toggle"><Switch checked={showVoided} onChange={(_, data) => setShowVoided(data.checked)} />{t('tx.showVoided')}</label>}</div></div><TransactionTable items={filtered} onEdit={can(user, 'tx.edit') ? beginEdit : undefined} /></Card>}
      {page === 'Funds' && !selectedFund && <Card className="all-transactions"><div className="table-toolbar"><div><Text weight="semibold">{t('funds.card')}</Text><Text size={200} className="muted">{t('funds.hint', { label: fundLabel })}</Text></div><div className="filters"><Input contentBefore={<Search24Regular/>} placeholder={t('search')} value={search} onChange={(_,d)=>setSearch(d.value)} /><MonthPicker anchor={fundAnchor} years={fundYears} onChange={setFundAnchor} />{can(user, 'fund.manage') && <Button appearance="primary" icon={<Add24Regular />} onClick={beginNewFund}>{t('funds.add')}</Button>}</div></div><FundSummary funds={funds} transactions={fundMatches} detailed onOpen={fund => openFund(fund, true)} onEdit={can(user, 'fund.manage') ? beginEditFund : undefined} />{fundMatches.length === 0 ? <p className="muted fund-empty">{t('funds.empty', { label: fundLabel })}</p> : <TransactionTable items={fundMatches} onEdit={can(user, 'tx.edit') ? beginEdit : undefined} />}</Card>}
      {viewingFund && <FundDetail fund={viewingFund} funds={funds} transactions={fundScoped ? fundMonthItems : visibleTransactions} period={fundScoped ? fundLabel : undefined} onBack={() => setSelectedFund(null)} onEdit={can(user, 'tx.edit') ? beginEdit : undefined} onEditFund={can(user, 'fund.manage') ? beginEditFund : undefined} />}
      {page === 'Reports' && <ReportView funds={funds} transactions={liveTransactions} anchor={fundAnchor} onAnchor={setFundAnchor} mosqueName={settings.mosqueName} onExport={exportCsv} onLabel={setReportLabel} onOpenFund={openFund} onEditFund={can(user, 'fund.manage') ? beginEditFund : undefined} />}
      {page === 'Settings' && <SettingsPage settings={settings} actor={user} categories={categories} onCategories={rememberCategories} onChange={updateSettings} onReset={() => updateSettings(DEFAULT_SETTINGS)} onActor={() => { const next = currentUser(); if (!next) endSession(); setUser(next); }} backupMeta={backupMeta} onBackupMeta={setBackupMeta} onRestore={restoreArchive} onRenameCategory={(from, to, kind) => { persist(transactions.map(item => item.category === from && item.type === kind ? { ...item, category: to, updatedBy: user.name } : item)); setDraft(current => current.category === from && current.type === kind ? { ...current, category: to } : current); }} onRemoveCategory={(name, fallback, kind) => { persist(transactions.map(item => item.category === name && item.type === kind ? { ...item, category: fallback, updatedBy: user.name } : item)); setDraft(current => current.category === name && current.type === kind ? { ...current, category: fallback } : current); }} sampleLoaded={transactions.length > 0} onLoadSample={() => { if (transactions.length) return; persist(seed); }} />}
      </div>
    </main>
    </div> : <LoginScreen mosqueName={settings.mosqueName} icon={settings.icon || APP_ICON} motion={settings.motion} locale={locale} onLocale={next => updateSettings({ locale: next })} onEnter={() => { setHasRecovery(true); setUser(currentUser()); }} />}
    <footer className="status-bar"><span className="status-save"><span className="status-dot" />{t('status.saved')}</span>{appVersion ? <span className="status-version">{t('status.version', { version: appVersion })}</span> : null}<span>{t('status.copy')}</span></footer>
    {licenseOpen && <LicensePanel onClose={() => setLicenseOpen(false)} onChanged={record => { setInstall(record); if (daysLeft(record) > 7) setLicenseOpen(false); }} />}
    {dialog && <Dialog open onOpenChange={(_, d) => { setDialog(d.open); if (!d.open) { setEditingId(null); setConfirmVoid(false); setCatDialog(false); setCatDraft(''); setCatError(''); } }}><DialogSurface><DialogTitle>{editingId ? t('tx.edit') : t('tx.new')}</DialogTitle><DialogBody><div className="form-grid"><div className="form-full"><Label>{t('tx.type')}</Label><div className="type-toggle"><Button appearance={draft.type==='Income'?'primary':'secondary'} onClick={()=>setDraft({...draft,type:'Income',category: incomeCategories.includes(draft.category) ? draft.category : (incomeCategories[0] ?? 'Other income')})}>{t('type.income')}</Button><Button appearance={draft.type==='Expense'?'primary':'secondary'} onClick={()=>setDraft({...draft,type:'Expense',category: expenseCategories.includes(draft.category) ? draft.category : (expenseCategories[0] ?? 'Other expense')})}>{t('type.expense')}</Button></div></div><div><Label>{t('tx.date')}</Label><Input type="date" value={draft.date} onChange={(_,d)=>setDraft({...draft,date:d.value})}/></div><div><Label>{t('tx.amount', { currency: settings.currency })}</Label><Input type="number" min="0.01" step="0.01" placeholder="0.00" value={draft.amount} onChange={(_,d)=>setDraft({...draft,amount:d.value})}/></div><div className="form-full field-with-action"><Label>{t('tx.category')}</Label>{catDialog ? <div className="category-inline"><Input value={catDraft} autoFocus placeholder={t('categories.name')} onChange={(_, data) => { setCatDraft(data.value); setCatError(''); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); saveCategory(); } if (event.key === 'Escape') { event.preventDefault(); setCatDialog(false); setCatDraft(''); setCatError(''); } }} /><div className="category-inline-actions"><Button appearance="secondary" onClick={() => { setCatDialog(false); setCatDraft(''); setCatError(''); }}>{t('cancel')}</Button><Button appearance="primary" onClick={saveCategory}>{t('categories.add')}</Button></div>{catError ? <p className="fund-error">{catError}</p> : <Text size={200} className="muted">{draft.type === 'Expense' ? t('categories.expense') : t('categories.income')}</Text>}</div> : <div className="field-action-row"><Select className="category-select" value={categoryOptions.includes(draft.category) ? draft.category : (categoryOptions[0] ?? '')} onChange={(_,d)=>setDraft({...draft,category:d.value})}>{categoryOptions.map(c=><option key={c} value={c}>{show(c)}</option>)}</Select>{can(user, 'category.manage') && <Tooltip content={t('categories.add')} relationship="label"><Button appearance="secondary" icon={<Add24Regular />} aria-label={t('categories.add')} onClick={beginNewCategory} /></Tooltip>}</div>}</div><div><Label>{t('tx.fund')}</Label><Select value={draft.fund} onChange={(_,d)=>setDraft({...draft,fund:d.value})}>{funds.map(f=><option key={f.name} value={f.name}>{show(f.name)}</option>)}</Select></div><div className="form-full"><Label>{t('tx.description')}</Label><Input placeholder={t('tx.placeholder')} value={draft.description} onChange={(_,d)=>setDraft({...draft,description:d.value})}/></div>{editingId && can(user, 'tx.void') && (confirmVoid ? <p className="form-full muted">{t('tx.voidConfirm')}</p> : null)}</div></DialogBody><DialogActions>{editingId && can(user, 'tx.void') && (confirmVoid ? <Button appearance="secondary" onClick={() => voidTransaction(editingId)}>{t('tx.void')}</Button> : <Button appearance="secondary" onClick={() => setConfirmVoid(true)}>{t('tx.void')}</Button>)}<Button appearance="secondary" type="button" onClick={closeDialog}>{t('cancel')}</Button><Button appearance="primary" onClick={addTransaction} disabled={!draft.description.trim()||Number(draft.amount)<=0}>{editingId ? t('tx.saveChanges') : t('tx.save')}</Button></DialogActions></DialogSurface></Dialog>}
    {fundDialog !== null && <Dialog open onOpenChange={(_, data) => { if (!data.open) setFundDialog(null); }}><DialogSurface><DialogTitle>{fundDialog === '__new__' ? t('funds.new') : t('funds.edit')}</DialogTitle><DialogBody><div className="form-grid"><div className="form-full"><Label>{t('fund.name')}</Label><Input value={fundDraft.name} onChange={(_, data) => setFundDraft({ ...fundDraft, name: data.value })} /></div><div className="fund-color-field"><Label>{t('fund.color')}</Label><input type="color" aria-label={t('fund.color')} value={isHexColor(fundDraft.color) ? fundDraft.color : '#5b8def'} onChange={event => setFundDraft({ ...fundDraft, color: event.target.value })} /></div><div className="form-full"><Label htmlFor="fund-note">{t('fund.note')}</Label><textarea id="fund-note" className="fund-note" rows={3} value={fundDraft.note} onChange={event => setFundDraft({ ...fundDraft, note: event.target.value })} /></div>{fundError && <p className="form-full fund-error">{fundError}</p>}</div></DialogBody><DialogActions>{fundDialog !== '__new__' && <Button appearance="secondary" onClick={removeFund}>{t('remove')}</Button>}<Button appearance="secondary" onClick={() => setFundDialog(null)}>{t('cancel')}</Button><Button appearance="primary" onClick={saveFund}>{fundDialog === '__new__' ? t('funds.add') : t('tx.saveChanges')}</Button></DialogActions></DialogSurface></Dialog>}
  </div></FluentProvider></I18nProvider>;
}
function CategoriesCard({ categories, onCategories, onRename, onRemove }: {
  categories: Category[];
  onCategories: (next: Category[]) => void;
  onRename: (from: string, to: string, kind: 'Income' | 'Expense') => void;
  onRemove: (name: string, fallback: string, kind: 'Income' | 'Expense') => void;
}) {
  const { locale, t } = useI18n();
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<'Income' | 'Expense'>('Income');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const labelOf = (value: string) => textOf(locale, value);
  const clearForm = () => { setEditing(null); setName(''); setType('Income'); setError(''); };
  const create = () => {
    const nextName = name.trim();
    if (!nextName) { setError(t('err.catName')); setNotice(''); return; }
    if (categories.some(item => item.type === type && item.name.toLowerCase() === nextName.toLowerCase())) { setError(t('err.catTaken')); setNotice(''); return; }
    onCategories([...categories, { name: nextName, type }]);
    clearForm(); setNotice(t('categories.added', { name: nextName }));
  };
  const beginEdit = (item: Category) => {
    setEditing(`${item.type}:${item.name}`); setName(item.name); setType(item.type); setError(''); setNotice(''); setConfirmRemove(null);
  };
  const save = () => {
    if (!editing) return;
    const [oldTypeRaw, ...rest] = editing.split(':');
    const oldType = oldTypeRaw === 'Expense' ? 'Expense' : 'Income';
    const oldName = rest.join(':');
    const nextName = name.trim();
    if (!nextName) { setError(t('err.catName')); setNotice(''); return; }
    if (categories.some(item => item.type === type && item.name.toLowerCase() === nextName.toLowerCase() && !(item.type === oldType && item.name === oldName))) {
      setError(t('err.catTaken')); setNotice(''); return;
    }
    onCategories(categories.map(item => item.type === oldType && item.name === oldName ? { name: nextName, type } : item));
    if (oldName !== nextName || oldType !== type) onRename(oldName, nextName, oldType);
    clearForm(); setNotice(t('categories.updated', { name: nextName }));
  };
  const remove = (item: Category) => {
    const sameType = categories.filter(entry => entry.type === item.type);
    if (sameType.length <= 1) { setError(t('err.catLast')); setNotice(''); setConfirmRemove(null); return; }
    const fallback = sameType.find(entry => entry.name !== item.name)?.name;
    if (!fallback) { setError(t('err.catLast')); setNotice(''); setConfirmRemove(null); return; }
    onCategories(categories.filter(entry => !(entry.type === item.type && entry.name === item.name)));
    onRemove(item.name, fallback, item.type);
    if (editing === `${item.type}:${item.name}`) clearForm();
    setConfirmRemove(null); setError(''); setNotice(t('categories.removed', { name: item.name }));
  };
  const income = categories.filter(item => item.type === 'Income');
  const expense = categories.filter(item => item.type === 'Expense');
  const list = (items: Category[], label: string) => <>
    <Text size={200} weight="semibold">{label}</Text>
    <ul className="people-list">{items.map(item => <li key={`${item.type}:${item.name}`}><span>{labelOf(item.name)}</span><span className="people-actions"><button type="button" className="record-edit" onClick={() => beginEdit(item)}>{t('edit')}</button>{confirmRemove === `${item.type}:${item.name}` ? <><button type="button" className="people-remove" onClick={() => remove(item)}>{t('remove')}</button><button type="button" className="record-edit" onClick={() => setConfirmRemove(null)}>{t('cancel')}</button></> : <button type="button" className="people-remove" onClick={() => setConfirmRemove(`${item.type}:${item.name}`)}>{t('remove')}</button>}</span></li>)}</ul>
  </>;
  return <Card className="report-card settings-card">
    <Text weight="semibold">{t('categories.title')}</Text>
    <p className="muted report-note">{t('categories.note')}</p>
    {list(income, t('categories.income'))}
    {list(expense, t('categories.expense'))}
    <div className="categories-form">
      <div><Label htmlFor="cat-name">{t('categories.name')}</Label><Input id="cat-name" value={name} onChange={(_, data) => { setName(data.value); setError(''); }} /></div>
      <div><Label htmlFor="cat-type">{t('tx.type')}</Label><Select id="cat-type" value={type} disabled={Boolean(editing)} onChange={(_, data) => setType(data.value === 'Expense' ? 'Expense' : 'Income')}><option value="Income">{t('type.income')}</option><option value="Expense">{t('type.expense')}</option></Select></div>
      <div className="people-buttons">{editing ? <><Button appearance="primary" onClick={save}>{t('tx.saveChanges')}</Button><Button appearance="secondary" onClick={clearForm}>{t('cancel')}</Button></> : <Button appearance="primary" icon={<Add24Regular />} onClick={create}>{t('categories.add')}</Button>}</div>
    </div>
    {error && <p className="login-error" role="alert">{error}</p>}
    {notice && <p className="people-notice">{notice}</p>}
  </Card>;
}
function PeopleCard({ actorId, onActor }: { actorId: string; onActor: () => void }) {
  const { t } = useI18n();
  const [people, setPeople] = useState<AppUser[]>(() => readUsers());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('member');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const clearForm = () => { setEditingId(null); setName(''); setPassword(''); setRole('member'); setError(''); };
  const create = async () => {
    const message = await addPerson(name, password, role);
    if (message) { setError(message); setNotice(''); return; }
    setPeople(readUsers());
    const saved = name.trim();
    clearForm(); setNotice(t('people.added', { name: saved }));
  };
  const beginEdit = (person: AppUser) => {
    setEditingId(person.id); setName(person.name); setPassword(''); setRole(person.role); setError(''); setNotice(''); setConfirmRemove(null);
  };
  const save = async () => {
    if (!editingId) return;
    const message = await updatePerson(editingId, name, password, role);
    if (message) { setError(message); setNotice(''); return; }
    const saved = name.trim();
    const self = editingId === actorId;
    setPeople(readUsers());
    clearForm(); setNotice(t('people.updated', { name: saved }));
    if (self) onActor();
  };
  const remove = (person: AppUser) => {
    const message = removePerson(person.id);
    if (message) { setError(message); setNotice(''); setConfirmRemove(null); return; }
    setPeople(readUsers());
    if (editingId === person.id) clearForm();
    setConfirmRemove(null); setError(''); setNotice(t('people.removed', { name: person.name }));
    if (person.id === actorId) onActor();
  };
  return <Card className="report-card settings-card">
    <Text weight="semibold">{t('people.title')}</Text>
    <p className="muted report-note">{t('people.note')}</p>
    <ul className="people-list">{people.map(person => <li key={person.id}><span>{person.id === actorId ? t('people.you', { name: person.name }) : person.name}</span><span className="people-actions"><span className="people-role">{person.role === 'admin' ? t('role.admin') : t('role.member')}</span><button type="button" className="record-edit" onClick={() => beginEdit(person)}>{t('edit')}</button>{confirmRemove === person.id ? <><button type="button" className="people-remove" onClick={() => remove(person)}>{t('remove')}</button><button type="button" className="record-edit" onClick={() => setConfirmRemove(null)}>{t('cancel')}</button></> : <button type="button" className="people-remove" onClick={() => setConfirmRemove(person.id)}>{t('remove')}</button>}</span></li>)}</ul>
    <div className="people-form">
      <div><Label htmlFor="person-name">{t('login.name')}</Label><Input id="person-name" value={name} onChange={(_, data) => { setName(data.value); setError(''); }} /></div>
      <div><Label htmlFor="person-password">{editingId ? t('people.newPassword') : t('people.password')}</Label><Input id="person-password" type="password" placeholder={editingId ? t('people.keep') : ''} value={password} onChange={(_, data) => { setPassword(data.value); setError(''); }} /></div>
      <div><Label htmlFor="person-role">{t('people.role')}</Label><Select id="person-role" value={role} onChange={(_, data) => setRole(data.value === 'admin' ? 'admin' : 'member')}><option value="member">{t('role.member')}</option><option value="admin">{t('role.admin')}</option></Select></div>
      <div className="people-buttons">{editingId ? <><Button appearance="primary" onClick={save}>{t('tx.saveChanges')}</Button><Button appearance="secondary" onClick={clearForm}>{t('cancel')}</Button></> : <Button appearance="primary" onClick={create}>{t('people.add')}</Button>}</div>
    </div>
    {error && <p className="login-error" role="alert">{t(error as Key)}</p>}
    {notice && <p className="people-notice">{notice}</p>}
  </Card>;
}
function SafetyCards({ settings, backupMeta, onBackupMeta, onRestore }: {
  settings: Settings;
  backupMeta: BackupMeta;
  onBackupMeta: (next: BackupMeta) => void;
  onRestore: (raw: unknown) => string;
}) {
  const { locale, t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(() => Boolean(readRecoveryHash()));
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmRestore, setConfirmRestore] = useState<unknown>(null);
  const [lockedRestore, setLockedRestore] = useState<EncryptedBackupFile | null>(null);
  const [backupKind, setBackupKind] = useState<'plain' | 'locked'>('locked');
  const [backupPassword, setBackupPassword] = useState('');
  const [backupPasswordAgain, setBackupPasswordAgain] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [working, setWorking] = useState(false);
  const age = daysSinceBackup(backupMeta);
  const lastNote = age === null ? t('backup.lastNever') : age === 0 ? t('backup.lastToday') : t('backup.lastDays', { days: digits(age, locale) });
  const issue = async () => {
    if (working) return;
    setWorking(true);
    try {
      const next = makeRecoveryCode();
      writeRecoveryHash(await hashSecret(next));
      setCode(next);
      setReady(true);
      setCopied(false);
      setError('');
      setNotice(t('login.recoveryNoFile'));
      void clearRecoveryFile();
    } finally { setWorking(false); }
  };
  const saveRecoveryNote = async () => {
    if (!code) return;
    const file = await saveRecoveryFile(locale, code);
    setError(file ? '' : t('login.recoverySaveFailed'));
    setNotice(file ? t('login.recoverySavedTo', { path: file }) : '');
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); } catch { setCopied(false); }
  };
  const writeBackupFile = async (payload: unknown, locked: boolean) => {
    const json = JSON.stringify(payload, null, 2);
    const stamp = new Date().toISOString().slice(0, 10);
    const name = locked ? `mosque-accountant-backup-${stamp}.locked.json` : `mosque-accountant-backup-${stamp}.json`;
    const desktopPath = await window.mosqueDesktop?.saveBackupFile?.(name, json);
    if (desktopPath) {
      onBackupMeta(markBackupDone());
      setError('');
      setNotice(t('backup.savedTo', { path: desktopPath }));
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    onBackupMeta(markBackupDone());
    setError('');
    setNotice(t('backup.saved'));
  };
  const save = async () => {
    if (working) return;
    if (backupKind === 'locked') {
      if (backupPassword.trim().length < 8) { setError(t('err.backupPassword')); return; }
      if (backupPassword !== backupPasswordAgain) { setError(t('err.backupPasswordMatch')); return; }
    }
    setWorking(true);
    try {
      const file = buildBackup(settings as unknown as Record<string, unknown>);
      if (!file) { setError(t('err.backup')); return; }
      if (backupKind === 'locked') {
        const locked = await encryptBackup(file, backupPassword);
        await writeBackupFile(locked, true);
        setBackupPassword('');
        setBackupPasswordAgain('');
      } else {
        await writeBackupFile(file, false);
      }
    } catch { setError(t('err.backup')); }
    finally { setWorking(false); }
  };
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (isEncryptedBackup(parsed)) {
        setConfirmRestore(null);
        setLockedRestore(parsed);
        setUnlockPassword('');
        setError('');
        setNotice('');
        return;
      }
      if (!parseBackup(parsed)) { setError(t('err.backup')); setConfirmRestore(null); setLockedRestore(null); return; }
      setError('');
      setNotice('');
      setLockedRestore(null);
      setConfirmRestore(parsed);
    } catch { setError(t('err.backup')); setConfirmRestore(null); setLockedRestore(null); }
  };
  const unlock = async () => {
    if (!lockedRestore || working) return;
    if (!unlockPassword) { setError(t('err.backupPassword')); return; }
    setWorking(true);
    try {
      const opened = await decryptBackup(lockedRestore, unlockPassword);
      if (!opened) { setError(t('err.backupUnlock')); return; }
      setLockedRestore(null);
      setUnlockPassword('');
      setConfirmRestore(opened);
      setError('');
    } finally { setWorking(false); }
  };
  const restore = () => {
    const message = onRestore(confirmRestore);
    if (message) { setError(t(message as Key)); return; }
    setConfirmRestore(null);
    setLockedRestore(null);
    setUnlockPassword('');
    setReady(Boolean(readRecoveryHash()));
    setCode('');
    setError('');
    onBackupMeta(markBackupDone());
    setNotice(t('backup.done'));
  };
  return <>
    <Card className="report-card settings-card">
      <Text weight="semibold">{t('recovery.title')}</Text>
      <p className="muted report-note">{t('recovery.note')}</p>
      <p className="muted report-note">{ready ? t('recovery.ready') : t('recovery.missing')}</p>
      {code && <><p className="recovery-key">{code}</p><p className="muted report-note">{t('login.recoveryShow')}</p><p className="muted report-note">{t('login.recoveryNoFile')}</p><div className="people-buttons"><Button appearance="secondary" onClick={() => { void copy(); }}>{copied ? t('recovery.copied') : t('recovery.copy')}</Button><Button appearance="secondary" onClick={() => { void saveRecoveryNote(); }}>{t('login.recoverySaveOptional')}</Button><Button appearance="secondary" onClick={() => { void clearRecoveryFile().then(() => setNotice(t('recovery.wiped'))); }}>{t('recovery.wipeFile')}</Button></div></>}
      {ready && !code && <p className="muted report-note">{t('recovery.replaceNote')}</p>}
      <Button appearance="secondary" disabled={working} onClick={() => { void issue(); }}>{ready ? t('recovery.replace') : t('recovery.create')}</Button>
    </Card>
    <Card className="report-card settings-card">
      <Text weight="semibold">{t('backup.title')}</Text>
      <p className="muted report-note">{t('backup.note')}</p>
      <p className="backup-warn" role="note">{backupKind === 'plain' ? `${t('backup.plainWarn')} ${t('backup.credentials')}` : t('backup.lockedSave')}</p>
      <p className="muted report-note">{lastNote}</p>
      <div className="form-grid backup-remind">
        <div>
          <Label>{t('backup.remind')}</Label>
          <Select aria-label={t('backup.remind')} value={String(backupMeta.remindDays)} onChange={(_, data) => onBackupMeta(writeBackupMeta({ remindDays: Number(data.value) }))}>
            <option value="0">{t('backup.remindOff')}</option>
            <option value="7">{t('backup.remind7')}</option>
            <option value="14">{t('backup.remind14')}</option>
            <option value="30">{t('backup.remind30')}</option>
          </Select>
        </div>
        <div>
          <Label>{t('backup.kind')}</Label>
          <Select aria-label={t('backup.kind')} value={backupKind} onChange={(_, data) => { setBackupKind(data.value === 'plain' ? 'plain' : 'locked'); setError(''); }}>
            <option value="locked">{t('backup.kindLocked')}</option>
            <option value="plain">{t('backup.kindPlain')}</option>
          </Select>
        </div>
        {backupKind === 'locked' && <>
          <div><Label htmlFor="backup-password">{t('backup.password')}</Label><Input id="backup-password" type="password" value={backupPassword} onChange={(_, data) => { setBackupPassword(data.value); setError(''); }} /></div>
          <div><Label htmlFor="backup-password-again">{t('backup.passwordAgain')}</Label><Input id="backup-password-again" type="password" value={backupPasswordAgain} onChange={(_, data) => { setBackupPasswordAgain(data.value); setError(''); }} /></div>
        </>}
      </div>
      <div className="people-buttons">
        <Button appearance="primary" disabled={working} onClick={() => { void save(); }}>{t('backup.save')}</Button>
        <Button appearance="secondary" onClick={() => fileRef.current?.click()}>{t('backup.restore')}</Button>
      </div>
      <input ref={fileRef} className="import-file" type="file" accept="application/json,.json" aria-label={t('backup.restore')} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void pick(file); }} />
      {lockedRestore && <div className="backup-unlock">
        <p className="muted report-note">{t('backup.lockedNote')}</p>
        <div><Label htmlFor="backup-unlock">{t('backup.password')}</Label><Input id="backup-unlock" type="password" value={unlockPassword} onChange={(_, data) => { setUnlockPassword(data.value); setError(''); }} /></div>
        <div className="people-buttons"><Button appearance="primary" disabled={working} onClick={() => { void unlock(); }}>{t('backup.unlock')}</Button><Button appearance="secondary" onClick={() => { setLockedRestore(null); setUnlockPassword(''); }}>{t('cancel')}</Button></div>
      </div>}
      {confirmRestore != null && <div className="people-buttons"><p className="muted report-note">{t('backup.confirm')}</p><Button appearance="primary" onClick={restore}>{t('backup.yes')}</Button><Button appearance="secondary" onClick={() => setConfirmRestore(null)}>{t('cancel')}</Button></div>}
      {error && <p className="login-error" role="alert">{error}</p>}
      {notice && <p className="people-notice">{notice}</p>}
    </Card>
  </>;
}
function SettingsPage({ settings, actor, categories, onCategories, onChange, onReset, onActor, backupMeta, onBackupMeta, onRestore, onRenameCategory, onRemoveCategory, onLoadSample, sampleLoaded }: {
  settings: Settings;
  actor: AppUser;
  categories: Category[];
  onCategories: (next: Category[]) => void;
  onChange: (patch: Partial<Settings>) => void;
  onReset: () => void;
  onActor: () => void;
  backupMeta: BackupMeta;
  onBackupMeta: (next: BackupMeta) => void;
  onRestore: (raw: unknown) => string;
  onRenameCategory: (from: string, to: string, kind: 'Income' | 'Expense') => void;
  onRemoveCategory: (name: string, fallback: string, kind: 'Income' | 'Expense') => void;
  onLoadSample: () => void;
  sampleLoaded: boolean;
}) {
  const { t } = useI18n();
  const accent = accentOf(settings);
  const font = fontOf(settings);
  const [openPlate, setOpenPlate] = useState<null | 'accent' | 'border' | 'sidebar' | 'titlebar'>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const custom = isHexColor(settings.accent);
  const surfaces = [
    { id: 'border' as const, label: t('settings.border') },
    { id: 'sidebar' as const, label: t('settings.sidebar') },
    { id: 'titlebar' as const, label: t('settings.titlebar') }
  ];
  useEffect(() => {
    if (!openPlate) return;
    const close = (event: MouseEvent) => {
      const node = event.target as Node;
      if (plateRef.current?.contains(node) || surfaceRef.current?.contains(node)) return;
      setOpenPlate(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [openPlate]);
  return <div className="settings-grid">
    <div className="settings-stack">
      <Card className="report-card settings-card"><LicensePanel embedded onChanged={() => undefined} /></Card>
      <Card className="report-card settings-card">
        <Text weight="semibold">{t('settings.language')}</Text>
        <p className="muted report-note">{t('settings.languageNote')}</p>
        <Select aria-label={t('settings.language')} value={settings.locale} onChange={(_, data) => onChange({ locale: data.value as Locale })}>
          <option value="en">English</option>
          <option value="ar">العربية</option>
          <option value="so">Soomaali</option>
        </Select>
      </Card>
      {can(actor, 'backup.manage') && <SafetyCards settings={settings} backupMeta={backupMeta} onBackupMeta={onBackupMeta} onRestore={onRestore} />}
      {can(actor, 'category.manage') && <CategoriesCard categories={categories} onCategories={onCategories} onRename={onRenameCategory} onRemove={onRemoveCategory} />}
      {can(actor, 'people.manage') && <PeopleCard actorId={actor.id} onActor={onActor} />}
      {can(actor, 'settings.manage') && <>
      <Card className="report-card settings-card">
        <Text weight="semibold">{t('settings.theme')}</Text>
        <p className="muted report-note">{t('settings.themeNote')}</p>
        <div ref={plateRef}>
          <div className="swatch-row">
            {ACCENTS.map(item => <button type="button" key={item.id} className={`swatch-btn ${settings.accent === item.id ? 'selected' : ''}`} aria-pressed={settings.accent === item.id} aria-expanded={openPlate === 'accent' && settings.accent === item.id} onClick={() => { onChange({ accent: item.id }); setOpenPlate(open => settings.accent === item.id && open === 'accent' ? null : 'accent'); }}><span className="swatch" style={{ background: item.accent }} /><span>{t(`accent.${item.id}` as Key)}</span></button>)}
            {custom && <button type="button" className="swatch-btn selected" aria-pressed aria-expanded={openPlate === 'accent'} onClick={() => setOpenPlate(open => open === 'accent' ? null : 'accent')}><span className="swatch" style={{ background: accent.accent }} /><span>{t('settings.custom')}</span></button>}
          </div>
          {openPlate === 'accent' && <ColorPlate color={accent.accent} onPick={hex => onChange({ accent: hex })} />}
        </div>
      </Card>
      <Card className="report-card settings-card">
        <Text weight="semibold">{t('settings.surfaces')}</Text>
        <p className="muted report-note">{t('settings.surfacesNote')}</p>
        <div ref={surfaceRef}>
          <div className="swatch-row">
            {surfaces.map(item => <button type="button" key={item.id} className={`swatch-btn ${openPlate === item.id ? 'selected' : ''}`} aria-pressed={openPlate === item.id} aria-expanded={openPlate === item.id} onClick={() => setOpenPlate(open => open === item.id ? null : item.id)}><span className="swatch" style={{ background: settings[item.id] }} /><span>{item.label}</span></button>)}
          </div>
          {openPlate && openPlate !== 'accent' && <ColorPlate color={settings[openPlate]} onPick={hex => onChange({ [openPlate]: hex })} />}
        </div>
      </Card>
      <Card className="report-card settings-card">
        <Text weight="semibold">{t('settings.logo')}</Text>
        <p className="muted report-note">{t('settings.logoNote')}</p>
        <div className="upload-grid">
          <ImageField label={t('settings.logoLabel')} hint={t('settings.logoHint')} value={settings.logo} onChange={logo => onChange({ logo })} />
          <ImageField label={t('settings.iconLabel')} hint={t('settings.iconHint')} value={settings.icon} onChange={icon => onChange({ icon })} />
        </div>
      </Card>
      <Card className="report-card settings-card">
        <Text weight="semibold">{t('settings.fonts')}</Text>
        <p className="muted report-note">{t('settings.fontsNote')}</p>
        <div className="font-grid">{FONTS.map(item => <button type="button" key={item.id} className={`font-choice ${settings.font === item.id ? 'selected' : ''}`} aria-pressed={settings.font === item.id} onClick={() => onChange({ font: item.id })}><strong style={{ fontFamily: item.display }}>Aa</strong><span style={{ fontFamily: item.body }}>{t(`font.${item.id}` as Key)}</span><span className="muted">{t(`font.${item.id}Detail` as Key)}</span></button>)}</div>
      </Card>
      <Card className="report-card settings-card">
        <Text weight="semibold">{t('settings.workspace')}</Text>
        <div className="settings-fields">
          <div><Label htmlFor="mosque-name">{t('settings.mosque')}</Label><Input id="mosque-name" value={settings.mosqueName} maxLength={48} onChange={(_, data) => onChange({ mosqueName: data.value.slice(0, 48) })} onBlur={() => { if (!settings.mosqueName.trim()) onChange({ mosqueName: DEFAULT_SETTINGS.mosqueName }); }} /></div>
          <div><Label htmlFor="currency">{t('settings.currency')}</Label><Select id="currency" value={settings.currency} onChange={(_, data) => onChange({ currency: data.value })}>{CURRENCIES.map(item => <option key={item.code} value={item.code}>{t(`cur.${item.code}` as Key)}</option>)}</Select></div>
        </div>
        <div className="motion-row"><div><Text weight="semibold">{t('settings.motion')}</Text><Text size={200} className="muted">{t('settings.motionNote')}</Text></div><Switch checked={settings.motion} onChange={(_, data) => onChange({ motion: data.checked })} aria-label={t('settings.motion')} /></div>
        <Button appearance="secondary" onClick={onReset}>{t('settings.reset')}</Button>
      </Card>
      <Card className="report-card settings-card">
        <Text weight="semibold">{t('demo.title')}</Text>
        <p className="muted report-note">{t('demo.note')}</p>
        <Button appearance="secondary" disabled={sampleLoaded} onClick={onLoadSample}>{sampleLoaded ? t('demo.loaded') : t('demo.load')}</Button>
      </Card>
      </>}
    </div>
    {can(actor, 'settings.manage') && <Card className="report-card settings-card">
      <Text weight="semibold">{t('settings.preview')}</Text>
      <div className="chrome-preview" style={{ background: settings.sidebar, borderColor: settings.border, color: readableInk(settings.sidebar) }}>
        <div className="chrome-preview-bar" style={{ background: settings.titlebar, color: readableInk(settings.titlebar), borderColor: settings.border }}>
          <img src={settings.icon || APP_ICON} alt="" />
          <span>{settings.mosqueName.trim() || DEFAULT_SETTINGS.mosqueName}</span>
        </div>
        <div className="chrome-preview-body">
          <div className="brand-mark">{settings.logo ? <img className="brand-logo" src={settings.logo} alt="" /> : <BuildingMosque24Regular />}</div>
          <div className="settings-preview" style={{ background: accent.banner, fontFamily: font.body, borderColor: settings.border }}>
            <span className="settings-kicker">{t('nav.finance')}</span>
            <strong style={{ fontFamily: font.display }}>{settings.mosqueName.trim() || DEFAULT_SETTINGS.mosqueName}</strong>
            <span style={{ fontFamily: font.display }}>{money(2450)}</span>
          </div>
        </div>
      </div>
      <p className="muted report-note">{(isHexColor(settings.accent) ? t('settings.custom') : t(`accent.${settings.accent}` as Key))} · {t(`font.${settings.font}` as Key)} · {settings.currency}</p>
    </Card>}
  </div>;
}
function ImageField({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const pick = async (file?: File) => {
    setError('');
    if (!file) return;
    try { onChange(await readImage(file)); }
    catch { setError(t('err.image')); }
  };
  return <div className="upload-field">
    <div className="upload-preview">{value ? <img src={value} alt="" /> : <BuildingMosque24Regular />}</div>
    <div>
      <Text weight="semibold">{label}</Text>
      <Text size={200} className="muted">{hint}</Text>
      {error && <Text size={200} className="upload-error">{error}</Text>}
      <div className="upload-actions">
        <Button appearance="secondary" onClick={() => inputRef.current?.click()}>{value ? t('settings.replace') : t('settings.upload')}</Button>
        {value && <Button appearance="subtle" onClick={() => { setError(''); onChange(''); }}>{t('remove')}</Button>}
      </div>
      <input ref={inputRef} className="upload-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={event => { void pick(event.target.files?.[0]); event.target.value = ''; }} />
    </div>
  </div>;
}
function readImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5_000_000) { reject(new Error('file')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 256 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('canvas')); return; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/png');
        if (data.length > 350_000) { reject(new Error('large')); return; }
        resolve(data);
      };
      img.onerror = () => reject(new Error('image'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
function ColorPlate({ color, onPick }: { color: string; onPick: (hex: string) => void }) {
  const { t } = useI18n();
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [hexText, setHexText] = useState(color.toUpperCase());
  const ownPick = useRef(false);
  useEffect(() => {
    if (ownPick.current) { ownPick.current = false; return; }
    setHsv(hexToHsv(color));
    setHexText(color.toUpperCase());
  }, [color]);
  const pick = (next: { h: number; s: number; v: number }) => {
    const hex = hsvToHex(next.h, next.s, next.v);
    setHsv(next);
    setHexText(hex.toUpperCase());
    if (hex !== color.toLowerCase()) { ownPick.current = true; onPick(hex); }
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const s = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const v = Math.min(1, Math.max(0, 1 - (event.clientY - rect.top) / rect.height));
    pick({ h: hsv.h, s, v });
  };
  return <div className="color-plate-wrap" role="dialog" aria-label={t('settings.plate')}>
    <div className="color-plate" style={{ ['--hue' as string]: hsv.h }} onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); move(event); }} onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event); }}>
      <span className="color-plate-thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hsvToHex(hsv.h, hsv.s, hsv.v) }} />
    </div>
    <input className="hue-slider" type="range" min={0} max={360} aria-label={t('settings.hue')} value={Math.round(hsv.h)} onChange={event => pick({ ...hsv, h: Number(event.target.value) })} />
    <div className="color-hex"><Label htmlFor="accent-hex">{t('settings.hex')}</Label><Input id="accent-hex" value={hexText} maxLength={7} onChange={(_, data) => { const next = data.value.startsWith('#') ? data.value : `#${data.value}`; setHexText(next.toUpperCase()); if (isHexColor(next)) { ownPick.current = true; setHsv(hexToHsv(next)); onPick(next.toLowerCase()); } }} /></div>
  </div>;
}
function ChartTip({ label, income, expense }: { label: string; income: number; expense: number }) {
  const { t } = useI18n();
  return <span className="chart-tip" role="tooltip">
    <strong>{label}</strong>
    <span className="tip-income">{t('report.income')} {money(income)}</span>
    <span className="tip-expense">{t('report.expenses')} {money(expense)}</span>
    <span>{t('report.net')} {money(income - expense)}</span>
  </span>;
}
function ReportBars({ rows }: { rows: { label: string; income: number; expense: number }[] }) {
  const { t } = useI18n();
  const max = Math.max(1, ...rows.flatMap(row => [row.income, row.expense]));
  if (rows.length === 0 || rows.every(row => row.income === 0 && row.expense === 0)) return <p className="muted report-note">{t('report.chartEmpty')}</p>;
  return <div className="chart" role="img" aria-label={t('report.chart')}>
    <div className="chart-legend"><span><i className="swatch-income" />{t('report.income')}</span><span><i className="swatch-expense" />{t('report.expenses')}</span></div>
    <div className="chart-bars">{rows.map(row => <div className="chart-col" key={row.label}><div className="chart-pair"><span className="bar income" style={{ height: `${Math.max(2, (row.income / max) * 100)}%` }} /><span className="bar expense" style={{ height: `${Math.max(row.expense > 0 ? 2 : 0, (row.expense / max) * 100)}%` }} /><ChartTip label={row.label} income={row.income} expense={row.expense} /></div><span className="chart-label">{row.label}</span></div>)}</div>
  </div>;
}
function FundBars({ rows }: { rows: { name: string; income: number; expense: number }[] }) {
  const { locale, t } = useI18n();
  const max = Math.max(1, ...rows.flatMap(row => [row.income, row.expense]));
  return <div className="fund-chart" role="img" aria-label={t('report.fundChart')}>{rows.map(row => <div className="fund-chart-row" key={row.name}><span>{textOf(locale, row.name)}</span><div className="fund-chart-track"><i className="income" style={{ width: `${(row.income / max) * 100}%` }} /><i className="expense" style={{ width: `${(row.expense / max) * 100}%` }} /></div><strong>{money(row.income - row.expense)}</strong><ChartTip label={textOf(locale, row.name)} income={row.income} expense={row.expense} /></div>)}</div>;
}
function ReportView({ funds, transactions, anchor, onAnchor, mosqueName, onExport, onLabel, onOpenFund, onEditFund }: { funds: Fund[]; transactions: Tx[]; anchor: string; onAnchor: (next: string) => void; mosqueName: string; onExport: (items: Tx[], filename: string) => void; onLabel: (label: string) => void; onOpenFund: (fund: string) => void; onEditFund?: (fund: Fund) => void }) {
  const { locale, t } = useI18n();
  const [grain, setGrain] = useState<ReportGrain>('month');
  const [printChart, setPrintChart] = useState<null | 'period' | 'fund'>(null);
  const [customStart, setCustomStart] = useState(() => todayIso().slice(0, 8) + '01');
  const [customEnd, setCustomEnd] = useState(todayIso);
  const period = useMemo(() => applyPeriod(transactions, grain, anchor, customStart, customEnd, locale), [transactions, grain, anchor, customStart, customEnd, locale]);
  const summary = summarizeEntries(period.items);
  const years = listYears(transactions.map(item => item.date), anchor);
  useEffect(() => { onLabel(period.label); }, [onLabel, period.label]);
  useEffect(() => {
    const previous = document.title;
    const title = `${mosqueName} · ${period.label}`;
    const apply = () => { document.title = title; };
    const restore = () => { document.title = previous; };
    window.addEventListener('beforeprint', apply);
    window.addEventListener('afterprint', restore);
    return () => { window.removeEventListener('beforeprint', apply); window.removeEventListener('afterprint', restore); document.title = previous; };
  }, [mosqueName, period.label]);
  const series = period.groups.find(group => group.id !== 'category') ?? period.groups[0];
  const fundRows = funds.map(fund => ({
    name: fund.name,
    income: period.items.filter(item => item.fund === fund.name && item.type === 'Income').reduce((sum, item) => sum + item.amount, 0),
    expense: period.items.filter(item => item.fund === fund.name && item.type === 'Expense').reduce((sum, item) => sum + item.amount, 0)
  }));
  const dated = period.items.map(item => item.date).sort();
  const from = period.start < '1000' ? dated[0] : period.start;
  const to = period.end > '9000' ? dated[dated.length - 1] : period.end;
  const blurb = period.items.length === 0 || !from || !to
    ? t('report.empty')
    : (period.items.length === 1 ? t('report.countOne', { count: digits(1, locale), range: `${formatLong(from, locale)} – ${formatLong(to, locale)}` }) : t('report.count', { count: digits(period.items.length, locale), range: `${formatLong(from, locale)} – ${formatLong(to, locale)}` }));
  return <>
    <div className="report-controls">
      <Select className="period-select" aria-label={t('report.period')} value={grain} onChange={(_, data) => setGrain(data.value as ReportGrain)}>
        <option value="day">{t('report.daily')}</option>
        <option value="week">{t('report.week')}</option>
        <option value="month">{t('report.month')}</option>
        <option value="quarter">{t('report.quarter')}</option>
        <option value="year">{t('report.year')}</option>
        <option value="ytd">{t('report.ytd')}</option>
        <option value="custom">{t('report.custom')}</option>
        <option value="all">{t('report.all')}</option>
      </Select>
      {(grain === 'day' || grain === 'week') && <Input type="date" aria-label={grain === 'day' ? t('report.day') : t('report.anyDay')} value={anchor} onChange={(_, data) => { if (data.value) onAnchor(data.value); }} />}
      {grain === 'month' && <Select className="period-select" aria-label={t('month')} value={String(monthOf(anchor))} onChange={(_, data) => onAnchor(withMonth(anchor, Number(data.value)))}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{monthName(index + 1, locale)}</option>)}</Select>}
      {grain === 'quarter' && <Select className="period-select" aria-label={t('report.quarterLabel')} value={String(quarterOf(anchor))} onChange={(_, data) => onAnchor(withQuarter(anchor, Number(data.value)))}>{[1, 2, 3, 4].map(quarter => <option key={quarter} value={quarter}>{quarterLabel(locale, quarter)}</option>)}</Select>}
      {(grain === 'month' || grain === 'quarter' || grain === 'year') && <Select className="period-select" aria-label={t('year')} value={String(yearOf(anchor))} onChange={(_, data) => onAnchor(withYear(anchor, Number(data.value)))}>{years.map(year => <option key={year} value={year}>{digits(year, locale)}</option>)}</Select>}
      {grain === 'custom' && <div className="report-dates"><Label htmlFor="report-from">{t('report.from')}</Label><Input id="report-from" type="date" value={customStart} onChange={(_, data) => { if (data.value) setCustomStart(data.value); }} /><Label htmlFor="report-to">{t('report.to')}</Label><Input id="report-to" type="date" value={customEnd} onChange={(_, data) => { if (data.value) setCustomEnd(data.value); }} /></div>}
    </div>
    <div className="print-banner"><strong>{mosqueName}</strong><span>{period.label}</span></div>
    {printChart ? <div className="chart-print-page">
      <div className="report-actions no-print"><Button appearance="secondary" onClick={() => setPrintChart(null)}>{t('report.back')}</Button><Button appearance="primary" icon={<Print24Regular />} onClick={() => window.print()}>{t('report.print')}</Button></div>
      <h2 className="report-heading">{printChart === 'fund' ? t('report.byFund') : (series ? series.title : t('report.periodTitle'))}</h2>
      <p className="muted report-note">{period.label}</p>
      {printChart === 'fund' ? <FundBars rows={fundRows} /> : (series ? <ReportBars rows={series.rows} /> : <p className="muted report-note">{t('report.chartEmpty')}</p>)}
      <Table className="transaction-table chart-print-table" aria-label={printChart === 'fund' ? t('report.byFund') : t('report.chart')}>
        <TableHeader><TableRow><TableHeaderCell>{printChart === 'fund' ? t('col.fund') : (series?.header ?? t('report.periodTitle'))}</TableHeaderCell><TableHeaderCell className="amount-cell">{t('report.income')}</TableHeaderCell><TableHeaderCell className="amount-cell">{t('report.expenses')}</TableHeaderCell><TableHeaderCell className="amount-cell">{t('report.net')}</TableHeaderCell></TableRow></TableHeader>
        <TableBody>{(printChart === 'fund' ? fundRows.map(row => ({ label: textOf(locale, row.name), income: row.income, expense: row.expense })) : (series?.rows ?? [])).map(row => <TableRow key={row.label}><TableCell>{row.label}</TableCell><TableCell className="amount-cell"><span className="income-text">{money(row.income)}</span></TableCell><TableCell className="amount-cell"><span className="expense-text">{money(row.expense)}</span></TableCell><TableCell className="amount-cell"><Text weight="semibold">{money(row.income - row.expense)}</Text></TableCell></TableRow>)}</TableBody>
      </Table>
    </div> : <>
    <div className="report-charts">
      <Card className="report-card chart-card"><Text weight="semibold">{series ? series.title : t('report.periodTitle')}</Text><Text size={200} className="muted">{t('report.openChart')}</Text>{series ? <button type="button" className="chart-hit" aria-label={t('report.openChart')} onClick={() => setPrintChart('period')}><ReportBars rows={series.rows} /></button> : <p className="muted report-note">{t('report.chartEmpty')}</p>}</Card>
      <Card className="report-card chart-card"><Text weight="semibold">{t('report.byFund')}</Text><Text size={200} className="muted">{t('report.openChart')}</Text><button type="button" className="chart-hit" aria-label={t('report.openChart')} onClick={() => setPrintChart('fund')}><FundBars rows={fundRows} /></button></Card>
    </div>
    <div className="report-layout">
      <Card className="report-card">
        <Text size={200} weight="semibold" className="report-kicker">{t('report.summary')}</Text>
        <h2 className="report-heading">{period.label}</h2>
        <p className="muted report-note">{blurb}</p>
        <div className="report-row"><span>{t('report.income')}</span><strong className="income-text">{money(summary.income)}</strong></div>
        <div className="report-row"><span>{t('report.expenses')}</span><strong className="expense-text">{money(summary.expense)}</strong></div>
        <div className="report-row total"><span>{t('report.net')}</span><strong>{money(summary.balance)}</strong></div>
        <div className="report-actions no-print"><Button appearance="primary" icon={<ArrowDownload24Regular />} onClick={() => onExport(period.items, reportFilename(period.label))}>{t('report.export')}</Button><Button appearance="secondary" icon={<Print24Regular />} onClick={() => window.print()}>{t('report.print')}</Button></div>
        <Text weight="semibold" className="report-section-title">{t('report.byFund')}</Text>
        <FundSummary key={period.label} funds={funds} transactions={period.items} detailed onOpen={onOpenFund} onEdit={onEditFund} />
      </Card>
      <Card className="report-card report-detail">
        {period.groups.length === 0 && <p className="muted report-note">{t('report.empty')}</p>}
        {period.groups.map(group => <section key={group.title}>
          <Text weight="semibold" className="report-section-title">{group.title}</Text>
          <Table aria-label={group.title} className="transaction-table">
            <TableHeader><TableRow><TableHeaderCell>{group.header}</TableHeaderCell><TableHeaderCell className="amount-cell">{t('report.income')}</TableHeaderCell><TableHeaderCell className="amount-cell">{t('report.expenses')}</TableHeaderCell><TableHeaderCell className="amount-cell">{t('report.net')}</TableHeaderCell></TableRow></TableHeader>
            <TableBody>{group.rows.map(row => <TableRow key={row.label}><TableCell>{row.label}</TableCell><TableCell className="amount-cell"><span className="income-text">{money(row.income)}</span></TableCell><TableCell className="amount-cell"><span className="expense-text">{money(row.expense)}</span></TableCell><TableCell className="amount-cell"><Text weight="semibold" className={row.balance > 0 ? 'income-text' : row.balance < 0 ? 'expense-text' : ''}>{money(row.balance)}</Text></TableCell></TableRow>)}</TableBody>
          </Table>
        </section>)}
      </Card>
    </div>
    </>}
  </>;
}
function Metric({title,value,icon,tone,note}:{title:string;value:string;icon:React.ReactNode;tone:string;note:string}) { return <Card className={`metric-card tone-${tone}`}><div className={`metric-icon ${tone}`}>{icon}</div><Text size={200} className="muted">{title}</Text><div className="metric-value">{value}</div><Text size={100} className="muted">{note}</Text></Card>; }
function TransactionTable({ items, pageSize = 8, onEdit }: { items: Tx[]; pageSize?: number; onEdit?: (item: Tx) => void }) {
  const { locale, t } = useI18n();
  const [page, setPage] = useState(0);
  const signature = items.map(item => `${item.id}:${item.voidedAt ?? ''}`).join(',');
  useEffect(() => { setPage(0); }, [signature, pageSize]);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = items.slice(current * pageSize, current * pageSize + pageSize);
  const from = items.length === 0 ? 0 : current * pageSize + 1;
  const to = Math.min(items.length, (current + 1) * pageSize);
  const numbers = pages <= 7 ? Array.from({ length: pages }, (_, index) => index) : [...new Set([0, pages - 1, current - 1, current, current + 1].filter(index => index >= 0 && index < pages))].sort((a, b) => a - b);
  return <>
    <Table aria-label={t('nav.transactions')} className="transaction-table"><TableHeader><TableRow><TableHeaderCell>{t('col.date')}</TableHeaderCell><TableHeaderCell>{t('col.description')}</TableHeaderCell><TableHeaderCell>{t('col.fund')}</TableHeaderCell><TableHeaderCell>{t('col.by')}</TableHeaderCell><TableHeaderCell>{t('col.type')}</TableHeaderCell><TableHeaderCell className="amount-cell">{t('col.amount')}</TableHeaderCell>{onEdit && <TableHeaderCell></TableHeaderCell>}</TableRow></TableHeader><TableBody>{visible.length === 0 ? <TableRow><TableCell colSpan={onEdit ? 7 : 6}><Text className="muted">{t('empty.list')}</Text></TableCell></TableRow> : visible.map(trow => <TableRow key={trow.id} className={trow.voidedAt ? 'tx-voided' : undefined}><TableCell><Text size={200}>{formatDate(trow.date, locale, 'long')}</Text></TableCell><TableCell><div className="description-cell"><span className={`tx-avatar ${trow.type === 'Income' ? 'income' : 'expense'}`}>{trow.type === 'Income' ? <ArrowDownRight24Regular /> : <ArrowUpRight24Regular />}</span><div><Text weight="semibold" size={200}>{describe(locale, trow.description)}</Text><Text size={100} className="muted">{textOf(locale, trow.category)}{trow.voidedAt ? ` · ${t('tx.voided')}` : ''}</Text>{trow.voidedBy ? <Text size={100} className="muted">{t('tx.voidedBy', { name: trow.voidedBy })}</Text> : null}</div></div></TableCell><TableCell><Badge appearance="outline" color="informative">{textOf(locale, trow.fund)}</Badge></TableCell><TableCell><div className="record-cell"><Text size={200}>{trow.savedBy || t('empty.dash')}</Text>{trow.updatedBy ? <Text size={100} className="muted">{t('col.updated', { name: trow.updatedBy })}</Text> : null}</div></TableCell><TableCell><Badge appearance="tint" color={trow.voidedAt ? 'warning' : trow.type === 'Income' ? 'success' : 'danger'}>{trow.voidedAt ? t('tx.voided') : textOf(locale, trow.type)}</Badge></TableCell><TableCell className="amount-cell"><Text weight="semibold" className={trow.type === 'Income' ? 'income-text' : 'expense-text'}>{trow.type === 'Income' ? '+' : '−'}{money(trow.amount)}</Text></TableCell>{onEdit && <TableCell className="row-edit-cell">{trow.voidedAt ? null : <Button appearance="subtle" className="row-edit" icon={<Edit24Regular />} onClick={() => onEdit(trow)}>{t('edit')}</Button>}</TableCell>}</TableRow>)}</TableBody></Table>
    {items.length > pageSize && <div className="pager"><span className="pager-status">{t('pager.status', { from: digits(from, locale), to: digits(to, locale), count: digits(items.length, locale) })}</span><Button appearance="subtle" disabled={current === 0} onClick={() => setPage(current - 1)}>{t('pager.prev')}</Button>{numbers.map((number, index) => <React.Fragment key={number}>{index > 0 && number - numbers[index - 1] > 1 && <span className="pager-gap">…</span>}<button type="button" className={`pager-btn ${number === current ? 'active' : ''}`} aria-current={number === current ? 'page' : undefined} onClick={() => setPage(number)}>{digits(number + 1, locale)}</button></React.Fragment>)}<Button appearance="subtle" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>{t('pager.next')}</Button></div>}
  </>;
}
function FundSummary({funds,transactions,detailed=false,onOpen,onEdit}:{funds:Fund[];transactions:Tx[];detailed?:boolean;onOpen?:(fund:string)=>void;onEdit?:(fund:Fund)=>void}) {
  const { locale, t } = useI18n();
  const live = transactions.filter(item => !item.voidedAt);
  return <div className={`fund-list ${detailed?'detailed':''}`}>{funds.map(fund=>{const income=live.filter(item=>item.fund===fund.name&&item.type==='Income').reduce((s,item)=>s+item.amount,0);const expense=live.filter(item=>item.fund===fund.name&&item.type==='Expense').reduce((s,item)=>s+item.amount,0);const balance=income-expense;const names=[...new Set(live.filter(item=>item.fund===fund.name).flatMap(item=>[item.savedBy,item.updatedBy].filter((name): name is string => Boolean(name))))];return <div className={`fund-item${onOpen?' fund-open':''}`} key={fund.name} title={onOpen?t('funds.open',{name:textOf(locale,fund.name)}):undefined} onDoubleClick={()=>onOpen?.(fund.name)}><div className="fund-top"><span className="fund-color" style={{background:fund.color}}/><span className="fund-name">{textOf(locale,fund.name)}</span><strong>{money(balance)}</strong>{onEdit && <button type="button" className="fund-edit" onClick={event => { event.stopPropagation(); onEdit(fund); }} onDoubleClick={event => event.stopPropagation()}>{t('edit')}</button>}</div><div className="fund-track"><div style={{width:`${Math.min(100,Math.max(5,(income?balance/income:0)*100))}%`,background:fund.color}}/></div>{detailed && fund.note && <p className="fund-desc">{fundNote(locale,fund.name,fund.note)}</p>}{detailed&&<div className="fund-meta"><span>{t('meta.income',{amount:money(income)})}</span><span>{t('meta.expense',{amount:money(expense)})}</span></div>}{detailed&&<div className="fund-meta"><span>{t('meta.by',{names:names.join(', ') || t('empty.dash')})}</span></div>}</div>})}</div>;
}
function MonthPicker({ anchor, years, onChange }: { anchor: string; years: number[]; onChange: (next: string) => void }) {
  const { locale, t } = useI18n();
  return <div className="filters"><Select className="period-select" aria-label={t('month')} value={String(monthOf(anchor))} onChange={(_, data) => onChange(withMonth(anchor, Number(data.value)))}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{monthName(index + 1, locale)}</option>)}</Select><Select className="period-select" aria-label={t('year')} value={String(yearOf(anchor))} onChange={(_, data) => onChange(withYear(anchor, Number(data.value)))}>{years.map(year => <option key={year} value={year}>{digits(year, locale)}</option>)}</Select></div>;
}
function FundDetail({fund,funds,transactions,onBack,period,onEdit,onEditFund}:{fund:string;funds:Fund[];transactions:Tx[];onBack:()=>void;period?:string;onEdit?:(item:Tx)=>void;onEditFund?:(fund:Fund)=>void}) {
  const { locale, t } = useI18n();
  const meta = funds.find(item => item.name === fund);
  const items = transactions.filter(row => row.fund === fund);
  const live = items.filter(row => !row.voidedAt);
  const income = live.filter(row => row.type === 'Income').reduce((sum, row) => sum + row.amount, 0);
  const expense = live.filter(row => row.type === 'Expense').reduce((sum, row) => sum + row.amount, 0);
  const categories = [...live.reduce((map, row) => { const next = map.get(row.category) ?? { income: 0, expense: 0 }; if (row.type === 'Income') next.income += row.amount; else next.expense += row.amount; map.set(row.category, next); return map; }, new Map<string, { income: number; expense: number }>()).entries()].map(([name, row]) => ({ name, ...row })).sort((a, b) => (b.income + b.expense) - (a.income + a.expense));
  return <div className="fund-detail-page">
    <div className="fund-detail-tools"><Button appearance="subtle" className="fund-back" onClick={onBack}>{t('funds.all')}</Button>{meta && onEditFund && <Button appearance="secondary" icon={<Edit24Regular />} onClick={() => onEditFund(meta)}>{t('funds.edit')}</Button>}</div>
    <p className="muted fund-detail-note"><span className="fund-color" style={{background:meta?.color}}/><span className="fund-desc">{period ? `${period} · ` : ''}{meta ? fundNote(locale, meta.name, meta.note) : t('funds.ledger', { name: textOf(locale, fund) })}</span></p>
    <section className="metrics">
      <Metric title={t('report.income')} value={money(income)} icon={<ArrowDownRight24Regular/>} tone="green" note={t('metric.fundIncome')} />
      <Metric title={t('report.expenses')} value={money(expense)} icon={<ArrowUpRight24Regular/>} tone="orange" note={t('metric.fundExpense')} />
      <Metric title={t('metric.balance')} value={money(income - expense)} icon={<Wallet24Regular/>} tone="blue" note={t('metric.balanceNote')} />
      <Metric title={t('metric.count')} value={digits(live.length, locale)} icon={<ReceiptMoney24Regular/>} tone="purple" note={t('metric.fundCount')} />
    </section>
    <section className="content-grid">
      <Card className="ledger-card"><CardHeader header={<div className="card-title"><div><Text weight="semibold">{t('funds.ledger', { name: textOf(locale, fund) })}</Text><Text size={200} className="muted">{items.length === 0 ? t('funds.ledgerEmpty') : t('funds.ledgerNote')}</Text></div></div>} />{items.length === 0 ? <p className="muted fund-empty">{t('funds.none')}</p> : <TransactionTable items={items} onEdit={onEdit} />}</Card>
      <Card className="fund-card"><CardHeader header={<div className="card-title"><div><Text weight="semibold">{t('funds.category')}</Text><Text size={200} className="muted">{t('funds.categoryNote')}</Text></div></div>} />{categories.length === 0 ? <p className="muted fund-empty">{t('funds.noCategory')}</p> : <div className="fund-list detailed">{categories.map(category => <div className="fund-item" key={category.name}><div className="fund-top"><span className="fund-name">{textOf(locale, category.name)}</span><strong>{money(category.income - category.expense)}</strong></div><div className="fund-meta"><span>{t('meta.income', { amount: money(category.income) })}</span><span>{t('meta.expense', { amount: money(category.expense) })}</span></div></div>)}</div>}</Card>
    </section>
  </div>;
}
