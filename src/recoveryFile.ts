import { phrase, type Locale } from './i18n';
import { readInstall } from './license';

/** Optional Documents note — not required for recovery to work. */
export async function recoveryFileExists() {
  const status = window.mosqueDesktop?.recoveryFileStatus;
  if (!status) return false;
  return status();
}

export async function saveRecoveryFile(locale: Locale, code: string) {
  const install = readInstall();
  const text = [
    phrase(locale, 'app.title'),
    '',
    `${phrase(locale, 'login.installId')}: ${install.id}`,
    `${phrase(locale, 'login.recoveryKey')}: ${code}`,
    '',
    phrase(locale, 'login.recoveryFileNote')
  ].join('\n');
  const save = window.mosqueDesktop?.saveRecoveryNote;
  if (!save) return '';
  return save(text);
}

/** Wipe the optional Documents recovery note after the admin acknowledges it. */
export async function clearRecoveryFile() {
  const clear = window.mosqueDesktop?.clearRecoveryNote;
  if (!clear) return false;
  return clear();
}
