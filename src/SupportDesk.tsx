import { useState } from 'react';
import { useI18n } from './i18n';
import { addDays, issueExtension } from './license';
import { exportRegistry, findRecord, importRegistry, readRegistry, saveRecord, type SupportRecord } from './supportRegistry';

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function SupportDesk({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [records, setRecords] = useState<SupportRecord[]>(() => readRegistry());
  const [installId, setInstallId] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [note, setNote] = useState('');
  const [lookup, setLookup] = useState('');
  const [found, setFound] = useState<SupportRecord | null | undefined>(undefined);
  const [until, setUntil] = useState(() => addDays(today(), 365));
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const refresh = () => setRecords(readRegistry());
  const copy = async (value: string, label: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(label); } catch { setCopied(''); }
  };
  const save = () => {
    const id = saveRecord(installId, recoveryKey, note);
    if (!id) { setNotice(''); setError(t('support.bad')); return; }
    setInstallId(id);
    setError('');
    setNotice(t('support.saved'));
    refresh();
  };
  const search = () => {
    const record = findRecord(lookup);
    setFound(record);
    if (record) setInstallId(record.installId);
    setError(record ? '' : t('support.missing'));
    setNotice('');
  };
  const make = async () => {
    const issued = await issueExtension(installId || lookup, until);
    if (!issued) { setCode(''); setNotice(''); setError(t('support.badId')); return; }
    setCode(issued);
    setError('');
    setNotice('');
  };
  const download = () => {
    const blob = new Blob([exportRegistry()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mosque-accountant-support-registry.json';
    link.click();
    URL.revokeObjectURL(url);
  };
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (!importRegistry(parsed)) { setNotice(''); setError(t('support.badFile')); return; }
      refresh();
      setError('');
      setNotice(t('support.imported'));
    } catch { setNotice(''); setError(t('support.badFile')); }
  };
  return <div className="support-desk">
    <header className="support-head">
      <div>
        <h1>{t('support.title')}</h1>
        <p>{t('support.note')}</p>
      </div>
      <button type="button" onClick={onClose}>{t('support.back')}</button>
    </header>
    <div className="support-grid">
      <section>
        <h2>{t('support.save')}</h2>
        <label>{t('support.install')}<input value={installId} onChange={event => setInstallId(event.target.value)} /></label>
        <label>{t('support.key')}<input value={recoveryKey} onChange={event => setRecoveryKey(event.target.value)} /></label>
        <label>{t('support.memo')}<input value={note} onChange={event => setNote(event.target.value)} /></label>
        <button type="button" onClick={save}>{t('support.save')}</button>
      </section>
      <section>
        <h2>{t('support.lookup')}</h2>
        <label>{t('support.install')}<input value={lookup} onChange={event => setLookup(event.target.value)} /></label>
        <button type="button" onClick={search}>{t('support.lookup')}</button>
        {found && <div className="support-hit">
          <p>{found.installId}</p>
          <p className="recovery-key">{found.recoveryKey}</p>
          {found.note && <p>{found.note}</p>}
          <button type="button" onClick={() => { void copy(found.recoveryKey, found.installId); }}>{copied === found.installId ? t('recovery.copied') : t('support.copy')}</button>
        </div>}
      </section>
      <section>
        <h2>{t('support.issue')}</h2>
        <label>{t('support.install')}<input value={installId} onChange={event => setInstallId(event.target.value)} /></label>
        <div className="people-buttons">
          {[30, 90, 180, 365].map(days => <button type="button" key={days} onClick={() => setUntil(addDays(today(), days))}>{t('support.days', { days })}</button>)}
        </div>
        <label>{t('support.until')}<input type="date" value={until} onChange={event => setUntil(event.target.value)} /></label>
        <button type="button" onClick={() => { void make(); }}>{t('support.make')}</button>
        {code && <>
          <p className="recovery-key">{code}</p>
          <button type="button" onClick={() => { void copy(code, 'code'); }}>{copied === 'code' ? t('recovery.copied') : t('support.copy')}</button>
        </>}
      </section>
    </div>
    {error && <p className="login-error" role="alert">{error}</p>}
    {notice && <p className="people-notice">{notice}</p>}
    <div className="people-buttons">
      <button type="button" onClick={download}>{t('support.export')}</button>
      <label className="support-import">{t('support.import')}<input type="file" accept="application/json,.json" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void pick(file); }} /></label>
    </div>
    {records.length === 0 ? <p>{t('support.empty')}</p> : <ul className="support-list">{records.map(record => <li key={record.installId}><button type="button" onClick={() => { setInstallId(record.installId); setLookup(record.installId); setFound(record); }}><strong>{record.installId}</strong><span>{record.note || record.recoveryKey}</span></button></li>)}</ul>}
  </div>;
}
