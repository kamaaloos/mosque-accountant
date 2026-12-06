import { useEffect, useState, type FormEvent } from 'react';
import { Eye24Regular, EyeOff24Regular, LockClosed24Regular, Person24Regular } from '@fluentui/react-icons';
import { LOCALES, digits, formatDate, phrase, type Key, type Locale } from './i18n';
import { LicensePanel } from './LicensePanel';
import { daysLeft, readInstall, trialSpan } from './license';
import { clearRecoveryFile, saveRecoveryFile } from './recoveryFile';
import { getItem, removeItem, setItem } from './store';
import { hashSecret, makeRecoveryCode, makeTempPassword, normalizeRecoveryCode, passwordSecret, readRecoveryHash, verifySecret, writeRecoveryHash } from './vault';
import loginHeroUrl from './assets/login-hero.jpg';

const USERS_KEY = 'mosque-accountant-users';
const LEGACY_KEY = 'mosque-accountant-login';
const SESSION_KEY = 'mosque-accountant-session';
const SLOGAN_MS = 5400;
const MIN_PASSWORD = 8;

export type Role = 'admin' | 'member';
export type AppUser = { id: string; name: string; hash: string; role: Role; mustChangePassword?: boolean };

const SLOGANS = [0, 1, 2, 3] as const;

function validUser(value: unknown): value is AppUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as AppUser;
  if ('mustChangePassword' in user && typeof user.mustChangePassword !== 'boolean') return false;
  return typeof user.id === 'string' && typeof user.name === 'string' && typeof user.hash === 'string' && (user.role === 'admin' || user.role === 'member');
}

export function readUsers(): AppUser[] {
  try {
    const stored = getItem(USERS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as unknown;
      if (Array.isArray(parsed)) return parsed.filter(validUser);
    }
  } catch { /* fall through to the older single sign-in */ }
  try {
    const legacy = getItem(LEGACY_KEY);
    if (!legacy) return [];
    const parsed = JSON.parse(legacy) as { name?: string; hash?: string };
    if (!parsed || typeof parsed.name !== 'string' || typeof parsed.hash !== 'string' || !parsed.hash) return [];
    const admin: AppUser = { id: crypto.randomUUID(), name: parsed.name, hash: parsed.hash, role: 'admin' };
    setItem(USERS_KEY, JSON.stringify([admin]));
    removeItem(LEGACY_KEY);
    return [admin];
  } catch { return []; }
}

function writeUsers(users: AppUser[]) {
  setItem(USERS_KEY, JSON.stringify(users));
}

async function storePassword(name: string, password: string) {
  return hashSecret(passwordSecret(name, password));
}

export function currentUser(): AppUser | null {
  const id = sessionStorage.getItem(SESSION_KEY);
  if (!id) return null;
  return readUsers().find(user => user.id === id) ?? null;
}

export function hasSession() {
  return currentUser() !== null;
}

export function endSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function addPerson(name: string, password: string, role: Role): Promise<string> {
  const trimmed = name.trim();
  if (!trimmed) return 'err.name';
  if (password.length < MIN_PASSWORD) return 'err.short';
  const users = readUsers();
  if (users.some(user => user.name.toLowerCase() === trimmed.toLowerCase())) return 'err.taken';
  const hash = await storePassword(trimmed, password);
  writeUsers([...users, { id: crypto.randomUUID(), name: trimmed, hash, role }]);
  return '';
}

export async function updatePerson(id: string, name: string, password: string, role: Role): Promise<string> {
  const trimmed = name.trim();
  if (!trimmed) return 'err.name';
  const users = readUsers();
  const current = users.find(user => user.id === id);
  if (!current) return 'err.gone';
  if (users.some(user => user.id !== id && user.name.toLowerCase() === trimmed.toLowerCase())) return 'err.taken';
  if (password && password.length < MIN_PASSWORD) return 'err.short';
  if (trimmed !== current.name && !password) return 'err.renamePassword';
  if (current.role === 'admin' && role !== 'admin' && users.filter(user => user.role === 'admin').length === 1) return 'err.lastAdmin';
  const hash = password ? await storePassword(trimmed, password) : current.hash;
  writeUsers(users.map(user => user.id === id ? { ...user, name: trimmed, hash, role, mustChangePassword: password ? false : user.mustChangePassword } : user));
  return '';
}

