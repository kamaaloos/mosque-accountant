import { phrase, type Locale } from './i18n';
import { readInstall } from './license';

export async function recoveryFileExists() {
  const status = window.mosqueDesktop?.recoveryFileStatus;
  if (!status) return true;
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
