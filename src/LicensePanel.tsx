import { useState } from 'react';
import { digits, formatDate, useI18n } from './i18n';
import { daysLeft, readInstall, redeemExtension, trialSpan, type InstallRecord } from './license';

export function LicensePanel({ embedded, blocking, onClose, onChanged }: { embedded?: boolean; blocking?: boolean; onClose?: () => void; onChanged: (record: InstallRecord) => void }) {
  const { locale, t } = useI18n();
  const [record, setRecord] = useState(readInstall);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const left = daysLeft(record);
  const summary = left < 0
    ? t('license.expired')
    : left === 0
      ? t('license.last')
      : left <= 7
        ? t('license.soon', { days: digits(left, locale) })
        : trialSpan(record)
          ? t('license.trial', { days: digits(left, locale) })
          : t('license.until', { date: formatDate(record.expiresAt, locale) });
  const copy = async () => {
    try { await navigator.clipboard.writeText(record.id); setCopied(true); } catch { setCopied(false); }
  };
  const apply = async () => {
    setBusy(true);
    const result = await redeemExtension(code);
    setBusy(false);
    if (!result.ok) { setNotice(''); setError(t(result.error)); return; }
    setRecord(result.record);
    setCode('');
    setError('');
    setNotice(t('license.applied', { date: formatDate(result.record.expiresAt, locale) }));
    onChanged(result.record);
  };
  const body = <>
    <h2>{t('license.title')}</h2>
    <p className="muted report-note">{summary}</p>
    {(left <= 7) && <p className="muted report-note">{t('license.ask')}</p>}
    {blocking && <p className="muted report-note">{t('license.blocked')}</p>}
    <div className="install-line">
      <span>{t('login.installId')}</span>
      <code>{record.id}</code>
      <button type="button" onClick={() => { void copy(); }}>{copied ? t('recovery.copied') : t('recovery.copy')}</button>
    </div>
    <label className="login-field">{t('license.code')}
      <span className="login-control">
        <input value={code} autoComplete="off" onChange={event => { setCode(event.target.value); setError(''); }} />
      </span>
    </label>
    {error && <p className="login-error" role="alert">{error}</p>}
    {notice && <p className="people-notice">{notice}</p>}
    <div className="people-buttons">
      <button type="button" className="login-submit license-apply" disabled={busy || !code.trim()} onClick={() => { void apply(); }}>{t('license.apply')}</button>
      {!blocking && onClose && <button type="button" className="login-alt" onClick={onClose}>{t('license.close')}</button>}
    </div>
  </>;
  if (embedded) return <div className="license-embedded">{body}</div>;
  return <div className="license-overlay" role="dialog" aria-modal="true" aria-label={t('license.title')}><div className="license-card">{body}</div></div>;
}