export function removePerson(id: string): string {
  const users = readUsers();
  const current = users.find(user => user.id === id);
  if (!current) return 'err.gone';
  if (current.role === 'admin' && users.filter(user => user.role === 'admin').length === 1) return 'err.lastAdmin';
  writeUsers(users.filter(user => user.id !== id));
  return '';
}

export function LoginScreen({ mosqueName, icon, motion, locale, onLocale, onEnter, forceEnroll = false }: { mosqueName: string; icon: string; motion: boolean; locale: Locale; onLocale: (locale: Locale) => void; onEnter: () => void; forceEnroll?: boolean }) {
  const [users, setUsers] = useState<AppUser[]>(() => readUsers());
  const [name, setName] = useState(() => { const list = readUsers(); return list.length === 1 ? list[0].name : ''; });
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slogan, setSlogan] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [recovery, setRecovery] = useState('');
  const [savedKey, setSavedKey] = useState(false);
  const [pending, setPending] = useState<{ admin: AppUser; code: string; recoveryHash: string; keepPeople?: boolean } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [recoveryPath, setRecoveryPath] = useState('');
  const [recoveryFileError, setRecoveryFileError] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [tempPassword, setTempPassword] = useState('');
  const [tempName, setTempName] = useState('');
  const [renewing, setRenewing] = useState<AppUser | null>(null);
  const [renewTemp, setRenewTemp] = useState('');
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const install = readInstall();
  const creating = users.length === 0;
  const t = (key: Key, vars?: Record<string, string | number>) => phrase(locale, key, vars);
  const line = t(`slogan${slogan}line` as Key);

  useEffect(() => {
    if (!motion) return;
    const timer = window.setInterval(() => setSlogan(index => (index + 1) % SLOGANS.length), SLOGAN_MS);
    return () => window.clearInterval(timer);
  }, [motion]);

  const issueRecovery = async (admin: AppUser, keepPeople: boolean) => {
    const code = makeRecoveryCode();
    const recoveryHash = await hashSecret(code);
    setRecoveryPath('');
    setRecoveryFileError(false);
    setPending({ admin, code, recoveryHash, keepPeople });
    setSavedKey(false);
  };

  const saveNote = async () => {
    if (!pending) return;
    const file = await saveRecoveryFile(locale, pending.code);
    setRecoveryPath(file);
    setRecoveryFileError(!file);
  };

  useEffect(() => {
    if (!forceEnroll) return;
    let live = true;
    const admin = currentUser();
    if (!admin || admin.role !== 'admin') return;
    void (async () => {
      const code = makeRecoveryCode();
      const recoveryHash = await hashSecret(code);
      if (!live) return;
      setRecoveryPath('');
      setRecoveryFileError(false);
      setPending({ admin, code, recoveryHash, keepPeople: true });
      setSavedKey(false);
    })();
    return () => { live = false; };
  }, [forceEnroll]);

  useEffect(() => {
    const sync = () => {
      const next = readUsers();
      setUsers(next);
      if (next.length === 0) setName('');
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const fail = (message: string) => {
    setError(message);
    setShake(true);
    window.setTimeout(() => setShake(false), 480);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending || resetDone) return;
    if (renewing) {
      if (password.length < MIN_PASSWORD) { fail('err.short'); return; }
      if (renewTemp && password === renewTemp) { fail('err.tempPassword'); return; }
      if (password !== confirm) { fail('err.mismatch'); return; }
      setBusy(true);
      try {
        const hash = await storePassword(renewing.name, password);
        const usersNow = readUsers();
        writeUsers(usersNow.map(user => user.id === renewing.id ? { ...user, hash, mustChangePassword: false } : user));
        setRenewTemp('');
        sessionStorage.setItem(SESSION_KEY, renewing.id);
        onEnter();
      } catch {
        fail('err.loginSave');
        setBusy(false);
      }
      return;
    }
    if (forgot) {
      setBusy(true);
      try {
        const stored = readRecoveryHash();
        if (!stored) { fail('err.noRecovery'); setBusy(false); return; }
        const key = normalizeRecoveryCode(recovery);
        if (!await verifySecret(key, stored)) { fail('err.recovery'); setBusy(false); return; }
        const usersNow = readUsers();
        const target = usersNow.find(user => user.role === 'admin');
        if (!target) { fail('err.notAdmin'); setBusy(false); return; }
        const once = makeTempPassword();
        const hash = await storePassword(target.name, once);
        writeUsers(usersNow.map(user => user.id === target.id ? { ...user, hash, mustChangePassword: true } : user));
        setUsers(readUsers());
        setName(target.name);
        setTempName(target.name);
        setTempPassword(once);
        setPassword('');
        setConfirm('');
        setRecovery('');
        setResetDone(true);
        setForgot(false);
        setBusy(false);
      } catch {
        fail('err.loginSave');
        setBusy(false);
      }
      return;
    }
    const trimmed = name.trim();
    if (!trimmed) { fail('err.yourName'); return; }
    if (password.length < MIN_PASSWORD) { fail('err.short'); return; }
    if (creating && password !== confirm) { fail('err.mismatch'); return; }
    if (daysLeft(install) < 0) { setLicenseOpen(true); fail('license.expired'); return; }
    setBusy(true);
    try {
      if (creating) {
        const admin: AppUser = { id: crypto.randomUUID(), name: trimmed, hash: await storePassword(trimmed, password), role: 'admin' };
        await issueRecovery(admin, false);
        setBusy(false);
        return;
      }
      const usersNow = readUsers();
      const match = usersNow.find(user => user.name.toLowerCase() === trimmed.toLowerCase());
      if (!match || !await verifySecret(passwordSecret(match.name, password), match.hash)) {
        fail('err.badLogin');
        setBusy(false);
        return;
      }
      if (!match.hash.startsWith('pbkdf2$')) {
        const hash = await storePassword(match.name, password);
        writeUsers(usersNow.map(user => user.id === match.id ? { ...user, hash } : user));
      }
      if (match.mustChangePassword) {
        setRenewing(match);
        setRenewTemp(password);
        setPassword('');
        setConfirm('');
        setBusy(false);
        return;
      }
      if (match.role === 'admin' && !readRecoveryHash()) {
        await issueRecovery(match, true);
        setBusy(false);
        return;
      }
      sessionStorage.setItem(SESSION_KEY, match.id);
      onEnter();
    } catch {
      fail('err.loginSave');
      setBusy(false);
    }
  };

  const finishSetup = () => {
    if (!pending || !savedKey) return;
    if (!pending.keepPeople) writeUsers([pending.admin]);
    writeRecoveryHash(pending.recoveryHash);
    void clearRecoveryFile().then(() => {
      setRecoveryPath('');
    });
    sessionStorage.setItem(SESSION_KEY, pending.admin.id);
    onEnter();
  };

  const left = daysLeft(install);
  const licenseLine = left < 0 ? t('license.expired') : left === 0 ? t('license.last') : left <= 7 ? t('license.soon', { days: digits(left, locale) }) : trialSpan(install) ? t('license.trial', { days: digits(left, locale) }) : t('license.until', { date: formatDate(install.expiresAt, locale) });

  return <div className="login-screen">
    <section className="login-hero" aria-label={t('login.welcome')}>
      <img className="login-photo" src={loginHeroUrl} alt="" />
      <div className="login-scrim" aria-hidden="true" />
      <img className="login-seal" src={icon} alt="" />
      <div className="login-copy">
        <p className="login-kicker">{mosqueName}</p>
        <div className="slogan-stage" aria-live="polite">
          <p className="slogan-kicker" key={`k-${slogan}`}>{t(`slogan${slogan}kicker` as Key)}</p>
          <h2 key={slogan}>{line.split(' ').map((word, index) => <span className="slogan-word" style={{ animationDelay: `${index * 70}ms` }} key={`${slogan}-${word}-${index}`}>{word}</span>)}</h2>
        </div>
        <div className="slogan-meter" key={`m-${slogan}`}><i /></div>
      </div>
    </section>
    <section className="login-side">
      <form className={`login-card${shake ? ' shake' : ''}`} onSubmit={submit}>
        <label className="language-select">{t('login.language')}
          <select value={locale} onChange={event => onLocale(event.target.value as Locale)}>{LOCALES.map(item => <option key={item} value={item}>{item === 'en' ? 'English' : item === 'ar' ? 'العربية' : 'Soomaali'}</option>)}</select>
        </label>
        <p className="login-card-kicker">{t('brand.workspace')}</p>
        {forceEnroll && !pending ? <h1>{t('login.recoveryKey')}</h1> : pending ? <>
          <h1>{t('login.recoveryKey')}</h1>
          <p className="login-card-note">{t(pending.keepPeople ? 'login.recoveryLate' : 'login.recoveryShow')}</p>
          <div className="install-line"><span>{t('login.installId')}</span><code>{install.id}</code><button type="button" onClick={() => { void navigator.clipboard.writeText(install.id).then(() => setCopiedId(true)).catch(() => setCopiedId(false)); }}>{copiedId ? t('recovery.copied') : t('recovery.copy')}</button></div>
          <p className="recovery-key">{pending.code}</p>
          <p className="login-card-note">{t('login.recoveryNoFile')}</p>
          {recoveryPath ? <p className="login-card-note">{t('login.recoverySavedTo', { path: recoveryPath })}</p> : recoveryFileError ? <p className="login-error" role="alert">{t('login.recoverySaveFailed')}</p> : null}
          <button className="login-alt" type="button" onClick={() => { void navigator.clipboard.writeText(pending.code).then(() => setCopiedKey(true)).catch(() => setCopiedKey(false)); }}>{copiedKey ? t('recovery.copied') : t('recovery.copy')}</button>
          <button className="login-alt" type="button" onClick={() => { void saveNote(); }}>{t('login.recoverySaveOptional')}</button>
          <label className="recovery-ack"><input type="checkbox" checked={savedKey} onChange={event => setSavedKey(event.target.checked)} />{t('login.recoverySaved')}</label>
          <button className="login-submit" type="button" disabled={!savedKey} onClick={finishSetup}>{t('login.continue')}</button>
        </> : resetDone ? <>
          <h1>{t('login.reset')}</h1>
          <p className="login-card-note">{t('login.resetDone', { name: tempName, password: tempPassword })}</p>
          <p className="recovery-key">{tempPassword}</p>
          <button className="login-alt" type="button" onClick={() => { void navigator.clipboard.writeText(tempPassword).then(() => setCopiedKey(true)).catch(() => setCopiedKey(false)); }}>{copiedKey ? t('recovery.copied') : t('recovery.copy')}</button>
          <button className="login-submit" type="button" onClick={() => { setResetDone(false); setTempPassword(''); }}>{t('login.backToSignIn')}</button>
        </> : renewing ? <>
          <h1>{t('login.setPassword')}</h1>
          <p className="login-card-note">{t('login.tempHint')}</p>
          <label className="login-field">{t('login.newPassword')}
            <span className="login-control">
              <LockClosed24Regular className="login-icon lock" />
              <input name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={event => { setPassword(event.target.value); setError(''); }} />
              <button type="button" className="login-eye" aria-label={showPassword ? t('login.hide') : t('login.show')} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff24Regular /> : <Eye24Regular />}</button>
            </span>
          </label>
          <label className="login-field">{t('login.confirm')}
            <span className="login-control">
              <LockClosed24Regular className="login-icon lock" />
              <input name="confirm" type={showConfirm ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={event => { setConfirm(event.target.value); setError(''); }} />
              <button type="button" className="login-eye" aria-label={showConfirm ? t('login.hide') : t('login.show')} aria-pressed={showConfirm} onClick={() => setShowConfirm(value => !value)}>{showConfirm ? <EyeOff24Regular /> : <Eye24Regular />}</button>
            </span>
          </label>
          {error && <p className="login-error" role="alert">{t(error as Key)}</p>}
          <button className="login-submit" type="submit" disabled={busy}>{busy ? t('login.opening') : t('login.setPassword')}</button>
        </> : <>
        <h1>{forgot ? t('login.forgotTitle') : t('login.title')}</h1>
        <p className="login-card-note">{forgot ? t('login.recoveryNote') : creating ? t('login.first') : users.length === 1 ? t('login.back', { name: users[0].name }) : t('login.named')}</p>
        {!forgot && <label className="login-field">{t('login.name')}
          <span className="login-control">
            <Person24Regular className="login-icon name" />
            <input name="username" autoComplete="username" value={name} onChange={event => { setName(event.target.value); setError(''); }} />
          </span>
        </label>}
        {forgot && <label className="login-field">{t('login.recoveryKey')}
          <span className="login-control">
            <LockClosed24Regular className="login-icon lock" />
            <input name="recovery" autoComplete="off" value={recovery} onChange={event => { setRecovery(event.target.value); setError(''); }} />
          </span>
        </label>}
        {!forgot && <label className="login-field">{t('login.password')}
          <span className="login-control">
            <LockClosed24Regular className="login-icon lock" />
            <input name="password" type={showPassword ? 'text' : 'password'} autoComplete={creating ? 'new-password' : 'current-password'} value={password} onChange={event => { setPassword(event.target.value); setError(''); }} />
            <button type="button" className="login-eye" aria-label={showPassword ? t('login.hide') : t('login.show')} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff24Regular /> : <Eye24Regular />}</button>
          </span>
        </label>}
        {creating && <label className="login-field">{t('login.confirm')}
          <span className="login-control">
            <LockClosed24Regular className="login-icon lock" />
            <input name="confirm" type={showConfirm ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={event => { setConfirm(event.target.value); setError(''); }} />
            <button type="button" className="login-eye" aria-label={showConfirm ? t('login.hide') : t('login.show')} aria-pressed={showConfirm} onClick={() => setShowConfirm(value => !value)}>{showConfirm ? <EyeOff24Regular /> : <Eye24Regular />}</button>
          </span>
        </label>}
        {error && <p className="login-error" role="alert">{t(error as Key)}</p>}
        <button className="login-submit" type="submit" disabled={busy}>{busy ? t('login.opening') : forgot ? t('login.reset') : t('login.enter')}</button>
        {!creating && <button className="login-alt" type="button" onClick={() => { setForgot(value => !value); setError(''); setPassword(''); setConfirm(''); setRecovery(''); }}>{forgot ? t('login.backToSignIn') : t('login.forgot')}</button>}
        <div className="install-line"><span>{t('login.installId')}</span><code>{install.id}</code><button type="button" onClick={() => { void navigator.clipboard.writeText(install.id).then(() => setCopiedId(true)).catch(() => setCopiedId(false)); }}>{copiedId ? t('recovery.copied') : t('recovery.copy')}</button></div>
        <p className="login-card-note">{licenseLine}</p>
        <button className="login-alt" type="button" onClick={() => setLicenseOpen(true)}>{t('license.open')}</button>
        </>}
      </form>
      {licenseOpen && <LicensePanel onClose={() => setLicenseOpen(false)} onChanged={() => setLicenseOpen(false)} />}
    </section>
  </div>;
}
